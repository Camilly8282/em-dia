/**
 * CNPJ na tela: máscara e validação imediata para ajudar quem digita.
 * Espelha apps/api/src/models/cnpj.ts — quem decide de verdade é a API.
 * Aceita o formato numérico e o alfanumérico (Receita Federal, a partir de 07/2026).
 */

const W1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const W2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

export const normalizeCnpj = (v: string) => v.replace(/[^0-9A-Za-z]/g, '').toUpperCase();

function dv(base: string, w: number[]) {
  const sum = [...base].reduce((a, ch, i) => a + (ch.charCodeAt(0) - 48) * w[i], 0);
  const r = sum % 11;
  return r < 2 ? 0 : 11 - r;
}

export function isValidCnpj(value: string) {
  const c = normalizeCnpj(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  const d1 = dv(c.slice(0, 12), W1);
  const d2 = dv(c.slice(0, 12) + d1, W2);
  return c.slice(12) === `${d1}${d2}`;
}

/** Máscara progressiva enquanto digita: 00.000.000/0000-00 (até 14 posições). */
export function maskCnpj(value: string) {
  const c = normalizeCnpj(value).slice(0, 14);
  let out = '';
  for (let i = 0; i < c.length; i++) {
    if (i === 2 || i === 5) out += '.';
    if (i === 8) out += '/';
    if (i === 12) out += '-';
    out += c[i];
  }
  return out;
}

/** Máscara da raiz: 00.000.000 (8 posições) — ou CNPJ completo, se digitarem 14. */
export function maskCnpjRoot(value: string) {
  const c = normalizeCnpj(value);
  return c.length > 8 ? maskCnpj(c) : maskCnpj(c).slice(0, 10);
}

/** Exibição: com máscara; nulo vira null para a tela mostrar "CNPJ a cadastrar". */
export function formatCnpj(value: string | null | undefined) {
  if (!value) return null;
  return normalizeCnpj(value).length === 8 ? maskCnpjRoot(value) : maskCnpj(value);
}
