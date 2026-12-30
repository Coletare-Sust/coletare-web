import type { Page } from "@playwright/test";

/**
 * Textos visíveis com contraste abaixo do mínimo da WCAG AA: 4,5, ou 3 para
 * texto grande. Campos e botões desativados ficam de fora, como na norma.
 */
export function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Color = [number, number, number, number];
    const parse = (value: string): Color => {
      const [r, g, b, a = 1] = (value.match(/[\d.]+/g) ?? [0, 0, 0, 0]).map(
        Number
      );
      return [r, g, b, a];
    };
    const over = (top: Color, below: Color): Color => {
      const mix = (i: 0 | 1 | 2) => top[i] * top[3] + below[i] * (1 - top[3]);
      return [mix(0), mix(1), mix(2), 1];
    };
    const luminance = (color: Color) => {
      const [r, g, b] = color.slice(0, 3).map((channel) => {
        const c = channel / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ancestors = (el: Element) => {
      const list = [el];
      while (list[0].parentElement) list.unshift(list[0].parentElement);
      return list;
    };
    const background = (el: Element) =>
      ancestors(el).reduce<Color>(
        (below, node) =>
          over(parse(getComputedStyle(node).backgroundColor), below),
        [255, 255, 255, 1]
      );
    const opacity = (el: Element) =>
      ancestors(el).reduce(
        (total, node) => total * Number(getComputedStyle(node).opacity),
        1
      );

    const problems = new Set<string>();
    const check = (el: Element, style: CSSStyleDeclaration, text: string) => {
      const below = background(el);
      const color = parse(style.color);
      color[3] *= opacity(el);
      const [light, dark] = [luminance(over(color, below)), luminance(below)]
        .sort((a, b) => b - a)
        .map((value) => value + 0.05);
      const size = parseFloat(style.fontSize);
      const isLarge =
        size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const ratio = light / dark;
      if (ratio < (isLarge ? 3 : 4.5))
        problems.add(
          `${ratio.toFixed(2)} "${text.trim().slice(0, 30)}" ${
            style.color
          } em rgb(${below.slice(0, 3).map(Math.round).join(", ")})`
        );
    };

    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      if (
        el.closest("script, style, svg, :disabled, [aria-disabled=true]") ||
        !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      )
        continue;
      const text = Array.from(el.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join("");
      if (text.trim()) check(el, getComputedStyle(el), text);
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        const empty = !el.value;
        if (empty && el.placeholder)
          check(el, getComputedStyle(el, "::placeholder"), el.placeholder);
        if (!empty && !["checkbox", "radio", "range", "file"].includes(el.type))
          check(el, getComputedStyle(el), el.value);
      }
    }
    return Array.from(problems);
  });
}
