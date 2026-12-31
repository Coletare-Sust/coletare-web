/* eslint-disable @typescript-eslint/no-explicit-any */
import React from "react";
import { Bar } from "react-chartjs-2";
import ChartDataLabels from "chartjs-plugin-datalabels";
import "chart.js/auto";
import { twMerge } from "tailwind-merge";
import { monthsArray } from "@/common/constants/chartData";
import useChartColors from "@/hooks/useChartColors";
import useMediaQuery from "@/hooks/useMediaQuery";

import { BarChartProps } from "./types";

function BarChart({
  barLabel,
  chartData,
  className,
  labelsX = monthsArray,
  barThickness = 50
}: BarChartProps) {
  const colors = useChartColors();
  const compact = useMediaQuery("(max-width: 639px)");
  const tickSize = compact ? 12 : 18;
  return (
    <div className={twMerge("h-full w-full", className)}>
      <Bar
        plugins={[ChartDataLabels]}
        data={{
          labels: labelsX,
          datasets: [
            {
              datalabels: {
                display: true,
                anchor: "end",
                clamp: true,
                align: "top",
                offset: compact ? 2 : 4,
                font: { size: compact ? 11 : 13, weight: 600 },
                color: colors.text,
                formatter: (value) => {
                  return parseFloat(value).toFixed(2).replace(".", ",");
                }
              },
              label: barLabel,
              data: chartData,
              backgroundColor: chartData.map(
                (_, index) => colors.series[index % colors.series.length]
              ),
              borderWidth: 1,
              barThickness: compact ? 22 : barThickness // Ajuste aqui a largura das barras conforme necessário
            }
          ]
        }}
        options={{
          plugins: {
            legend: {
              display: false
            }
          },
          scales: {
            x: {
              display: true,
              grid: {
                display: false // Não exibir linhas de grade para o eixo X,
              },
              ticks: {
                color: colors.text,
                font: {
                  size: tickSize,
                  weight: 500
                }
              }
            },
            y: {
              grid: {
                display: true, // Exibir linhas de grade para o eixo Y
                color: colors.grid,
                drawTicks: false // Não desenhar os ticks do eixo Y
              },
              ticks: {
                color: colors.text,
                padding: compact ? 10 : 20,
                font: {
                  size: tickSize,
                  weight: 500
                }
              }
            }
          },
          maintainAspectRatio: false
        }}
      />
    </div>
  );
}
export default BarChart;
