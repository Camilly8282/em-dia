/**
 * Regras de CNPJ (sem dependência de banco ou HTTP).
 *
 * Aceita o formato numérico tradicional e o alfanumérico (Receita Federal, a partir de 07/2026):
 * 12 primeiras posições com 0–9 ou A–Z e 2 dígitos verificadores numéricos.
 * No cálculo do DV, cada caractere vale (código ASCII − 48): '0'..'9' → 0..9, 'A' → 17, 'B' → 18...
 */

const WEIGHTS_1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const WEIGHTS_2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

/** Remove máscara e espaços; letras em maiúsculas. */
export function normalizeCnpj(value: string): string {
  return value.replace(/[.\-/\s]/g, '').toUpperCase();
}

function checkDigit(base: string, weights: number[]): number {
  const sum = [...base].reduce((acc, ch, i) => acc + (ch.charCodeAt(0) - 48) * weights[i], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** Calcula os dois dígitos verificadores para as 12 primeiras posições. */
export function cnpjCheckDigits(first12: string): string {
  const d1 = checkDigit(first12, WEIGHTS_1);
  const d2 = checkDigit(first12 + d1, WEIGHTS_2);
  return `${d1}${d2}`;
}

/** CNPJ completo (14 posições) válido? Aceita com ou sem máscara. */
export function isValidCnpj(value: string): boolean {
  const c = normalizeCnpj(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c)) return false;
  if (/^(\d)\1{13}$/.test(c)) return false; // 00000000000000, 11111111111111...
  return cnpjCheckDigits(c.slice(0, 12)) === c.slice(12);
}

/** Raiz (8 primeiras posições) — identifica a empresa; as filiais compartilham a mesma raiz. */
export function cnpjRoot(value: string): string {
  return normalizeCnpj(value).slice(0, 8);
}

/** Número do estabelecimento (posições 9–12): 0001 costuma ser a matriz. */
export function cnpjOrder(value: string): string {
  return normalizeCnpj(value).slice(8, 12);
}

/** Raiz válida (8 posições, 0–9/A–Z)? */
export function isValidCnpjRoot(value: string): boolean {
  return /^[0-9A-Z]{8}$/.test(normalizeCnpj(value));
}

/** 00.000.000/0000-00 (ou só a raiz 00.000.000). Valores fora do padrão voltam sem máscara. */
export function formatCnpj(value: string): string {
  const c = normalizeCnpj(value);
  if (c.length === 8) return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}`;
  if (c.length !== 14) return c;
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`;
}

/** Monta um CNPJ válido a partir da raiz e do número do estabelecimento (usado na seed fictícia). */
export function buildCnpj(root: string, order: string): string {
  const first12 = normalizeCnpj(root) + order.padStart(4, '0');
  return first12 + cnpjCheckDigits(first12);
}
