'use client';

import { useState, useMemo, useEffect } from 'react';
import { TrendingUp, CheckCircle, Clock, AlertCircle, Filter, X, Download, Search, ChevronLeft, ChevronRight, FileSpreadsheet, FileText, FileText as FileTextIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { API_BASE_URL, authFetch, withAuthConfig } from '../../lib/api';
import { toast as notify } from 'react-toastify';
import { useDashboardDate } from '../components/DashboardDateContext';
import { useRole } from '../../lib/useRole';
import { formatRange } from '../components/DateRangePicker';
import { currencyTotals, downloadCsv, downloadPdf } from '../../lib/exportTable';
import { FilesPageSkeleton, TableSkeleton } from '../components/Skeletons';
import { useInitialLoad } from '../components/useInitialLoad';
import {
  AccountCell, Button, PrintButton, isPastDate, EmptyState, MetricCard, Page, Pagination, Panel,
  SearchInput, SelectInput, StatusPill, TABLE, Tag, Toolbar,
} from '../components/ui';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const API_BASE = `${API_BASE_URL}/mx-reports`;

const CURRENCY_OPTIONS = [
  { value: 'all', label: 'All Currencies' },
  { value: 'EUR', label: 'EUR' },
  { value: 'USD', label: 'USD' },
  { value: 'GBP', label: 'GBP' },
  { value: 'KES', label: 'KES' },
  { value: 'LRD', label: 'LRD' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'printed', label: 'Printed' },
  { value: 'pending', label: 'Pending' },
];

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

// Map API file to our format
function mapApiFile(file) {
  const status = file.is_printed === 'F' ? 'printed' : 'pending';

  return {
    id: String(file.mx_id),
    name: file.file_name,
    uploadedAt: new Date(file.created_at),
    status,
    referenceNumber: file.mx_id ? `MX-${file.mx_id}` : undefined,
    currency: file.currency || null,
    amount: file.amount || null,
    senderAccount: file.debtor_account || null,
    receiverAccount: file.creditor_account || null,
    messageType: file.message_type || null,
    printedAt: file.printed_at || null,
  };
}

function parseAccountDisplay(accountValue) {
  const raw = String(accountValue || '').trim();
  if (!raw) {
    return { name: 'Account Name Unavailable', number: 'N/A' };
  }

  const numberMatch = raw.match(/^\/?\d+/);
  const number = numberMatch ? numberMatch[0] : 'N/A';
  const name = raw.replace(/^\/?\d+\s*/, '').trim();

  return {
    name: name || raw,
    number,
  };
}

function formatAmount(value) {
  const numeric = Number(String(value ?? '').replace(/,/g, ''));
  if (!Number.isFinite(numeric)) {
    return '0.00';
  }

  return numeric.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
// Coloured export icons: green spreadsheet (Excel / CSV) and red document (PDF).
const ExcelIcon = (props) => <FileSpreadsheet {...props} color="#16a34a" />;
const PdfIcon = (props) => <FileText {...props} color="#dc2626" />;

export default function Home() {
  const { mxDate: selectedDate } = useDashboardDate();
  const { canAct } = useRole(); // VIEWER: no Print column

  // State
  const [stats, setStats] = useState({
    total: 0,
    printed: 0,
    pending: 0,
    failed: 0,
    moved: 0,
    successfulMoves: 0,
    failedMoves: 0,
  });

  const [historicalStats, setHistoricalStats] = useState({
    total: 0,
    printed: 0,
    pending: 0,
    failed: 0,
    moved: 0,
    successfulMoves: 0,
    failedMoves: 0,
  });

  const [dailyStats, setDailyStats] = useState({
    printed: { total_printed: 0, unique_currencies: 0, total_amount: 0 },
    pending: { total_pending: 0, unique_currencies: 0, total_amount: 0 },
    failed: { total_failed: 0, unique_currencies: 0, total_amount: 0 },
    moved: {
      total_moved: 0,
      successful_moves: 0,
      failed_moves: 0,
      total_size_bytes: 0,
    },
  });

  const [tableData, setTableData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [activeTab, setActiveTab] = useState('printed');
  const [currentPage, setCurrentPage] = useState(1);

  const [filters, setFilters] = useState({
    status: 'all',
    currency: 'all',
    sender: 'All Senders',
    receiver: 'All Receivers',
  });

  const recordsPerPage = 6;

  // ---------------------------------------------------------------------------
  // API Functions
  // ---------------------------------------------------------------------------

  // Fetch today's dashboard stats
  const fetchDashboardStats = async () => {
    try {
      setLoadingFiles(true);
      const response = await axios.get(`${API_BASE}/dashboard-stats`, withAuthConfig());
      const data = response.data?.data;
      setStats({
        total: data?.totals?.total_files || 0,
        printed: data?.daily_stats?.printed?.total_printed || 0,
        pending: data?.daily_stats?.pending?.total_pending || 0,
        failed: data?.daily_stats?.failed?.total_failed || 0,
        moved: data?.daily_stats?.moved?.total_moved || 0,
        successfulMoves: data?.daily_stats?.moved?.successful_moves || 0,
        failedMoves: data?.daily_stats?.moved?.failed_moves || 0,
      });

      setDailyStats({
        printed: data?.daily_stats?.printed || { total_printed: 0, unique_currencies: 0, total_amount: 0 },
        pending: data?.daily_stats?.pending || { total_pending: 0, unique_currencies: 0, total_amount: 0 },
        failed: data?.daily_stats?.failed || { total_failed: 0, unique_currencies: 0, total_amount: 0 },
        moved: data?.daily_stats?.moved || { total_moved: 0, successful_moves: 0, failed_moves: 0, total_size_bytes: 0 },
      });

      const rawFiles = data?.daily_transactions?.todays_files || [];
      setTableData(rawFiles.map(mapApiFile));
      
      // Update total to match actual file count
      setStats(prev => ({ ...prev, total: rawFiles.length }));
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      toast.error('Failed to load dashboard statistics');
    } finally {
      setLoadingFiles(false);
    }
  };

  // Fetch stats for a specific date
  const fetchStatsByDate = async (date) => {
    try {
      setLoadingFiles(true);
      const response = await axios.get(`${API_BASE}/stats-by-date`, withAuthConfig({ params: { date } }));
      const data = response.data?.data;
      
      console.log('Stats by date response:', data);
          
      setHistoricalStats({
        total: data?.stats?.total?.total_files || 0,
        printed: data?.stats?.printed?.total_printed || 0,
        pending: data?.stats?.pending?.total_pending || 0,
        failed: data?.stats?.failed?.total_failed || 0,
        moved: data?.stats?.moved?.total_moved || 0,
        successfulMoves: data?.stats?.moved?.successful_moves || 0,
        failedMoves: data?.stats?.moved?.failed_moves || 0,
      });

      setDailyStats({
        total: data?.stats?.total?.total_files || 0,
        printed: data?.stats?.printed || { total_printed: 0, unique_currencies: 0, total_amount: 0 },
        pending: data?.stats?.pending || { total_pending: 0, unique_currencies: 0, total_amount: 0 },
        failed: data?.stats?.failed || { total_failed: 0, unique_currencies: 0, total_amount: 0 },
        moved: data?.stats?.moved || { total_moved: 0, successful_moves: 0, failed_moves: 0, total_size_bytes: 0 },
      });

      const rawFiles = data?.files || [];
      setTableData(rawFiles.map(mapApiFile));
      
      // Update total to match actual file count
      setHistoricalStats(prev => ({ ...prev, total: rawFiles.length }));
    } catch (error) {
      console.error('Error fetching stats by date:', error);
      toast.error('Failed to fetch stats for selected date');
    } finally {
      setLoadingFiles(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Effects
  // ---------------------------------------------------------------------------

  // Live "today" figures are only needed when no date is selected; otherwise the
  // selected range (below) fills the page, and this must not overwrite it.
  useEffect(() => {
    if (!selectedDate) fetchDashboardStats();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle date changes
  useEffect(() => {
    if (!selectedDate) {
      setHistoricalStats({ total: 0, printed: 0, pending: 0, failed: 0, moved: 0, successfulMoves: 0, failedMoves: 0 });
      return;
    }

    fetchStatsByDate(selectedDate);
  }, [selectedDate]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters.status, filters.currency, filters.sender, filters.receiver, searchTerm]);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'printed':
        return 'text-green-600 bg-green-50 dark:bg-green-900/20';
      case 'pending':
        return 'text-orange-600 bg-orange-50 dark:bg-orange-900/20';
      case 'moved':
        return 'text-blue-600 bg-blue-50 dark:bg-blue-900/20';
      default:
        return 'text-gray-600 bg-gray-50 dark:bg-gray-900/20';
    }
  };

  // ---------------------------------------------------------------------------
  // Filtering Logic
  // ---------------------------------------------------------------------------

  const filteredFiles = useMemo(() => {
    return tableData.filter((file) => {
      // Search term matching
      const term = searchTerm.toLowerCase();
      const matchesSearch =
        !term ||
        file.name?.toLowerCase().includes(term) ||
        file.referenceNumber?.toLowerCase().includes(term) ||
        file.currency?.toLowerCase().includes(term) ||
        file.senderAccount?.toLowerCase().includes(term) ||
        file.receiverAccount?.toLowerCase().includes(term) ||
        file.messageType?.toLowerCase().includes(term) ||
        file.amount?.toString().includes(searchTerm);

      // Filter matching
      const matchesStatus = filters.status === 'all' || file.status === filters.status;
      const matchesCurrency = filters.currency === 'all' || file.currency === filters.currency;
      const matchesSender =
        filters.sender === 'All Senders' || 
        file.senderAccount?.toLowerCase().includes(filters.sender.toLowerCase());
      const matchesReceiver =
        filters.receiver === 'All Receivers' || 
        file.receiverAccount?.toLowerCase().includes(filters.receiver.toLowerCase());

      return matchesSearch && matchesStatus && matchesCurrency && matchesSender && matchesReceiver;
    });
  }, [tableData, searchTerm, filters]);

  // Pagination
  const totalPages = Math.ceil(filteredFiles.length / recordsPerPage);
  const startIndex = (currentPage - 1) * recordsPerPage;
  const paginatedFiles = filteredFiles.slice(startIndex, startIndex + recordsPerPage);

  // ---------------------------------------------------------------------------
  // Export Function
  // ---------------------------------------------------------------------------

  const [exportingPdf, setExportingPdf] = useState(false);
  const EXPORT_COLUMNS = [
    { label: 'ID', weight: 0.5 },
    { label: 'File name', weight: 2.4 },
    { label: 'Message type', weight: 0.9 },
    { label: 'Currency', weight: 0.6 },
    { label: 'Amount', weight: 1.1, align: 'right' },
    { label: 'Sender (debtor)', weight: 1.7 },
    { label: 'Receiver (creditor)', weight: 1.7 },
    { label: 'Status', weight: 0.8, status: true },
    { label: 'Created at', weight: 1.1 },
    { label: 'Printed at', weight: 1.1 },
  ];
  const stamp = (value, readable) => {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return readable ? d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : d.toISOString();
  };
  const exportRows = (readable) =>
    filteredFiles.map((f) => [f.id, f.name, f.messageType || '', f.currency || '', f.amount || '', f.senderAccount || '', f.receiverAccount || '', f.status, stamp(f.uploadedAt, readable), stamp(f.printedAt, readable)]);
  const exportSubtitle = () =>
    [
      `Period: ${formatRange(selectedDate)}`,
      filters.status !== 'all' ? `Status: ${filters.status}` : null,
      filters.currency !== 'all' ? `Currency: ${filters.currency}` : null,
      filters.sender !== 'All Senders' ? `Sender: ${filters.sender}` : null,
      filters.receiver !== 'All Receivers' ? `Receiver: ${filters.receiver}` : null,
      searchTerm ? `Search: "${searchTerm}"` : null,
    ].filter(Boolean).join('  ·  ');

  const handleExport = () => {
    if (!filteredFiles.length) {
      notify.info('There are no files to export for these filters.');
      return;
    }
    downloadCsv({ fileName: `mx-files-${new Date().toISOString().slice(0, 10)}.csv`, columns: EXPORT_COLUMNS, rows: exportRows(false) });
  };

  const handleExportPdf = async () => {
    if (!filteredFiles.length) {
      notify.info('There are no files to export for these filters.');
      return;
    }
    setExportingPdf(true);
    try {
      const name = await downloadPdf({
        title: 'MX Outgoing Files Report',
        description: `This report lists the outgoing MX (ISO 20022) payment files for ${formatRange(selectedDate)}, with their amounts, parties and print status.`,
        subtitle: exportSubtitle().replace(/^Period: [^·]*(·\s*)?/, '') ? `Filters: ${exportSubtitle().replace(/^Period: [^·]*(·\s*)?/, '')}.` : '',
        totals: currencyTotals(filteredFiles, (f) => f.currency, (f) => f.amount),
        columns: [
          { label: 'File Name', weight: 2.2 },
          { label: 'Type', weight: 0.8, align: 'center' },
          { label: 'Ccy', weight: 0.55, align: 'center' },
          { label: 'Amount', weight: 1, align: 'right' },
          { label: 'Sender', weight: 1.7 },
          { label: 'Receiver', weight: 1.6 },
          { label: 'Status', weight: 1.2, status: true },
          { label: 'Created', weight: 1.05, align: 'center' },
          { label: 'Printed', weight: 1.05, align: 'center' },
        ],
        // same rows as the table on screen, without the internal ID column
        rows: exportRows(true).map((r) => r.slice(1)),
      });
      notify.success(`PDF downloaded: ${name}`);
    } catch (error) {
      notify.error(`Couldn't export the PDF: ${error.message}`, { autoClose: 9000 });
    } finally {
      setExportingPdf(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const view = selectedDate ? historicalStats : stats;
  const pastDate = isPastDate(selectedDate);
  const showSkeleton = useInitialLoad(loadingFiles);

  // Manual print (fallback when auto-print fails)
  const [printingId, setPrintingId] = useState(null);
  const [printedIds, setPrintedIds] = useState(() => new Set());
  const printFile = async (file) => {
    setPrintingId(file.id);
    try {
      const response = await authFetch(`${API_BASE_URL}/mx-reports/print/${encodeURIComponent(file.id)}`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.errorMessage || response.statusText);
      setPrintedIds((current) => new Set(current).add(file.id));
      notify.success(`${data.fileName || file.name} sent to ${data.printer || "the printer"}${data.jobId ? ` (job #${data.jobId})` : ""}`);
    } catch (error) {
      notify.error(`Couldn't print ${file.name}: ${error.message}`, { autoClose: 9000 });
    } finally {
      setPrintingId(null);
    }
  };

  if (showSkeleton) return <FilesPageSkeleton />;

  return (
    <Page>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total MX files" value={view.total} tone="navy" hint={pastDate ? (String(selectedDate).includes('..') ? 'For the selected period' : 'For the selected date') : 'For today'} delay="40ms" />
        <MetricCard label="Successfully moved" value={view.moved} tone="success" hint={pastDate ? (String(selectedDate).includes('..') ? 'For the selected period' : 'For the selected date') : 'For today'} delay="90ms" />
        <MetricCard label="In processing" value={view.pending} tone="pending" hint="Waiting to print" delay="140ms" />
        <MetricCard label="Failed transfers" value={view.failed} tone="failed" hint={view.failed > 0 ? 'Requires attention' : 'All clear'} delay="190ms" />
      </div>

      {/* Table Section */}
      <Panel
        title="MX files"
        subtitle={`${filteredFiles.length.toLocaleString()} ${filteredFiles.length === 1 ? 'file' : 'files'}${searchTerm || filters.status !== 'all' ? ' match your filters' : ''}`}
        icon={FileTextIcon}
        tone="info"
        delay="240ms"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button icon={ExcelIcon} onClick={handleExport} disabled={!filteredFiles.length}>
              Export CSV
            </Button>
            <Button icon={PdfIcon} onClick={handleExportPdf} disabled={!filteredFiles.length || exportingPdf}>
              {exportingPdf ? 'Preparing PDF…' : 'Export PDF'}
            </Button>
          </div>
        }
      >
        <Toolbar>
          <SearchInput
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by sender, receiver, currency, amount, message type…"
          />
          <SelectInput value={filters.status} onChange={(e) => setFilter('status', e.target.value)} className="w-44">
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectInput>
        </Toolbar>

        {loadingFiles && tableData.length === 0 ? (
          <TableSkeleton rows={6} columns={8} />
        ) : (
          <div className={TABLE.wrap}>
            <table className={TABLE.table}>
              <thead>
                <tr className={TABLE.headRow}>
                  <th className={TABLE.th}>File name</th>
                  <th className={TABLE.th}>Sender account</th>
                  <th className={TABLE.th}>Receiver account</th>
                  <th className={TABLE.th}>Message type</th>
                  <th className={`${TABLE.th} text-right`}>Amount</th>
                  <th className={TABLE.th}>Currency</th>
                  <th className={TABLE.th}>Timestamp</th>
                  <th className={TABLE.th}>Status</th>
                  {canAct ? <th className={`${TABLE.th} text-right`}>Print</th> : null}
                </tr>
              </thead>
              <tbody>
                {paginatedFiles.length > 0 ? (
                  paginatedFiles.map((file, rowIndex) => {
                    const sender = parseAccountDisplay(file.senderAccount);
                    const receiver = parseAccountDisplay(file.receiverAccount);
                    return (
                      <tr key={`${file.id}-${startIndex + rowIndex}`} className={TABLE.row}>
                        <td className={`${TABLE.td} max-w-[260px]`}>
                          <p className="truncate font-medium text-slate-900" title={file.name}>{file.name}</p>
                        </td>
                        <td className={TABLE.td}><AccountCell name={sender.name} number={sender.number} /></td>
                        <td className={TABLE.td}><AccountCell name={receiver.name} number={receiver.number} /></td>
                        <td className={TABLE.td}>{file.messageType ? <Tag tone="violet">{file.messageType}</Tag> : <span className="text-slate-400">N/A</span>}</td>
                        <td className={`${TABLE.td} text-right font-semibold tabular-nums text-slate-900`}>{formatAmount(file.amount)}</td>
                        <td className={TABLE.td}>{file.currency ? <Tag>{file.currency}</Tag> : <span className="text-slate-400">N/A</span>}</td>
                        <td className={`${TABLE.td} whitespace-nowrap text-slate-500`}>{new Date(file.uploadedAt).toLocaleString()}</td>
                        <td className={TABLE.td}><StatusPill status={printedIds.has(file.id) ? "printed" : file.status} /></td>
                        {canAct ? (
                          <td className={`${TABLE.td} text-right`}>
                            <PrintButton
                              printed={file.status === "printed" || printedIds.has(file.id)}
                              printing={printingId === file.id}
                              disabled={(printingId !== null && printingId !== file.id) || typeof file.id === "number" && !Number.isInteger(file.id)}
                              onClick={() => printFile(file)}
                            />
                          </td>
                        ) : null}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={canAct ? 9 : 8}>
                      <EmptyState
                        icon={Search}
                        title={tableData.length === 0 ? 'No MX files for this date' : 'No files match your search'}
                        text={tableData.length === 0 ? 'Files will appear here as they are picked up.' : 'Try a different search term or status.'}
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          from={filteredFiles.length === 0 ? 0 : startIndex + 1}
          to={Math.min(startIndex + recordsPerPage, filteredFiles.length)}
          total={filteredFiles.length}
          onPrev={() => setCurrentPage(Math.max(1, currentPage - 1))}
          onNext={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
          prevDisabled={currentPage === 1}
          nextDisabled={currentPage >= totalPages}
        />
      </Panel>
    </Page>
  );
}
