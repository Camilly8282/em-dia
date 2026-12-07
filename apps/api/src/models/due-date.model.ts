/**
 * Calcula o vencimento de uma competência segundo a regra do tipo.
 * Se o dia não existir no mês (ex.: 31 em fevereiro), usa o último dia do mês.
 */
export function dueDateFor(
  rule: { dueDay: number | null; dueMonthOffset: number },
  competence: { month: number; year: number },
): string | null {
  if (!rule.dueDay) return null;
  const base = new Date(Date.UTC(competence.year, competence.month - 1 + rule.dueMonthOffset, 1));
  const lastDay = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  base.setUTCDate(Math.min(rule.dueDay, lastDay));
  return base.toISOString().slice(0, 10);
}
