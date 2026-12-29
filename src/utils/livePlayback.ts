import { getRoutePointHeading, RoutePoint } from "@/utils/coordinates";

/** Ponto do trajeto com o horário (ms) em que o GPS do caminhão o mediu. */
export type TimedPoint = RoutePoint & { at: number };

/**
 * Quanto o caminhão é desenhado atrás do tempo real. Com o app mandando lotes a cada ~2 s e a rede móvel
 * oscilando, 5 s garantem que quase sempre já existe o ponto seguinte para onde andar: o marcador anda
 * contínuo em vez de parar e saltar a cada mensagem.
 */
export const PLAYBACK_DELAY_MS = 5_000;
/** Pontos guardados para a reprodução; os mais antigos já foram exibidos e passam para o trajeto. */
export const MAX_PLAYBACK_POINTS = 120;
/** Acima disso não é deslocamento entre dois pontos (lacuna de sinal): salta direto, sem deslizar. */
export const SNAP_DISTANCE_METERS = 500;
/** Mensagens consideradas para estimar a diferença entre o relógio do celular e o do navegador. */
const CLOCK_SAMPLES = 30;

const METERS_PER_DEGREE = 111_320;

export function distanceMeters(a: RoutePoint, b: RoutePoint) {
  const dLat = (b.lat - a.lat) * METERS_PER_DEGREE;
  const dLng =
    (b.lng - a.lng) * METERS_PER_DEGREE * Math.cos((a.lat * Math.PI) / 180);

  return Math.hypot(dLat, dLng);
}

/**
 * Junta pontos novos aos que estão em reprodução: ordena pelo horário do GPS, descarta repetidos (mesmo horário)
 * e devolve em `overflow` os mais antigos que passam do limite, para virarem trajeto percorrido.
 */
export function mergePlaybackPoints(
  current: TimedPoint[],
  incoming: TimedPoint[]
): { points: TimedPoint[]; overflow: TimedPoint[] } {
  const byTime = new Map<number, TimedPoint>();
  for (const point of [...current, ...incoming]) {
    byTime.set(point.at, point);
  }
  const merged = Array.from(byTime.values()).sort((a, b) => a.at - b.at);
  const cut = Math.max(0, merged.length - MAX_PLAYBACK_POINTS);

  return { points: merged.slice(cut), overflow: merged.slice(0, cut) };
}

export type PlaybackFrame = {
  position: RoutePoint;
  heading: number | null;
  /** Quantos pontos (do início da lista) já foram alcançados pelo marcador. */
  reached: number;
};

/**
 * Onde o marcador está no instante `renderAt` (no relógio do celular): entre os dois pontos que cercam esse
 * instante, na proporção do tempo. Antes do primeiro ponto fica nele; depois do último fica parado no último
 * (não adivinha para onde o caminhão foi). Trechos maiores que `SNAP_DISTANCE_METERS` não deslizam.
 */
export function playbackFrame(
  points: TimedPoint[],
  renderAt: number,
  fallbackHeading: number | null = null
): PlaybackFrame | null {
  if (points.length === 0) return null;

  const nextIndex = points.findIndex((point) => point.at > renderAt);
  if (nextIndex === 0) {
    return {
      position: { lat: points[0].lat, lng: points[0].lng },
      heading: fallbackHeading,
      reached: 0
    };
  }
  if (nextIndex === -1) {
    const last = points[points.length - 1];
    const previous = points[points.length - 2] ?? null;
    return {
      position: { lat: last.lat, lng: last.lng },
      heading: headingBetween(previous, last, fallbackHeading),
      reached: points.length
    };
  }

  const from = points[nextIndex - 1];
  const to = points[nextIndex];
  const heading = headingBetween(from, to, fallbackHeading);
  if (distanceMeters(from, to) > SNAP_DISTANCE_METERS) {
    return {
      position: { lat: from.lat, lng: from.lng },
      heading,
      reached: nextIndex
    };
  }

  const progress = (renderAt - from.at) / (to.at - from.at);
  return {
    position: {
      lat: from.lat + (to.lat - from.lat) * progress,
      lng: from.lng + (to.lng - from.lng) * progress
    },
    heading,
    reached: nextIndex
  };
}

function headingBetween(
  from: RoutePoint | null,
  to: RoutePoint,
  fallback: number | null
): number | null {
  if (!from || (from.lat === to.lat && from.lng === to.lng)) return fallback;
  return getRoutePointHeading(from, to, fallback ?? 0);
}

/**
 * Estima a diferença entre o relógio do navegador e o do celular (mais o atraso da rede) para converter
 * "agora" no horário dos pontos. Usa a menor diferença das últimas mensagens: a mensagem que chegou mais
 * rápido é a que melhor representa os relógios; atrasos pontuais da rede não empurram a reprodução.
 */
export function createClockOffset(samples = CLOCK_SAMPLES) {
  const offsets: number[] = [];

  return {
    /** Registra uma mensagem: horário de chegada (navegador) e horário do ponto mais novo dela (celular). */
    observe(receivedAt: number, newestPointAt: number) {
      offsets.push(receivedAt - newestPointAt);
      if (offsets.length > samples) offsets.shift();
    },
    /** Instante do relógio do celular a desenhar agora, `delayMs` atrás do mais recente possível. */
    renderAt(now: number, delayMs = PLAYBACK_DELAY_MS) {
      const offset = offsets.length ? Math.min(...offsets) : 0;
      return now - offset - delayMs;
    }
  };
}
