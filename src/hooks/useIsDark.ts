import { useTheme } from "next-themes";

/** Para o que não lê as variáveis CSS: gráficos e mapas. */
export default function useIsDark() {
  return useTheme().resolvedTheme === "dark";
}
