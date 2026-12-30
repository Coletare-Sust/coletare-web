"use client";

import * as React from "react";

import { defaultFilter } from "cmdk";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@/components/ui/popover";
import { SearchDropdownProps } from "./types";

export function SearchDropdown({
  placeholder,
  value,
  setValue,
  options
}: SearchDropdownProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-11 w-full justify-between gap-2 rounded-lg border border-input bg-muted px-4 font-normal text-heading hover:bg-muted sm:w-[400px] [&[aria-expanded=true]>svg]:rotate-180"
        >
          <span
            className={value ? "truncate" : "truncate text-subtle-foreground"}
          >
            {value
              ? options?.find((option) => option.value === value)?.label
              : placeholder}
          </span>
          <ChevronDown size={18} className="shrink-0 transition-transform" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] rounded-lg border-input bg-card p-0 shadow-md">
        <Command
          // O valor é um id: a busca olha só o nome que aparece na lista.
          filter={(_value, search, keywords) =>
            defaultFilter(keywords?.join(" ") ?? "", search)
          }
        >
          <CommandInput placeholder={placeholder} className="h-9" />
          <CommandList>
            <CommandEmpty>Sem resultados</CommandEmpty>
            <CommandGroup>
              {options?.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  keywords={[option.label]}
                  onSelect={() => {
                    setValue(option.value === value ? "" : option.value);
                    setOpen(false);
                  }}
                >
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
