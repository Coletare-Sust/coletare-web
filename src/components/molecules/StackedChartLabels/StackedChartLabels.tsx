import React from "react";
import ChartArea from "@atoms/ChartArea/chartArea";
import useChartColors from "@/hooks/useChartColors";
import StackedChart from "@atoms/StackedChart/StackedChart";
import { StackedChartProps } from "@atoms/StackedChart/types";

const StackedChartLabels = ({
  labelsX,
  chartData,
  className,
  barThickness
}: StackedChartProps) => {
  const colors = useChartColors();
  return (
    <div className="flex w-full flex-col gap-4 lg:flex-row lg:gap-8">
      <div className="min-w-0 lg:w-[75%]">
        <ChartArea>
          <StackedChart
            chartData={chartData}
            labelsX={labelsX}
            className={className}
            barThickness={barThickness}
          />
        </ChartArea>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 font-barlow lg:w-[25%] lg:flex-col lg:flex-nowrap lg:gap-0 lg:space-y-[30px]">
        {chartData.map((data, key) => (
          <div
            key={key}
            className="flex items-center gap-3 text-base font-medium text-heading sm:text-lg lg:mt-8 lg:text-[20px]"
          >
            <span
              className="h-[29px] w-[34px] shrink-0"
              style={{ backgroundColor: colors.series[key] }}
            ></span>
            <span>{data.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StackedChartLabels;
