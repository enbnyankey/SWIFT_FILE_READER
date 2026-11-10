"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast as notify } from "react-toastify";
import { AlertCircle, FileSpreadsheet, FileText, Printer, RefreshCw, Search } from "lucide-react";
import { API_BASE_URL, authFetch } from "../../lib/api";
import { ReportDocumentSkeleton } from "../components/Skeletons";
import { useDashboardDate } from "../components/DashboardDateContext";
import { parseRangeValue, toRangeValue } from "../components/DateRangePicker";
import { Button, CARD, EmptyState, Page, Pagination, SelectInput, StatusPill, TABLE, Tag } from "../components/ui";

const PAGE_SIZE = 25;
const MAX_DAYS = 366;
const NO_CURRENCY = "Not specified";

const TITLES = {
  all: "Outgoing Payments (MX & MT) Summary",
  mx: "Outgoing MX Payments Summary",
  mt: "Outgoing MT Payments Summary",
};
const SOURCES = { all: "TB_MX_DETAILS + TB_MT_DETAILS", mx: "TB_MX_DETAILS", mt: "TB_MT_DETAILS" };

const isoDay = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const shiftDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDay(d);
};
const clampDays = (value) => Math.min(MAX_DAYS, Math.max(1, Number.parseInt(value, 10) || 1));

const money = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = (n) => Number(n || 0).toLocaleString();
const longDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });

/** Turn the filter form into the from/to range the API expects. */
function toRange(f) {
  const today = isoDay(new Date());
  if (f.mode === "date") return [f.date || today, f.date || today];
  if (f.mode === "range") return [f.from <= f.to ? f.from : f.to, f.from <= f.to ? f.to : f.from];
  return [shiftDays(-(clampDays(f.days) - 1)), today];
}

/** Turn the shared top-bar range into this page's Filter / Days / Value date fields. */
function periodFromRange(value) {
  const today = isoDay(new Date());
  const { from, to } = parseRangeValue(value || today);
  const base = { mode: "days", days: 30, date: to, from, to };
  if (from === to) return { ...base, mode: "date", date: from };
  if (to === today) {
    const days = Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000) + 1;
    return { ...base, mode: "days", days };
  }
  return { ...base, mode: "range" };
}

const LABEL = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500";
const FIELD =
  "flex h-10 items-center rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition hover:border-slate-300 focus:border-[#000083] focus:ring-4 focus:ring-[#000083]/10";

function Seal({ date }) {
  return (
    <svg viewBox="0 0 120 120" className="h-[86px] w-[86px] shrink-0 text-[#4338ca]" aria-hidden="true">
      <defs>
        <path id="seal-ring" d="M60,60 m-41,0 a41,41 0 1,1 82,0 a41,41 0 1,1 -82,0" />
      </defs>
      <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
      <circle cx="60" cy="60" r="31" fill="#eef2ff" stroke="currentColor" strokeWidth="1.5" />
      <text fill="currentColor" fontSize="9.5" fontWeight="700" letterSpacing="2.2">
        <textPath href="#seal-ring">MX FILE MONITOR • SETTLEMENT •</textPath>
      </text>
      <text x="60" y="58" textAnchor="middle" fill="currentColor" fontSize="13" fontWeight="800">MX·MT</text>
      <text x="60" y="72" textAnchor="middle" fill="currentColor" fontSize="7.5" fontWeight="600">{date}</text>
    </svg>
  );
}

