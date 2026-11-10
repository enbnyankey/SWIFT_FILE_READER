'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CheckCircle, Clock, AlertCircle, Activity, FileText, ArrowRightLeft, X, Search, ChevronDown,
  ArrowRight, ArrowUpRight, RefreshCw, CalendarDays,
} from 'lucide-react';
import {
  PieChart, Pie, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { API_BASE_URL, withAuthHeaders } from '../lib/api';
import { useDashboardDate } from './components/DashboardDateContext';
import { formatRange } from './components/DateRangePicker';
import { DashboardSkeleton, TableSkeleton } from './components/Skeletons';

// ─── Constants ────────────────────────────────────────────────────────────────
const STATUS_COLORS = {
  success: '#10b981',
  pending: '#f59e0b',
  failed: '#ef4444',
};

const SYSTEM_COLORS = {
  mx: { main: '#1d3fd8', soft: '#eaefff' },
  mt: { main: '#7c3aed', soft: '#f3edff' },
};

const statusConfig = {
  total:   { label: "All Files",    color: "#000083", bg: "#eef1fb", text: "#000083", badge: "bg-[#eef1fb] text-[#000083]" },
  success: { label: "Successful",   color: "#10b981", bg: "#ecfdf5", text: "#065f46", badge: "bg-emerald-100 text-emerald-700" },
  pending: { label: "Pending",      color: "#f59e0b", bg: "#fffbeb", text: "#92400e", badge: "bg-amber-100 text-amber-700" },
  failed:  { label: "Failed",       color: "#ef4444", bg: "#fef2f2", text: "#991b1b", badge: "bg-red-100 text-red-700" },
};

// ─── Shared Sub-Components ────────────────────────────────────────────────────

const StatusDot = ({ status }) => {
  const colors = { total: "#94a3b8", success: "#10b981", pending: "#f59e0b", failed: "#ef4444" };
  return (
    <span className="relative flex h-2 w-2">
      {status !== "total" && (
        <span
          className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-60"
          style={{ backgroundColor: colors[status] }}
        />
      )}
      <span className="relative inline-flex rounded-full h-2 w-2" style={{ backgroundColor: colors[status] }} />
    </span>
  );
};

// ─── Modal ─────────────────────────────────────────────────────────────────────

const Modal = ({ cardType, onClose, selectedDate }) => {
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState("desc");
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const cfg = statusConfig[cardType];

  useEffect(() => {
    const fetchFiles = async () => {
      try {
        setLoading(true);
        const dateParam = selectedDate ? `?date=${selectedDate}` : '';
        
        // Fetch both MX and MT files for the same date
        const mxRes = await fetch(`${API_BASE_URL}/mx-reports/files-by-status-unified${dateParam}`, { headers: withAuthHeaders() });
        
        const mxData = mxRes.ok ? await mxRes.json() : { data: {} };
        // The MX "unified" endpoint already returns MX and MT files together (each tagged with `system`).
        // The separate MT call pointed at a route that doesn't exist (always 404) and would double-count MT files.
        const mtData = { data: {} };
        
        console.log("Fetched MX files data:", mxData);
        console.log("Fetched MT files data:", mtData);
        
        let filesArray = [];
        
        if (cardType === 'total') {
          filesArray = [
            ...(mxData.data?.all_files || []),
            ...(mtData.data?.all_files || [])
          ];
        } else if (cardType === 'success') {
          filesArray = [
            ...(mxData.data?.successful_files || []),
            ...(mtData.data?.successful_files || [])
          ];
        } else if (cardType === 'pending') {
          filesArray = [
            ...(mxData.data?.pending_files || []),
            ...(mtData.data?.pending_files || [])
          ];
        } else if (cardType === 'failed') {
          filesArray = [
            ...(mxData.data?.failed_files || []),
            ...(mtData.data?.failed_files || [])
          ];
        }
        
        setFiles(filesArray);
      } catch (error) {
        console.error("Error fetching files:", error);
        setFiles([]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchFiles();
  }, [cardType, selectedDate]);

  const filtered = files.filter(f => {
    const searchLower = search.toLowerCase();
    return (
      (f.name && f.name.toLowerCase().includes(searchLower)) ||
      (f.id && f.id.toString().toLowerCase().includes(searchLower)) ||
      (f.system && f.system.toLowerCase().includes(searchLower)) ||
      (f.message_id && f.message_id.toLowerCase().includes(searchLower)) ||
      (f.transaction_reference && f.transaction_reference.toLowerCase().includes(searchLower)) ||
      (f.sender_account && f.sender_account.toLowerCase().includes(searchLower)) ||
      (f.debtor_account && f.debtor_account.toLowerCase().includes(searchLower)) ||
      (f.receiver_account && f.receiver_account.toLowerCase().includes(searchLower)) ||
      (f.creditor_account && f.creditor_account.toLowerCase().includes(searchLower)) ||
      (f.ordering_customer && f.ordering_customer.toLowerCase().includes(searchLower)) ||
      (f.beneficiary_customer && f.beneficiary_customer.toLowerCase().includes(searchLower)) ||
      (f.amount && f.amount.toLowerCase().includes(searchLower))
    );
  });

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const icons = { total: FileText, success: CheckCircle, pending: Clock, failed: AlertCircle };
  const Icon = icons[cardType];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15,23,42,0.7)", backdropFilter: "blur(4px)", animation: "fadeIn 0.2s ease" }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[85vh] flex flex-col overflow-hidden"
        style={{ animation: "scaleIn 0.25s cubic-bezier(0.34,1.56,0.64,1)" }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-5 border-b border-slate-100"
          style={{ background: `linear-gradient(135deg, ${cfg.bg} 0%, white 100%)` }}
        >
          <div className="flex items-center gap-4">
            <div className="p-2.5 rounded-md shadow-sm" style={{ backgroundColor: cfg.bg }}>
              <Icon className="h-5 w-5" style={{ color: cfg.color }} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{cfg.label} Files</h2>
              <p className="text-sm text-slate-500">{filtered.length} of {files.length} records</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all duration-150"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-6 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, ID, or system…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:border-transparent transition-all"
            />
          </div>
          <button
            onClick={() => setSortDir(d => d === "asc" ? "desc" : "asc")}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
          >
            Date <ChevronDown className={`h-3 w-3 transition-transform ${sortDir === "asc" ? "rotate-180" : ""}`} />
          </button>
        </div>

        {/* Column Headers */}
        <div className="flex items-center gap-4 px-5 py-2 bg-slate-50 border-b border-slate-100">
          <div className="flex-1 text-xs font-semibold text-slate-400 uppercase tracking-wider">File</div>
          <div className="hidden md:block w-32 text-xs font-semibold text-slate-400 uppercase tracking-wider">Transfer Ref</div>
          <div className="hidden lg:block w-40 text-xs font-semibold text-slate-400 uppercase tracking-wider">Sender Account</div>
          <div className="hidden lg:block w-40 text-xs font-semibold text-slate-400 uppercase tracking-wider">Receiver Account</div>
          <div className="hidden lg:block w-24 bg-red-30 text-xs font-semibold text-slate-400 uppercase tracking-wider">Amount</div>
          <div className="hidden md:block w-24 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">System</div>
          <div className="hidden lg:block w-28 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Time</div>
          <div className="w-24 text-xs font-semibold text-slate-400 uppercase tracking-wider text-right">Status</div>
        </div>

        {/* File List */}
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <TableSkeleton rows={7} columns={4} withHeader={false} />
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <Search className="h-10 w-10 mb-3 opacity-30" />
              <p className="text-sm">No files match your search</p>
            </div>
          ) : (
            filtered.map((file, i) => (
              <div key={`${file.system || 'file'}-${file.id ?? 'x'}-${i}`} className="group flex items-center gap-4 px-5 py-3.5 border-b border-slate-100 hover:bg-slate-50 transition-colors duration-150 text-sm">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-800 truncate">{file.name}</p>
                </div>
                <div className="hidden md:block w-32 text-slate-600 truncate text-xs">
                  {file.message_id || file.transaction_reference || 'N/A'}
                </div>
                <div className="hidden lg:block w-40 text-slate-600 truncate text-xs">
                  {file.sender_account || file.debtor_account || 'N/A'}
                </div>
                <div className="hidden lg:block w-40 text-slate-600 truncate text-xs">
                  {file.receiver_account || file.creditor_account || 'N/A'}
                </div>
                <div className="hidden lg:block w-24 bg-red-30 text-slate-600 truncate text-xs">
                  {file.amount || file.amount || 'N/A'}
                </div>
                <div className="hidden md:block w-24 text-slate-500 text-right text-xs">
                  {file.system}
                </div>
                <div className="hidden lg:block w-32 text-slate-400 text-right text-xs">
                  {file.created_at ? new Date(file.created_at).toLocaleString() : 'N/A'}
                </div>
                <div className="flex-shrink-0">
                  <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${statusConfig[cardType].badge}`}>
                    <StatusDot status={cardType} />
                    {statusConfig[cardType].label}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <p className="text-xs text-slate-400">Showing {filtered.length} files · Last synced just now</p>
          {/* <div className="flex gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-500">
              <StatusDot status={cardType} />
              Live
            </span>
          </div> */}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.94) translateY(8px) } to { opacity: 1; transform: scale(1) translateY(0) } }
        @keyframes slideIn { from { opacity: 0; transform: translateX(-8px) } to { opacity: 1; transform: translateX(0) } }
      `}</style>
    </div>
  );
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STAT_ICONS = { total: FileText, success: CheckCircle, pending: Clock, failed: AlertCircle };

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

const greetingFor = (date) => {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const formatViewDate = (isoDate) => {
  if (!isoDate) return '';
  if (isoDate.includes('..')) return formatRange(isoDate);
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
};

const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().split('T')[0];
};

// ─── StatCard ──────────────────────────────────────────────────────────────────

const ShareBar = ({ value, color }) => (
  <div className="mt-4 flex items-center gap-3">
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.min(value, 100)}%`, backgroundColor: color }} />
    </div>
    <span className="w-12 text-right text-xs font-semibold tabular-nums text-slate-500">{value}%</span>
  </div>
);

const SplitBar = ({ mx, mt }) => {
  const total = mx + mt;
  const mxShare = total > 0 ? (mx / total) * 100 : 50;
  return (
    <div className="mt-4">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-slate-100">
        {total > 0 ? (
          <>
            <div className="h-full transition-[width] duration-700 ease-out" style={{ width: `${mxShare}%`, backgroundColor: SYSTEM_COLORS.mx.main }} />
            <div className="h-full flex-1" style={{ backgroundColor: SYSTEM_COLORS.mt.main }} />
          </>
        ) : null}
      </div>
      <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: SYSTEM_COLORS.mx.main }} />MX {mx.toLocaleString()}</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: SYSTEM_COLORS.mt.main }} />MT {mt.toLocaleString()}</span>
      </div>
    </div>
  );
};

const StatCard = ({ type, title, value, subtitle, children, onClick, delay }) => {
  const cfg = statusConfig[type];
  const Icon = STAT_ICONS[type];

  return (
    <button
      type="button"
      onClick={onClick}
      className="dash-rise group relative w-full overflow-hidden rounded-lg border border-slate-200/80 bg-white p-5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_18px_40px_-24px_rgba(15,23,42,0.35)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#000083]/40"
      style={{ animationDelay: delay }}
    >
      <span className="absolute inset-x-0 top-0 h-[3px] opacity-0 transition-opacity duration-200 group-hover:opacity-100" style={{ background: `linear-gradient(90deg, ${cfg.color}, transparent)` }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500">{title}</p>
          <p className="mt-2 text-[32px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">{value.toLocaleString()}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-transform duration-200 group-hover:scale-110" style={{ backgroundColor: cfg.bg, color: cfg.color }}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {children}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="truncate text-slate-500">{subtitle}</span>
        <span className="inline-flex -translate-x-1 items-center gap-0.5 font-semibold text-[#000083] opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100">
          View <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
};

// ─── System card (MX / MT) ─────────────────────────────────────────────────────

const Donut = ({ segments, total, accent }) => {
  const hasData = segments.some((segment) => segment.value > 0);
  // Recharts 3: colour each slice via `fill` on the data instead of <Cell> children
  // (Cell children trigger a React "unique key" warning inside Recharts' label context).
  const data = (hasData ? segments.filter((segment) => segment.value > 0) : [{ name: 'None', value: 1, color: '#eef1f6' }])
    .map((segment) => ({ ...segment, fill: segment.color }));

  return (
    <div className="relative mx-auto h-[176px] w-[176px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            innerRadius={60}
            outerRadius={84}
            paddingAngle={data.length > 1 ? 3 : 0}
            cornerRadius={data.length > 1 ? 6 : 0}
            stroke="none"
            startAngle={90}
            endAngle={-270}
            isAnimationActive
          />
          {hasData ? (
            <Tooltip
              formatter={(value, name) => [value.toLocaleString(), name]}
              contentStyle={{ borderRadius: 6, border: '1px solid #e2e8f0', boxShadow: '0 12px 30px -16px rgba(15,23,42,0.35)', fontSize: 12 }}
            />
          ) : null}
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[26px] font-semibold leading-none tabular-nums" style={{ color: hasData ? '#0f172a' : '#94a3b8' }}>{total.toLocaleString()}</span>
        <span className="mt-1 text-[11px] font-medium uppercase tracking-wider" style={{ color: hasData ? accent : '#94a3b8' }}>{hasData ? 'files' : 'no files'}</span>
      </div>
    </div>
  );
};

const SystemCard = ({ title, subtitle, icon: Icon, colors, href, total, rows, delay }) => (
  <section className="dash-rise overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]" style={{ animationDelay: delay }}>
    <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md" style={{ backgroundColor: colors.soft, color: colors.main }}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold text-slate-900">{title}</h3>
          <p className="truncate text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      <Link href={href} className="group inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#000083]">
        View files <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </header>
    <div className="grid items-center gap-6 p-6 sm:grid-cols-[176px_1fr]">
      <Donut segments={rows.filter((row) => row.inChart)} total={total} accent={colors.main} />
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-slate-50">
            <span className="flex min-w-0 items-center gap-2.5 text-sm text-slate-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
              <span className="truncate">{row.label}</span>
            </span>
            <span className="flex items-baseline gap-2">
              <span className="text-base font-semibold tabular-nums text-slate-900">{row.value.toLocaleString()}</span>
              <span className="w-12 text-right text-xs tabular-nums text-slate-400">{row.inChart ? `${percent(row.value, total)}%` : ''}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

// ─── Comparison + success rate ─────────────────────────────────────────────────

const ComparisonCard = ({ data, delay }) => {
  const isEmpty = data.every((row) => row.MX === 0 && row.MT === 0);
  return (
    <section className="dash-rise flex flex-col rounded-lg border border-slate-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" style={{ animationDelay: delay }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-900">MX vs MT by status</h3>
          <p className="text-xs text-slate-500">How each system&apos;s files are progressing</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: SYSTEM_COLORS.mx.main }} />MX</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: SYSTEM_COLORS.mt.main }} />MT</span>
        </div>
      </div>
      {/* flex-1 so the chart fills the card when the neighbouring card is taller */}
      <div className="relative mt-4 min-h-[240px] flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 12, right: 24, left: -16, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#eef1f6" />
              <XAxis dataKey="status" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} padding={{ left: 24, right: 24 }} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
              {isEmpty ? null : (
                <Tooltip
                  cursor={{ stroke: '#cbd5e1', strokeDasharray: '4 4' }}
                  contentStyle={{ borderRadius: 6, border: '1px solid #e2e8f0', boxShadow: '0 12px 30px -16px rgba(15,23,42,0.35)', fontSize: 12 }}
                />
              )}
              <Line
                type="monotone"
                dataKey="MX"
                stroke={SYSTEM_COLORS.mx.main}
                strokeWidth={2.5}
                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
              <Line
                type="monotone"
                dataKey="MT"
                stroke={SYSTEM_COLORS.mt.main}
                strokeWidth={2.5}
                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                activeDot={{ r: 6, strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        {isEmpty ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-slate-100 text-slate-400"><Activity className="h-5 w-5" /></span>
            <p className="mt-2 text-sm font-medium text-slate-600">No activity for this date</p>
            <p className="text-xs text-slate-400">Pick another day from the date picker above.</p>
          </div>
        ) : null}
      </div>
    </section>
  );
};

const SuccessRateCard = ({ successful, total, failed, pending, onOpen, delay }) => {
  const rate = percent(successful, total);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(rate, 100) / 100) * circumference;
  const tone = total === 0 ? '#94a3b8' : rate >= 90 ? STATUS_COLORS.success : rate >= 60 ? STATUS_COLORS.pending : STATUS_COLORS.failed;

  const actions = [
    { key: 'failed', label: 'Review failed transfers', count: failed, color: STATUS_COLORS.failed, icon: AlertCircle },
    { key: 'pending', label: 'Check pending prints', count: pending, color: STATUS_COLORS.pending, icon: Clock },
  ];

  return (
    <section className="dash-rise flex flex-col rounded-lg border border-slate-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" style={{ animationDelay: delay }}>
      <h3 className="text-[15px] font-semibold text-slate-900">Success rate</h3>
      <p className="text-xs text-slate-500">Successful moves out of all files</p>

      <div className="mt-4 flex items-center gap-5">
        <div className="relative h-[132px] w-[132px] shrink-0">
          <svg viewBox="0 0 132 132" className="h-full w-full -rotate-90">
            <circle cx="66" cy="66" r={radius} fill="none" stroke="#eef1f6" strokeWidth="12" />
            <circle
              cx="66" cy="66" r={radius} fill="none" stroke={tone} strokeWidth="12" strokeLinecap="round"
              strokeDasharray={circumference} strokeDashoffset={offset}
              style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.22,1,0.36,1)' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tabular-nums text-slate-900">{rate}%</span>
          </div>
        </div>
        <p className="text-sm leading-6 text-slate-500">
          <span className="font-semibold text-slate-900">{successful.toLocaleString()}</span> of{' '}
          <span className="font-semibold text-slate-900">{total.toLocaleString()}</span> files moved successfully.
        </p>
      </div>

      <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.key}
              type="button"
              onClick={() => onOpen(action.key)}
              className="group flex w-full items-center justify-between gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors hover:bg-slate-50"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-700">
                <Icon className="h-4 w-4" style={{ color: action.color }} />
                {action.label}
              </span>
              <span className="flex items-center gap-2">
                <span className="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums" style={{ backgroundColor: `${action.color}1a`, color: action.color }}>{action.count.toLocaleString()}</span>
                <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
              </span>
            </button>
          );
        })}
        <Link href="/activity" className="group flex items-center justify-between gap-3 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-slate-50">
          <span className="flex items-center gap-2.5 font-medium text-slate-700">
            <Activity className="h-4 w-4 text-[#000083]" />
            Open activity & analytics
          </span>
          <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-500" />
        </Link>
      </div>
    </section>
  );
};

// ─── Main Export ──────────────────────────────────────────────────────────────

export default function OverviewPage() {
  const [mxStats, setMxStats] = useState(null);
  const [mtStats, setMtStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [activeModal, setActiveModal] = useState(null);
  const [firstName, setFirstName] = useState('');
  const [greeting, setGreeting] = useState('Welcome back');
  const [isToday, setIsToday] = useState(true);
  const { selectedDate } = useDashboardDate();

  useEffect(() => {
    setGreeting(greetingFor(new Date()));
    try {
      const user = JSON.parse(localStorage.getItem('authUser') || 'null');
      const name = user?.firstName || user?.first_name || String(user?.fullName || user?.full_name || '').split(' ')[0] || user?.username || '';
      setFirstName(name);
    } catch (_) {
      setFirstName('');
    }
  }, []);

  useEffect(() => {
    setIsToday(!selectedDate || selectedDate === localToday() || selectedDate === new Date().toISOString().split('T')[0]);
  }, [selectedDate]);

  useEffect(() => {
    const isRefresh = refreshKey > 0;
    const fetchAllStats = async () => {
      if (isRefresh) setRefreshing(true); else setLoading(true);
      setLoadError('');
      try {
        const dateParam = selectedDate ? `?date=${selectedDate}` : '';
        const [mxResponse, mtResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/mx-reports/dashboard-stats${dateParam}`, { headers: withAuthHeaders() }),
          fetch(`${API_BASE_URL}/mtFileTransfer/dashboard-stats${dateParam}`, { headers: withAuthHeaders() }),
        ]);
        const mxData = mxResponse.ok ? await mxResponse.json() : null;
        const mtData = mtResponse.ok ? await mtResponse.json() : null;
        setMxStats(mxData?.data);
        setMtStats(mtData?.data);

        const failedResponses = [
          !mxResponse.ok && `MX stats: HTTP ${mxResponse.status}`,
          !mtResponse.ok && `MT stats: HTTP ${mtResponse.status}`,
        ].filter(Boolean);
        if (failedResponses.length) setLoadError(failedResponses.join(' · '));
      } catch (error) {
        console.error('❌ Error fetching stats:', error);
        setLoadError(error.message || 'Network error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    };
    fetchAllStats();
  }, [selectedDate, refreshKey]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  const mx = {
    total: mxStats?.totals?.total_files || 0,
    successful: mxStats?.daily_stats?.moved?.successful_moves || 0,
    pending: mxStats?.totals?.pending_print || 0,
    failed: mxStats?.totals?.failed_prints || 0,
  };
  const mt = {
    total: mtStats?.totals?.total_files || 0,
    successful: mtStats?.daily_stats?.moved?.successful_moves || 0,
    pending: mtStats?.totals?.pending_print || 0,
    failed: mtStats?.daily_stats?.moved?.failed_moves || 0,
  };

  const combinedStats = {
    totalFiles:      mx.total + mt.total,
    successfulFiles: (mxStats?.moved_files_today?.total_moved_files || 0) + (mtStats?.daily_stats?.moved?.successful_moves || 0),
    pendingFiles:    mx.pending + mt.pending,
    failedFiles:     (mxStats?.daily_stats?.moved?.failed_moves || 0) + (mtStats?.daily_stats?.moved?.failed_moves || 0),
  };

  const systemRows = (stats) => [
    { label: 'Successful', value: stats.successful, color: STATUS_COLORS.success, inChart: true },
    { label: 'Pending', value: stats.pending, color: STATUS_COLORS.pending, inChart: true },
    { label: 'Failed', value: stats.failed, color: STATUS_COLORS.failed, inChart: true },
  ];

  const comparison = [
    { status: 'Successful', MX: mx.successful, MT: mt.successful },
    { status: 'Pending', MX: mx.pending, MT: mt.pending },
    { status: 'Failed', MX: mx.failed, MT: mt.failed },
  ];

  return (
    <div className="min-h-screen px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        {/* Greeting */}
        <div className="dash-rise flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-lg font-semibold tracking-tight text-slate-900">
              {greeting}{firstName ? `, ${firstName}` : ''} 👋
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
              <CalendarDays className="h-4 w-4" />
              {formatViewDate(selectedDate)} · MX and MT combined
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isToday ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Today
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
                <CalendarDays className="h-3.5 w-3.5" /> Viewing a past date
              </span>
            )}
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              disabled={refreshing}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        {loadError ? (
          <div className="dash-rise flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" /> Some dashboard data couldn&apos;t be loaded ({loadError}). Figures may be incomplete.</span>
            <button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="rounded-md px-2.5 py-1 text-xs font-semibold hover:bg-red-100">Try again</button>
          </div>
        ) : null}

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard type="total" title="Total files" value={combinedStats.totalFiles} subtitle="Across both systems" onClick={() => setActiveModal('total')} delay="40ms">
            <SplitBar mx={mx.total} mt={mt.total} />
          </StatCard>
          <StatCard type="success" title="Successful moves" value={combinedStats.successfulFiles} subtitle="Success rate" onClick={() => setActiveModal('success')} delay="90ms">
            <ShareBar value={percent(combinedStats.successfulFiles, combinedStats.totalFiles)} color={STATUS_COLORS.success} />
          </StatCard>
          <StatCard type="pending" title="Pending prints" value={combinedStats.pendingFiles} subtitle="Awaiting processing" onClick={() => setActiveModal('pending')} delay="140ms">
            <ShareBar value={percent(combinedStats.pendingFiles, combinedStats.totalFiles)} color={STATUS_COLORS.pending} />
          </StatCard>
          <StatCard type="failed" title="Failed transfers" value={combinedStats.failedFiles} subtitle={combinedStats.failedFiles > 0 ? 'Requires attention' : 'All clear'} onClick={() => setActiveModal('failed')} delay="190ms">
            <ShareBar value={percent(combinedStats.failedFiles, combinedStats.totalFiles)} color={STATUS_COLORS.failed} />
          </StatCard>
        </div>

        {/* System Cards */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SystemCard
            title="Outgoing MX System"
            subtitle="ISO 20022 message transfer reports"
            icon={FileText}
            colors={SYSTEM_COLORS.mx}
            href="/mxFiles"
            total={mx.total}
            rows={systemRows(mx)}
            delay="240ms"
          />
          <SystemCard
            title="Outgoing MT System"
            subtitle="SWIFT FIN file transfer operations"
            icon={ArrowRightLeft}
            colors={SYSTEM_COLORS.mt}
            href="/mtFiles"
            total={mt.total}
            rows={systemRows(mt)}
            delay="290ms"
          />
        </div>

        {/* Comparison + Success rate */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
          <ComparisonCard data={comparison} delay="340ms" />
          <SuccessRateCard
            successful={combinedStats.successfulFiles}
            total={combinedStats.totalFiles}
            failed={combinedStats.failedFiles}
            pending={combinedStats.pendingFiles}
            onOpen={setActiveModal}
            delay="390ms"
          />
        </div>
      </div>

      {/* Modal */}
      {activeModal && <Modal cardType={activeModal} onClose={() => setActiveModal(null)} selectedDate={selectedDate} />}
    </div>
  );
}
