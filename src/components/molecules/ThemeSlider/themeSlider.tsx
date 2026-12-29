"use client";

import type { KeyboardEvent } from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { cn } from "@/utils";

const THEMES = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Escuro", Icon: Moon },
  { value: "system", label: "Igual ao sistema", Icon: Monitor }
];

/** O menu só anda com as setas para cima e para baixo; aqui as opções ficam lado a lado. */
function moveSideways(event: KeyboardEvent<HTMLElement>) {
  const target = event.target as HTMLElement;
  const next =
    event.key === "ArrowRight"
      ? target.nextElementSibling
      : event.key === "ArrowLeft"
      ? target.previousElementSibling
      : null;
  if (next?.getAttribute("role") === "menuitemradio")
    (next as HTMLElement).focus();
}

/** Linha "Tema" do menu da conta. Só funciona dentro de um DropdownMenuContent. */
export default function ThemeSlider() {
  const { theme, setTheme } = useTheme();
  const selected = Math.max(
    THEMES.findIndex((option) => option.value === theme),
    0
  );

  return (
    <div className="flex items-center justify-between gap-3 py-1 pl-2 pr-1">
      <span id="tema-do-painel" className="text-sm text-heading">
        Tema
      </span>
      <DropdownMenuPrimitive.RadioGroup
        aria-labelledby="tema-do-painel"
        value={theme}
        onValueChange={setTheme}
        onKeyDown={moveSideways}
        className="relative flex rounded-full bg-muted p-1 dark:bg-background"
      >
        <span
          aria-hidden="true"
          data-theme-thumb
          style={{ transform: `translateX(${selected * 100}%)` }}
          // Com "!": o next-themes desliga as transições da página ao trocar o tema.
          className="absolute left-1 top-1 h-11 w-11 rounded-full bg-popover shadow-md !transition-transform !duration-300 !ease-out motion-reduce:!transition-none dark:bg-accent"
        />
        {THEMES.map(({ value, label, Icon }) => (
          <DropdownMenuPrimitive.RadioItem
            key={value}
            value={value}
            aria-label={label}
            title={label}
            // O menu continua aberto para a pessoa ver o resultado.
            onSelect={(event) => event.preventDefault()}
            className={cn(
              "relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-aqua data-[highlighted]:text-heading",
              value === theme ? "text-heading" : "text-muted-foreground"
            )}
          >
            <Icon size={18} aria-hidden="true" />
          </DropdownMenuPrimitive.RadioItem>
        ))}
      </DropdownMenuPrimitive.RadioGroup>
    </div>
  );
}
