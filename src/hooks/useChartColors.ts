import {
  darkChartColors,
  lightChartColors
} from "@/common/constants/chartColors";
import useIsDark from "@/hooks/useIsDark";

export default function useChartColors() {
  return useIsDark() ? darkChartColors : lightChartColors;
}
