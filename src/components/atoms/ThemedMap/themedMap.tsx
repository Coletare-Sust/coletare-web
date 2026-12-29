"use client";

import { useMemo, type ComponentProps } from "react";
import { GoogleMap } from "@react-google-maps/api";
import useIsDark from "@/hooks/useIsDark";

/** Mapa que acompanha o tema. Use no lugar de `GoogleMap`. */
export default function ThemedMap({
  options,
  ...props
}: ComponentProps<typeof GoogleMap>) {
  const colorScheme = useIsDark() ? "DARK" : "LIGHT";
  const themedOptions = useMemo(
    () => ({ ...options, colorScheme }),
    [options, colorScheme]
  );

  // O Google só aceita o esquema de cores ao criar o mapa: a `key` o recria na troca.
  return <GoogleMap key={colorScheme} options={themedOptions} {...props} />;
}
