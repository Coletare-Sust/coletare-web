type MapPalette = {
  land: string;
  label: string;
  boundary: string;
  road: string;
  arterial: string;
  highway: string;
  water: string;
};

const light: MapPalette = {
  land: "#f3f5f6",
  label: "#5b6670",
  boundary: "#d7dde1",
  road: "#ffffff",
  arterial: "#e1e6e9",
  highway: "#cbd4d8",
  water: "#dbe9ed"
};

const dark: MapPalette = {
  land: "#003740",
  label: "#C4E7E8",
  boundary: "#1D5C67",
  road: "#1D5C67",
  arterial: "#24666F",
  highway: "#316C75",
  water: "#00262B"
};

function stylesFor(palette: MapPalette): google.maps.MapTypeStyle[] {
  const paint = (
    color: string,
    elementType: string,
    featureType?: string
  ): google.maps.MapTypeStyle => ({
    ...(featureType && { featureType }),
    elementType,
    stylers: [{ color }]
  });
  const hideLabels = (featureType: string): google.maps.MapTypeStyle => ({
    featureType,
    elementType: "labels",
    stylers: [{ visibility: "off" }]
  });

  return [
    paint(palette.land, "geometry"),
    paint(palette.label, "labels.text.fill"),
    paint(palette.land, "labels.text.stroke"),
    paint(palette.boundary, "geometry.stroke", "administrative"),
    hideLabels("poi"),
    paint(palette.road, "geometry", "road"),
    paint(palette.arterial, "geometry", "road.arterial"),
    paint(palette.highway, "geometry", "road.highway"),
    hideLabels("transit"),
    paint(palette.water, "geometry", "water")
  ];
}

/** Mapa discreto, sem comércios nem transporte, para os veículos se destacarem. */
export function liveMapOptions(isDark: boolean): google.maps.MapOptions {
  const palette = isDark ? dark : light;

  return {
    disableDefaultUI: true,
    zoomControl: true,
    minZoom: 14,
    maxZoom: 20,
    clickableIcons: false,
    keyboardShortcuts: false,
    streetViewControl: false,
    fullscreenControl: false,
    mapTypeControl: false,
    gestureHandling: "greedy",
    backgroundColor: palette.water,
    styles: stylesFor(palette)
  };
}
