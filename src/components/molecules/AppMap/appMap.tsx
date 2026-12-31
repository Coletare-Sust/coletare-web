"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { MapContext } from "@react-google-maps/api";

import useIsDark from "@/hooks/useIsDark";
import { returnMap, takeMap } from "./mapPool";
import { darkMap, lightMap, mapStyles } from "./mapStyles";

type AppMapProps = {
  center: google.maps.LatLngLiteral;
  zoom?: number;
  minZoom?: number;
  onLoad?: (map: google.maps.Map) => void;
  onClick?: (event: google.maps.MapMouseEvent) => void;
  /** `Marker`, `PlannedRoute`, `OverlayViewF`... */
  children?: ReactNode;
};

const MAX_ZOOM = 20;

/**
 * O único mapa do painel: visual, controles e tema são iguais em todas as telas. Ocupa o elemento pai.
 *
 * Não crie `google.maps.Map` nem use `GoogleMap` em outro lugar: cada mapa criado é cobrado, e este
 * reaproveita os que já existem (ver `mapPool.ts`), inclusive na troca de tema.
 */
export default function AppMap({
  center,
  zoom = 15,
  minZoom,
  onLoad,
  onClick,
  children
}: AppMapProps) {
  const isDark = useIsDark();
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const { lat, lng } = center;

  const latest = { center, zoom, minZoom, isDark, onLoad, onClick };
  const latestRef = useRef(latest);
  useEffect(() => {
    latestRef.current = latest;
  });

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const initial = latestRef.current;

    // Tudo o que uma tela pode mudar está aqui: o mapa reaproveitado não herda nada da anterior.
    const pooled = takeMap(containerRef.current, {
      center: initial.center,
      zoom: initial.zoom,
      minZoom: initial.minZoom ?? null,
      maxZoom: MAX_ZOOM,
      styles: mapStyles(initial.isDark),
      disableDefaultUI: true,
      zoomControl: true,
      zoomControlOptions: {
        // No celular, o `MapPanel` ocupa a base do mapa.
        position: window.matchMedia("(min-width: 1024px)").matches
          ? google.maps.ControlPosition.RIGHT_BOTTOM
          : google.maps.ControlPosition.RIGHT_TOP
      },
      clickableIcons: false,
      keyboardShortcuts: false,
      gestureHandling: "greedy",
      // O fundo vem do contêiner: esta opção não pode mudar depois, na troca de tema.
      backgroundColor: "transparent"
    });
    const clickListener = pooled.map.addListener(
      "click",
      (event: google.maps.MapMouseEvent) => latestRef.current.onClick?.(event)
    );
    setMap(pooled.map);
    initial.onLoad?.(pooled.map);

    return () => {
      clickListener?.remove();
      returnMap(pooled);
    };
  }, []);

  useEffect(() => {
    map?.setOptions({ styles: mapStyles(isDark) });
  }, [map, isDark]);

  // Compara os valores: um objeto `center` novo a cada render não pode desfazer o arrasto da pessoa.
  const appliedRef = useRef({ lat, lng, zoom });
  useEffect(() => {
    const applied = appliedRef.current;
    if (!map) return;
    if (applied.lat !== lat || applied.lng !== lng) map.setCenter({ lat, lng });
    if (applied.zoom !== zoom) map.setZoom(zoom);
    appliedRef.current = { lat, lng, zoom };
  }, [map, lat, lng, zoom]);

  return (
    <div
      ref={containerRef}
      className="app-map h-full w-full"
      style={{ backgroundColor: (isDark ? darkMap : lightMap).land }}
    >
      <MapContext.Provider value={map}>{map && children}</MapContext.Provider>
    </div>
  );
}
