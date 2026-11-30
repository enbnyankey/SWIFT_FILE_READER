"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast as notify } from "react-toastify";
import {
  AlertCircle, ArrowDownLeft, ArrowUpRight, Check, CheckCircle2, ChevronRight, Copy, FileCode2, History,
  ListTree, MoveRight, Printer, RotateCcw, Search, SlidersHorizontal, X, XCircle,
} from "lucide-react";
import { API_BASE_URL, authFetch } from "../../lib/api";
import { TableSkeleton } from "../components/Skeletons";
import { useDashboardDate } from "../components/DashboardDateContext";
import { useRole } from "../../lib/useRole";
import { parseRangeValue, toRangeValue } from "../components/DateRangePicker";
import { Button, CARD, EmptyState, Page, Pagination, PrintButton, SelectInput, StatusPill, TABLE, Tag } from "../components/ui";

const PAGE_SIZE = 25;
const NO_CURRENCY = "Not specified";

const isoDay = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const shiftDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDay(d);
};
const PERIODS = {
  today: () => [isoDay(new Date()), isoDay(new Date())],
  "7": () => [shiftDays(-6), isoDay(new Date())],
  "30": () => [shiftDays(-29), isoDay(new Date())],
  "90": () => [shiftDays(-89), isoDay(new Date())],
  any: () => ["", ""],
};

const money = (n) => Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = (n) => Number(n || 0).toLocaleString();
const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const DATE_KEYS = new Set(["created_at", "updated_at", "printed_at"]);

/** Turn the shared top-bar range into this page's Period field (a matching preset, or a custom range). */
function periodFromRange(value) {
  const today = isoDay(new Date());
  const { from, to } = parseRangeValue(value || today);
  const preset = Object.entries(PERIODS).find(([key, fn]) => key !== "any" && fn()[0] === from && fn()[1] === to)?.[0];
  return preset ? { period: preset, from: "", to: "" } : { period: "custom", from, to };
}

const LABEL = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500";
const FIELD =
  "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:border-slate-300 focus:border-[#000083] focus:ring-4 focus:ring-[#000083]/10";

const EMPTY_FILTERS = { q: "", system: "all", status: "all", currency: "", period: "30", from: "", to: "", minAmount: "", maxAmount: "" };

function CopyButton({ text, label = "Copy" }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          notify.error("Couldn't copy to the clipboard");
        }
      }}
      className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
      title={label}
    >
      {done ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? "Copied" : label}
    </button>
  );
}

