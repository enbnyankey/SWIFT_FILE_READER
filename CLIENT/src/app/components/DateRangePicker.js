'use client';

// Date-range picker for the top bar ("View data for").
// Value format (what the pages and the API already understand):
//   one day   -> "2026-11-04"
//   a range   -> "2026-11-01..2026-11-04"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, CalendarRange, Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';

const MAX_DAYS = 366;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// ── date helpers (local dates as YYYY-MM-DD strings) ──
const pad = (n) => String(n).padStart(2, '0');
export const toIso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s, n) => {
  const d = fromIso(s);
  d.setDate(d.getDate() + n);
  return toIso(d);
};
const daysBetween = (a, b) => Math.round((fromIso(b) - fromIso(a)) / 86400000) + 1;
const monthStart = (y, m) => toIso(new Date(y, m, 1));
const monthEnd = (y, m) => toIso(new Date(y, m + 1, 0));
const shiftMonth = ({ y, m }, n) => {
  const d = new Date(y, m + n, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
};
const monthKey = ({ y, m }) => y * 12 + m;
export const todayIso = () => toIso(new Date());

export const parseRangeValue = (value) => {
  const today = todayIso();
  if (!value) return { from: today, to: today };
  const [from, to] = String(value).split('..');
  return { from, to: to || from };
};
export const toRangeValue = ({ from, to }) => (!to || from === to ? from : `${from}..${to}`);

const longDate = (s) => fromIso(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDate = (s, withYear) => fromIso(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) });

