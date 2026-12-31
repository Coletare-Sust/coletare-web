import { memo, useMemo, useState } from "react";
import { Marker } from "@react-google-maps/api";

import { brandColors } from "@/common/constants/brandColors";
import { RouteEntity } from "@/common/entities/route";
import MapOverlay from "@molecules/AppMap/mapOverlay";
import PlannedRoute from "@molecules/AppMap/plannedRoute";
import PlaybackPosition from "@/components/molecules/PlaybackPosition/playbackPosition";
import { isRoutePoint, normalizeRoutePoint } from "@/utils/coordinates";
import { decodePolyline } from "@utils/decodePolyline";
import { LiveTruck } from "../types";
import TraveledPath from "./traveledPath";

type TruckLayerProps = {
  truck: LiveTruck;
  route?: RouteEntity;
  /** Na visão de todos, o nome e a placa ficam sempre à vista. */
  alwaysShowName: boolean;
  isDark: boolean;
  onSelect: (truck: LiveTruck) => void;
};

/** Um caminhão no mapa: rota planejada, trajeto percorrido, veículo e nome. */
function TruckLayer({
  truck,
  route,
  alwaysShowName,
  isDark,
  onSelect
}: TruckLayerProps) {
  const [isHovered, setIsHovered] = useState(false);
  const polyline = route?.polyline;
  const plannedPath = useMemo(
    () =>
      polyline
        ? decodePolyline(polyline)
            .map((point) => normalizeRoutePoint(point.lat, point.lng))
            .filter(isRoutePoint)
        : [],
    [polyline]
  );
  const stopIcon = useMemo(
    () => ({
      path: google.maps.SymbolPath.CIRCLE,
      scale: 5,
      fillColor: isDark ? brandColors.mint : brandColors.deep,
      fillOpacity: 1,
      strokeWeight: 1,
      strokeColor: "white"
    }),
    [isDark]
  );

  return (
    <>
      <PlannedRoute path={plannedPath} />
      {route?.waypoints?.map((stop, index) => (
        <Marker key={index} position={stop} icon={stopIcon} clickable={false} />
      ))}

      <PlaybackPosition
        points={truck.playback}
        fallback={{ lat: truck.lat, lng: truck.lng }}
        fallbackHeading={truck.heading}
      >
        {({ position, heading, reached }) => (
          <>
            <TraveledPath
              truck={truck}
              position={position}
              reached={reached}
              isDark={isDark}
            />
            <MapOverlay position={position} zIndex={isHovered ? 2 : 1}>
              <button
                type="button"
                aria-label={`Acompanhar ${truck.vehicleName}`}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                onClick={() => onSelect(truck)}
                className="relative flex h-[54px] w-[54px] cursor-pointer items-center justify-center rounded-full bg-transparent p-0 outline-none focus-visible:ring-4 focus-visible:ring-brand-aqua"
              >
                <img
                  src="/truck-3d-top.png"
                  alt=""
                  className="h-[54px] w-[54px] select-none object-contain drop-shadow-[0_4px_4px_rgba(15,23,42,0.35)] transition-transform duration-700 ease-out motion-reduce:transition-none"
                  style={{ transform: `rotate(${heading}deg)` }}
                />
                {(alwaysShowName || isHovered) && (
                  <span className="absolute bottom-full left-1/2 mb-2 flex max-w-44 -translate-x-1/2 flex-col items-center rounded-lg bg-primary px-3 py-2 shadow-xl">
                    <span className="block max-w-full truncate text-xs font-bold text-primary-foreground">
                      {truck.vehicleName}
                    </span>
                    <span className="block whitespace-nowrap text-[11px] font-medium text-greenAqua-200 dark:text-primary-foreground">
                      {truck.carPlate}
                    </span>
                    <span className="absolute -bottom-1 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-primary" />
                  </span>
                )}
              </button>
            </MapOverlay>
          </>
        )}
      </PlaybackPosition>
    </>
  );
}

export default memo(TruckLayer);
