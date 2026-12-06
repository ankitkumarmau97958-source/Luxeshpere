import { describe, it, expect } from 'vitest';
import { formatPrice, formatDate } from '../utils/format';

describe('formatting', () => {
  it('formats rupees with Indian digit grouping and no decimals', () => {
    expect(formatPrice(123456)).toBe('₹1,23,456');
    expect(formatPrice(0)).toBe('₹0');
    expect(formatPrice(undefined)).toBe('₹0');
  });
  it('formats dates readably', () => {
    expect(formatDate('2026-03-05T10:00:00Z')).toMatch(/5 Mar 2026/);
  });
});
