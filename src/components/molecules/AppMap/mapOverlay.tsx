import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useGoogleMap } from "@react-google-maps/api";

type MapOverlayProps = {
  position: google.maps.LatLngLiteral;
  /** Quem fica por cima quando dois se encontram. */
  zIndex?: number;
  children: ReactNode;
};

/**
 * Elemento HTML centralizado em um ponto do mapa, para o que se move. O `OverlayViewF` da biblioteca recria
 * a camada a cada posição: o elemento sai e volta da página a cada quadro, e perde cliques e transições.
 */
export default function MapOverlay({
  position,
  zIndex = 0,
  children
}: MapOverlayProps) {
  const map = useGoogleMap();
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const overlayRef = useRef<google.maps.OverlayView | null>(null);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const positionRef = useRef(position);

  useEffect(() => {
    if (!map) return undefined;
    const element = document.createElement("div");
    element.style.position = "absolute";
    element.style.transform = "translate(-50%, -50%)";

    const overlay = new google.maps.OverlayView();
    overlay.onAdd = () => {
      overlay.getPanes()?.overlayMouseTarget.appendChild(element);
    };
    overlay.draw = () => {
      const pixel = overlay
        .getProjection()
        ?.fromLatLngToDivPixel(new google.maps.LatLng(positionRef.current));
      if (!pixel) return;
      element.style.left = `${pixel.x}px`;
      element.style.top = `${pixel.y}px`;
    };
    overlay.onRemove = () => element.remove();
    overlay.setMap(map);
    overlayRef.current = overlay;
    elementRef.current = element;
    setContainer(element);

    return () => {
      overlayRef.current = null;
      overlay.setMap(null);
    };
  }, [map]);

  useEffect(() => {
    positionRef.current = position;
    overlayRef.current?.draw();
  }, [position]);

  useEffect(() => {
    if (elementRef.current) elementRef.current.style.zIndex = String(zIndex);
  }, [container, zIndex]);

  return container && createPortal(children, container);
}
