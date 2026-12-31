import { RoutePoint } from "@/utils/coordinates";

/** Folga em volta de cada caminhão (~450 m): com um só, ou todos juntos, o mapa não chega perto demais. */
const MARGIN_DEGREES = 0.004;

/** Espaço da lista de veículos, que cobre a esquerda no desktop e a base no celular. */
const DESKTOP_PADDING = { top: 90, right: 60, bottom: 40, left: 400 };
const MOBILE_PADDING = { top: 90, right: 30, bottom: 70, left: 30 };

/** Enquadra todos os caminhões. */
export function fitTrucks(map: google.maps.Map, trucks: RoutePoint[]) {
  if (!trucks.length) return;

  const latitudes = trucks.map((truck) => truck.lat);
  const longitudes = trucks.map((truck) => truck.lng);
  const isDesktop = window.matchMedia("(min-width: 1024px)").matches;

  map.fitBounds(
    {
      north: Math.max(...latitudes) + MARGIN_DEGREES,
      south: Math.min(...latitudes) - MARGIN_DEGREES,
      east: Math.max(...longitudes) + MARGIN_DEGREES,
      west: Math.min(...longitudes) - MARGIN_DEGREES
    },
    isDesktop ? DESKTOP_PADDING : MOBILE_PADDING
  );
}
