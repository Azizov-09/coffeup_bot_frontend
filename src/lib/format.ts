const currency = new Intl.NumberFormat('uz-UZ', {
  style: 'currency',
  currency: 'UZS',
  maximumFractionDigits: 0,
});

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tashkent',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const shortDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tashkent',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  if (!Number.isSafeInteger(value)) {
    throw new Error("Pul qiymati butun son bo'lishi kerak.");
  }
  return currency.format(value);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sana mavjud emas';
  const parts = Object.fromEntries(dateTime.formatToParts(date).map(p => [p.type, p.value]));
  return `${parts.day}.${parts.month}.${parts.year} ${parts.hour}:${parts.minute}`;
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sana mavjud emas';
  const parts = Object.fromEntries(shortDate.formatToParts(date).map(p => [p.type, p.value]));
  return `${parts.day}.${parts.month}.${parts.year}`;
}

export function isValidCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): boolean {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

export function mapLinks(latitude: number | null | undefined, longitude: number | null | undefined) {
  if (!isValidCoordinates(latitude, longitude)) return null;
  const lat = latitude as number;
  const lng = longitude as number;
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`,
    yandex: `https://yandex.com/maps/?pt=${encodeURIComponent(`${lng},${lat}`)}&z=17&l=map`,
  };
}

export function sanitizePhoneHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  return /^\+?\d{7,15}$/.test(cleaned) ? `tel:${cleaned}` : null;
}

export function normalizeUzbekPhone(value: string | null | undefined): string | null {
  if (!value) return null;
  const compact = value.trim().replace(/[ ()-]/g, '');
  return /^\+998\d{9}$/.test(compact) ? compact : null;
}

export function formatUzbekPhone(value: string | null | undefined): string {
  if (!value || !value.trim()) return '—';
  const normalized = normalizeUzbekPhone(value);
  if (!normalized) return value.trim();
  return `+998 (${normalized.slice(4, 6)}) ${normalized.slice(6, 9)}-${normalized.slice(9, 11)}-${normalized.slice(11, 13)}`;
}

export function waitingTime(createdAt: string, now: number): string {
  const created = Date.parse(createdAt);
  if (!Number.isFinite(created)) return '—';
  const minutes = Math.max(0, Math.floor((now - created) / 60000));
  return minutes < 60
    ? `${minutes} daq`
    : `${Math.floor(minutes / 60)} soat ${minutes % 60} daq`;
}
