// Shared presentational building blocks for the app's pages.
// Purely visual — no data fetching or business logic lives here.
import { Children, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ArrowDownUp, Check, CheckCircle, ChevronDown, ChevronLeft, ChevronRight, Clock, FileText, Inbox, Search } from 'lucide-react';

export const TONES = {
  navy: { main: '#000083', soft: '#eef1fb' },
  success: { main: '#10b981', soft: '#ecfdf5' },
  pending: { main: '#f59e0b', soft: '#fffbeb' },
  failed: { main: '#ef4444', soft: '#fef2f2' },
  info: { main: '#1d3fd8', soft: '#eaefff' },
  violet: { main: '#7c3aed', soft: '#f3edff' },
  slate: { main: '#64748b', soft: '#f1f5f9' },
};

const DEFAULT_ICONS = { navy: FileText, success: CheckCircle, pending: Clock, failed: AlertCircle, info: ArrowDownUp, violet: ArrowDownUp, slate: FileText };

export const CARD = 'rounded-lg border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]';

export function Page({ children, width = 'wide' }) {
  const max = width === 'narrow' ? 'max-w-5xl' : 'max-w-[1600px]';
  return (
    <div className="min-h-screen px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <div className={`mx-auto ${max} space-y-6`}>{children}</div>
    </div>
  );
}

