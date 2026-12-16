/**
 * Test-data generators.
 *
 * The backend validates CPF check digits and rejects duplicates, and the web form only
 * accepts letters in names (src/common/validation/name.ts). Hard-coded CPFs / names with
 * digits therefore fail ("CPF inválido") or collide with data left by a previous run.
 */

function cpfCheckDigit(digits: number[]): number {
  const factor = digits.length + 1;
  const sum = digits.reduce((acc, digit, index) => acc + digit * (factor - index), 0);
  return ((sum * 10) % 11) % 10;
}

/** Returns a valid, random CPF. `masked` => 999.999.999-99, otherwise 11 digits. */
export function generateCpf(masked = true): string {
  let base: number[];
  do {
    base = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  } while (base.every((digit) => digit === base[0])); // 111.111.111-11 etc. are rejected

  const d1 = cpfCheckDigit(base);
  const d2 = cpfCheckDigit([...base, d1]);
  const all = [...base, d1, d2].join('');

  return masked
    ? `${all.slice(0, 3)}.${all.slice(3, 6)}.${all.slice(6, 9)}-${all.slice(9)}`
    : all;
}

/** A unique, letters-only suffix (digits are not allowed in person names). */
export function uniqueLetters(length = 8): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz';
  return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

/** e.g. uniqueName('Colaborador Delete Teste') => "Colaborador Delete Teste qwhzmpka" */
export function uniqueName(prefix: string): string {
  return `${prefix} ${uniqueLetters()}`;
}

/** A random plate in the ABC-1234 shape accepted by the vehicle form mask. */
export function generatePlate(): string {
  const letters = Array.from({ length: 3 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join('');
  const numbers = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `${letters}-${numbers}`;
}
