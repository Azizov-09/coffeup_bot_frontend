import { describe, expect, it, vi } from 'vitest';
import { privateReceipt, validateImage } from '../lib/files';
import { formatDate, formatMoney, mapLinks, waitingTime } from '../lib/format';
describe('Media and display safeguards', () => {
  it('rejects uploaded HTML, SVG, empty and oversized images', () => {
    expect(validateImage(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }))).not.toBeNull();
    expect(validateImage(new File(['<html/>'], 'a.html', { type: 'text/html' }))).not.toBeNull();
    expect(validateImage(new File([], 'a.png', { type: 'image/png' }))).not.toBeNull();
    expect(validateImage(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' }))).not.toBeNull();
    expect(validateImage(new File(['test-image-bytes'], 'a.png', { type: 'image/png' }))).toBeNull();
  });
  it('loads receipts with credentials and rejects public URLs and HTML', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('<html/>', { headers: { 'Content-Type': 'text/html' } })); vi.stubGlobal('fetch', fetcher);
    await expect(privateReceipt('https://example.org/receipt')).rejects.toThrow(); expect(fetcher).not.toHaveBeenCalled();
    await expect(privateReceipt('/api/v1/test-receipt')).rejects.toThrow('formati xavfsiz emas');
    expect(fetcher).toHaveBeenCalledWith('/api/v1/test-receipt', expect.objectContaining({ credentials: 'include', redirect: 'error' }));
  });
  it('allows authenticated PDF receipts and rejects forbidden access', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('%PDF-test', { headers: { 'Content-Type': 'application/pdf' } })).mockResolvedValueOnce(new Response('', { status: 403 })));
    expect((await privateReceipt('/api/v1/test-receipt')).type).toBe('application/pdf');
    await expect(privateReceipt('/api/v1/test-receipt')).rejects.toMatchObject({ status: 403 });
  });
  it('keeps zero distinct from missing money and rejects noninteger amounts', () => {
    expect(formatMoney(null)).toBe('—'); expect(formatMoney(0)).not.toBe('—'); expect(formatMoney(12000)).toContain('12'); expect(() => formatMoney(12.5)).toThrow();
  });
  it('uses Tashkent time and rejects invalid or absent coordinates', () => {
    expect(formatDate('2026-12-01T00:00:00Z')).toContain('05:00');
    expect(mapLinks(null, null)).toBeNull(); expect(mapLinks(91, 69)).toBeNull(); expect(mapLinks(41, Infinity)).toBeNull(); expect(mapLinks(0, 0)).not.toBeNull();
    expect(waitingTime('2026-12-01T00:00:00Z', Date.parse('2026-12-01T00:15:00Z'))).toBe('15 daq');
  });
});