// A small heading row inside the page body (the top bar already shows the page title).
export function PageIntro({ eyebrow, title, description, actions }) {
  return (
    <div className="dash-rise flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? <p className="text-sm font-medium text-[#000083]">{eyebrow}</p> : null}
        {title ? <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2> : null}
        {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

// True when the date picker holds a day other than today (same "today" the top bar uses).
export function isPastDate(date) {
  if (!date) return false;
  return date !== new Date().toISOString().split('T')[0];
}

export function DateBadge({ isSelectedDate }) {
  return isSelectedDate ? (
    <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
      <Clock className="h-3.5 w-3.5" /> Selected date
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      Today
    </span>
  );
}

export function MetricCard({ label, value, hint, tone = 'navy', icon, delay = '0ms' }) {
  const colors = TONES[tone] || TONES.navy;
  const Icon = icon || DEFAULT_ICONS[tone] || FileText;
  const display = typeof value === 'number' ? value.toLocaleString() : value ?? '—';
  return (
    <div className={`dash-rise group relative overflow-hidden p-5 ${CARD}`} style={{ animationDelay: delay }}>
      <span className="absolute inset-x-0 top-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${colors.main}, transparent 70%)` }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-[30px] font-semibold leading-none tracking-tight tabular-nums text-slate-900">{display}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md" style={{ backgroundColor: colors.soft, color: colors.main }}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
      {hint ? <p className="mt-3 truncate text-xs font-medium" style={{ color: colors.main }}>{hint}</p> : null}
    </div>
  );
}

export function Panel({ title, subtitle, icon: Icon, tone = 'navy', actions, children, className = '', bodyClassName = '', delay = '0ms' }) {
  const colors = TONES[tone] || TONES.navy;
  return (
    <section className={`dash-rise overflow-hidden ${CARD} ${className}`} style={{ animationDelay: delay }}>
      {title || actions ? (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {Icon ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md" style={{ backgroundColor: colors.soft, color: colors.main }}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
            ) : null}
            <div className="min-w-0">
              {title ? <h3 className="truncate text-[15px] font-semibold text-slate-900">{title}</h3> : null}
              {subtitle ? <p className="truncate text-xs text-slate-500">{subtitle}</p> : null}
            </div>
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function Toolbar({ children }) {
  return <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3.5">{children}</div>;
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '' }) {
  return (
    <label className={`flex h-10 min-w-[240px] flex-1 items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50/60 px-3 transition focus-within:border-[#000083] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#000083]/10 hover:border-slate-300 ${className}`}>
      <Search className="h-4 w-4 shrink-0 text-slate-400" />
      <span className="sr-only">{placeholder}</span>
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="h-full w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
      />
    </label>
  );
}

// Styled dropdown. Same API as a <select>: value, onChange(e) with e.target.value, and <option> children,
// so existing call sites keep working. The list renders in a portal, so table/overflow containers never clip it.
const ALL_VALUES = /^(all|all statuses|all types|all currencies|)$/i;

function readOptions(children) {
  const options = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const label = child.props.children;
    const value = child.props.value !== undefined ? String(child.props.value) : String(label ?? '');
    options.push({ value, label: label ?? value, disabled: Boolean(child.props.disabled) });
  });
  return options;
}

export function SelectInput({ value, onChange, children, className = '', size = 'md', placeholder = 'Select…', disabled = false, ...rest }) {
  const options = readOptions(children);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const typeahead = useRef({ text: '', at: 0 });
  const listId = useId();

  const selectedIndex = options.findIndex((option) => option.value === String(value ?? ''));
  const selected = options[selectedIndex];
  const height = size === 'sm' ? 'h-9 text-[13px]' : 'h-10 text-sm';

  const choose = (option) => {
    if (!option || option.disabled) return;
    setOpen(false);
    buttonRef.current?.focus();
    if (option.value !== String(value ?? '')) {
      onChange?.({ target: { value: option.value, name: rest.name }, currentTarget: { value: option.value } });
    }
  };

  const updatePosition = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const listHeight = Math.min(280, options.length * 38 + 12);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < listHeight + 12 && rect.top > spaceBelow;
    setPosition({
      left: Math.min(rect.left, window.innerWidth - Math.max(rect.width, 180) - 8),
      width: Math.max(rect.width, 180),
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      openUp,
    });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    const onScrollOrResize = () => updatePosition();
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (buttonRef.current?.contains(event.target) || listRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open && activeIndex >= 0) {
      listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  const move = (delta) => {
    if (!options.length) return;
    let next = activeIndex;
    for (let i = 0; i < options.length; i++) {
      next = (next + delta + options.length) % options.length;
      if (!options[next].disabled) break;
    }
    setActiveIndex(next);
  };

  const onKeyDown = (event) => {
    if (disabled) return;
    const key = event.key;
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (key === 'Escape' || key === 'Tab') {
      setOpen(false);
      if (key === 'Escape') event.preventDefault();
    } else if (key === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (key === 'Home' || key === 'End') {
      event.preventDefault();
      setActiveIndex(key === 'Home' ? 0 : options.length - 1);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      choose(options[activeIndex]);
    } else if (key.length === 1) {
      const now = Date.now();
      typeahead.current = { text: (now - typeahead.current.at < 600 ? typeahead.current.text : '') + key.toLowerCase(), at: now };
      const match = options.findIndex((option) => String(option.label).toLowerCase().startsWith(typeahead.current.text));
      if (match >= 0) setActiveIndex(match);
    }
  };

  const dotFor = (option) => {
    if (ALL_VALUES.test(option.value)) return null;
    const tone = statusTone(option.value);
    return tone === 'slate' ? null : TONES[tone].main;
  };

  return (
    <div className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={rest['aria-label']}
        className={`group flex w-full items-center gap-2 rounded-md border bg-white pl-3 pr-2.5 text-left font-medium text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition ${height} ${
          open ? 'border-[#000083] ring-4 ring-[#000083]/10' : 'border-slate-200 hover:border-slate-300 focus-visible:border-[#000083] focus-visible:ring-4 focus-visible:ring-[#000083]/10'
        } disabled:cursor-not-allowed disabled:opacity-60`}
      >
        {selected && dotFor(selected) ? <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dotFor(selected) }} /> : null}
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'text-slate-400'}`}>{selected ? selected.label : placeholder}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-hover:text-slate-600 ${open ? 'rotate-180 text-[#000083]' : ''}`} />
      </button>

      {open && position && typeof document !== 'undefined'
        ? createPortal(
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
              className={`dropdown-pop fixed z-[60] max-h-[280px] overflow-y-auto rounded-md border border-slate-200/90 bg-white p-1.5 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.35)] ${position.openUp ? 'dropdown-pop-up' : ''}`}
              style={{ left: position.left, width: position.width, top: position.top, bottom: position.bottom }}
            >
              {options.map((option, index) => {
                const isSelected = index === selectedIndex;
                const isActive = index === activeIndex;
                const dot = dotFor(option);
                return (
                  <li
                    key={`${option.value}-${index}`}
                    id={`${listId}-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(option)}
                    className={`flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors ${
                      option.disabled ? 'cursor-not-allowed opacity-40' : isActive ? 'bg-[#f1f4fd]' : ''
                    } ${isSelected ? 'font-semibold text-[#000083]' : 'text-slate-700'}`}
                  >
                    {dot ? <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dot }} /> : null}
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {isSelected ? <Check className="h-4 w-4 shrink-0 text-[#000083]" /> : null}
                  </li>
                );
              })}
            </ul>,
            document.body,
          )
        : null}
    </div>
  );
}

const BUTTON_VARIANTS = {
  primary:
    'bg-linear-to-br from-[#1b2bd6] via-[#000083] to-[#00005c] text-white shadow-[0_10px_20px_-12px_rgba(0,0,131,0.85)] hover:shadow-[0_14px_26px_-12px_rgba(0,0,131,0.9)] hover:-translate-y-px',
  secondary: 'border border-slate-200 bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-slate-300 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
  danger: 'border border-red-200 bg-white text-red-600 hover:bg-red-50',
  success: 'bg-emerald-600 text-white shadow-[0_10px_20px_-12px_rgba(5,150,105,0.8)] hover:bg-emerald-700',
};

export function Button({ variant = 'secondary', icon: Icon, children, className = '', size = 'md', ...props }) {
  const sizing = size === 'sm' ? 'h-8 px-2.5 text-xs gap-1.5 rounded-md' : 'h-10 px-4 text-sm gap-2 rounded-md';
  return (
    <button
      type="button"
      className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-all duration-150 disabled:pointer-events-none disabled:opacity-60 ${sizing} ${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.secondary} ${className}`}
      {...props}
    >
      {Icon ? <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} /> : null}
      {children}
    </button>
  );
}

const STATUS_TONES = [
  { match: /^(printed|delivered|success|successful|completed|complete|done|active|moved_success|ok|sent)$/i, tone: 'success' },
  { match: /^(pending|processing|in[_ ]?progress|queued|waiting|scheduled|running)$/i, tone: 'pending' },
  { match: /^(failed|failure|error|errored|rejected|inactive|cancelled|canceled)$/i, tone: 'failed' },
  { match: /^(moved|transferred|archived|backed[_ ]?up)$/i, tone: 'info' },
];

export function statusTone(status) {
  const value = String(status ?? '').trim();
  return STATUS_TONES.find((entry) => entry.match.test(value))?.tone || 'slate';
}

export function StatusPill({ status, label }) {
  const tone = statusTone(status);
  const colors = TONES[tone];
  const text = label ?? String(status ?? '—');
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize" style={{ backgroundColor: colors.soft, color: colors.main }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colors.main }} />
      {text.toLowerCase()}
    </span>
  );
}

export function Tag({ children, tone = 'slate' }) {
  const colors = TONES[tone] || TONES.slate;
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold" style={{ backgroundColor: colors.soft, color: colors.main }}>
      {children}
    </span>
  );
}

// Table styling helpers
export const TABLE = {
  wrap: 'overflow-x-auto',
  table: 'w-full text-left text-sm',
  headRow: 'border-b border-slate-100 bg-slate-50/70',
  th: 'whitespace-nowrap px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500',
  row: 'border-b border-slate-100 transition-colors last:border-b-0 hover:bg-[#f7f8fd]',
  td: 'px-5 py-3.5 align-middle text-slate-700',
};

export function AccountCell({ name, number }) {
  return (
    <div className="min-w-0 max-w-[240px]">
      <p className="truncate font-medium text-slate-800" title={name}>{name}</p>
      <p className="truncate font-[ui-monospace,Consolas,monospace] text-xs text-slate-400" title={number}>{number}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', text, children }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-700">{title}</p>
      {text ? <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </div>
  );
}

export function Pagination({ page, totalPages, from, to, total, onPrev, onNext, prevDisabled, nextDisabled }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5">
      <p className="text-sm text-slate-500">
        Showing <span className="font-semibold text-slate-700">{from}</span>–<span className="font-semibold text-slate-700">{to}</span> of{' '}
        <span className="font-semibold text-slate-700">{total}</span>
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onPrev}
          disabled={prevDisabled}
          aria-label="Previous page"
          className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="min-w-[96px] text-center text-sm font-medium text-slate-600">
          Page {page} of {totalPages || 1}
        </span>
        <button
          type="button"
          onClick={onNext}
          disabled={nextDisabled}
          aria-label="Next page"
          className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// Slim row for page-level controls (tabs, save buttons). The page title lives in the top bar.
export function ActionBar({ left, right }) {
  return (
    <div className="dash-rise flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">{left}</div>
      <div className="flex flex-wrap items-center gap-2">{right}</div>
    </div>
  );
}

// Small row-level Print / Reprint button for file tables.
export function PrintButton({ printed, printing, disabled, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || printing}
      title={printed ? 'Print this file again' : 'Send this file to the printer now'}
      className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        printed ? 'text-slate-600 hover:bg-slate-100' : 'bg-[#eef1fb] text-[#000083] hover:bg-[#e0e6fa]'
      }`}
    >
      {printing ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
          <path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" />
        </svg>
      )}
      {printing ? 'Printing…' : printed ? 'Reprint' : 'Print'}
    </button>
  );
}
