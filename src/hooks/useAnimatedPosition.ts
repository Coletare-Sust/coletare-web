import { useEffect, useRef, useState } from "react";

type Position = { lat: number; lng: number };

const MIN_DURATION_MS = 500;
const MAX_DURATION_MS = 5000;
// Acima disso não é deslocamento entre duas atualizações (lacuna de sinal): salta direto.
const SNAP_DISTANCE_METERS = 500;
const METERS_PER_DEGREE = 111_320;

function distanceMeters(a: Position, b: Position) {
  const dLat = (b.lat - a.lat) * METERS_PER_DEGREE;
  const dLng =
    (b.lng - a.lng) * METERS_PER_DEGREE * Math.cos((a.lat * Math.PI) / 180);

  return Math.hypot(dLat, dLng);
}

/**
 * Posição exibida de um marcador que desliza até a posição mais recente em vez de saltar.
 * Cada trecho dura o tempo desde a atualização anterior (limitado), então o marcador anda no ritmo
 * dos envios, um pouco atrás da posição real. Várias atualizações em sequência só redirecionam a
 * animação para a mais nova. Troque a `key` do componente para recomeçar em outro veículo.
 */
export default function useAnimatedPosition({ lat, lng }: Position): Position {
  const [position, setPosition] = useState<Position>({ lat, lng });
  const positionRef = useRef(position);
  const updatedAtRef = useRef<number | null>(null);

  useEffect(() => {
    const from = positionRef.current;
    const to = { lat, lng };
    const startedAt = performance.now();
    const sinceLast = startedAt - (updatedAtRef.current ?? startedAt);
    updatedAtRef.current = startedAt;

    const show = (next: Position) => {
      positionRef.current = next;
      setPosition(next);
    };

    if (distanceMeters(from, to) > SNAP_DISTANCE_METERS) {
      show(to);
      return undefined;
    }

    const duration = Math.min(
      MAX_DURATION_MS,
      Math.max(MIN_DURATION_MS, sinceLast)
    );
    let frame = window.requestAnimationFrame(function step(now) {
      const progress = Math.min(1, Math.max(0, (now - startedAt) / duration));

      show({
        lat: from.lat + (to.lat - from.lat) * progress,
        lng: from.lng + (to.lng - from.lng) * progress
      });

      if (progress < 1) {
        frame = window.requestAnimationFrame(step);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [lat, lng]);

  return position;
}
