import { normalizeRoutePoint, RoutePoint } from "@/utils/coordinates";
import { TimedPoint } from "@/utils/livePlayback";

/** Instante (ms) de um `recordedAt` ISO-8601 vindo do backend, ou null se ausente/ilegível. */
export function parseRecordedAt(value: unknown): number | null {
  if (typeof value !== "string" || value.length === 0) return null;

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : null;
}

/**
 * Uma mensagem só atualiza o caminhão se o fix for posterior ao último aplicado. Fixes entregues em lote
 * pelo celular depois de um período em segundo plano chegam fora de ordem; aplicá-los em ordem de chegada
 * faz o caminhão "voltar" no mapa e embaralha o trajeto. Sem horário (backend antigo) a mensagem é aplicada.
 */
export function isNewerFix(
  lastRecordedAt: number | null | undefined,
  recordedAt: number | null
): boolean {
  if (recordedAt === null || lastRecordedAt == null) return true;

  return recordedAt > lastRecordedAt;
}

/** Ponto como o backend publica (`TrackPoint`), com o horário do GPS em ISO-8601 quando existe. */
export type PayloadPoint = {
  latitude: unknown;
  longitude: unknown;
  recordedAt?: unknown;
};

/**
 * Pontos novos de uma mensagem do WebSocket, em ordem cronológica e com horário. O backend novo manda o lote em
 * `points`; o antigo, só a posição atual (`latitude`/`longitude`/`recordedAt`). Sem horário, vale `now`.
 */
export function payloadPoints(
  payload: PayloadPoint & { points?: PayloadPoint[] | null },
  now: number
): TimedPoint[] {
  const raw = payload.points?.length ? payload.points : [payload];

  return raw
    .map((point) => {
      const position = normalizeRoutePoint(point.latitude, point.longitude);
      return position
        ? { ...position, at: parseRecordedAt(point.recordedAt) ?? now }
        : null;
    })
    .filter((point): point is TimedPoint => point !== null)
    .sort((a, b) => a.at - b.at);
}

/**
 * Trajeto completo enviado pelo backend antigo (`routePath`), ou pelo `GET /collect/{id}/track`, com o horário de
 * cada ponto (`null` em pontos antigos sem horário). Pontos inválidos ficam de fora.
 */
export function timedRoutePath(
  routePath: PayloadPoint[] | null | undefined
): (RoutePoint & { at: number | null })[] {
  return (routePath ?? [])
    .map((point) => {
      const position = normalizeRoutePoint(point.latitude, point.longitude);
      return position
        ? { ...position, at: parseRecordedAt(point.recordedAt) }
        : null;
    })
    .filter(
      (point): point is RoutePoint & { at: number | null } => point !== null
    );
}
