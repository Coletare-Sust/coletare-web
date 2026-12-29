"use client";

import { useSyncExternalStore } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import { Toaster as Sonner } from "sonner";
import useIsDark from "@/hooks/useIsDark";

/** O fechar do Sonner fica à esquerda por padrão; aqui vai para a direita, como nos modais. */
const closeButtonOnTheRight = {
  "--toast-close-button-start": "unset",
  "--toast-close-button-end": "0",
  "--toast-close-button-transform": "translate(35%, -35%)"
};

const DURATION = 5000;

const onVisibilityChange = (notify: () => void) => {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
};

const useIsPageHidden = () =>
  useSyncExternalStore(
    onVisibilityChange,
    () => document.hidden,
    () => false
  );

const Toaster = () => {
  const isDark = useIsDark();
  const isPageHidden = useIsPageHidden();

  return (
    <Sonner
      theme={isDark ? "dark" : "light"}
      position="top-right"
      duration={DURATION}
      className={isPageHidden ? "toasts-paused" : undefined}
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
          toast:
            "pointer-events-auto !border-0 !shadow-[0_12px_32px_-8px_rgb(0_0_0/0.28),0_2px_6px_rgb(0_0_0/0.08)]"
        }
      }}
      style={
        {
          ...closeButtonOnTheRight,
          "--normal-bg": "rgb(var(--popover))",
          "--normal-border": "rgb(var(--divider))",
          "--normal-text": "rgb(var(--foreground))",
          "--border-radius": "14px",
          "--toast-duration": `${DURATION}ms`,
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
