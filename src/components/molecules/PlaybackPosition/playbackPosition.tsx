import { ReactNode } from "react";

import usePlaybackFrame from "@/hooks/usePlaybackFrame";
import { RoutePoint } from "@/utils/coordinates";
import { PlaybackFrame, TimedPoint } from "@/utils/livePlayback";

interface PlaybackPositionProps {
  points: TimedPoint[];
  /** Usado até o primeiro quadro (ou sem pontos): a última posição conhecida. */
  fallback: RoutePoint;
  fallbackHeading: number;
  children: (frame: PlaybackFrame & { heading: number }) => ReactNode;
}

/** Isola os re-renders da reprodução: só o conteúdo que acompanha o caminhão é redesenhado a cada quadro. */
const PlaybackPosition = ({
  points,
  fallback,
  fallbackHeading,
  children
}: PlaybackPositionProps) => {
  const frame = usePlaybackFrame(points);

  return (
    <>
      {children({
        position: frame?.position ?? fallback,
        heading: frame?.heading ?? fallbackHeading,
        reached: frame?.reached ?? points.length
      })}
    </>
  );
};

export default PlaybackPosition;
