import { useMemo } from "react";
import { PolylineF } from "@react-google-maps/api";

import { brandColors } from "@/common/constants/brandColors";
import { RoutePoint } from "@/utils/coordinates";
import { LiveTruck } from "../types";

type TraveledPathProps = {
  truck: LiveTruck;
  position: RoutePoint;
  /** Quantos pontos da reprodução o caminhão já alcançou. */
  reached: number;
  isDark: boolean;
};

/**
 * Trajeto percorrido, que termina no caminhão e não à frente dele. A cada quadro só muda o trecho curto
 * entre o último ponto alcançado e o caminhão: refazer a linha inteira pesaria com a frota toda no mapa.
 */
export default function TraveledPath({
  truck,
  position,
  reached,
  isDark
}: TraveledPathProps) {
  const { routePath, playback } = truck;
  const done = useMemo(
    () => [...routePath, ...playback.slice(0, reached)],
    [routePath, playback, reached]
  );
  const options = useMemo(
    () => ({
      strokeColor: isDark ? brandColors.mint : brandColors.deep,
      strokeOpacity: 0.95,
      strokeWeight: 6,
      clickable: false,
      zIndex: 2
    }),
    [isDark]
  );
  const last = done[done.length - 1];

  if (!last) return null;
  return (
    <>
      <PolylineF path={done} options={options} />
      <PolylineF path={[last, position]} options={options} />
    </>
  );
}
