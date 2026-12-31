"use client";

import MapPanel from "@/components/molecules/MapPanel/mapPanel";
import AppMap from "@molecules/AppMap/appMap";
import useIsDark from "@/hooks/useIsDark";
import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { ChevronRight, Truck } from "lucide-react";
import Title from "@/components/atoms/Title/title";
import TruckLayer from "./components/truckLayer";
import { fitTrucks } from "./camera";
import { LiveTruck } from "./types";

import { Client, ReconnectionTimeMode } from "@stomp/stompjs";
import SockJS from "sockjs-client";

import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import useCity from "@/hooks/queries/useCity";
import useRoutes from "@hooks/queries/useAllRoutes";
import { successToast } from "@/hooks/useAppToast";
import { getCollect } from "@/store/services/collect";

import { getRoutePointHeading } from "@/utils/coordinates";
import {
  isNewerFix,
  PayloadPoint,
  payloadPoints,
  timedRoutePath
} from "@/utils/liveTrack";
import { mergePlaybackPoints } from "@/utils/livePlayback";
import { RouteEntity } from "@/common/entities/route";
import { getApiUrl } from "@/config/api";
import { apiFetch, AUTHORIZATION_EXPIRED_EVENT } from "@/utils/apiFetch";

interface LiveLocationPayload {
  collectId: string;
  vehicleId: string;
  vehicleName: string;
  carPlate: string;
  routeId: string;
  latitude: number;
  longitude: number;
  /** Trajeto completo (backend antigo; vazio quando o backend manda só `points`). */
  routePath?: PayloadPoint[];
  /** Pontos novos desta mensagem, em ordem cronológica. */
  points?: PayloadPoint[];
  recordedAt?: string | null;
  hasEnded?: boolean | string;
  status?: string;
}

const defaultMapCenter = {
  lat: -8.3369,
  lng: -36.4251
};

const LIVE_TRUCK_TTL_MS = 2 * 60 * 1000;
// Sem mensagem há mais que isso: o painel avisa que o sinal do caminhão está atrasado.
const STALE_SIGNAL_MS = 30 * 1000;
const SIGNAL_CLOCK_INTERVAL_MS = 5 * 1000;
const LIVE_TRUCK_CLEANUP_INTERVAL_MS = 15 * 1000;
const COLLECT_STATUS_RECONCILIATION_MS = 30 * 1000;
const FOLLOW_ZOOM = 16;
// Mais longe que isso, não se veem as ruas: ao escolher um caminhão, aproxima.
const MIN_FOLLOW_ZOOM = 15;
// Permite ver o município inteiro, inclusive a zona rural.
const MIN_ZOOM = 9;
const STOMP_RECONNECT_BASE_DELAY_MS = 3000;
const STOMP_RECONNECT_MAX_DELAY_MS = 30 * 1000;
// Depois de N handshakes seguidos sem sucesso (ex.: JWT de 1 h expirou e o /ws responde 401),
// valida a sessao em /auth/me. Um 401 la dispara o evento de sessao expirada e paramos de tentar.
const STOMP_FAILURES_BEFORE_SESSION_CHECK = 5;

function parseLiveLocationPayload(body: string): LiveLocationPayload | null {
  try {
    const payload = JSON.parse(body);
    return payload && typeof payload === "object"
      ? (payload as LiveLocationPayload)
      : null;
  } catch (error) {
    console.error("Mensagem de localizacao invalida:", error);
    return null;
  }
}

function hasCollectEnded(payload: LiveLocationPayload) {
  if (
    payload.hasEnded === true ||
    payload.hasEnded?.toString().toLowerCase() === "true"
  ) {
    return true;
  }

  return ["ended", "finished", "finalized", "completed"].includes(
    payload.status?.toLowerCase() ?? ""
  );
}

