import { ReactNode } from "react";

import useAnimatedPosition from "@/hooks/useAnimatedPosition";

interface AnimatedPositionProps {
  lat: number;
  lng: number;
  children: (position: { lat: number; lng: number }) => ReactNode;
}

/** Isola os re-renders da animação: só o conteúdo que acompanha a posição é redesenhado a cada quadro. */
const AnimatedPosition = ({ lat, lng, children }: AnimatedPositionProps) => {
  const position = useAnimatedPosition({ lat, lng });

  return <>{children(position)}</>;
};

export default AnimatedPosition;
