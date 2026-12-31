import { PolylineF } from "@react-google-maps/api";

import { brandColors } from "@/common/constants/brandColors";

// O Google não tem linha tracejada: a linha fica invisível e um traço se repete sobre ela.
const dashed: google.maps.PolylineOptions = {
  strokeOpacity: 0,
  clickable: false,
  zIndex: 1,
  icons: [
    {
      icon: {
        path: "M 0,-1 0,1",
        strokeColor: brandColors.aqua,
        strokeOpacity: 1,
        strokeWeight: 4,
        scale: 4
      },
      offset: "0",
      repeat: "18px"
    }
  ]
};

/** Caminho planejado de uma rota. O trajeto já percorrido usa linha contínua. */
export default function PlannedRoute({
  path
}: {
  path: google.maps.LatLngLiteral[];
}) {
  return path.length > 1 ? <PolylineF path={path} options={dashed} /> : null;
}
