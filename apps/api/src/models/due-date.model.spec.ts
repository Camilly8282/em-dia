import { describe, expect, it } from 'vitest';
import { dueDateFor } from './due-date.model';

describe('dueDateFor', () => {
  it('dia 10 do mês seguinte à competência', () => {
    expect(dueDateFor({ dueDay: 10, dueMonthOffset: 1 }, { month: 11, year: 2026 })).toBe('2026-12-10');
  });
  it('vira o ano quando a competência é dezembro', () => {
    expect(dueDateFor({ dueDay: 20, dueMonthOffset: 1 }, { month: 12, year: 2026 })).toBe('2027-01-20');
  });
  it('usa o último dia quando o mês é mais curto', () => {
    expect(dueDateFor({ dueDay: 31, dueMonthOffset: 1 }, { month: 1, year: 2027 })).toBe('2027-02-28');
  });
  it('vence no próprio mês com deslocamento 0', () => {
    expect(dueDateFor({ dueDay: 5, dueMonthOffset: 0 }, { month: 3, year: 2027 })).toBe('2027-03-05');
  });
  it('sem dia definido o prazo é manual', () => {
    expect(dueDateFor({ dueDay: null, dueMonthOffset: 1 }, { month: 3, year: 2027 })).toBeNull();
  });
});
