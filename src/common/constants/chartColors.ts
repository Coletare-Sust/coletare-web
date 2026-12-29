import { brandColors } from "./brandColors";

export type ChartColors = {
  text: string;
  grid: string;
  /** Uma cor por série, na ordem em que aparecem. */
  series: [string, string, string];
};

export const lightChartColors: ChartColors = {
  text: brandColors.deep,
  grid: "rgba(0, 0, 0, 0.1)",
  series: [brandColors.deep, brandColors.aqua, brandColors.mintSoft]
};

export const darkChartColors: ChartColors = {
  text: brandColors.paper,
  grid: "rgba(196, 231, 232, 0.2)",
  series: [brandColors.mint, brandColors.aqua, "#628E95"]
};