export const formatRange = (value) => {
  const { from, to } = parseRangeValue(value);
  if (from === to) return longDate(from);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${shortDate(from, !sameYear)} – ${longDate(to)}`;
};

const buildPresets = () => {
  const today = todayIso();
  const now = fromIso(today);
  const weekday = (now.getDay() + 6) % 7; // Monday = 0
  const thisMonday = addDays(today, -weekday);
  const y = now.getFullYear();
  const m = now.getMonth();
  return [
    { label: 'Today', from: today, to: today },
    { label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) },
    { label: 'This Week', from: thisMonday, to: today },
    { label: 'Last Week', from: addDays(thisMonday, -7), to: addDays(thisMonday, -1) },
    { label: 'Last 7 Days', from: addDays(today, -6), to: today },
    { label: 'Last 30 Days', from: addDays(today, -29), to: today },
    { label: 'This Month', from: monthStart(y, m), to: today },
    { label: 'Last Month', from: monthStart(y, m - 1), to: monthEnd(y, m - 1) },
    { label: 'Last 90 Days', from: addDays(today, -89), to: today },
  ];
};

export const presetLabel = (value) => {
  const { from, to } = parseRangeValue(value);
  return buildPresets().find((p) => p.from === from && p.to === to)?.label || null;
};

// Accepts "May 6, 2026", "6 May 2026", "2026-05-06", "06/05/2026" (day first, as used in Ghana).
const parseTyped = (text) => {
  const t = text.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return Number.isNaN(fromIso(t).getTime()) ? null : t;
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    return d.getDate() === Number(dmy[1]) ? toIso(d) : null;
  }
  const parsed = Date.parse(t);
  return Number.isNaN(parsed) ? null : toIso(new Date(parsed));
};

// ── one month of days ──
function MonthGrid({ month, draft, hover, maxDate, onPick, onHover }) {
  const first = new Date(month.y, month.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(month.y, month.m + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => toIso(new Date(month.y, month.m, i + 1)))];

  // While choosing the end date, preview the range under the mouse.
  const lo = draft.to ? draft.from : hover && hover < draft.from ? hover : draft.from;
  const hi = draft.to ? draft.to : hover && hover > draft.from ? hover : draft.from;

  return (
    <div className="w-[280px]">
      <div className="grid grid-cols-7">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="flex h-9 items-center justify-center text-xs font-medium text-slate-400">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1" onMouseLeave={() => onHover(null)}>
        {cells.map((day, i) => {
          if (!day) return <span key={`blank-${i}`} className="h-10" />;
          const future = day > maxDate;
          const inRange = day >= lo && day <= hi;
          const isStart = day === lo;
          const isEnd = day === hi;
          const col = (offset + Number(day.slice(8)) - 1) % 7;
          const edgeL = isStart || col === 0;
          const edgeR = isEnd || col === 6;
          return (
            <button
              key={day}
              type="button"
              disabled={future}
              onClick={() => onPick(day)}
              onMouseEnter={() => onHover(day)}
              aria-pressed={inRange}
              aria-label={longDate(day)}
              className={[
                'relative h-10 text-sm tabular-nums transition-colors',
                future ? 'cursor-not-allowed text-slate-300' : 'text-slate-800',
                inRange && !(isStart || isEnd) ? 'bg-[#e4e6fa]' : '',
                inRange && edgeL ? 'rounded-l-md' : '',
                inRange && edgeR ? 'rounded-r-md' : '',
                isStart || isEnd ? 'bg-[#e4e6fa]' : '',
                !inRange && !future ? 'rounded-md hover:bg-slate-100' : '',
              ].join(' ')}
            >
              {isStart || isEnd ? (
                <span
                  className={`absolute inset-0 flex items-center justify-center bg-[#000083] font-semibold text-white ${
                    isStart && isEnd ? 'rounded-full' : isStart ? 'rounded-l-full' : 'rounded-r-full'
                  }`}
                >
                  {Number(day.slice(8))}
                </span>
              ) : (
                <span className={day === maxDate ? 'font-bold text-[#000083] underline decoration-2 underline-offset-4' : ''}>{Number(day.slice(8))}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── the editable "May 6, 2026 — Jun 2, 2026" bar ──
function DateField({ value, onCommit, maxDate, label }) {
  const [text, setText] = useState(value ? longDate(value) : '');
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(value ? longDate(value) : '');
    setBad(false);
  }, [value]);
  const commit = () => {
    if (!text.trim()) return;
    const iso = parseTyped(text);
    if (!iso || iso > maxDate) {
      setBad(true);
      return;
    }
    setBad(false);
    onCommit(iso);
  };
  return (
    <input
      aria-label={label}
      value={text}
      placeholder={label}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      className={`w-full min-w-0 bg-transparent text-center sm:w-[118px] text-sm font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400 ${bad ? 'text-rose-600' : 'text-slate-900'}`}
      title={bad ? 'Type a date like "Nov 4, 2026" or 04/11/2026 (not in the future)' : undefined}
    />
  );
}

export default function DateRangePicker({ value, onChange, maxDate: maxProp }) {
  const maxDate = maxProp || todayIso();
  const applied = parseRangeValue(value);
  const [open, setOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [view, setView] = useState('days'); // 'days' | 'months'
  const [draft, setDraft] = useState(applied);
  const [hover, setHover] = useState(null);
  const [monthAnchor, setMonthAnchor] = useState(null);
  const latest = useMemo(() => ({ y: fromIso(maxDate).getFullYear(), m: fromIso(maxDate).getMonth() }), [maxDate]);
  const [left, setLeft] = useState(() => shiftMonth(latest, -1));
  const wrapRef = useRef(null);
  const barRef = useRef(null);
  const presets = useMemo(buildPresets, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = presetLabel(value) || formatRange(value);
  const subLabel = presetLabel(value) ? formatRange(value) : null;

  // Open: start from the applied range, showing the months that hold its end date.
  const openPanel = () => {
    const end = fromIso(applied.to);
    const right = { y: end.getFullYear(), m: end.getMonth() };
    setDraft(applied);
    setHover(null);
    setView('days');
    setMonthAnchor(null);
    setLeft(shiftMonth(right, -1));
    setPresetsOpen(false);
    setOpen(true);
  };

  useEffect(() => {
    if (!open && !presetsOpen) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setPresetsOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPresetsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, presetsOpen]);

  // Keep the viewed months visible in the months bar.
  useLayoutEffect(() => {
    if (!open || view !== 'days' || !barRef.current) return;
    const el = barRef.current.querySelector(`[data-month="${monthKey(left)}"]`);
    if (el) barRef.current.scrollTo({ left: el.offsetLeft - barRef.current.clientWidth / 2 + el.clientWidth, behavior: 'smooth' });
  }, [open, view, left]);

  const right = shiftMonth(left, 1);
  const canNext = monthKey(right) < monthKey(latest);
  const tooLong = draft.to && daysBetween(draft.from, draft.to) > MAX_DAYS;

  const pickDay = (day) => {
    if (!draft.to || day === undefined) {
      // second click: finish the range
      const [from, to] = day < draft.from ? [day, draft.from] : [draft.from, day];
      setDraft({ from, to });
    } else {
      // first click: start a new range
      setDraft({ from: day, to: null });
    }
  };

  const pickMonth = (y, m) => {
    const start = monthStart(y, m);
    const end = monthEnd(y, m) > maxDate ? maxDate : monthEnd(y, m);
    if (!monthAnchor) {
      setMonthAnchor({ start, end });
      setDraft({ from: start, to: end });
    } else {
      setDraft({ from: start < monthAnchor.start ? start : monthAnchor.start, to: end > monthAnchor.end ? end : monthAnchor.end });
      setMonthAnchor(null);
    }
  };

  const apply = (range = draft) => {
    const final = { from: range.from, to: range.to || range.from };
    onChange(toRangeValue(final));
    setOpen(false);
    setPresetsOpen(false);
  };

  const barMonths = useMemo(() => Array.from({ length: 36 }, (_, i) => shiftMonth(latest, i - 35)), [latest]);
  const draftLo = draft.from.slice(0, 7);
  const draftHi = (draft.to || draft.from).slice(0, 7);

  return (
    <div ref={wrapRef} className="relative">
      {/* Trigger: "Last Week ⌄" */}
      <div className="flex h-10 items-stretch overflow-hidden rounded-md border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-slate-300">
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : openPanel())}
          aria-expanded={open}
          aria-label="Choose dates"
          className="flex items-center gap-2 px-2.5 text-left sm:px-3"
        >
          <CalendarDays className="hidden h-4 w-4 text-[#000083] sm:block" />
          <span className="flex flex-col leading-tight">
            <span className="whitespace-nowrap text-sm font-semibold text-slate-900">{label}</span>
            {subLabel ? <span className="hidden whitespace-nowrap text-[11px] text-slate-500 sm:block">{subLabel}</span> : null}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setPresetsOpen((v) => !v);
          }}
          aria-label="Quick ranges"
          aria-expanded={presetsOpen}
          className="flex items-center border-l border-slate-200 px-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${presetsOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Quick ranges */}
      {presetsOpen ? (
        <div className="absolute right-0 top-12 z-40 w-56 overflow-hidden rounded-lg border border-slate-200 bg-white py-1.5 shadow-[0_24px_55px_-22px_rgba(15,23,42,0.38)] [animation:dropdown-pop_.12s_ease-out]">
          <p className="px-3.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Applies to every page</p>
          {presets.map((p) => {
            const active = p.from === applied.from && p.to === applied.to;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => apply(p)}
                className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-sm transition-colors ${active ? 'bg-[#eef1fb] font-semibold text-[#000083]' : 'text-slate-700 hover:bg-slate-50'}`}
              >
                {p.label}
                {active ? <Check className="h-4 w-4" /> : <span className="text-[11px] text-slate-400">{p.from === p.to ? shortDate(p.from) : `${shortDate(p.from)} – ${shortDate(p.to)}`}</span>}
              </button>
            );
          })}
          <div className="mt-1 border-t border-slate-100 pt-1">
            <button type="button" onClick={openPanel} className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-sm font-semibold text-[#000083] hover:bg-[#eef1fb]">
              <CalendarRange className="h-4 w-4" /> Custom range…
            </button>
          </div>
        </div>
      ) : null}

      {/* Calendar panel */}
      {open ? (
        <div
          role="dialog"
          aria-label="Choose a date range"
          className="fixed inset-x-2 top-16 z-40 max-h-[calc(100vh-5rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-[0_30px_70px_-25px_rgba(15,23,42,0.45)] [animation:dropdown-pop_.14s_ease-out] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[680px]"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center gap-3 px-5 pb-3 pt-5">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-md p-1.5 text-[#000083] hover:bg-[#eef1fb]">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setView((v) => (v === 'days' ? 'months' : 'days'));
                setMonthAnchor(null);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-slate-50 px-3.5 text-sm font-semibold text-[#000083] transition-colors hover:bg-[#eef1fb]"
            >
              <CalendarDays className="h-4 w-4" />
              {view === 'days' ? 'Show Months' : 'Show Days'}
            </button>
            <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
              <div className={`flex h-10 min-w-0 flex-1 items-center justify-between rounded-md border px-1 sm:flex-none ${tooLong ? 'border-rose-300' : 'border-slate-300'}`}>
                <DateField label="Start date" value={draft.from} maxDate={maxDate} onCommit={(d) => setDraft((r) => ({ from: d, to: r.to && r.to >= d ? r.to : d }))} />
                <span className="h-px w-3 shrink-0 bg-slate-300 sm:w-4" />
                <DateField label="End date" value={draft.to} maxDate={maxDate} onCommit={(d) => setDraft((r) => (d >= r.from ? { ...r, to: d } : { from: d, to: r.from }))} />
              </div>
              <button
                type="button"
                onClick={() => apply()}
                disabled={tooLong}
                className="h-10 shrink-0 rounded-md bg-[#000083] px-4 text-sm sm:px-5 font-semibold text-white shadow-sm transition hover:bg-[#00006b] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Done
              </button>
            </div>
          </div>
          <p className="h-5 px-5 text-xs text-slate-500">
            {tooLong ? (
              <span className="text-rose-600">Please choose {MAX_DAYS} days or less.</span>
            ) : view === 'months' ? (
              monthAnchor ? 'Pick another month to extend the range, or press Done.' : 'Pick a month, or two months for a longer range.'
            ) : !draft.to ? (
              'Now pick the end date.'
            ) : (
              `${daysBetween(draft.from, draft.to)} day${daysBetween(draft.from, draft.to) === 1 ? '' : 's'} selected`
            )}
          </p>

          {view === 'days' ? (
            <>
              <div className="flex justify-center gap-10 px-5 pb-4 pt-2">
                {[left, right].map((month, i) => (
                  <div key={monthKey(month)} className={i === 0 ? 'hidden sm:block' : ''}>
                    <div className="mb-2 flex h-9 items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setLeft((l) => shiftMonth(l, -1))}
                        aria-label="Previous month"
                        className={`flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 ${i === 0 ? '' : 'sm:invisible'}`}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="text-sm font-bold uppercase tracking-wider text-slate-900">
                        {MONTHS_LONG[month.m]} <span className="font-medium text-slate-400">{month.y}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setLeft((l) => shiftMonth(l, 1))}
                        disabled={!canNext}
                        aria-label="Next month"
                        className={`flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-40 ${i === 0 ? 'sm:invisible' : ''}`}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                    <MonthGrid month={month} draft={draft} hover={hover} maxDate={maxDate} onPick={(d) => pickDay(d)} onHover={setHover} />
                  </div>
                ))}
              </div>

              {/* Months bar */}
              <div className="flex items-center gap-1 border-t border-slate-200 px-2">
                <button type="button" aria-label="Scroll months left" onClick={() => barRef.current?.scrollBy({ left: -240, behavior: 'smooth' })} className="p-1.5 text-slate-400 hover:text-slate-700">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div ref={barRef} className="no-scrollbar flex flex-1 overflow-x-auto">
                  {barMonths.map((mo) => {
                    const key = `${mo.y}-${pad(mo.m + 1)}`;
                    const viewing = monthKey(mo) === monthKey(left) || monthKey(mo) === monthKey(right);
                    const selected = key >= draftLo && key <= draftHi;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-month={monthKey(mo)}
                        onClick={() => setLeft(monthKey(mo) >= monthKey(latest) ? shiftMonth(latest, -1) : mo)}
                        className={`relative flex min-w-[58px] flex-col items-center px-1 pb-2 pt-2.5 text-sm leading-tight transition-colors ${
                          viewing ? 'font-semibold text-[#000083]' : 'text-[#3b45c4]/80 hover:text-[#000083]'
                        }`}
                      >
                        {viewing ? <span className="absolute -top-px left-1/4 right-1/4 h-0.5 rounded bg-[#000083]" /> : null}
                        {selected ? <span className="absolute top-1 h-1 w-1 rounded-full bg-[#000083]" /> : null}
                        <span>{MONTHS[mo.m]}</span>
                        {mo.m === 0 ? <span className="text-[11px]">{mo.y}</span> : <span className="text-[11px] opacity-0">0</span>}
                      </button>
                    );
                  })}
                </div>
                <button type="button" aria-label="Scroll months right" onClick={() => barRef.current?.scrollBy({ left: 240, behavior: 'smooth' })} className="p-1.5 text-slate-400 hover:text-slate-700">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4 px-5 pb-5 pt-2">
              {[latest.y - 2, latest.y - 1, latest.y].map((year) => (
                <div key={year}>
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">{year}</p>
                  <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                    {MONTHS.map((name, m) => {
                      const key = `${year}-${pad(m + 1)}`;
                      const future = monthKey({ y: year, m }) > monthKey(latest);
                      const selected = key >= draftLo && key <= draftHi;
                      const edge = key === draftLo || key === draftHi;
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={future}
                          onClick={() => pickMonth(year, m)}
                          className={`h-10 rounded-md text-sm font-medium transition-colors ${
                            future
                              ? 'cursor-not-allowed text-slate-300'
                              : edge
                                ? 'bg-[#000083] text-white'
                                : selected
                                  ? 'bg-[#e4e6fa] text-[#000083]'
                                  : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
