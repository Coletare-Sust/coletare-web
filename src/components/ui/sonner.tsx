"use client";

import { CircleCheck, CircleX } from "lucide-react";
import { Toaster as Sonner } from "sonner";
import useIsDark from "@/hooks/useIsDark";

/** O fechar do Sonner fica à esquerda por padrão; aqui vai para a direita, como nos modais. */
const closeButtonOnTheRight = {
  "--toast-close-button-start": "unset",
  "--toast-close-button-end": "0",
  "--toast-close-button-transform": "translate(35%, -35%)"
};

const Toaster = () => {
  const isDark = useIsDark();

  return (
    <Sonner
      theme={isDark ? "dark" : "light"}
      position="top-right"
      duration={5000}
      closeButton
      containerAriaLabel="Notificações"
      icons={{
        success: <CircleCheck className="h-5 w-5 text-brand-aqua" />,
        error: <CircleX className="h-5 w-5 text-destructive" />
      }}
      toastOptions={{
        closeButtonAriaLabel: "Fechar notificação",
        classNames: {
          // Com um modal aberto, o Radix desliga os cliques no resto da página.
          toast: "pointer-events-auto",
          success: "!border-brand-aqua",
          error: "!border-destructive"
        }
      }}
      style={
        {
          ...closeButtonOnTheRight,
          "--normal-bg": "rgb(var(--popover))",
          "--normal-text": "rgb(var(--foreground))",
          "--border-radius": "14px",
          fontFamily: "inherit"
        } as React.CSSProperties
      }
    />
  );
};

/** Clicar em uma notificação não conta como clicar fora do modal. */
export const isToast = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest("[data-sonner-toaster]");

export { Toaster };
