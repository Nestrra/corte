import { describe, expect, it } from 'vitest';
import {
  TAG_NAME_MAX_LENGTH,
  balanceOf,
  formatSignedCop,
  groupMovementsByDay,
  monthTotalsOf,
  movementMonthBounds,
  normalizeTagName,
  signedAmount,
  tagNameKey,
  validateMovementDate,
  validateTagName,
  type MovementSums,
} from './movements';

/** The November data of the spec (User Story 2): opening balance, salary, petrol and groceries. */
const NOVEMBER: MovementSums[] = [
  { type: 'income', isAdjustment: true, amount: 2_000_000 },
  { type: 'income', isAdjustment: false, amount: 3_500_000 },
  { type: 'expense', isAdjustment: false, amount: 80_000 + 250_000 },
];

describe('balanceOf', () => {
  it('is income minus expenses, adjustments included (spec SC-002: $5.170.000)', () => {
    expect(balanceOf(NOVEMBER)).toBe(5_170_000);
  });

  it('subtracts an expense adjustment', () => {
    expect(balanceOf([...NOVEMBER, { type: 'expense', isAdjustment: true, amount: 50_000 }])).toBe(
      5_120_000,
    );
  });

  it('can be negative', () => {
    expect(balanceOf([{ type: 'expense', isAdjustment: false, amount: 45_000 }])).toBe(-45_000);
  });

  it('is 0 without movements and adds repeated rows of the same kind', () => {
    expect(balanceOf([])).toBe(0);
    expect(
      balanceOf([
        { type: 'income', isAdjustment: false, amount: 10 },
        { type: 'income', isAdjustment: false, amount: 5 },
      ]),
    ).toBe(15);
  });
});

describe('monthTotalsOf', () => {
  it('leaves adjustments out (spec SC-002: +3.500.000 / 330.000 / +3.170.000)', () => {
    expect(monthTotalsOf(NOVEMBER)).toEqual({
      income: 3_500_000,
      expense: 330_000,
      difference: 3_170_000,
    });
  });

  it('gives a negative difference when expenses exceed income', () => {
    expect(
      monthTotalsOf([
        { type: 'income', isAdjustment: false, amount: 100_000 },
        { type: 'expense', isAdjustment: false, amount: 220_000 },
      ]),
    ).toEqual({ income: 100_000, expense: 220_000, difference: -120_000 });
  });

  it('is all zero for a month with only adjustments or nothing', () => {
    const zero = { income: 0, expense: 0, difference: 0 };
    expect(monthTotalsOf([])).toEqual(zero);
    expect(monthTotalsOf([{ type: 'expense', isAdjustment: true, amount: 9 }])).toEqual(zero);
  });
});

describe('signedAmount and formatSignedCop', () => {
  it('signs by type', () => {
    expect(signedAmount('income', 3_500_000)).toBe(3_500_000);
    expect(signedAmount('expense', 250_000)).toBe(-250_000);
  });

  it('writes the sign next to the amount, with U+2212 for minus and no sign for zero', () => {
    expect(formatSignedCop(3_500_000)).toBe('+$3.500.000');
    expect(formatSignedCop(-250_000)).toBe('−$250.000');
    expect(formatSignedCop(0)).toBe('$0');
  });

  it('rejects non-integers', () => {
    expect(() => formatSignedCop(1.5)).toThrow(RangeError);
  });
});

describe('groupMovementsByDay', () => {
  const at = (id: string, date: string, createdAt: string) => ({ id, date, createdAt });

  it('groups by day, newest first, with "Hoy" and "Ayer" labels', () => {
    const groups = groupMovementsByDay(
      [
        at('salary', '2026-11-25', '2026-11-25T12:00:00Z'),
        at('opening', '2026-11-01', '2026-11-01T12:00:00Z'),
        at('groceries', '2026-11-29', '2026-11-29T12:00:00Z'),
        at('coffee', '2026-11-28', '2026-11-28T12:00:00Z'),
        at('petrol', '2026-11-27', '2026-11-27T12:00:00Z'),
      ],
      '2026-11-29',
    );
    expect(groups.map((group) => [group.date, group.label])).toEqual([
      ['2026-11-29', 'Hoy · 29 nov'],
      ['2026-11-28', 'Ayer · 28 nov'],
      ['2026-11-27', '27 nov'],
      ['2026-11-25', '25 nov'],
      ['2026-11-01', '1 nov'],
    ]);
  });

  it('puts the last registered first within a day', () => {
    const [group] = groupMovementsByDay(
      [
        at('first', '2026-11-29', '2026-11-29T08:00:00Z'),
        at('second', '2026-11-29', '2026-11-29T09:00:00Z'),
      ],
      '2026-11-29',
    );
    expect(group?.items.map((item) => item.id)).toEqual(['second', 'first']);
  });

  it('computes "Ayer" across months and years', () => {
    expect(groupMovementsByDay([at('a', '2026-11-30', 'x')], '2026-12-01')[0]?.label).toBe(
      'Ayer · 30 nov',
    );
    expect(groupMovementsByDay([at('a', '2025-12-31', 'x')], '2026-01-01')[0]?.label).toBe(
      'Ayer · 31 dic',
    );
  });

  it('returns no groups for no movements', () => {
    expect(groupMovementsByDay([], '2026-11-29')).toEqual([]);
  });
});

describe('tag names', () => {
  it('builds the uniqueness key without case, accents or extra spaces (research.md R4)', () => {
    expect(tagNameKey('  Mascótas ')).toBe('mascotas');
    expect(tagNameKey('Comida   rápida')).toBe('comida rapida');
    expect(tagNameKey('AJUSTE')).toBe(tagNameKey('ajuste'));
  });

  it('normalizes the stored name: trimmed and single spaces, case kept', () => {
    expect(normalizeTagName('  Comida   Rápida ')).toBe('Comida Rápida');
  });

  it('accepts 1 to 20 characters after normalizing', () => {
    expect(validateTagName('Mascotas')).toBeNull();
    expect(validateTagName('   ')).toBe('REQUIRED');
    expect(validateTagName('a'.repeat(TAG_NAME_MAX_LENGTH))).toBeNull();
    expect(validateTagName('a'.repeat(TAG_NAME_MAX_LENGTH + 1))).toBe('TOO_LONG');
  });
});

describe('movementMonthBounds', () => {
  it('goes from the month of the oldest movement to the current month', () => {
    expect(movementMonthBounds('2025-10-14', '2026-11-29')).toEqual({
      minMonth: '2025-10',
      maxMonth: '2026-11',
    });
  });

  it('is only the current month without movements', () => {
    expect(movementMonthBounds(null, '2026-11-29')).toEqual({
      minMonth: '2026-11',
      maxMonth: '2026-11',
    });
  });
});

describe('validateMovementDate', () => {
  it('accepts today and past dates', () => {
    expect(validateMovementDate('2026-11-29', '2026-11-29')).toBeNull();
    expect(validateMovementDate('2020-02-29', '2026-11-29')).toBeNull();
  });

  it('rejects future and invalid dates', () => {
    expect(validateMovementDate('2026-11-30', '2026-11-29')).toBe('FUTURE');
    expect(validateMovementDate('2026-02-30', '2026-11-29')).toBe('INVALID');
  });
});
