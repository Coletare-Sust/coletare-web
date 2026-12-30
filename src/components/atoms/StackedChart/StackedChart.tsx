import { Bar } from "react-chartjs-2";
import { twMerge } from "tailwind-merge";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { monthsArray } from "@/common/constants/chartData";
import useChartColors from "@/hooks/useChartColors";
import useMediaQuery from "@/hooks/useMediaQuery";
import { StackedChartProps } from "./types";

const StackedChart = ({
  className,
  chartData,
  labelsX = monthsArray,
  barThickness = 50
}: StackedChartProps) => {
  const colors = useChartColors();
  const compact = useMediaQuery("(max-width: 639px)");
  const tickSize = compact ? 12 : 18;
  return (
    <div className={twMerge("h-full w-full", className)}>
      <Bar
        data={{
          labels: labelsX,
          datasets: chartData.map((item, index) => ({
            datalabels: {
              formatter: function (value: any, context: any) {
                const valA = parseFloat(String(value));
                const valB = parseFloat(
                  String(chartData[0].data[context.dataIndex])
                );

                const total = valA + valB;

                return total.toFixed(2).replace(".", ",");
              },
              display: index === 1,
              anchor: "end",
              clamp: true,
              align: "top",
              offset: compact ? 2 : 4,
              font: { size: compact ? 11 : 13, weight: 600 },
              color: colors.text
            },
            label: item.label,
            data: item.data,
            backgroundColor: colors.series[index],
            barThickness: compact ? 22 : barThickness,
            stack: "1" // esse valor é somente pra determinar que todos os datasets passados estarão em uma só barra
          }))
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: false
            }
          },
          scales: {
            x: {
              offset: true,
              display: true,
              grid: {
                display: false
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
                display: true,
                color: colors.grid,
                drawTicks: false
              },
              ticks: {
                color: colors.text,
                padding: compact ? 10 : 20,
                stepSize: compact ? undefined : 5,
                font: {
                  size: tickSize,
                  weight: 500
                }
              }
            }
          }
        }}
        plugins={[ChartDataLabels]}
      />
    </div>
  );
};

export default StackedChart;
