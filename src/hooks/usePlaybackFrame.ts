import { useEffect, useRef, useState } from "react";

import {
  createClockOffset,
  PlaybackFrame,
  playbackFrame,
  TimedPoint
} from "@/utils/livePlayback";

/**
 * Quadro atual da reprodução de um caminhão: posição, direção e quantos pontos já foram alcançados.
 *
 * Os pontos chegam em lotes; em vez de pular para o mais novo, o marcador percorre os pontos no ritmo em que
 * o GPS os mediu, `PLAYBACK_DELAY_MS` atrás do tempo real. Só re-renderiza quando o quadro muda. Troque a
 * `key` do componente para recomeçar em outro veículo.
 */
export default function usePlaybackFrame(
  points: TimedPoint[]
): PlaybackFrame | null {
  const [frame, setFrame] = useState<PlaybackFrame | null>(null);
  const pointsRef = useRef(points);
  const clockRef = useRef(createClockOffset());
  const newestSeenRef = useRef<number | null>(null);

  useEffect(() => {
    pointsRef.current = points;
    const newest = points[points.length - 1]?.at;
    if (newest !== undefined && newest !== newestSeenRef.current) {
      newestSeenRef.current = newest;
      clockRef.current.observe(Date.now(), newest);
    }
  }, [points]);

  useEffect(() => {
    let frameId = 0;
    let lastKey = "";
    let heading: number | null = null;

    const step = () => {
      const next = playbackFrame(
        pointsRef.current,
        clockRef.current.renderAt(Date.now()),
        heading
      );
      if (next) {
        heading = next.heading;
        const key = `${next.position.lat}|${next.position.lng}|${next.reached}|${next.heading}`;
        if (key !== lastKey) {
          lastKey = key;
          setFrame(next);
        }
      }
      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  return frame;
}
