import { inventoryFixture } from '../../test/inventoryFixture';
import { describe, expect, it } from 'vitest';
import { consume, isStore, totals } from './data';
describe('Filament inventory', () => {
  it('subtracts usage without modifying the original spool', () => {
    const spool = inventoryFixture.spools[0];
    expect(consume(spool, 20.25).remaining).toBe(799.75);
    expect(spool.remaining).toBe(820);
  });
  it('rejects invalid usage and permits using all remaining filament', () => {
    for (const grams of [0, -1, NaN, Infinity, 821])
      expect(() => consume(inventoryFixture.spools[0], grams)).toThrow();
    expect(consume(inventoryFixture.spools[0], 820).remaining).toBe(0);
  });
  it('calculates remaining mass, low stock and proportional value', () => {
    expect(
      totals([{ ...inventoryFixture.spools[0], weight: 1000, remaining: 200, price: 100000 }]),
    ).toEqual({
      count: 1,
      remaining: 200,
      low: 1,
      value: 20000,
    });
    expect(totals([])).toEqual({ count: 0, remaining: 0, low: 0, value: 0 });
  });
  it('validates backups and rejects unsafe mass/color data', () => {
    expect(isStore(inventoryFixture)).toBe(true);
    expect(
      isStore({
        ...inventoryFixture,
        spools: [{ ...inventoryFixture.spools[0], remaining: 1001 }],
      }),
    ).toBe(false);
    expect(
      isStore({
        ...inventoryFixture,
        spools: [{ ...inventoryFixture.spools[0], color: 'invalid' }],
      }),
    ).toBe(false);
    expect(isStore({ version: 1 })).toBe(false);
  });
});
