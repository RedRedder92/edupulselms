export function uid(_prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const DAY_NAMES = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export function normalizeGoogleEmbedUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  // Google Slides: convert /edit or /view to /embed
  if (trimmed.includes('docs.google.com/presentation') && !trimmed.includes('/embed')) {
    return trimmed.replace(/\/(edit|view|preview).*$/, '/embed?start=false&loop=false&delayms=3000');
  }
  // Google Docs: convert /edit to /preview
  if (trimmed.includes('docs.google.com/document') && !trimmed.includes('/preview')) {
    return trimmed.replace(/\/(edit|view).*$/, '/preview');
  }
  // Google Drive file: convert /view to /preview
  if (trimmed.includes('drive.google.com/file') && trimmed.includes('/view')) {
    return trimmed.replace(/\/view.*$/, '/preview');
  }
  return trimmed;
}