const RotasAndamento = () => {
  const isDark = useIsDark();
  const [map, setMap] = useState<google.maps.Map | null>(null);

  const { userUid } = useAuth();
  const { data: user } = useProfile(userUid);
  const { data: city } = useCity(user?.cityId ?? null);

  const [trucks, setTrucks] = useState<LiveTruck[]>([]);
  // `null`: todos os caminhões.
  const [selectedTruckId, setSelectedTruckId] = useState<string | null>(null);

  const [center, setCenter] = useState(defaultMapCenter);
  const locationStatus = useRef<"pending" | "success" | "error">("pending");
  // A pessoa mexeu no mapa: a visão de todos para de se reenquadrar sozinha.
  const hasMovedMapRef = useRef(false);
  const trucksRef = useRef<LiveTruck[]>([]);
  const endedCollectIdsRef = useRef(new Set<string>());

  const cityId = user?.cityId;
  const { data: allRoutes } = useRoutes(cityId ?? "");

  const routesMap = useMemo(() => {
    if (!allRoutes) return {};

    return allRoutes.reduce<Record<string, RouteEntity>>((acc, route) => {
      acc[route.id] = route;
      return acc;
    }, {});
  }, [allRoutes]);

  const selectedTruck = useMemo(
    () => trucks.find((truck) => truck.id === selectedTruckId) ?? null,
    [selectedTruckId, trucks]
  );

  const focusTruck = useCallback(
    (truck: LiveTruck) => {
      setSelectedTruckId(truck.id);
      map?.panTo({ lat: truck.lat, lng: truck.lng });
      if ((map?.getZoom() ?? FOLLOW_ZOOM) < MIN_FOLLOW_ZOOM) {
        map?.setZoom(FOLLOW_ZOOM);
      }
    },
    [map]
  );

  const showAllTrucks = () => {
    hasMovedMapRef.current = false;
    setSelectedTruckId(null);
    if (map) fitTrucks(map, trucksRef.current);
  };

  useEffect(() => {
    trucksRef.current = trucks;
  }, [trucks]);

  useEffect(() => {
    if (navigator.geolocation && locationStatus.current === "pending") {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          locationStatus.current = "success";
          if (trucksRef.current.length) return;

          setCenter({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        () => {
          locationStatus.current = "error";
          if (!trucksRef.current.length && city?.latitude && city?.longitude) {
            setCenter({ lat: city.latitude, lng: city.longitude });
          }
        }
      );
    }
  }, [city?.latitude, city?.longitude]);

  useEffect(() => {
    if (
      city?.latitude &&
      city?.longitude &&
      locationStatus.current !== "success" &&
      !trucksRef.current.length
    ) {
      setCenter({ lat: city.latitude, lng: city.longitude });
    }
  }, [city?.latitude, city?.longitude]);

  useEffect(() => {
    if (!user?.cityId) return;

    const socketUrl = `${getApiUrl()}/ws`;
    let consecutiveFailures = 0;
    let connectedSinceLastClose = false;
    let stopped = false;

    const stompClient = new Client({
      // Cria um SockJS novo a cada (re)conexão: reutilizar uma instância fechada
      // impede o STOMP de reconectar depois de uma queda ou handshake recusado.
      webSocketFactory: () => new SockJS(socketUrl) as any,
      reconnectDelay: STOMP_RECONNECT_BASE_DELAY_MS,
      // Backoff exponencial (3 s, 6 s, 12 s...) com teto; volta ao valor base ao conectar.
      reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
      maxReconnectDelay: STOMP_RECONNECT_MAX_DELAY_MS,
      debug: () => {
        // console.log("STOMP debug");
      },
      onConnect: () => {
        consecutiveFailures = 0;
        connectedSinceLastClose = true;
        console.log(
          `STOMP conectado, inscrevendo-se em: /topic/locations/${user.cityId}`
        );
        stompClient.subscribe(`/topic/locations/${user.cityId}`, (message) => {
          if (message.body) {
            const payload = parseLiveLocationPayload(message.body);
            if (!payload) return;

            if (hasCollectEnded(payload)) {
              if (endedCollectIdsRef.current.has(payload.collectId)) {
                return;
              }

              endedCollectIdsRef.current.add(payload.collectId);
              successToast(
                `A coleta do veículo ${payload.vehicleName} foi finalizada!`
              );
              setTrucks((prevTrucks) =>
                prevTrucks.filter((t) => t.id !== payload.collectId)
              );
              return;
            }

            if (endedCollectIdsRef.current.has(payload.collectId)) {
              return;
            }

            const incoming = payloadPoints(payload, Date.now());
            if (!incoming.length) {
              return;
            }
            const newest = incoming[incoming.length - 1];
            const legacyRoutePath = timedRoutePath(payload.routePath);

            setTrucks((prevTrucks) => {
              const knownTruck = prevTrucks.find(
                (truck) => truck.id === payload.collectId
              );

              // Nada mais novo que o já recebido (mensagem repetida ou atrasada): só renova o "visto por último".
              if (
                knownTruck &&
                !isNewerFix(knownTruck.lastRecordedAt, newest.at)
              ) {
                return prevTrucks.map((truck) =>
                  truck.id === payload.collectId
                    ? { ...truck, lastSeenAt: Date.now() }
                    : truck
                );
              }

              const { points: playback, overflow } = mergePlaybackPoints(
                knownTruck?.playback ?? [],
                incoming
              );
              const firstPlaybackAt = playback[0]?.at ?? newest.at;
              // Backend antigo manda o trajeto completo: o que vem antes da reprodução é o trajeto percorrido.
              // O novo manda só os pontos novos: o trajeto cresce com o que sai da reprodução.
              const routePath = legacyRoutePath.length
                ? legacyRoutePath
                    .filter(
                      (point) => point.at === null || point.at < firstPlaybackAt
                    )
                    .map(({ lat, lng }) => ({ lat, lng }))
                : [
                    ...(knownTruck?.routePath ?? []),
                    ...overflow.map(({ lat, lng }) => ({ lat, lng }))
                  ];

              const nextTruck: LiveTruck = {
                id: payload.collectId,
                lat: newest.lat,
                lng: newest.lng,
                carPlate: payload.carPlate,
                vehicleName: payload.vehicleName,
                routeId: payload.routeId,
                routePath,
                playback,
                heading: getRoutePointHeading(
                  playback[playback.length - 2] ?? null,
                  newest,
                  knownTruck?.heading
                ),
                lastSeenAt: Date.now(),
                lastRecordedAt: newest.at,
                needsHistory: knownTruck
                  ? knownTruck.needsHistory && !legacyRoutePath.length
                  : !legacyRoutePath.length
              };

              return knownTruck
                ? prevTrucks.map((truck) =>
                    truck.id === nextTruck.id ? nextTruck : truck
                  )
                : [...prevTrucks, nextTruck];
            });
          }
        });
      },
      onStompError: (frame) => {
        console.error("STOMP Error:", frame.headers.message);
      },
      onWebSocketError: (event) => {
        console.error("WebSocket error:", event);
      },
      onWebSocketClose: () => {
        if (connectedSinceLastClose) {
          connectedSinceLastClose = false;
          return;
        }

        consecutiveFailures += 1;
        if (
          stopped ||
          consecutiveFailures % STOMP_FAILURES_BEFORE_SESSION_CHECK !== 0
        ) {
          return;
        }

        // Um 401 aqui dispara AUTHORIZATION_EXPIRED_EVENT (tratado abaixo e pelo
        // provider de autenticacao). Outros erros (backend fora do ar) mantem o backoff.
        apiFetch("/auth/me").catch(() => undefined);
      }
    });

    const stopReconnecting = () => {
      stopped = true;
      stompClient.deactivate();
    };

    window.addEventListener(AUTHORIZATION_EXPIRED_EVENT, stopReconnecting);
    stompClient.activate();

    return () => {
      window.removeEventListener(AUTHORIZATION_EXPIRED_EVENT, stopReconnecting);
      stopReconnecting();
    };
  }, [user?.cityId]);

  // Trajeto percorrido antes de o painel abrir, quando o backend manda só os pontos novos.
  const historyRequestedRef = useRef(new Set<string>());
  useEffect(() => {
    trucks
      .filter(
        (truck) =>
          truck.needsHistory && !historyRequestedRef.current.has(truck.id)
      )
      .forEach((truck) => {
        historyRequestedRef.current.add(truck.id);
        apiFetch<PayloadPoint[]>(`/collect/${truck.id}/track`)
          .then((track) => {
            const history = timedRoutePath(track);
            setTrucks((current) =>
              current.map((item) => {
                if (item.id !== truck.id) return item;
                const firstPlaybackAt = item.playback[0]?.at ?? Infinity;
                return {
                  ...item,
                  needsHistory: false,
                  routePath: [
                    ...history
                      .filter(
                        (point) =>
                          point.at === null || point.at < firstPlaybackAt
                      )
                      .map(({ lat, lng }) => ({ lat, lng })),
                    ...item.routePath
                  ]
                };
              })
            );
          })
          .catch((error) => {
            // Sem o histórico o caminhão segue ao vivo; o trajeto começa de onde o painel abriu.
            console.error("Falha ao carregar o trajeto da coleta:", error);
          });
      });
  }, [trucks]);

  const [signalClock, setSignalClock] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(
      () => setSignalClock(Date.now()),
      SIGNAL_CLOCK_INTERVAL_MS
    );
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setTrucks((prevTrucks) =>
        prevTrucks.filter(
          (truck) => now - truck.lastSeenAt <= LIVE_TRUCK_TTL_MS
        )
      );
    }, LIVE_TRUCK_CLEANUP_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const reconcileCollectStatuses = async () => {
      const activeTrucks = trucksRef.current;
      if (!activeTrucks.length) return;

      const endedCollectIds = (
        await Promise.all(
          activeTrucks.map(async (truck) => {
            const collect = await getCollect(truck.id);

            return "hasEnded" in collect && collect.hasEnded ? truck.id : null;
          })
        )
      ).filter((collectId): collectId is string => collectId !== null);

      if (!endedCollectIds.length) return;

      endedCollectIds.forEach((collectId) =>
        endedCollectIdsRef.current.add(collectId)
      );
      setTrucks((currentTrucks) =>
        currentTrucks.filter((truck) => !endedCollectIds.includes(truck.id))
      );
    };

    const interval = window.setInterval(
      reconcileCollectStatuses,
      COLLECT_STATUS_RECONCILIATION_MS
    );

    return () => window.clearInterval(interval);
  }, []);

  // O caminhão acompanhado terminou a coleta ou ficou sem sinal: volta para todos.
  useEffect(() => {
    if (!selectedTruckId || selectedTruck) return;
    hasMovedMapRef.current = false;
    setSelectedTruckId(null);
  }, [selectedTruckId, selectedTruck]);

  // Reenquadra quando um caminhão entra ou sai, e não a cada posição nova.
  const truckIds = trucks.map((truck) => truck.id).join("|");
  useEffect(() => {
    if (!map || selectedTruckId || hasMovedMapRef.current) return;
    fitTrucks(map, trucksRef.current);
  }, [map, selectedTruckId, truckIds]);

  const markMapMoved = () => {
    hasMovedMapRef.current = true;
  };
  const visibleTrucks = selectedTruck ? [selectedTruck] : trucks;

  return (
    <div className="relative -m-4 h-[calc(100dvh-4rem)] overflow-hidden sm:-m-6 lg:-mx-8">
      <div
        className="absolute inset-0"
        onPointerDownCapture={markMapMoved}
        onWheelCapture={markMapMoved}
      >
        <AppMap
          onLoad={setMap}
          center={center}
          zoom={FOLLOW_ZOOM}
          minZoom={MIN_ZOOM}
        >
          {visibleTrucks.map((truck) => (
            <TruckLayer
              key={truck.id}
              truck={truck}
              route={routesMap[truck.routeId]}
              alwaysShowName={!selectedTruck}
              isDark={isDark}
              onSelect={focusTruck}
            />
          ))}
        </AppMap>
      </div>

      <MapPanel
        label="lista de veículos"
        defaultExpanded={false}
        className="lg:left-4 lg:top-4 lg:max-w-[21rem]"
      >
        <aside className="flex max-h-[45dvh] w-full flex-col overflow-hidden bg-popover/95 backdrop-blur lg:max-h-[calc(100dvh-6rem)] lg:rounded-lg lg:border lg:border-divider lg:shadow-lg">
          <header className="flex flex-col gap-1 border-b border-divider px-4 py-4">
            <Title className="text-lg sm:text-lg">Monitoramento de Rotas</Title>
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="login-live absolute inline-flex h-full w-full rounded-full bg-brand-aqua" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-aqua" />
              </span>
              {trucks.length} veiculos ativos
            </p>
          </header>

          {trucks.length > 0 && (
            <div className="border-b border-divider p-2">
              <button
                type="button"
                aria-pressed={!selectedTruck}
                onClick={showAllTrucks}
                className={`flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors ${
                  selectedTruck
                    ? "text-heading hover:bg-muted"
                    : "bg-primary text-primary-foreground"
                }`}
              >
                <Truck className="h-5 w-5 shrink-0" aria-hidden="true" />
                Todos os caminhões
              </button>
            </div>
          )}

          <div className="overflow-y-auto p-2">
            {trucks.length ? (
              trucks.map((truck) => {
                const isSelected = truck.id === selectedTruckId;

                return (
                  <button
                    key={truck.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => focusTruck(truck)}
                    className={`mb-1 flex w-full items-center gap-3 rounded-md px-3 py-3 text-left transition-colors last:mb-0 ${
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        isSelected ? "bg-brand-mint" : "bg-brand-aqua"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {truck.vehicleName}
                      </span>
                      <span
                        className={`block truncate text-xs ${
                          isSelected
                            ? "text-greenAqua-200 dark:text-primary-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {truck.carPlate}
                      </span>
                      {signalClock - truck.lastSeenAt > STALE_SIGNAL_MS && (
                        <span
                          className={`block truncate text-xs font-medium ${
                            isSelected
                              ? "text-greenAqua-200 dark:text-primary-foreground"
                              : "text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          Sem sinal há{" "}
                          {Math.round((signalClock - truck.lastSeenAt) / 1000)}{" "}
                          s
                        </span>
                      )}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                );
              })
            ) : (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Nenhuma coleta ativa agora.
              </p>
            )}
          </div>
        </aside>
      </MapPanel>
    </div>
  );
};

export default RotasAndamento;
