import { describe, it, expect } from 'vitest';
import { formatMoney } from '../src/lib/api';

describe('Assessment 01 & 12 — Frontend Formatting & Validation', () => {
  it('formats minor-unit USD amounts accurately', () => {
    expect(formatMoney(15000, 'USD')).toBe('$150.00');
    expect(formatMoney(2550, 'USD')).toBe('$25.50');
  });
});