function TransactionsTable({ rows }) {
  return (
    <table className={TABLE.table}>
      <thead>
        <tr className={TABLE.headRow}>
          <th className={TABLE.th}>Date / time</th>
          <th className={TABLE.th}>System</th>
          <th className={TABLE.th}>Type</th>
          <th className={TABLE.th}>File name</th>
          <th className={TABLE.th}>Reference</th>
          <th className={TABLE.th}>Sender</th>
          <th className={TABLE.th}>Receiver</th>
          <th className={`${TABLE.th} text-right`}>Amount</th>
          <th className={TABLE.th}>Ccy</th>
          <th className={TABLE.th}>Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={`${row.system}-${row.id}-${index}`} className={TABLE.row}>
            <td className={`${TABLE.td} whitespace-nowrap text-slate-500`}>{new Date(row.createdAt).toLocaleString()}</td>
            <td className={TABLE.td}><Tag tone={row.system === "MX" ? "info" : "violet"}>{row.system}</Tag></td>
            <td className={`${TABLE.td} whitespace-nowrap`}>{row.messageType}</td>
            <td className={`${TABLE.td} max-w-[240px]`}><p className="truncate font-medium text-slate-900" title={row.fileName}>{row.fileName}</p></td>
            <td className={`${TABLE.td} font-[ui-monospace,Consolas,monospace] text-xs text-slate-500`}>{row.reference}</td>
            <td className={`${TABLE.td} max-w-[180px]`}><p className="truncate" title={row.senderName}>{row.senderName}</p></td>
            <td className={`${TABLE.td} max-w-[180px]`}><p className="truncate" title={row.receiverName}>{row.receiverName}</p></td>
            <td className={`${TABLE.td} text-right font-semibold tabular-nums text-slate-900`}>{money(row.amount)}</td>
            <td className={TABLE.td}>{row.currency === NO_CURRENCY ? <span className="text-slate-400">—</span> : <Tag>{row.currency}</Tag>}</td>
            <td className={TABLE.td}><StatusPill status={row.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Coloured export icons: green spreadsheet (Excel / CSV) and red document (PDF).
const ExcelIcon = (props) => <FileSpreadsheet {...props} color="#16a34a" />;
const PdfIcon = (props) => <FileText {...props} color="#dc2626" />;

export default function ReportsPage() {
  // The period follows the date range in the top bar (shared by every page), and changing it here updates the top bar.
  const { dateRange, setDateRange } = useDashboardDate();
  const [filters, setFilters] = useState(() => ({ system: "all", status: "all", ...periodFromRange(dateRange) }));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const [from, to] = toRange(filters);

  // top bar -> this page
  useEffect(() => {
    if (!dateRange) return;
    const g = parseRangeValue(dateRange);
    if (g.from === from && g.to === to) return;
    setFilters((current) => ({ ...current, ...periodFromRange(dateRange) }));
  }, [dateRange]); // eslint-disable-line react-hooks/exhaustive-deps
  // this page -> top bar
  useEffect(() => {
    if (!from || !to) return;
    const value = toRangeValue({ from, to });
    if (value !== dateRange) setDateRange(value);
  }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  const query = useMemo(
    () => new URLSearchParams({ system: filters.system, status: filters.status, from, to }).toString(),
    [filters.system, filters.status, from, to],
  );

  const generate = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authFetch(`${API_BASE_URL}/reports/data?${query}`);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.errorMessage || response.statusText);
      if (!body.data?.meta || !body.data?.summary) throw new Error("The server sent an unexpected reply. Is it updated and restarted?");
      setReport(body.data);
      setPage(1);
    } catch (err) {
      setError(err.message || "Couldn't build the report");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [query]);

  // Filters apply straight away: rebuild the report shortly after any change.
  useEffect(() => {
    const id = setTimeout(() => generate(), 300);
    return () => clearTimeout(id);
  }, [generate]);

  const exportReport = async (format) => {
    setExporting(format);
    try {
      const response = await authFetch(`${API_BASE_URL}/reports/export?format=${format}&${query}`);
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.errorMessage || response.statusText);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") || "";
      const name = /filename="?([^"]+)"?/.exec(disposition)?.[1] || `outgoing-payments-report.${format}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      notify.success(`${format === "pdf" ? "PDF" : "Excel"} report downloaded: ${name}`);
    } catch (err) {
      notify.error(`Couldn't export the ${format === "pdf" ? "PDF" : "Excel"} report: ${err.message}`, { autoClose: 9000 });
    } finally {
      setExporting(null);
    }
  };

  const update = (patch) => setFilters((current) => ({ ...current, ...patch }));

  const rows = report?.rows || [];
  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.fileName, row.reference, row.senderName, row.receiverName, row.currency, row.messageType, String(row.amount)]
        .some((value) => String(value || "").toLowerCase().includes(term)),
    );
  }, [rows, search]);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const pageRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const summary = report?.summary;
  const meta = report?.meta;

  const totals = useMemo(() => {
    const list = summary?.byCurrency || [];
    const sum = (key) => list.reduce((acc, c) => acc + Number(c[key] || 0), 0);
    return { count: sum("count"), mx: sum("mx"), mt: sum("mt"), printed: sum("printed"), pending: sum("pending") };
  }, [summary]);
  const realCurrencies = (summary?.byCurrency || []).filter((c) => c.currency !== NO_CURRENCY);
  const busy = !report || loading || exporting !== null;
  const sessionLabel = from === to ? longDay(from) : `${longDay(from)} – ${longDay(to)}`;

  return (
    <Page>
      <div className="report-print-area space-y-5">
        {/* ─────────── Title card ─────────── */}
        <section className={`dash-rise ${CARD} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4338ca]">Settlement report</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[26px]">{TITLES[filters.system]}</h1>
              <p className="mt-1 text-sm text-slate-500">
                Grouped by currency · source: <span className="font-medium text-slate-600">{SOURCES[filters.system]}</span>
                {filters.status !== "all" ? <> · {filters.status === "printed" ? "Printed only" : "Pending only"}</> : null}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <Seal date={isoDay(new Date())} />
              <div className="no-print flex flex-col gap-2 sm:flex-row">
                <Button icon={ExcelIcon} onClick={() => exportReport("xlsx")} disabled={busy}>
                  {exporting === "xlsx" ? "Preparing…" : "Download Excel"}
                </Button>
                <Button icon={PdfIcon} onClick={() => exportReport("pdf")} disabled={busy}>
                  {exporting === "pdf" ? "Preparing…" : "Download PDF"}
                </Button>
                <Button variant="primary" icon={Printer} onClick={() => window.print()} disabled={!report || loading}>
                  Print
                </Button>
              </div>
            </div>
          </div>

          {/* Filters — one row, applied automatically */}
          <div className="no-print mt-6 flex flex-wrap items-end gap-4 border-t border-slate-100 pt-5">
            <div className="w-40">
              <span className={LABEL}>System</span>
              <SelectInput value={filters.system} onChange={(e) => update({ system: e.target.value })} aria-label="System">
                <option value="all">MX &amp; MT</option>
                <option value="mx">MX only</option>
                <option value="mt">MT only</option>
              </SelectInput>
            </div>
            <div className="w-40">
              <span className={LABEL}>Status</span>
              <SelectInput value={filters.status} onChange={(e) => update({ status: e.target.value })} aria-label="Status">
                <option value="all">All statuses</option>
                <option value="printed">Printed</option>
                <option value="pending">Pending</option>
              </SelectInput>
            </div>
            <div className="w-44">
              <span className={LABEL}>Filter</span>
              <SelectInput value={filters.mode} onChange={(e) => update({ mode: e.target.value })} aria-label="Filter">
                <option value="days">Last N days</option>
                <option value="date">Value date</option>
                <option value="range">Date range</option>
              </SelectInput>
            </div>

            {filters.mode === "days" ? (
              <label className="w-24">
                <span className={LABEL}>Days</span>
                <input
                  type="number"
                  min={1}
                  max={MAX_DAYS}
                  value={filters.days}
                  onChange={(e) => update({ days: e.target.value })}
                  onBlur={() => update({ days: clampDays(filters.days) })}
                  className={`${FIELD} w-full tabular-nums`}
                />
              </label>
            ) : null}

            {filters.mode === "date" ? (
              <label>
                <span className={LABEL}>Value date</span>
                <input type="date" value={filters.date} max={isoDay(new Date())} onChange={(e) => update({ date: e.target.value })} className={FIELD} />
              </label>
            ) : null}

            {filters.mode === "range" ? (
              <>
                <label>
                  <span className={LABEL}>From</span>
                  <input type="date" value={filters.from} max={filters.to} onChange={(e) => update({ from: e.target.value })} className={FIELD} />
                </label>
                <label>
                  <span className={LABEL}>To</span>
                  <input type="date" value={filters.to} min={filters.from} max={isoDay(new Date())} onChange={(e) => update({ to: e.target.value })} className={FIELD} />
                </label>
              </>
            ) : null}

            <Button icon={loading ? undefined : RefreshCw} onClick={generate} disabled={loading}>
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                  Loading…
                </>
              ) : (
                "Refresh"
              )}
            </Button>
          </div>
        </section>

        {/* ─────────── Report body ─────────── */}
        {loading ? (
          <ReportDocumentSkeleton />
        ) : error ? (
          <section className={CARD}>
            <EmptyState icon={AlertCircle} title="Couldn't build the report" text={error}>
              <Button variant="primary" icon={RefreshCw} onClick={generate}>Try again</Button>
            </EmptyState>
          </section>
        ) : report?.meta && report?.summary ? (
          <article className={`dash-rise overflow-hidden ${CARD}`} style={{ animationDelay: "60ms" }}>
            {/* Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-linear-to-r from-[#7c3aed] to-[#2563eb] px-6 py-4 text-white print:[-webkit-print-color-adjust:exact] print:[print-color-adjust:exact]">
              <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">Summary report of outgoing payments</h2>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                <span><span className="text-white/70">Session date:</span> <span className="font-semibold">{sessionLabel}</span></span>
                <span><span className="text-white/70">Generated on:</span> <span className="font-semibold">{meta.generatedAt ? new Date(meta.generatedAt).toLocaleString() : "—"}</span></span>
              </div>
            </div>

            {rows.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-slate-500">No records for the selected filters.</div>
            ) : (
              <>
                {/* Grouped by currency */}
                <div className={TABLE.wrap}>
                  <table className={TABLE.table}>
                    <thead>
                      <tr className={TABLE.headRow}>
                        <th className={TABLE.th}>Currency</th>
                        <th className={`${TABLE.th} text-right`}>No. of files</th>
                        <th className={`${TABLE.th} text-right`}>MX</th>
                        <th className={`${TABLE.th} text-right`}>MT</th>
                        <th className={`${TABLE.th} text-right`}>Printed</th>
                        <th className={`${TABLE.th} text-right`}>Pending</th>
                        <th className={`${TABLE.th} text-right`}>Total amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.byCurrency.map((c) => (
                        <tr key={c.currency} className={TABLE.row}>
                          <td className={TABLE.td}>
                            {c.currency === NO_CURRENCY ? <span className="text-sm italic text-slate-400">No currency</span> : <span className="font-semibold text-slate-900">{c.currency}</span>}
                          </td>
                          <td className={`${TABLE.td} text-right tabular-nums`}>{int(c.count)}</td>
                          <td className={`${TABLE.td} text-right tabular-nums text-slate-600`}>{int(c.mx)}</td>
                          <td className={`${TABLE.td} text-right tabular-nums text-slate-600`}>{int(c.mt)}</td>
                          <td className={`${TABLE.td} text-right tabular-nums text-emerald-700`}>{int(c.printed)}</td>
                          <td className={`${TABLE.td} text-right tabular-nums text-amber-700`}>{int(c.pending)}</td>
                          <td className={`${TABLE.td} text-right font-semibold tabular-nums text-slate-900`}>
                            {c.currency === NO_CURRENCY && !c.total ? "—" : money(c.total)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-[#000083] text-white print:[-webkit-print-color-adjust:exact] print:[print-color-adjust:exact]">
                        <td className={`${TABLE.td} font-bold uppercase tracking-wider text-white`}>Total</td>
                        <td className={`${TABLE.td} text-right font-bold tabular-nums text-white`}>{int(totals.count)}</td>
                        <td className={`${TABLE.td} text-right font-bold tabular-nums text-white`}>{int(totals.mx)}</td>
                        <td className={`${TABLE.td} text-right font-bold tabular-nums text-white`}>{int(totals.mt)}</td>
                        <td className={`${TABLE.td} text-right font-bold tabular-nums text-white`}>{int(totals.printed)}</td>
                        <td className={`${TABLE.td} text-right font-bold tabular-nums text-white`}>{int(totals.pending)}</td>
                        <td className={`${TABLE.td} text-right text-xs font-semibold text-white/90`}>
                          {realCurrencies.length === 1 ? `${realCurrencies[0].currency} ${money(realCurrencies[0].total)}` : realCurrencies.length ? "See per currency" : "—"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                {summary.failedTransfers ? (
                  <p className="border-t border-slate-100 px-6 py-3 text-xs text-rose-700">
                    Note: {int(summary.failedTransfers)} transfer{summary.failedTransfers === 1 ? "" : "s"} failed in this period and {summary.failedTransfers === 1 ? "is" : "are"} not counted above.
                  </p>
                ) : null}

                {/* Transactions */}
                <div className="mt-2 border-t border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900">Transactions</h3>
                      <p className="text-xs text-slate-500">
                        {int(filteredRows.length)} {filteredRows.length === 1 ? "file" : "files"}
                        {search ? " match your search" : ""} · newest first
                      </p>
                    </div>
                    <label className="no-print flex h-9 w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50/60 px-3 transition focus-within:border-[#000083] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#000083]/10 sm:w-72">
                      <Search className="h-4 w-4 text-slate-400" />
                      <input
                        value={search}
                        onChange={(event) => {
                          setSearch(event.target.value);
                          setPage(1);
                        }}
                        placeholder="Search transactions…"
                        className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                      />
                    </label>
                  </div>

                  {filteredRows.length ? (
                    <>
                      {/* Screen: one page at a time. Print: every row. */}
                      <div className={`${TABLE.wrap} print:hidden`}><TransactionsTable rows={pageRows} /></div>
                      <div className="hidden print:block"><TransactionsTable rows={filteredRows} /></div>
                    </>
                  ) : (
                    <EmptyState icon={Search} title="No transactions match your search" text="Try a different search term." />
                  )}
                  {filteredRows.length > PAGE_SIZE ? (
                    <div className="no-print">
                      <Pagination
                        page={page}
                        totalPages={totalPages}
                        from={(page - 1) * PAGE_SIZE + 1}
                        to={Math.min(page * PAGE_SIZE, filteredRows.length)}
                        total={int(filteredRows.length)}
                        onPrev={() => setPage((p) => Math.max(1, p - 1))}
                        onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
                        prevDisabled={page === 1}
                        nextDisabled={page >= totalPages}
                      />
                    </div>
                  ) : null}
                </div>
              </>
            )}

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 px-6 py-3 text-[11px] text-slate-400">
              <span>MX File Monitor · Settlement report · Confidential</span>
              <span>{meta.systemLabel} · {meta.statusLabel}</span>
            </footer>
          </article>
        ) : null}
      </div>
    </Page>
  );
}