// ─────────── Detail drawer ───────────
function DetailDrawer({ target, onClose, onPrinted }) {
  const { canAct } = useRole(); // VIEWER: no Print / Reprint
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("details");
  const [printing, setPrinting] = useState(false);

  const load = useCallback(async () => {
    setDetail(null);
    setError("");
    try {
      const response = await authFetch(`${API_BASE_URL}/enquiry/${target.system}/${encodeURIComponent(target.id)}`);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.errorMessage || response.statusText);
      setDetail(body.data);
    } catch (err) {
      setError(err.message || "Couldn't load this payment");
    }
  }, [target]);

  useEffect(() => {
    setTab("details");
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const print = async () => {
    setPrinting(true);
    const path = target.system === "MX" ? "mx-reports" : "mtFileTransfer";
    try {
      const response = await authFetch(`${API_BASE_URL}/${path}/print/${encodeURIComponent(target.id)}`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.errorMessage || response.statusText);
      notify.success(`${data.fileName || target.fileName} sent to ${data.printer || "the printer"}${data.jobId ? ` (job #${data.jobId})` : ""}`);
      onPrinted();
      load();
    } catch (err) {
      notify.error(`Couldn't print ${target.fileName}: ${err.message}`, { autoClose: 9000 });
    } finally {
      setPrinting(false);
    }
  };

  const s = detail?.summary || target;
  const isMx = s.system === "MX";
  const TABS = [
    { key: "details", label: "Details", icon: ListTree },
    { key: "history", label: "History", icon: History, count: detail?.timeline?.length },
    { key: "message", label: isMx ? "XML message" : "MT message", icon: FileCode2 },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Payment details">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-slate-900/30 backdrop-blur-[1px] animate-[fade-in_.15s_ease-out]" />
      <aside className="relative flex h-full w-full max-w-[640px] flex-col bg-white shadow-2xl animate-[slideIn_.2s_ease-out]">
        {/* Header */}
        <header className="relative overflow-hidden bg-linear-to-r from-[#000083] to-[#1d3fd8] px-6 pb-5 pt-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span className="rounded bg-white/15 px-1.5 py-0.5">{s.system}</span>
                <span className="text-indigo-200">{s.messageType}</span>
              </div>
              <p className="mt-2 truncate font-[ui-monospace,Consolas,monospace] text-lg font-semibold" title={s.reference}>{s.reference}</p>
              <p className="truncate text-xs text-indigo-200" title={s.fileName}>{s.fileName}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-indigo-100 transition-colors hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">Amount</p>
              <p className="text-2xl font-semibold tabular-nums">
                {s.currency === NO_CURRENCY && !s.amount ? "—" : money(s.amount)}{" "}
                <span className="text-base font-medium text-indigo-200">{s.currency === NO_CURRENCY ? "" : s.currency}</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${s.status === "Printed" ? "bg-emerald-400/20 text-emerald-100" : "bg-amber-400/20 text-amber-100"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${s.status === "Printed" ? "bg-emerald-300" : "bg-amber-300"}`} />
                {s.status}
              </span>
              {canAct ? (
                <button
                  type="button"
                  onClick={print}
                  disabled={printing || !detail}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-semibold text-[#000083] transition hover:bg-indigo-50 disabled:opacity-60"
                >
                  {printing ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Printer className="h-3.5 w-3.5" />}
                  {printing ? "Printing…" : s.status === "Printed" ? "Reprint" : "Print"}
                </button>
              ) : null}
            </div>
          </div>
          {/* Parties */}
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-md bg-white/10 px-4 py-3 text-sm">
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-200"><ArrowUpRight className="h-3 w-3" /> Sender</p>
              <p className="truncate font-semibold" title={s.senderName}>{s.senderName}</p>
              <p className="truncate font-[ui-monospace,Consolas,monospace] text-xs text-indigo-200">{s.senderAccount || "—"}</p>
            </div>
            <MoveRight className="h-4 w-4 text-indigo-200" />
            <div className="min-w-0">
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-200"><ArrowDownLeft className="h-3 w-3" /> Receiver</p>
              <p className="truncate font-semibold" title={s.receiverName}>{s.receiverName}</p>
              <p className="truncate font-[ui-monospace,Consolas,monospace] text-xs text-indigo-200">{s.receiverAccount || "—"}</p>
            </div>
          </div>
        </header>

        {/* Tabs */}
        <nav className="flex gap-1 border-b border-slate-200 px-4" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-semibold transition-colors ${
                tab === t.key ? "border-[#000083] text-[#000083]" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
              {t.count ? <span className="rounded-full bg-slate-100 px-1.5 text-[11px] text-slate-600">{t.count}</span> : null}
            </button>
          ))}
        </nav>

        {/* Body */}
        <div className="flex-1 overflow-y-auto bg-slate-50/60 p-5">
          {error ? (
            <EmptyState icon={AlertCircle} title="Couldn't load this payment" text={error}>
              <Button variant="primary" onClick={load}>Try again</Button>
            </EmptyState>
          ) : !detail ? (
            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`${CARD} p-4`}>
                  <div className="skeleton h-3 w-28 rounded" />
                  {[0, 1, 2, 3].map((j) => <div key={j} className="skeleton mt-3 h-4 w-full rounded" />)}
                </div>
              ))}
            </div>
          ) : tab === "details" ? (
            <div className="space-y-4">
              {detail.sections.map((section) => (
                <section key={section.title} className={`${CARD} overflow-hidden`}>
                  <h3 className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#000083]">{section.title}</h3>
                  <dl className="divide-y divide-slate-100">
                    {section.fields.map((field) => (
                      <div key={field.key} className="grid grid-cols-[170px_1fr] gap-3 px-4 py-2.5 text-sm">
                        <dt className="text-slate-500">{field.label}</dt>
                        <dd className={`min-w-0 break-words ${field.value ? "font-medium text-slate-900" : "text-slate-300"} ${/id$|_id|reference|bic|account/.test(field.key) && field.value ? "font-[ui-monospace,Consolas,monospace] text-[13px]" : ""}`}>
                          {field.value ? (DATE_KEYS.has(field.key) ? when(field.value) : field.value) : "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          ) : tab === "history" ? (
            detail.timeline.length ? (
              <ol className="relative ml-2 border-l-2 border-slate-200 pl-6">
                {detail.timeline.map((event, index) => {
                  const style =
                    event.kind === "failed" ? { icon: XCircle, color: "text-rose-600 bg-rose-50 ring-rose-100" }
                    : event.kind === "printed" ? { icon: Printer, color: "text-emerald-600 bg-emerald-50 ring-emerald-100" }
                    : event.kind === "moved" ? { icon: CheckCircle2, color: "text-[#1d3fd8] bg-[#eaefff] ring-[#dfe6ff]" }
                    : { icon: ListTree, color: "text-slate-600 bg-white ring-slate-200" };
                  return (
                    <li key={`${event.at}-${index}`} className="relative pb-6 last:pb-0">
                      <span className={`absolute -left-[37px] flex h-7 w-7 items-center justify-center rounded-full ring-4 ${style.color}`}>
                        <style.icon className="h-4 w-4" />
                      </span>
                      <div className={`${CARD} p-4`}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-sm font-semibold capitalize text-slate-900">{event.title}</p>
                          <time className="text-xs text-slate-500">{when(event.at)}</time>
                        </div>
                        {event.detail ? <p className="mt-1.5 whitespace-pre-line break-all font-[ui-monospace,Consolas,monospace] text-xs leading-5 text-slate-600">{event.detail}</p> : null}
                        {event.error ? <p className="mt-2 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{event.error}</p> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <EmptyState icon={History} title="No history yet" text="This file has no transfer records." />
            )
          ) : detail.raw ? (
            <div className={`${CARD} overflow-hidden`}>
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
                <span className="text-xs font-semibold text-slate-500">{s.fileName}</span>
                <CopyButton text={detail.raw} />
              </div>
              <pre className="max-h-[60vh] overflow-auto bg-[#0b1020] p-4 font-[ui-monospace,Consolas,monospace] text-[12px] leading-5 text-slate-200">{detail.raw}</pre>
            </div>
          ) : (
            <EmptyState icon={FileCode2} title="No message content stored" text="The original message wasn't saved for this file." />
          )}
        </div>
      </aside>
    </div>
  );
}

// ─────────── Page ───────────
export default function EnquiryPage() {
  // The period follows the date range in the top bar (shared by every page); "Any date" is local to this page.
  const { dateRange, setDateRange } = useDashboardDate();
  const { canAct } = useRole(); // VIEWER: no Print / Reprint
  const [filters, setFilters] = useState(() => ({ ...EMPTY_FILTERS, ...periodFromRange(dateRange) }));
  const [showMore, setShowMore] = useState(false);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [printingId, setPrintingId] = useState(null);
  const searchRef = useRef(null);

  const [from, to] = filters.period === "custom" ? [filters.from, filters.to] : PERIODS[filters.period]();

  // top bar -> this page
  useEffect(() => {
    if (!dateRange || filters.period === "any") return;
    const g = parseRangeValue(dateRange);
    if (g.from === from && g.to === to) return;
    setFilters((current) => ({ ...current, ...periodFromRange(dateRange) }));
    setPage(1);
  }, [dateRange]); // eslint-disable-line react-hooks/exhaustive-deps
  // this page -> top bar
  useEffect(() => {
    if (!from || !to) return;
    const value = toRangeValue({ from: from <= to ? from : to, to: from <= to ? to : from });
    if (value !== dateRange) setDateRange(value);
  }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps
  const query = useMemo(() => {
    const params = { page: String(page), pageSize: String(PAGE_SIZE), system: filters.system, status: filters.status };
    if (filters.q.trim()) params.q = filters.q.trim();
    if (filters.currency.trim()) params.currency = filters.currency.trim().toUpperCase();
    if (from) params.from = from;
    if (to) params.to = to;
    if (filters.minAmount !== "") params.minAmount = filters.minAmount;
    if (filters.maxAmount !== "") params.maxAmount = filters.maxAmount;
    return new URLSearchParams(params).toString();
  }, [filters, from, to, page]);

  const search = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authFetch(`${API_BASE_URL}/enquiry/search?${query}`);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.errorMessage || response.statusText);
      setResult(body.data);
    } catch (err) {
      setError(err.message || "Search failed");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const id = setTimeout(search, 350);
    return () => clearTimeout(id);
  }, [search]);

  // "/" jumps to the search box, like most enquiry screens.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const update = (patch) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };
  const reset = () => {
    setFilters({ ...EMPTY_FILTERS, ...periodFromRange(dateRange) });
    setPage(1);
  };
  const extraCount = ["status", "currency", "minAmount", "maxAmount"].filter((k) => filters[k] !== EMPTY_FILTERS[k]).length;

  const printRow = async (row) => {
    setPrintingId(`${row.system}-${row.id}`);
    const path = row.system === "MX" ? "mx-reports" : "mtFileTransfer";
    try {
      const response = await authFetch(`${API_BASE_URL}/${path}/print/${encodeURIComponent(row.id)}`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.errorMessage || response.statusText);
      notify.success(`${data.fileName || row.fileName} sent to ${data.printer || "the printer"}${data.jobId ? ` (job #${data.jobId})` : ""}`);
      search();
    } catch (err) {
      notify.error(`Couldn't print ${row.fileName}: ${err.message}`, { autoClose: 9000 });
    } finally {
      setPrintingId(null);
    }
  };

  const rows = result?.rows || [];
  const total = result?.total || 0;
  const totalPages = result?.totalPages || 1;

  return (
    <Page>
      {/* ─────────── Search ─────────── */}
      <section className={`dash-rise ${CARD} p-5 sm:p-6`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="group flex h-12 flex-1 items-center gap-3 rounded-md border border-slate-200 bg-slate-50/60 px-4 transition focus-within:border-[#000083] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#000083]/10">
            <Search className="h-5 w-5 text-slate-400 group-focus-within:text-[#000083]" />
            <input
              ref={searchRef}
              value={filters.q}
              onChange={(e) => update({ q: e.target.value })}
              placeholder="Search by reference, file name, account, BIC or customer name…"
              className="h-full w-full bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
              autoFocus
            />
            {filters.q ? (
              <button type="button" onClick={() => update({ q: "" })} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Clear search">
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-400 sm:block">/</kbd>
            )}
          </label>
          <div className="flex gap-2">
            <Button icon={SlidersHorizontal} onClick={() => setShowMore((v) => !v)} className={showMore || extraCount ? "border-[#000083]/30 text-[#000083]" : ""}>
              More filters{extraCount ? ` (${extraCount})` : ""}
            </Button>
            <Button icon={RotateCcw} onClick={reset}>Reset</Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div>
            <span className={LABEL}>System</span>
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-1" role="tablist" aria-label="System">
              {[
                { key: "all", label: "All" },
                { key: "mx", label: "MX" },
                { key: "mt", label: "MT" },
              ].map((option) => (
                <button
                  key={option.key}
                  type="button"
                  role="tab"
                  aria-selected={filters.system === option.key}
                  onClick={() => update({ system: option.key })}
                  className={`h-8 min-w-12 rounded px-3 text-xs font-semibold transition-colors ${
                    filters.system === option.key ? "bg-[#000083] text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="w-44">
            <span className={LABEL}>Period</span>
            <SelectInput value={filters.period} onChange={(e) => update({ period: e.target.value, ...(e.target.value === "custom" && !filters.from ? { from: shiftDays(-6), to: isoDay(new Date()) } : {}) })} aria-label="Period">
              <option value="today">Today</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="any">Any date</option>
              <option value="custom">Custom range</option>
            </SelectInput>
          </div>
          {filters.period === "custom" ? (
            <>
              <label className="w-40">
                <span className={LABEL}>From</span>
                <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => update({ from: e.target.value })} className={FIELD} />
              </label>
              <label className="w-40">
                <span className={LABEL}>To</span>
                <input type="date" value={filters.to} min={filters.from || undefined} max={isoDay(new Date())} onChange={(e) => update({ to: e.target.value })} className={FIELD} />
              </label>
            </>
          ) : null}

          {showMore ? (
            <>
              <div className="w-40">
                <span className={LABEL}>Status</span>
                <SelectInput value={filters.status} onChange={(e) => update({ status: e.target.value })} aria-label="Status">
                  <option value="all">All statuses</option>
                  <option value="printed">Printed</option>
                  <option value="pending">Pending</option>
                </SelectInput>
              </div>
              <label className="w-28">
                <span className={LABEL}>Currency</span>
                <input
                  value={filters.currency}
                  maxLength={3}
                  placeholder="e.g. USD"
                  onChange={(e) => update({ currency: e.target.value.replace(/[^a-z]/gi, "").toUpperCase() })}
                  className={`${FIELD} uppercase`}
                />
              </label>
              <label className="w-36">
                <span className={LABEL}>Min amount</span>
                <input inputMode="decimal" value={filters.minAmount} placeholder="0.00" onChange={(e) => update({ minAmount: e.target.value.replace(/[^\d.]/g, "") })} className={`${FIELD} tabular-nums`} />
              </label>
              <label className="w-36">
                <span className={LABEL}>Max amount</span>
                <input inputMode="decimal" value={filters.maxAmount} placeholder="Any" onChange={(e) => update({ maxAmount: e.target.value.replace(/[^\d.]/g, "") })} className={`${FIELD} tabular-nums`} />
              </label>
            </>
          ) : null}
        </div>
      </section>

      {/* ─────────── Results ─────────── */}
      <section className={`dash-rise overflow-hidden ${CARD}`} style={{ animationDelay: "60ms" }}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">
              {loading && !result ? "Searching…" : `${int(total)} ${total === 1 ? "payment" : "payments"} found`}
            </h3>
            <p className="text-xs text-slate-500">
              {from && to ? (from === to ? `On ${from}` : `${from} to ${to}`) : "Any date"}
              {filters.q.trim() ? <> · matching “{filters.q.trim()}”</> : null} · click a row for full details
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(result?.byCurrency || []).filter((c) => c.currency !== NO_CURRENCY).slice(0, 5).map((c) => (
              <span key={c.currency} className="inline-flex items-baseline gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs">
                <span className="font-bold text-[#000083]">{c.currency}</span>
                <span className="font-semibold tabular-nums text-slate-800">{money(c.total)}</span>
                <span className="text-slate-400">· {int(c.count)}</span>
              </span>
            ))}
          </div>
        </div>

        {error ? (
          <EmptyState icon={AlertCircle} title="Search failed" text={error}>
            <Button variant="primary" onClick={search}>Try again</Button>
          </EmptyState>
        ) : loading && !result ? (
          <div className="p-4"><TableSkeleton rows={8} columns={8} /></div>
        ) : rows.length ? (
          <div className={`${TABLE.wrap} transition-opacity ${loading ? "opacity-50" : ""}`}>
            <table className={TABLE.table}>
              <thead>
                <tr className={TABLE.headRow}>
                  <th className={TABLE.th}>Date / time</th>
                  <th className={TABLE.th}>System</th>
                  <th className={TABLE.th}>Reference</th>
                  <th className={TABLE.th}>Sender</th>
                  <th className={TABLE.th}>Receiver</th>
                  <th className={`${TABLE.th} text-right`}>Amount</th>
                  <th className={TABLE.th}>Status</th>
                  <th className={`${TABLE.th} text-right`}>Print status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const key = `${row.system}-${row.id}`;
                  return (
                    <tr
                      key={key}
                      onClick={() => setSelected(row)}
                      onKeyDown={(e) => e.key === "Enter" && setSelected(row)}
                      tabIndex={0}
                      className={`${TABLE.row} cursor-pointer focus:bg-[#f7f8fd] focus:outline-none`}
                    >
                      <td className={`${TABLE.td} whitespace-nowrap text-slate-500`}>{when(row.createdAt)}</td>
                      <td className={TABLE.td}>
                        <div className="flex items-center gap-2">
                          <Tag tone={row.system === "MX" ? "info" : "violet"}>{row.system}</Tag>
                          <span className="whitespace-nowrap text-xs text-slate-500">{row.messageType}</span>
                        </div>
                      </td>
                      <td className={`${TABLE.td} max-w-[220px]`}>
                        <p className="truncate font-[ui-monospace,Consolas,monospace] text-[13px] font-semibold text-slate-900" title={row.reference}>{row.reference}</p>
                        <p className="truncate text-xs text-slate-400" title={row.fileName}>{row.fileName}</p>
                      </td>
                      <td className={`${TABLE.td} max-w-[200px]`}>
                        <p className="truncate font-medium text-slate-800" title={row.senderName}>{row.senderName}</p>
                        <p className="truncate font-[ui-monospace,Consolas,monospace] text-xs text-slate-400">{row.senderAccount || " "}</p>
                      </td>
                      <td className={`${TABLE.td} max-w-[200px]`}>
                        <p className="truncate font-medium text-slate-800" title={row.receiverName}>{row.receiverName}</p>
                        <p className="truncate font-[ui-monospace,Consolas,monospace] text-xs text-slate-400">{row.receiverAccount || " "}</p>
                      </td>
                      <td className={`${TABLE.td} whitespace-nowrap text-right`}>
                        <span className="font-semibold tabular-nums text-slate-900">{row.currency === NO_CURRENCY && !row.amount ? "—" : money(row.amount)}</span>{" "}
                        <span className="text-xs font-semibold text-slate-400">{row.currency === NO_CURRENCY ? "" : row.currency}</span>
                      </td>
                      <td className={TABLE.td}><StatusPill status={row.status} /></td>
                      <td className={`${TABLE.td} text-right`} onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {canAct ? <PrintButton printed={row.status === "Printed"} printing={printingId === key} disabled={printingId !== null} onClick={() => printRow(row)} /> : null}
                          <button type="button" onClick={() => setSelected(row)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#000083]" aria-label="Open details">
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={Search}
            title="No payments match"
            text={filters.period !== "any" ? "Try a different reference or name, or set Period to “Any date”." : "Try a different reference, name or account."}
          >
            {filters.period !== "any" ? <Button onClick={() => update({ period: "any" })}>Search any date</Button> : null}
          </EmptyState>
        )}

        {total > PAGE_SIZE ? (
          <Pagination
            page={page}
            totalPages={totalPages}
            from={(page - 1) * PAGE_SIZE + 1}
            to={Math.min(page * PAGE_SIZE, total)}
            total={int(total)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
            prevDisabled={page === 1 || loading}
            nextDisabled={page >= totalPages || loading}
          />
        ) : null}
      </section>

      {selected ? <DetailDrawer target={selected} onClose={() => setSelected(null)} onPrinted={search} /> : null}
    </Page>
  );
}
