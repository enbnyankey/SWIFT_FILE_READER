// Loading placeholders that mirror the real layout, so the page doesn't jump when data arrives.

export function Skeleton({ className = '', style }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} style={style} />;
}

// ─────────── Shell (sidebar + top bar) ───────────

function SidebarSkeleton() {
  const sections = [
    { items: [64, 120, 116, 56, 60] },
    { items: [52, 44] },
  ];
  return (
    <div className="fixed left-0 top-0 hidden h-screen w-64 flex-col border-r border-slate-200/80 bg-white lg:flex">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <Skeleton className="h-10 w-10 rounded-md" />
        <div className="space-y-1.5">
          <Skeleton className="h-3.5 w-28 rounded-md" />
          <Skeleton className="h-2.5 w-36 rounded-md" />
        </div>
      </div>
      <div className="flex-1 space-y-6 px-3 pt-2">
        {sections.map((section, sectionIndex) => (
          <div key={sectionIndex}>
            <Skeleton className="mx-3 mb-3 h-2.5 w-16 rounded" />
            <div className="space-y-1">
              {section.items.map((width, index) => (
                <div key={index} className={`flex items-center gap-3 rounded-md px-3 py-2.5 ${sectionIndex === 0 && index === 0 ? 'bg-[#eef1fb]' : ''}`}>
                  <Skeleton className="h-8 w-8 rounded-md" />
                  <Skeleton className="h-3.5 rounded-md" style={{ width: `${width}px` }} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TopBarSkeleton() {
  return (
    <div className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="flex items-center justify-between gap-4 px-6 py-3.5">
        <div>
          <Skeleton className="h-5 w-44 rounded-md" />
          <Skeleton className="mt-2 h-3.5 w-72 rounded-md" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="hidden h-10 w-44 rounded-md md:block" />
          <Skeleton className="h-9 w-9 rounded-full" />
          <Skeleton className="hidden h-3.5 w-24 rounded-md lg:block" />
        </div>
      </div>
    </div>
  );
}

// Full app frame shown while the session is being checked right after login.
export function AppShellSkeleton({ pathname = '/' }) {
  return (
    <div className="flex min-h-screen bg-[#f5f6fb]" role="status" aria-live="polite">
      <span className="sr-only">Loading your workspace…</span>
      <SidebarSkeleton />
      <div className="min-w-0 flex-1 lg:ml-64">
        <TopBarSkeleton />
        <PageSkeletonFor pathname={pathname} />
      </div>
    </div>
  );
}

// ─────────── Dashboard (Overview page) ───────────

const CARD = 'rounded-lg border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]';

function StatCardSkeleton() {
  return (
    <div className={`${CARD} p-5`}>
      <div className="flex items-start justify-between">
        <div>
          <Skeleton className="h-3.5 w-24 rounded-md" />
          <Skeleton className="mt-3 h-8 w-16 rounded-md" />
        </div>
        <Skeleton className="h-10 w-10 rounded-md" />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Skeleton className="h-1.5 flex-1 rounded-full" />
        <Skeleton className="h-3 w-9 rounded" />
      </div>
      <Skeleton className="mt-3 h-3 w-28 rounded-md" />
    </div>
  );
}

function SystemCardSkeleton() {
  return (
    <div className={CARD}>
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-md" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-40 rounded-md" />
            <Skeleton className="h-3 w-52 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-3.5 w-16 rounded-md" />
      </div>
      <div className="grid items-center gap-6 p-6 sm:grid-cols-[176px_1fr]">
        <div className="relative mx-auto h-[176px] w-[176px]">
          <div className="skeleton absolute inset-0 rounded-full" />
          <div className="absolute inset-[24px] rounded-full bg-white" />
        </div>
        <div className="space-y-1.5">
          {[88, 64, 52].map((width) => (
            <div key={width} className="flex items-center justify-between px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-2.5 w-2.5 rounded-full" />
                <Skeleton className="h-3.5 rounded-md" style={{ width: `${width}px` }} />
              </div>
              <Skeleton className="h-4 w-14 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="min-h-screen px-4 pb-10 pt-4 sm:px-6 sm:pt-6" role="status" aria-live="polite">
      <span className="sr-only">Loading dashboard…</span>
      <div className="mx-auto max-w-[1600px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Skeleton className="h-5 w-56 rounded-md" />
            <Skeleton className="mt-2.5 h-3.5 w-64 rounded-md" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-9 w-24 rounded-md" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <StatCardSkeleton key={index} />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SystemCardSkeleton />
          <SystemCardSkeleton />
        </div>
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
          <div className={`${CARD} p-6`}>
            <Skeleton className="h-4 w-40 rounded-md" />
            <Skeleton className="mt-2 h-3 w-56 rounded-md" />
            <div className="mt-4">
              <ChartSkeleton height={240} />
            </div>
          </div>
          <div className={`${CARD} p-6`}>
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="mt-2 h-3 w-48 rounded-md" />
            <div className="mt-5 flex items-center gap-5">
              <div className="relative h-[132px] w-[132px]">
                <div className="skeleton absolute inset-0 rounded-full" />
                <div className="absolute inset-[12px] rounded-full bg-white" />
              </div>
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-full rounded-md" />
                <Skeleton className="h-3.5 w-2/3 rounded-md" />
              </div>
            </div>
            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-8 w-full rounded-md" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────── Reusable pieces ───────────

// An area-chart shaped placeholder: grid lines, a soft wave, and axis labels.
export function ChartSkeleton({ height = 240 }) {
  return (
    <div className="relative w-full overflow-hidden rounded-md" style={{ height }} role="status" aria-label="Loading chart">
      <div className="absolute inset-0 flex flex-col justify-between py-2 pl-10 pr-2">
        {[0, 1, 2, 3, 4].map((line) => (
          <div key={line} className="border-t border-dashed border-slate-200" />
        ))}
      </div>
      <div className="absolute bottom-7 left-1 top-1 flex flex-col justify-between">
        {[0, 1, 2, 3].map((tick) => (
          <Skeleton key={tick} className="h-2.5 w-6 rounded" />
        ))}
      </div>
      <svg className="absolute bottom-7 left-10 right-2 top-4 h-[calc(100%-2.75rem)] w-[calc(100%-3rem)]" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="skeleton-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cbd5e1" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.05" />
          </linearGradient>
        </defs>
        <path className="skeleton-wave" d="M0 70 C 40 40, 70 80, 110 50 S 180 20, 220 45 S 280 60, 300 30 L 300 100 L 0 100 Z" fill="url(#skeleton-area)" />
        <path className="skeleton-wave" d="M0 70 C 40 40, 70 80, 110 50 S 180 20, 220 45 S 280 60, 300 30" fill="none" stroke="#cbd5e1" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="absolute bottom-1 left-10 right-2 flex justify-between">
        {[0, 1, 2, 3, 4].map((tick) => (
          <Skeleton key={tick} className="h-2.5 w-10 rounded" />
        ))}
      </div>
    </div>
  );
}

// Rows of shimmering cells for tables and lists.
export function TableSkeleton({ rows = 6, columns = 5, withHeader = true }) {
  const widths = ['70%', '55%', '85%', '45%', '60%', '75%', '50%'];
  return (
    <div className="w-full" role="status" aria-label="Loading">
      {withHeader ? (
        <div className="flex gap-4 border-b border-slate-200 px-4 py-3">
          {Array.from({ length: columns }).map((_, col) => (
            <div key={col} className="flex-1">
              <Skeleton className="h-3 w-2/3 rounded" />
            </div>
          ))}
        </div>
      ) : null}
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="flex items-center gap-4 border-b border-slate-100 px-4 py-3.5" style={{ opacity: 1 - row * (0.5 / rows) }}>
          {Array.from({ length: columns }).map((__, col) => (
            <div key={col} className="flex-1">
              {col === columns - 1 ? (
                <Skeleton className="h-6 w-20 rounded-full" />
              ) : (
                <Skeleton className="h-3.5 rounded" style={{ width: widths[(row + col) % widths.length] }} />
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ─────────── Menu pages ───────────

function PageFrame({ label, children, narrow = false }) {
  return (
    <div className="min-h-screen px-4 pb-10 pt-4 sm:px-6 sm:pt-6" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className={`mx-auto ${narrow ? 'max-w-5xl' : 'max-w-[1600px]'} space-y-6`}>{children}</div>
    </div>
  );
}

function MetricRowSkeleton({ count = 4 }) {
  const cols = count === 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2 xl:grid-cols-4';
  return (
    <div className={`grid grid-cols-1 gap-4 ${cols}`}>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className={`${CARD} p-5`}>
          <div className="flex items-start justify-between">
            <div>
              <Skeleton className="h-3.5 w-28 rounded-md" />
              <Skeleton className="mt-3 h-8 w-14 rounded-md" />
            </div>
            <Skeleton className="h-10 w-10 rounded-md" />
          </div>
          <Skeleton className="mt-4 h-3 w-24 rounded-md" />
        </div>
      ))}
    </div>
  );
}

function PanelHeaderSkeleton({ action = true }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-md" />
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-32 rounded-md" />
          <Skeleton className="h-3 w-20 rounded-md" />
        </div>
      </div>
      {action ? <Skeleton className="h-10 w-32 rounded-md" /> : null}
    </div>
  );
}

function PaginationSkeleton() {
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5">
      <Skeleton className="h-3.5 w-36 rounded-md" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-9 w-9 rounded-md" />
        <Skeleton className="h-3.5 w-20 rounded-md" />
        <Skeleton className="h-9 w-9 rounded-md" />
      </div>
    </div>
  );
}

function SwitchSkeleton({ width = 'w-56' }) {
  return <Skeleton className={`h-10 ${width} rounded-md`} />;
}

// MX Outgoing Files / MT Outgoing Files
export function FilesPageSkeleton() {
  return (
    <PageFrame label="Loading files…">
      <MetricRowSkeleton count={4} />
      <div className={`overflow-hidden ${CARD}`}>
        <PanelHeaderSkeleton />
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3.5">
          <Skeleton className="h-10 min-w-[240px] flex-1 rounded-md" />
          <Skeleton className="h-10 w-44 rounded-md" />
        </div>
        <TableSkeleton rows={6} columns={8} />
        <PaginationSkeleton />
      </div>
    </PageFrame>
  );
}

// Activity & Analytics
export function ActivitySkeleton() {
  return (
    <PageFrame label="Loading activity…">
      <SwitchSkeleton />
      <MetricRowSkeleton count={3} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className={`overflow-hidden xl:col-span-2 ${CARD}`}>
          <PanelHeaderSkeleton action={false} />
          <div className="p-5"><ChartSkeleton height={300} /></div>
        </div>
        <div className="space-y-6">
          <div className={`overflow-hidden ${CARD}`}>
            <PanelHeaderSkeleton action={false} />
            <div className="p-5">
              <div className="relative mx-auto h-[180px] w-[180px]">
                <div className="skeleton absolute inset-0 rounded-full" />
                <div className="absolute inset-[24px] rounded-full bg-white" />
              </div>
              <div className="mt-5 space-y-3">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center justify-between px-3">
                    <Skeleton className="h-3.5 w-24 rounded-md" />
                    <Skeleton className="h-3.5 w-14 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className={`overflow-hidden ${CARD}`}>
            <PanelHeaderSkeleton action={false} />
            <div className="space-y-3 p-5">
              <Skeleton className="h-8 w-20 rounded-md" />
              <Skeleton className="h-2 w-full rounded-full" />
              <Skeleton className="h-3 w-28 rounded-md" />
            </div>
          </div>
        </div>
      </div>
      <div className={`overflow-hidden ${CARD}`}>
        <PanelHeaderSkeleton action={false} />
        <div className="p-5">
          <div className="mb-4 flex flex-wrap gap-3">
            <Skeleton className="h-10 min-w-[240px] flex-1 rounded-md" />
            <Skeleton className="h-10 w-40 rounded-md" />
            <Skeleton className="h-10 w-40 rounded-md" />
          </div>
          <div className="overflow-hidden rounded-md border border-slate-200/80">
            <TableSkeleton rows={5} columns={9} />
          </div>
        </div>
      </div>
    </PageFrame>
  );
}

// Backup Management
export function BackupSkeleton() {
  return (
    <PageFrame label="Loading backups…">
      <SwitchSkeleton width="w-48" />
      <MetricRowSkeleton count={3} />
      <div className={`overflow-hidden ${CARD}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-md" />
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-32 rounded-md" />
              <Skeleton className="h-3 w-48 rounded-md" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-40 rounded-md" />
            <Skeleton className="h-10 w-36 rounded-md" />
          </div>
        </div>
        <TableSkeleton rows={5} columns={5} />
        <PaginationSkeleton />
      </div>
    </PageFrame>
  );
}

// System Configuration
export function SetupSkeleton() {
  return (
    <PageFrame label="Loading configuration…" narrow>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SwitchSkeleton width="w-60" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24 rounded-md" />
          <Skeleton className="h-10 w-36 rounded-md" />
        </div>
      </div>
      <div className={`overflow-hidden ${CARD}`}>
        <PanelHeaderSkeleton action={false} />
        <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
          {[0, 1].map((field) => (
            <div key={field}>
              <Skeleton className="h-3.5 w-36 rounded-md" />
              <Skeleton className="mt-2 h-10 w-full rounded-md" />
              <Skeleton className="mt-2 h-3 w-64 rounded-md" />
            </div>
          ))}
        </div>
      </div>
      <div className={`overflow-hidden ${CARD}`}>
        <PanelHeaderSkeleton action={false} />
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-4 border-b border-slate-100 px-5 py-3.5 last:border-b-0">
            <Skeleton className="h-9 w-40 rounded-md" />
            <Skeleton className="h-9 flex-1 rounded-md" />
            <Skeleton className="h-9 w-28 rounded-md" />
            <Skeleton className="h-8 w-16 rounded-md" />
          </div>
        ))}
      </div>
      <div className={`overflow-hidden ${CARD}`}>
        <PanelHeaderSkeleton />
        <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-2">
          {[0, 1].map((card) => (
            <div key={card} className="rounded-lg border border-slate-200/80 p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-md" />
                <div className="space-y-2">
                  <Skeleton className="h-3.5 w-32 rounded-md" />
                  <Skeleton className="h-3 w-20 rounded-md" />
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <Skeleton className="h-3.5 w-40 rounded-md" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </PageFrame>
  );
}

// Picks the skeleton that matches a route.
export function PageSkeletonFor({ pathname = '/' }) {
  if (pathname.startsWith('/mxFiles') || pathname.startsWith('/mtFiles')) return <FilesPageSkeleton />;
  if (pathname.startsWith('/activity')) return <ActivitySkeleton />;
  if (pathname.startsWith('/backup')) return <BackupSkeleton />;
  if (pathname.startsWith('/setup')) return <SetupSkeleton />;
  if (pathname.startsWith('/reports')) return <ReportsSkeleton />;
  return <DashboardSkeleton />;
}

// Reports
export function ReportsSkeleton() {
  return (
    <PageFrame label="Loading reports…">
      <div className={`${CARD} p-6`}>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-32 rounded" />
            <Skeleton className="h-7 w-80 rounded-md" />
            <Skeleton className="h-3 w-64 rounded" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-[86px] w-[86px] rounded-full" />
            <Skeleton className="h-10 w-36 rounded-md" />
            <Skeleton className="h-10 w-24 rounded-md" />
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-end gap-4 border-t border-slate-100 pt-5">
          {[40, 40, 44, 24].map((w, i) => <Skeleton key={i} className="h-10 rounded-md" style={{ width: `${w * 4}px` }} />)}
          <Skeleton className="h-10 w-28 rounded-md" />
        </div>
      </div>
      <ReportDocumentSkeleton />
    </PageFrame>
  );
}

export function ReportDocumentSkeleton() {
  return (
    <div className={`overflow-hidden ${CARD}`}>
      <div className="flex items-center justify-between bg-linear-to-r from-[#7c3aed]/80 to-[#2563eb]/80 px-6 py-4">
        <div className="skeleton-on-dark h-4 w-64 rounded-md" />
        <div className="skeleton-on-dark h-3 w-72 rounded-md" />
      </div>
      <div className="p-5"><TableSkeleton rows={4} columns={7} /></div>
      <div className="border-t border-slate-200 p-5"><TableSkeleton rows={6} columns={8} /></div>
    </div>
  );
}

export function EnquirySkeleton() {
  return (
    <PageFrame label="Loading enquiry…">
      <div className={`${CARD} p-6`}>
        <div className="flex gap-3">
          <Skeleton className="h-12 flex-1 rounded-md" />
          <Skeleton className="h-12 w-36 rounded-md" />
          <Skeleton className="h-12 w-24 rounded-md" />
        </div>
        <div className="mt-4 flex gap-4">
          <Skeleton className="h-10 w-40 rounded-md" />
          <Skeleton className="h-10 w-44 rounded-md" />
        </div>
      </div>
      <div className={`${CARD}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-40 rounded" />
            <Skeleton className="h-3 w-56 rounded" />
          </div>
          <Skeleton className="h-7 w-48 rounded-md" />
        </div>
        <div className="p-4"><TableSkeleton rows={8} columns={8} /></div>
      </div>
    </PageFrame>
  );
}
