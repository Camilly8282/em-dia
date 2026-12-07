/**
 * Feriados que valem para o escritório em Manaus/AM (nacionais, estadual e municipais) e
 * pontos facultativos usuais. Usado no calendário do painel ("sem expediente").
 * Testado em holidays.spec.ts.
 */

export interface Holiday {
  date: string; // AAAA-MM-DD
  name: string;
  /** feriado = sem expediente; ponto facultativo = em geral sem expediente, mas vale confirmar. */
  kind: 'holiday' | 'optional';
}

const pad = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return key(year, month, day);
}

function shift(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function holidaysOf(year: number): Holiday[] {
  const e = easter(year);
  const list: Holiday[] = [
    { date: key(year, 1, 1), name: 'Confraternização Universal', kind: 'holiday' },
    { date: shift(e, -48), name: 'Carnaval', kind: 'optional' },
    { date: shift(e, -47), name: 'Carnaval', kind: 'optional' },
    { date: shift(e, -2), name: 'Sexta-feira Santa', kind: 'holiday' },
    { date: key(year, 4, 21), name: 'Tiradentes', kind: 'holiday' },
    { date: key(year, 5, 1), name: 'Dia do Trabalho', kind: 'holiday' },
    { date: shift(e, 60), name: 'Corpus Christi', kind: 'optional' },
    { date: key(year, 9, 5), name: 'Elevação do Amazonas à categoria de província', kind: 'holiday' },
    { date: key(year, 9, 7), name: 'Independência do Brasil', kind: 'holiday' },
    { date: key(year, 10, 12), name: 'Nossa Senhora Aparecida', kind: 'holiday' },
    { date: key(year, 10, 24), name: 'Aniversário de Manaus', kind: 'holiday' },
    { date: key(year, 11, 2), name: 'Finados', kind: 'holiday' },
    { date: key(year, 11, 15), name: 'Proclamação da República', kind: 'holiday' },
    { date: key(year, 11, 20), name: 'Dia Nacional de Zumbi e da Consciência Negra', kind: 'holiday' },
    { date: key(year, 12, 8), name: 'Nossa Senhora da Conceição', kind: 'holiday' },
    { date: key(year, 12, 25), name: 'Natal', kind: 'holiday' },
  ];
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

/** Dias do mês com dia da semana, fim de semana e feriado. */
export function monthDays(year: number, month: number) {
  const holidays = new Map(holidaysOf(year).map((h) => [h.date, h]));
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: last }, (_, i) => {
    const date = key(year, month, i + 1);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = domingo
    return { date, weekday, weekend: weekday === 0 || weekday === 6, holiday: holidays.get(date) ?? null };
  });
}
