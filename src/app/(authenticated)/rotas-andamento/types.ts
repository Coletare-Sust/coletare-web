import { RoutePoint } from "@/utils/coordinates";
import { TimedPoint } from "@/utils/livePlayback";

export interface LiveTruck {
  id: string;
  lat: number;
  lng: number;
  carPlate: string;
  vehicleName: string;
  routeId: string;
  /** Trajeto já percorrido (antes dos pontos em reprodução). */
  routePath: RoutePoint[];
  /** Pontos recentes, com horário do GPS, que o marcador percorre com alguns segundos de atraso. */
  playback: TimedPoint[];
  heading: number;
  lastSeenAt: number;
  /** Horário (ms) do GPS do último fix aplicado; mensagens com fix mais antigo são ignoradas. */
  lastRecordedAt: number | null;
  /** O backend não mandou o trajeto completo: buscar em `GET /collect/{id}/track`. */
  needsHistory: boolean;
}
