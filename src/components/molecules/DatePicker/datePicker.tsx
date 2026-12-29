"use client";

import * as React from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { twMerge } from "tailwind-merge";

import { cn } from "@/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@/components/ui/popover";
import { DatePickerProps } from "./types";

const DatePicker = ({
  date,
  setDate,
  endDate,
  setEndDate,
  mode = "single",
  label = "Data",
  className,
  classNameButton,
  disabled = false,
  activeDays
}: DatePickerProps) => {
  const isRange = mode === "range";
  const buttonLabel = React.useMemo(() => {
    if (!isRange) {
      return date ? format(date, "P", { locale: ptBR }) : "Selecione uma data";
    }

    if (date && endDate) {
      return `${format(date, "P", { locale: ptBR })} - ${format(endDate, "P", {
        locale: ptBR
      })}`;
    }

    if (date) {
      return `${format(date, "P", { locale: ptBR })} - ...`;
    }

    return "Selecione um periodo";
  }, [date, endDate, isRange]);

  return (
    <div
      className={cn(
        "flex w-full gap-2 sm:w-auto sm:flex-row sm:items-center",
        // O período não cabe ao lado do rótulo em telas estreitas.
        isRange ? "flex-col" : "items-center"
      )}
    >
      <p className="font-medium text-heading">{label}</p>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            disabled={disabled}
            variant={"outline"}
            className={cn(
              "min-w-0 flex-1 items-center justify-center border border-greenDark-600 text-left font-normal text-foreground dark:border-input sm:w-[200px] sm:flex-none",
              !date && "",
              isRange && "py-2 sm:w-[260px]",
              classNameButton
            )}
          >
            <span
              className={twMerge("text-lg text-muted-foreground", className)}
            >
              {buttonLabel}
            </span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto bg-card p-0">
          {isRange ? (
            <Calendar
              locale={ptBR}
              mode="range"
              selected={{ from: date, to: endDate }}
              onSelect={(range) => {
                setDate(range?.from);
                setEndDate?.(range?.to);
              }}
              initialFocus
              activeDays={activeDays}
            />
          ) : (
            <Calendar
              locale={ptBR}
              mode="single"
              selected={date}
              onSelect={setDate}
              initialFocus
              activeDays={activeDays}
            />
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default DatePicker;
