// Shared export helpers for the file tables: CSV (opens cleanly in Excel) and PDF (built by the server).
import { API_BASE_URL, authFetch } from './api';

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

const csvCell = (value) => {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** columns: [{ label }], rows: [[...]] — values are written exactly as given. */
export const downloadCsv = ({ fileName, columns, rows }) => {
  const lines = [columns.map((c) => csvCell(c.label ?? c)).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
  // The BOM tells Excel the file is UTF-8, so names with accents show correctly.
  saveBlob(new Blob(['﻿', lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), fileName);
};

/** Ask the server to draw the table as a PDF (same look as the Reports PDF) and download it. */
export const downloadPdf = async ({ title, description, subtitle, totals, columns, rows }) => {
  const response = await authFetch(`${API_BASE_URL}/reports/table-pdf`, {
    method: 'POST',
    body: JSON.stringify({ title, description, subtitle, totals, columns, rows }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.errorMessage || `HTTP ${response.status}`);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const name = /filename="?([^"]+)"?/.exec(disposition)?.[1] || `${title.toLowerCase().replace(/\s+/g, '-')}.pdf`;
  saveBlob(blob, name);
  return name;
};

/** "USD 1,234.00 (3 files)" style totals per currency, for the PDF header. */
export const currencyTotals = (rows, currencyOf, amountOf) => {
  const map = new Map();
  for (const r of rows) {
    const cur = String(currencyOf(r) || '').trim();
    if (!cur || /^(n\/a|not specified|—|-)$/i.test(cur)) continue;
    const n = Number(String(amountOf(r) ?? '').replace(/,/g, ''));
    const entry = map.get(cur) || { total: 0, count: 0 };
    entry.total += Number.isFinite(n) ? n : 0;
    entry.count += 1;
    map.set(cur, entry);
  }
  return [...map.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .map(([cur, e]) => `${cur} ${e.total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${e.count} ${e.count === 1 ? 'file' : 'files'})`);
};
