import { ApiError, validateApiPath } from './http';

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const receiptTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export function validateImage(file: File, maxBytes = 5 * 1024 * 1024): string | null {
  if (!imageTypes.has(file.type)) {
    return 'Faqat JPG, PNG yoki WebP rasm tanlang.';
  }
  if (file.size === 0) {
    return "Bo'sh fayl yuklab bo'lmaydi.";
  }
  if (file.size > maxBytes) {
    return `Rasm hajmi ${Math.round(maxBytes / (1024 * 1024))} MB dan oshmasligi kerak.`;
  }
  return null;
}

export async function privateReceipt(path: string, signal?: AbortSignal): Promise<Blob> {
  validateApiPath(path);
  const response = await fetch(path, {
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) {
    throw new ApiError(response.status, "Chekni ochib bo'lmadi. Ruxsat va sessiyani tekshiring.");
  }
  const type = response.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!receiptTypes.has(type)) {
    throw new ApiError(0, 'Chek formati xavfsiz emas.');
  }
  const blob = await response.blob();
  if (blob.size > 15 * 1024 * 1024 || blob.size === 0) {
    throw new ApiError(0, 'Chek hajmi ruxsat etilgan chegaradan tashqarida.');
  }
  return blob;
}

function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const value = raw === null || raw === undefined ? '' : String(raw);
  // Neutralize CSV formula injection in spreadsheet applications.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildSafeCsv(headers: readonly string[], rows: readonly (readonly (string | number | boolean | null | undefined)[])[]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map(row => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCsv(filename: string, headers: readonly string[], rows: readonly (readonly (string | number | boolean | null | undefined)[])[]) {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_') || 'hisobot.csv';
  const blob = new Blob([buildSafeCsv(headers, rows)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName.endsWith('.csv') ? safeName : `${safeName}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
