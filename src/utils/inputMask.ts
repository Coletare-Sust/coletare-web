/** Cada símbolo da máscara aceita um caractere; o resto é pontuação fixa. */
const SLOTS: Record<string, RegExp> = {
  "9": /[0-9]/,
  "*": /[A-Za-z0-9]/
};

const slotsOf = (mask: string) =>
  mask.split("").flatMap((symbol) => SLOTS[symbol] ?? []);

/** Só os caracteres digitados, sem a pontuação e sem o que a máscara não aceita. */
function typedCharacters(value: string, mask: string) {
  const slots = slotsOf(mask);
  const typed: string[] = [];
  for (const character of value) {
    const slot = slots[Math.min(typed.length, slots.length - 1)];
    if (slot.test(character)) typed.push(character);
  }
  return typed;
}

/** A pontuação que vem logo depois do último caractere já aparece: "529" vira "529.". */
function fillMask(typed: string[], mask: string) {
  let masked = "";
  let used = 0;
  for (const symbol of mask) {
    if (used === typed.length && (used === 0 || SLOTS[symbol])) break;
    masked += SLOTS[symbol] ? typed[used++] : symbol;
  }
  return masked;
}

export const applyMask = (value: string, mask: string) =>
  fillMask(typedCharacters(value, mask), mask);

interface MaskedEdit {
  value: string;
  cursor: number;
  previousValue: string;
  /** `inputType` do evento do navegador. */
  inputType?: string;
}

/** Valor e cursor depois de uma edição em qualquer ponto do campo. */
export function maskEdit(
  { value, cursor, previousValue, inputType }: MaskedEdit,
  mask: string
) {
  const typed = typedCharacters(value, mask);
  let beforeCursor = typedCharacters(value.slice(0, cursor), mask).length;

  const erasedOnlyPunctuation =
    value.length < previousValue.length &&
    typed.length === typedCharacters(previousValue, mask).length;
  if (erasedOnlyPunctuation && inputType === "deleteContentForward") {
    typed.splice(beforeCursor, 1);
  } else if (erasedOnlyPunctuation && beforeCursor > 0) {
    beforeCursor -= 1;
    typed.splice(beforeCursor, 1);
  }

  // Com o campo cheio, o que é digitado no meio substitui os caracteres seguintes.
  const excess = typed.length - slotsOf(mask).length;
  if (excess > 0) typed.splice(beforeCursor, excess);

  return {
    value: fillMask(typed, mask),
    cursor: fillMask(typed.slice(0, beforeCursor), mask).length
  };
}
