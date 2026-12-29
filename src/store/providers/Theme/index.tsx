"use client";

import { ThemeProvider } from "next-themes";

/** Começa no claro; a escolha fica no navegador e continua depois de sair da conta. */
export default function AppThemeProvider({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      storageKey="coletapp-tema"
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}
