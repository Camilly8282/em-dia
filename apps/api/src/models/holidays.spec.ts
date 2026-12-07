import { describe, expect, it } from 'vitest';
import { easter, holidaysOf, monthDays } from './holidays';

describe('feriados de Manaus/AM', () => {
  it('calcula a Páscoa', () => {
    expect(easter(2026)).toBe('2026-04-05');
    expect(easter(2027)).toBe('2027-03-28');
  });

  it('inclui móveis, estadual e municipais', () => {
    const h = new Map(holidaysOf(2026).map((x) => [x.date, x]));
    expect(h.get('2026-04-03')?.name).toBe('Sexta-feira Santa');
    expect(h.get('2026-02-16')?.kind).toBe('optional'); // Carnaval
    expect(h.get('2026-09-05')?.name).toContain('Amazonas');
    expect(h.get('2026-10-24')?.name).toBe('Aniversário de Manaus');
    expect(h.get('2026-12-08')?.name).toBe('Nossa Senhora da Conceição');
  });

  it('monta os dias do mês com fim de semana e feriado', () => {
    const dec = monthDays(2026, 12);
    expect(dec).toHaveLength(31);
    expect(dec[3]).toMatchObject({ date: '2026-12-04', weekday: 5, weekend: false }); // sexta
    expect(dec[4].weekend).toBe(true); // sábado 05/12
    expect(dec[7].holiday?.name).toBe('Nossa Senhora da Conceição');
    expect(monthDays(2028, 2)).toHaveLength(29);
  });
});
