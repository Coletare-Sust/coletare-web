export type MapPalette = {
  land: string;
  park: string;
  label: string;
  boundary: string;
  road: string;
  roadEdge: string;
  arterial: string;
  highway: string;
  water: string;
};

export const lightMap: MapPalette = {
  land: "#F1F4F4",
  park: "#D9EAE0",
  label: "#2F4A4F",
  boundary: "#93B1B5",
  road: "#FFFFFF",
  roadEdge: "#A9BDC0",
  arterial: "#D5E0E1",
  highway: "#9DB6BA",
  water: "#A9D8DC"
};

export const darkMap: MapPalette = {
  land: "#003740",
  park: "#00464A",
  label: "#E3F1F2",
  boundary: "#316C75",
  road: "#24666F",
  roadEdge: "#00262B",
  arterial: "#316C75",
  highway: "#4A8B94",
  water: "#00262B"
};

/** Cores da marca, sem comércios nem transporte: o que importa é o que o painel desenha por cima. */
export function stylesFor(palette: MapPalette): google.maps.MapTypeStyle[] {
  const paint = (
    color: string,
    elementType: string,
    featureType?: string
  ): google.maps.MapTypeStyle => ({
    ...(featureType && { featureType }),
    elementType,
    stylers: [{ color }]
  });
  const hide = (
    elementType: string,
    featureType?: string
  ): google.maps.MapTypeStyle => ({
    ...(featureType && { featureType }),
    elementType,
    stylers: [{ visibility: "off" }]
  });

  return [
    paint(palette.land, "geometry"),
    paint(palette.label, "labels.text.fill"),
    paint(palette.land, "labels.text.stroke"),
    hide("labels.icon"),
    paint(palette.boundary, "geometry.stroke", "administrative"),
    hide("labels", "poi"),
    paint(palette.park, "geometry", "poi.park"),
    paint(palette.road, "geometry.fill", "road"),
    paint(palette.roadEdge, "geometry.stroke", "road"),
    paint(palette.arterial, "geometry.fill", "road.arterial"),
    paint(palette.highway, "geometry.fill", "road.highway"),
    hide("labels", "transit"),
    paint(palette.water, "geometry", "water")
  ];
}

const lightStyles = stylesFor(lightMap);
const darkStyles = stylesFor(darkMap);

export const mapStyles = (isDark: boolean) =>
  isDark ? darkStyles : lightStyles;
