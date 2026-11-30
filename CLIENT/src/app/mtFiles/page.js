"use client";

import React, { useState, useEffect } from "react";
import { Search, Download, ChevronLeft, ChevronRight, ArrowRightLeft, FileSpreadsheet, FileText } from "lucide-react";
import { FilesPageSkeleton, TableSkeleton } from "../components/Skeletons";
import { useInitialLoad } from "../components/useInitialLoad";
import {
  AccountCell, Button, PrintButton, isPastDate, EmptyState, MetricCard, Page, Pagination, Panel,
  SearchInput, SelectInput, StatusPill, TABLE, Tag, Toolbar,
} from "../components/ui";
import { API_BASE_URL, authFetch } from "../../lib/api";
import { toast as notify } from "react-toastify";
import { useDashboardDate } from '../components/DashboardDateContext';
import { useRole } from '../../lib/useRole';
import { formatRange } from '../components/DateRangePicker';
import { currencyTotals, downloadCsv, downloadPdf } from '../../lib/exportTable';

// Coloured export icons: green spreadsheet (Excel / CSV) and red document (PDF).
const ExcelIcon = (props) => <FileSpreadsheet {...props} color="#16a34a" />;
const PdfIcon = (props) => <FileText {...props} color="#dc2626" />;

export default function OutgoingMTFiles() {
  const { mtDate: viewDate } = useDashboardDate();
  const { canAct } = useRole(); // VIEWER: no Print column
  const [searchTerm, setSearchTerm] = useState("");
  const [senderFilter, setSenderFilter] = useState("All Senders");
  const [receiverFilter, setReceiverFilter] = useState("All Receivers");
  const [currencyFilter, setCurrencyFilter] = useState("All Currencies");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState("printed");
  const [ stats, setStats] = useState({
    totalFiles:{ count: 0, status: "Loading..." },
    successfullyMoved: { count: 0, status: "Loading..." },
    inProcessing: { count: "0", status: "Loading..." },
    failedTransfers: { count: "0", status: "Loading..." },
  });
  const [historicalStats, setHistoricalStats] = useState({
    totalFiles:{ count: 0, status: "Loading..." },
    successfullyMoved: { count: 0, status: "Loading..." },
    inProcessing: { count: "0", status: "Loading..." },
    failedTransfers: { count: "0", status: "Loading..." },
  });
  const [tableData, setTableData] = useState([]);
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
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState([]);
  const recordsPerPage = 6;

  const parseAccountDisplay = (accountValue) => {
    const raw = String(accountValue || "").trim();
    if (!raw) {
      return { name: "Account Name Unavailable", number: "N/A" };
    }

    const numberMatch = raw.match(/^\/?\d+/);
    const number = numberMatch ? numberMatch[0] : "N/A";
    const name = raw.replace(/^\/?\d+\s*/, "").trim();

    return {
      name: name || raw,
      number,
    };
  };

  const formatAmount = (value) => {
    const numeric = Number(String(value ?? "").replace(/,/g, ""));
    if (!Number.isFinite(numeric)) {
      return "0.00";
    }

    return numeric.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Fetch stats for a specific date
  const fetchStatsByDate = async (date) => {
    try {
      setLoading(true);
      const response = await authFetch(`${API_BASE_URL}/mtFileTransfer/stats-by-date?date=${date}`);
      if (!response.ok) {
        throw new Error(`API returned status: ${response.status}`);
      }
      const data = await response.json();
      const statsData = data.data?.stats;

      setHistoricalStats({
        totalFiles: {
          count: statsData?.total?.total_files || 0,
          status: 'For Selected Date',
        },
        successfullyMoved: {
          count: statsData?.moved?.successful_moves || 0,
          status: 'For Selected Date',
        },
        inProcessing: {
          count: String(statsData?.pending?.total_pending || 0),
          status: 'Waiting to print',
        },
        failedTransfers: {
          count: String(statsData?.moved?.failed_moves || 0),
          status: 'Requires attention',
        },
      });

      const rawFiles = data.data?.files || [];
      const formattedFiles = rawFiles.map((file) => {
        const cleanCustomerName = (name) => {
          if (!name) return "N/A";
          return name.replace(/[\r\n]+/g, " ").trim();
        };

        return {
          id: file.mt_id || Math.random(),
          name: file.file_name || "Unknown",
          receiverAccount: cleanCustomerName(file.beneficiary_customer),
          sender: cleanCustomerName(file.ordering_customer),
          amount: file.amount ? parseFloat(file.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00",
          currency: file.currency || "N/A",
          timestamp: file.created_at ? new Date(file.created_at).toLocaleString() : "N/A",
          status: file.is_printed === "T" ? "PENDING" : file.is_printed === "F" ? "DELIVERED" : "UNKNOWN",
          messageType: file.message_type || "Unknown",
        };
      });

      setTableData(formattedFiles);
    } catch (error) {
      console.error('Error fetching MT stats by date:', error);
      setTableData([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch dashboard stats and today's files from API
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch dashboard stats
        const statsResponse = await authFetch(
          `${API_BASE_URL}/mtFileTransfer/dashboard-stats`,
        );
        if (!statsResponse.ok) {
          throw new Error(`Stats API returned status: ${statsResponse.status}`);
        }
        const statsData = await statsResponse.json();
        console.log("📊 Dashboard data received:", statsData);
        
        // Map API response to stats format
        setStats({
            totalFiles: {
              count: statsData.data?.daily_stats?.total?.total_files || 0,
              status: "In For Today",
            },
          successfullyMoved: {
            count: statsData.data?.daily_stats?.moved?.successful_moves || 0,
            status: " For Today",
          },
          inProcessing: {
            count: String(statsData.data?.daily_stats?.pending?.total_pending|| 0),
            status: "Waiting to print",
          },
          failedTransfers: {
            count: String(statsData.data?.daily_stats?.moved?.failed_moves || 0),
            status: "Requires attention",
          },
        });
        console.log("✓ Stats set:", statsData.data?.daily_stats);
        // Set daily stats for tabs
        setDailyStats(statsData.data?.daily_stats || {});

        // Fetch today's files from dedicated endpoint
        console.log("📄 Fetching today's files from dedicated endpoint...");
        const filesResponse = await authFetch(
          `${API_BASE_URL}/mtFileTransfer/todays-files`
        );
        
        if (!filesResponse.ok) {
          throw new Error(`Files API returned status: ${filesResponse.status}`);
        }
        
        const filesData = await filesResponse.json();
        console.log("📊 Today's files data received:", filesData);

        // Get files from the response
        const todaysFiles = filesData.data?.daily_transactions?.todays_files || [];
        
        console.log("📄 todaysFiles length:", todaysFiles.length);
        console.log("📄 todaysFiles sample:", todaysFiles.length > 0 ? todaysFiles[0] : "No files");
        
        if (!todaysFiles || todaysFiles.length === 0) {
          console.warn("⚠️ No files found in response");
        }
        
        const formattedFiles = todaysFiles.map((file) => {
          // Clean customer names by removing newlines and extra whitespace
          const cleanCustomerName = (name) => {
            if (!name) return "N/A";
            return name.replace(/[\r\n]+/g, " ").trim();
          };

          const formatted = {
            id: file.mt_id || Math.random(),
            name: file.file_name || "Unknown",
            receiverAccount: cleanCustomerName(file.beneficiary_customer),
            sender: cleanCustomerName(file.ordering_customer),
            amount: file.amount ? parseFloat(file.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00",
            currency: file.currency || "N/A",
            timestamp: file.created_at ? new Date(file.created_at).toLocaleString() : "N/A",
            status: file.is_printed === "T" ? "PENDING" : file.is_printed === "F" ? "DELIVERED" : "UNKNOWN",
            messageType: file.message_type || "Unknown",
          };
          console.log("✓ Formatted file:", formatted);
          return formatted;
        });

        console.log("✓ Total formatted files:", formattedFiles.length);
        setFiles(formattedFiles);
      } catch (error) {
        console.error("❌ Error fetching data:", error.message);
        console.error("Full error:", error);
        setFiles([]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchDashboardData();
    
  }, []);

  // Handle date changes
  useEffect(() => {
    if (!viewDate) {
      setHistoricalStats({
        totalFiles:{ count: 0, status: "Loading..." },
        successfullyMoved: { count: 0, status: "Loading..." },
        inProcessing: { count: "0", status: "Loading..." },
        failedTransfers: { count: "0", status: "Loading..." },
      });
      
      return;
    }

    fetchStatsByDate(viewDate);
  }, [viewDate]);
  
  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, senderFilter, receiverFilter, currencyFilter, statusFilter]);
  

  const getStatusColor = (status) => {
    switch (status) {
      case "DELIVERED":
        return "text-green-600 bg-green-50";
      case "PENDING":
        return "text-orange-600 bg-orange-50";
      case "FAILED":
        return "text-red-600 bg-red-50";
      default:
        return "text-gray-600 bg-gray-50";
    }
  };

  // Use correct data source based on whether date is selected
  const dataSource = viewDate ? tableData : files;

  // Filter files based on search term and filters
  const filteredFiles = dataSource.filter((file) => {
    // Search term filter
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = 
      !searchTerm || 
      (file.name && file.name.toLowerCase().includes(searchLower)) ||
      (file.receiverAccount && file.receiverAccount.toLowerCase().includes(searchLower)) ||
      (file.sender && file.sender.toLowerCase().includes(searchLower)) ||
      (file.currency && file.currency.toLowerCase().includes(searchLower)) ||
      (file.messageType && file.messageType.toLowerCase().includes(searchLower)) ||
      (file.amount !== undefined && file.amount !== null && String(file.amount).includes(searchTerm.trim()));

    // Sender filter (not applicable in this data, keeping for future)
    const matchesSender = senderFilter === "All Senders" || file.sender === senderFilter;

    // Receiver filter
    const matchesReceiver = receiverFilter === "All Receivers" || file.receiverAccount === receiverFilter;

    // Currency filter
    const matchesCurrency = currencyFilter === "All Currencies" || file.currency === currencyFilter;

    // Status filter
    const matchesStatus = statusFilter === "All Statuses" || file.status === statusFilter;

    return matchesSearch && matchesSender && matchesReceiver && matchesCurrency && matchesStatus;
  });

  // Export to CSV
  const [exportingPdf, setExportingPdf] = useState(false);
  const EXPORT_COLUMNS = [
    { label: 'File name', weight: 2.4 },
    { label: 'Message type', weight: 0.9 },
    { label: 'Sender', weight: 1.8 },
    { label: 'Receiver account', weight: 1.8 },
    { label: 'Amount', weight: 1.1, align: 'right' },
    { label: 'Currency', weight: 0.6 },
    { label: 'Timestamp', weight: 1.2 },
    { label: 'Status', weight: 0.9, status: true },
  ];
  const exportRows = () =>
    filteredFiles.map((file) => [file.name, file.messageType, file.sender, file.receiverAccount, file.amount, file.currency, file.timestamp, file.status]);
  const exportSubtitle = () =>
    [
      `Period: ${formatRange(viewDate)}`,
      statusFilter !== 'All Statuses' ? `Status: ${statusFilter}` : null,
      currencyFilter !== 'All Currencies' ? `Currency: ${currencyFilter}` : null,
      senderFilter !== 'All Senders' ? `Sender: ${senderFilter}` : null,
      receiverFilter !== 'All Receivers' ? `Receiver: ${receiverFilter}` : null,
      searchTerm ? `Search: "${searchTerm}"` : null,
    ].filter(Boolean).join('  ·  ');

  // Export to CSV (opens in Excel)
  const exportToCSV = () => {
    if (filteredFiles.length === 0) {
      notify.info("There are no files to export for these filters.");
      return;
    }
    downloadCsv({ fileName: `mt-files-${new Date().toISOString().split("T")[0]}.csv`, columns: EXPORT_COLUMNS, rows: exportRows() });
  };

  const exportToPdf = async () => {
    if (filteredFiles.length === 0) {
      notify.info("There are no files to export for these filters.");
      return;
    }
    setExportingPdf(true);
    try {
      const filtersText = exportSubtitle().replace(/^Period: [^·]*(·\s*)?/, "");
      const name = await downloadPdf({
        title: "MT Outgoing Files Report",
        description: `This report lists the outgoing MT (SWIFT FIN) payment files for ${formatRange(viewDate)}, with their amounts, parties and print status.`,
        subtitle: filtersText ? `Filters: ${filtersText}.` : "",
        totals: currencyTotals(filteredFiles, (f) => f.currency, (f) => f.amount),
        columns: [
          { label: "File Name", weight: 2.3 },
          { label: "Type", weight: 0.8, align: "center" },
          { label: "Sender", weight: 1.8 },
          { label: "Receiver", weight: 1.8 },
          { label: "Amount", weight: 1, align: "right" },
          { label: "Ccy", weight: 0.55, align: "center" },
          { label: "Received", weight: 1.15, align: "center" },
          { label: "Status", weight: 1.2, status: true },
        ],
        rows: exportRows(),
      });
      notify.success(`PDF downloaded: ${name}`);
    } catch (error) {
      notify.error(`Couldn't export the PDF: ${error.message}`, { autoClose: 9000 });
    } finally {
      setExportingPdf(false);
    }
  };

  // Pagination
  const totalPages = Math.ceil(filteredFiles.length / recordsPerPage);
  const startIndex = (currentPage - 1) * recordsPerPage;
  const paginatedFiles = filteredFiles.slice(startIndex, startIndex + recordsPerPage);

  const view = viewDate ? historicalStats : stats;
  const pastDate = isPastDate(viewDate);
  const sourceCount = (viewDate ? tableData : files).length;
  const showSkeleton = useInitialLoad(loading);

  // Manual print (fallback when auto-print fails)
  const [printingId, setPrintingId] = useState(null);
  const [printedIds, setPrintedIds] = useState(() => new Set());
  const printFile = async (file) => {
    setPrintingId(file.id);
    try {
      const response = await authFetch(`${API_BASE_URL}/mtFileTransfer/print/${encodeURIComponent(file.id)}`, { method: "POST" });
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
        <MetricCard label="Total MT files" value={view.totalFiles.count} tone="navy" hint={pastDate ? (String(viewDate).includes('..') ? 'For the selected period' : 'For the selected date') : 'For today'} delay="40ms" />
        <MetricCard label="Successfully moved" value={view.successfullyMoved.count} tone="success" hint={pastDate ? (String(viewDate).includes('..') ? 'For the selected period' : 'For the selected date') : 'For today'} delay="90ms" />
        <MetricCard label="In processing" value={view.inProcessing.count} tone="pending" hint="Waiting to print" delay="140ms" />
        <MetricCard label="Failed transfers" value={view.failedTransfers.count} tone="failed" hint={Number(view.failedTransfers.count) > 0 ? 'Requires attention' : 'All clear'} delay="190ms" />
      </div>

      <Panel
        title="MT files"
        subtitle={`${filteredFiles.length.toLocaleString()} ${filteredFiles.length === 1 ? 'file' : 'files'}${searchTerm || statusFilter !== 'All Statuses' ? ' match your filters' : ''}`}
        icon={ArrowRightLeft}
        tone="violet"
        delay="240ms"
        actions={
          <div className="flex flex-wrap gap-2">
            <Button icon={ExcelIcon} onClick={exportToCSV} disabled={!filteredFiles.length}>
              Export CSV
            </Button>
            <Button icon={PdfIcon} onClick={exportToPdf} disabled={!filteredFiles.length || exportingPdf}>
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
          <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option>All Statuses</option>
            <option>DELIVERED</option>
            <option>PENDING</option>
          </SelectInput>
        </Toolbar>

        {loading && sourceCount === 0 ? (
          <TableSkeleton rows={6} columns={8} />
        ) : (
          <div className={TABLE.wrap}>
            <table className={TABLE.table}>
              <thead>
                <tr className={TABLE.headRow}>
                  <th className={TABLE.th}>File name</th>
                  <th className={TABLE.th}>Receiver account</th>
                  <th className={TABLE.th}>Sender account</th>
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
                    const receiver = parseAccountDisplay(file.receiverAccount);
                    const sender = parseAccountDisplay(file.sender);
                    return (
                      <tr key={`${file.id}-${startIndex + rowIndex}`} className={TABLE.row}>
                        <td className={`${TABLE.td} max-w-[260px]`}>
                          <p className="truncate font-medium text-slate-900" title={file.name}>{file.name}</p>
                        </td>
                        <td className={TABLE.td}><AccountCell name={receiver.name} number={receiver.number} /></td>
                        <td className={TABLE.td}><AccountCell name={sender.name} number={sender.number} /></td>
                        <td className={TABLE.td}>{file.messageType ? <Tag tone="violet">{file.messageType}</Tag> : <span className="text-slate-400">N/A</span>}</td>
                        <td className={`${TABLE.td} text-right font-semibold tabular-nums text-slate-900`}>{formatAmount(file.amount)}</td>
                        <td className={TABLE.td}>{file.currency ? <Tag>{file.currency}</Tag> : <span className="text-slate-400">N/A</span>}</td>
                        <td className={`${TABLE.td} whitespace-nowrap text-slate-500`}>{file.timestamp}</td>
                        <td className={TABLE.td}><StatusPill status={printedIds.has(file.id) ? "DELIVERED" : file.status} /></td>
                        {canAct ? (
                          <td className={`${TABLE.td} text-right`}>
                            <PrintButton
                              printed={file.status === "DELIVERED" || printedIds.has(file.id)}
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
                        title={sourceCount === 0 ? 'No MT files for this date' : 'No files match your search'}
                        text={sourceCount === 0 ? 'Files will appear here as they are transferred.' : 'Try a different search term or status.'}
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
