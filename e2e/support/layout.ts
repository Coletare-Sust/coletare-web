import type { Page } from "@playwright/test";
import { API_URL } from "./panel";

const LONG: Record<string, string> = {
  name: " da Cooperativa de Catadores e Recicladores de São José do Vale do Rio Preto",
  title: " da Secretaria Municipal de Desenvolvimento Urbano e Meio Ambiente",
  message:
    " na avenida Governador Agamenon Magalhães e em todas as transversais",
  street:
    ", Avenida Engenheiro Antônio de Góes, 1234, Bairro da Boa Esperança do Norte, Jaboatão dos Guararapes"
};
const LONG_EMAIL = "secretaria.meio.ambiente.e.limpeza.urbana.";

function lengthen(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(lengthen);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) => {
      if (typeof field !== "string" || !field) return [key, lengthen(field)];
      if (key === "email") return [key, LONG_EMAIL + field];
      return [key, key in LONG ? field + LONG[key] : field];
    })
  );
}

/** Devolve os mesmos dados com nomes, e-mails e endereços longos, como os reais. */
export async function withLongTexts(page: Page) {
  await page.route(`${API_URL}/**`, async (route) => {
    const request = route.request();
    const isData =
      request.method() === "GET" &&
      ["fetch", "xhr"].includes(request.resourceType()) &&
      !/^\/(ws|live|collect)\b/.test(new URL(request.url()).pathname);
    if (!isData) return route.fallback();
    const response = await route.fetch().catch(() => null);
    if (!response) return route.abort().catch(() => undefined);
    const json = await response.json().catch(() => null);
    return json === null
      ? route.fulfill({ response })
      : route.fulfill({ response, json: lengthen(json) });
  });
}

/** O que passa da largura da tela ou fica cortado sem poder ser rolado. */
export function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems = new Set<string>();
    const width = document.documentElement.clientWidth;
    const describe = (el: Element) => {
      const text = (el.textContent ?? "").trim().replace(/\s+/g, " ");
      const classes = (el.getAttribute("class") ?? "").slice(0, 70);
      return `<${el.tagName.toLowerCase()} class="${classes}"> ${text.slice(
        0,
        40
      )}`;
    };
    /** O primeiro ancestral que recorta: se ele rola, dá para alcançar o conteúdo. */
    const clipper = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (getComputedStyle(p).overflowX !== "visible") return p;
      }
      return document.documentElement;
    };

    if (document.documentElement.scrollWidth > width)
      problems.add(`a página rola para o lado`);

    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      if (
        el.closest("svg, [aria-hidden=true], [data-sonner-toaster]") ||
        // Com o menu recolhido, só o símbolo do logo aparece.
        el.matches("aside img") ||
        // Os cartões seguintes do carrossel esperam fora da tela.
        el.closest("[aria-roledescription=carousel]") ||
        // O que está desenhado no mapa sai da tela conforme a pessoa o arrasta.
        el.closest(".app-map")
      )
        continue;
      if (!(el as HTMLElement).checkVisibility({ visibilityProperty: true }))
        continue;
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      // Invisível de propósito: só para leitores de tela.
      if (box.width <= 1 || box.height <= 1) continue;

      const clip = clipper(el);
      const clipStyle = getComputedStyle(clip);
      const scrolls = /auto|scroll/.test(clipStyle.overflowX);
      const limit = clip.getBoundingClientRect();
      // Só o que é largo por natureza pode rolar para o lado.
      if (
        /auto|scroll/.test(style.overflowX) &&
        el.scrollWidth > el.clientWidth + 1 &&
        !el.matches("[data-scroll-x], input, textarea")
      )
        problems.add(`rola para o lado: ${describe(el)}`);
      const cutText =
        clipStyle.textOverflow === "ellipsis" ||
        clipStyle.webkitLineClamp !== "none";
      if (
        !scrolls &&
        !cutText &&
        (box.right > Math.min(limit.right, width) + 1 ||
          box.left < Math.max(limit.left, 0) - 1)
      )
        problems.add(`passa da borda: ${describe(el)}`);

      if (el.tagName === "BUTTON" && el.scrollWidth > el.clientWidth + 2)
        problems.add(`texto vaza do botão: ${describe(el)}`);

      const hidesOwnText =
        style.overflowX !== "visible" &&
        !/auto|scroll/.test(style.overflowX) &&
        style.textOverflow !== "ellipsis" &&
        style.webkitLineClamp === "none" &&
        el.scrollWidth > el.clientWidth + 1 &&
        Array.from(el.childNodes).some(
          (node) => node.nodeType === Node.TEXT_NODE && node.nodeValue?.trim()
        );
      if (hidesOwnText && el.tagName !== "INPUT")
        problems.add(`texto cortado: ${describe(el)}`);
    }
    return Array.from(problems);
  });
}

/** Alvos de toque menores que 44 px. Sete dias de 44 px não cabem em 320 px: o calendário fica de fora.
 * Rádios e caixas têm o rótulo como alvo. */
export function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const small = new Set<string>();
    const targets = document.querySelectorAll(
      "button:not([role=radio]):not([role=checkbox]), a[href], [role=button], [aria-haspopup], input:not([type=checkbox]):not([type=radio]):not([type=file])"
    );
    for (const el of Array.from(targets)) {
      if (el.closest("[aria-hidden=true], [data-sonner-toaster], .rdp"))
        continue;
      if (
        !(el as HTMLElement).checkVisibility({
          visibilityProperty: true,
          opacityProperty: true
        })
      )
        continue;
      const { width, height } = el.getBoundingClientRect();
      if (width <= 1 || height >= 43.5) continue;
      const label = el.getAttribute("aria-label") ?? el.textContent?.trim();
      small.add(
        `${Math.round(width)}x${Math.round(
          height
        )} <${el.tagName.toLowerCase()} class="${(
          el.getAttribute("class") ?? ""
        ).slice(0, 60)}"> ${label?.slice(0, 30)}`
      );
    }
    return Array.from(small);
  });
}
