/** Quem rola é a área de conteúdo do layout, não a janela. */
export const scrollToTop = () =>
  document.querySelector("main")?.scrollIntoView({ behavior: "smooth" });
