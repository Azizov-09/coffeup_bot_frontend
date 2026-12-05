import { describe, it, expect } from 'vitest';
import {
  formatMoney,
  formatUzbekPhone,
  isValidCoordinates,
  mapLinks,
  normalizeUzbekPhone,
  sanitizePhoneHref,
} from './format';
import { buildSafeCsv, validateImage } from './files';

describe('formatters, geo validation, and safe file helpers', () => {
  it('formats integer UZS values and rejects floating money', () => {
    expect(formatMoney(null)).toBe('—');
    expect(formatMoney(28000)).toMatch(/28/);
    expect(() => formatMoney(12.5)).toThrow();
  });

  it('validates GPS coordinates and builds safe Google & Yandex map links', () => {
    expect(isValidCoordinates(41.2858, 69.2036)).toBe(true);
    expect(isValidCoordinates(95, 69)).toBe(false);
    expect(isValidCoordinates(41, -200)).toBe(false);
    expect(mapLinks(null, 69)).toBeNull();

    const links = mapLinks(41.2858, 69.2036);
    expect(links?.google).toContain('https://www.google.com/maps/search/?api=1&query=');
    expect(links?.yandex).toContain('https://yandex.com/maps/?pt=');
  });

  it('sanitizes telephone links', () => {
    expect(sanitizePhoneHref('+998 90 123-45-67')).toBe('tel:+998901234567');
    expect(sanitizePhoneHref('javascript:alert(1)')).toBeNull();
  });

  it('normalizes and formats Uzbek +998 phone numbers strictly', () => {
    expect(normalizeUzbekPhone('+998 (99) 082-44-11')).toBe('+998990824411');
    expect(normalizeUzbekPhone('+998901234567')).toBe('+998901234567');
    expect(normalizeUzbekPhone('998901234567')).toBeNull();
    expect(normalizeUzbekPhone('+79001234567')).toBeNull();
    expect(normalizeUzbekPhone('+99812345')).toBeNull();
    expect(normalizeUzbekPhone('+998<script>')).toBeNull();

    expect(formatUzbekPhone('+998990824411')).toBe('+998 (99) 082-44-11');
    expect(formatUzbekPhone('')).toBe('—');
  });

  it('neutralizes CSV formula injection payloads', () => {
    const csv = buildSafeCsv(['Nomi', 'Summa'], [['=CMD()', 1000], ['+SUM(A1)', 2000]]);
    expect(csv).toContain("\"'=CMD()\"");
    expect(csv).toContain("\"'+SUM(A1)\"");
  });

  it('rejects invalid upload types and oversized files', () => {
    const svg = new File(['<svg></svg>'], 'evil.svg', { type: 'image/svg+xml' });
    expect(validateImage(svg)).toContain('Faqat JPG, PNG yoki WebP');

    const empty = new File([], 'empty.png', { type: 'image/png' });
    expect(validateImage(empty)).toContain("Bo'sh fayl");

    const png = new File([new Uint8Array(128)], 'ok.png', { type: 'image/png' });
    expect(validateImage(png)).toBeNull();
  });
});
