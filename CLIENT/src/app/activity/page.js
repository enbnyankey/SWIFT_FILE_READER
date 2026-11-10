'use client';

import { useState, useEffect  } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { TrendingUp, TrendingDown, FileText, Printer, Clock, Cloud, Filter, Download, AlertCircle } from 'lucide-react';
import PerformanceChart from '../components/PerformanceChart';
import FileStatusChart from '../components/FileStatusChart';
import ActivityTable from '../components/ActivityTable';
import { API_BASE_URL, withAuthConfig } from '../../lib/api';
import { useDashboardDate } from '../components/DashboardDateContext';
import { ActionBar, EmptyState, MetricCard, Page, Panel, TONES } from '../components/ui';
import { Activity as ActivityIcon, ArrowRightLeft, BarChart3, Coins, PieChart as PieChartIcon } from 'lucide-react';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const MX_API_BASE = `${API_BASE_URL}/mx-reports`;
const MT_API_BASE = `${API_BASE_URL}/mtFileTransfer`;

const storageUsed = 85;
const storageTotal = 20;

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------
// function mapApiFile(file) {
//   const status = file.is_printed === 'F' ? 'printed' : 'pending';

//   return {
//     id: String(file.mx_id),
//     name: file.file_name,
//     size: 0,
//     uploadedAt: new Date(file.created_at),
//     status,
//     referenceNumber: file.transfer_reference || (file.mx_id ? `MX-${file.mx_id}` : undefined),
//     currency: file.currency || null,
//     amount: file.amount || null,
//     sender: file.debtor_account || null,
//     receiver: file.creditor_account || null,
//     messageType: file.message_type || null,
//     printedAt: file.printed_at || null,
//     transferStatus: file.transfer_status || null,
//   };
// }
function mapApiFile(file) {
  const status = file.is_printed === 'F' ? 'printed' : 'pending';

  return {
    id: String(file.mx_id || file.mt_id),                          // ✅ mt_id fallback
    name: file.file_name,
    size: 0,
    uploadedAt: new Date(file.created_at),
    status,
    referenceNumber: file.transfer_reference || file.mx_id
      ? `MX-${file.mx_id}`
      : file.mt_id
      ? `MT-${file.mt_id}`
      : undefined,
    currency: file.currency || null,
    amount: file.amount || null,
    sender: file.debtor_account || file.ordering_customer || null,   // ✅ MT field
    receiver: file.creditor_account || file.beneficiary_customer || null, // ✅ MT field
    messageType: file.message_type || null,
    printedAt: file.printed_at || null,
    transferStatus: file.transfer_status || null,
  };
}
// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function ActivityPage() {
  const [activeTab, setActiveTab] = useState('mx'); // 'mx' or 'mt'
  const { activityDate: viewDate } = useDashboardDate();
  const [tableData, setTableData] = useState([]);
  const [mtTableData, setMtTableData] = useState([]);
const [mxTopCurrency, setMxTopCurrency] = useState(null);
const [mtTopCurrency, setMtTopCurrency] = useState(null);
const topCurrency = activeTab === 'mx' ? mxTopCurrency : mtTopCurrency;
  
  
  const [apiStats, setApiStats] = useState({
    total: 0,
    printed: 0,
    pending: 0,
    failed: 0,
    moved: 0,
    backedUp: 0,
  });

  const [mtStats, setMtStats] = useState({
    total: 0,
    printed: 0,
    pending: 0,
    failed: 0,
    moved: 0,
    backedUp: 0,
  });

  const [files, setFiles] = useState([]);
  const [mtFiles, setMtFiles] = useState([]);
  const TOTAL_CAPACITY_GB = 200; // Total storage capacity in GB

  // Get current stats based on active tab
  const currentStats = activeTab === 'mx' ? apiStats : mtStats;

  // ---------------------------------------------------------------------------
  // Stat cards array — driven by live apiStats
  // ---------------------------------------------------------------------------
  const STAT_CARDS = [
    {
      key: 'outgoing',
      label: activeTab === 'mx' ? 'TOTAL OUTGOING MX FILES' : 'TOTAL OUTGOING MT FILES',
      value: currentStats.total,
      trendUp: true,
      icon: FileText,
      iconBg: 'bg-blue-100 dark:bg-blue-900/20',
      iconColor: 'text-blue-600 dark:text-blue-400',
      badge: { type: 'trend' },
    },
    // {
    //   key: 'printed',
    //   label: 'PRINTED/JOBS',
    //   value: currentStats.printed,
    //   trend: '-3%',
    //   trendUp: false,
    //   icon: Printer,
    //   iconBg: 'bg-pink-100 dark:bg-pink-900/20',
    //   iconColor: 'text-pink-600 dark:text-pink-400',
    //   badge: { type: 'trend' },
    // },
    {
      key: 'pending',
      label: 'PENDING PRINT/JOBS',
      value: currentStats.pending,
      trend: null,
      trendUp: null,
      icon: Clock,
      iconBg: 'bg-orange-100 dark:bg-orange-900/20',
      iconColor: 'text-orange-600 dark:text-orange-400',
      badge: { type: 'status', text: 'Ready' },
    },
    // {
    //   key: 'moved',
    //   label: activeTab === 'mx' ? 'BACKED UP FILES' : 'BACKED UP FILES',
    //   value: currentStats.moved || currentStats.backedUp,
    //   trend: '+100%',
    //   trendUp: true,
    //   icon: Cloud,
    //   iconBg: 'bg-green-100 dark:bg-green-900/20',
    //   iconColor: 'text-green-600 dark:text-green-400',
    //   badge: { type: 'trend' },
    // },
    {
  key: 'failed',
  label: activeTab === 'mx' ? 'FAILED FILES' : 'FAILED FILES',
  value: currentStats.failed,
  trend: currentStats.failed > 0 ? '-5%' : '0%',
  trendUp: false,
  icon: AlertCircle,
  iconBg: 'bg-red-100 dark:bg-red-900/20',
  iconColor: 'text-red-600 dark:text-red-400',
  badge: { type: 'trend' },
},
  ];

  // ---------------------------------------------------------------------------
  // Sidebar cards array (File Status + Storage)
  // ---------------------------------------------------------------------------
  const SIDEBAR_CARDS = [
    {
      key: 'filestatus',
      hasWrapper: true,
      title: 'File Status',
      content: !viewDate ? (
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-gray-500 dark:text-gray-400">No data available</p>
        </div>
      ) : (
        <FileStatusChart 
          data={{
            printed: currentStats.printed,
            pending: currentStats.pending,
            failed: currentStats.failed,
          }}
          total={currentStats.total}
          files={activeTab === 'mx' ? files : mtFiles}
          systemType={activeTab}
        />
      ),
    },
    // {
    //   key: 'storage',
    //   hasWrapper: false,
    //   title: null,
    //   content: (
    //     <div className="bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/10 dark:to-purple-900/10 rounded-md shadow-sm border border-blue-200 dark:border-blue-800 p-6">
    //       <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-2">STORAGE PLAN FOR BACKUP FOLDER</p>
    //       <div className="flex items-end justify-between mb-3">
    //         <p className="text-2xl font-bold text-gray-900 dark:text-white">{folderSize.percentUsed}% Used</p>
    //         <p className="text-sm text-gray-600 dark:text-gray-400">
    //           {folderSize.sizeInGB.toFixed(2)} GB of {TOTAL_CAPACITY_GB} GB
    //         </p>
    //       </div>
    //       <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
    //         <div className="h-full bg-gradient-to-r from-blue-500 to-purple-600" style={{ width: `${folderSize.percentUsed}%` }} />
    //       </div>
    //     </div>
    //   ),
    // },
    {
  key: 'topcurrency',
  hasWrapper: false,
  title: null,
  content: (
    <div className="bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-900/10 dark:to-purple-900/10 rounded-md shadow-sm border border-blue-200 dark:border-blue-800 p-6">
      <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 mb-2">TOP CURRENCY</p>
      {topCurrency ? (
        <>
          <div className="flex items-end justify-between mb-3">
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{topCurrency.currency}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{topCurrency.count} transactions</p>
          </div>
          <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-purple-600"
              style={{ width: `${Math.round((topCurrency.count / currentStats.total) * 100)}%` }}
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
            {Math.round((topCurrency.count / currentStats.total) * 100)}% of total files
          </p>
        </>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400">No data available</p>
      )}
    </div>
  ),
},
  ];

  // ---------------------------------------------------------------------------
  // Log toolbar buttons array
  // ---------------------------------------------------------------------------
  const LOG_BUTTONS = [
    {
      key: 'filter',
      label: 'Filter',
      icon: Filter,
      variant: 'outline',
      onClick: () => {},
    },
    {
      key: 'export',
      label: 'Export Log',
      icon: Download,
      variant: 'primary',
      onClick: () => {},
    },
  ];

  // ---------------------------------------------------------------------------
  // Fetch on mount
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const fetchMXStats = async () => {
      try {
        const response = await axios.get(`${MX_API_BASE}/dashboard-stats`, withAuthConfig());
        const data = response.data?.data;
        console.log('MX response payload:', data?.totals);
        
        setApiStats({ 
          total:   data?.totals?.total_files || 0,
          printed: data?.totals?.printed_files || 0,
          pending: data?.totals?.pending_print || 0,
          failed: data?.totals?.failed_prints|| 0,
          backedUp: data?.daily_transactions?.backup_stats?.total_backup_files || 0,
          moved: data?.daily_stats?.moved?.total_moved || 0,
        });

          const byCurrency = data?.daily_transactions?.by_currency || [];
setMxTopCurrency(byCurrency[0] || null);
        setTableData(data?.daily_transactions?.recent_files || []);
        console.log('[fetchMXStats] MX tableData:', data?.daily_transactions?.recent_files);
       
        const rawFiles = data?.daily_transactions?.todays_files || [];
        setFiles(rawFiles.map(mapApiFile));
      } catch (error) {
        console.error('Error fetching MX stats:', error);
        toast.error('Failed to load MX statistics');
      }
    };

    // const fetchMTStats = async () => {
    //   try {
    //     const response = await axios.get(`${MT_API_BASE}/dashboard-stats`);
    //     const data = response.data?.data;
    //     console.log('MT dashboard response:', data);
        
    //     console.log('MT by currency:', data?.daily_transactions?.recent_files);
    //     console.log('[fetchMTStats] MT tableData:', data?.daily_transactions?.recent_files);
    //     setMtStats({
    //       total: data?.totals?.total_files || 0,
    //       printed: data?.totals?.printed_files || 0,
    //       pending: data?.totals?.pending_print || 0,
    //       failed: data?.totals?.failed_prints || 0,
    //       moved: data?.daily_stats?.moved?.total_moved || 0,
    //       backedUp: data?.daily_transactions?.backup_stats?.total_backup_files || 0,
    //     });
    //     setMtTableData(data?.daily_stats?.daily_transactions?.recent_files || []);
    //     const rawFiles = data?.daily_transactions?.todays_files || [];
    //     setMtFiles(rawFiles.map(mapApiFile));
    //   } catch (error) {
    //     console.error('Error fetching MT stats:', error);
    //     toast.error('Failed to load MT statistics');
    //   }
    // };

    // const fetchFolderSize = async () => {
    //   try {
    //     const folderPath = 'C:/Users/SD-G-LT-01/Desktop/Print/PrintBackup';
    //     const encodedPath = encodeURIComponent(folderPath);
    //     const response = await axios.get(`${MX_API_BASE}/folder-size?path=${encodedPath}`);
    //     const data = response.data;

    //     console.log('Folder size response:', data);

    //     if (data.success) {
    //       const usedGB = parseFloat(data.sizeInGB);
    //       const percentUsed = Math.min((usedGB / TOTAL_CAPACITY_GB) * 100, 100);
          
    //       setFolderSize({
    //         sizeInGB: usedGB,
    //         percentUsed: Math.round(percentUsed),
    //       });
    //     } else {
    //       console.error('Folder size API error:', data.error);
    //     }
    //   } catch (error) {
    //     console.error('Error fetching folder size:', error);
    //   }
    // };

    const fetchMTStats = async () => {
  try {
    const response = await axios.get(`${MT_API_BASE}/dashboard-stats`, withAuthConfig());
    const data = response.data?.data;

    setMtStats({
      total:    data?.totals?.total_files || 0,
      printed:  data?.totals?.printed_files || 0,
      pending:  data?.totals?.pending_print || 0,
      failed:   data?.totals?.failed_prints || 0,
      moved:    data?.daily_stats?.moved?.total_moved || 0,          // ✅ fixed
      backedUp: data?.daily_stats?.daily_transactions?.backup_stats?.total_backup_files || 0, // ✅ fixed
    });

    const recentFiles = data?.daily_stats?.daily_transactions?.recent_files || []; // ✅ fixed
    setMtTableData(recentFiles);

    const rawFiles = recentFiles; // MT has no separate todays_files, use recent_files
    setMtFiles(rawFiles.map(mapApiFile));

    const byCurrency = data?.daily_stats?.daily_transactions?.by_currency || []; // ✅ fixed
    setMtTopCurrency(byCurrency[0] || null); // ✅ was never set before
  } catch (error) {
    console.error('Error fetching MT stats:', error);
    toast.error('Failed to load MT statistics');
  }
};

    // The selected date range (effect below) fills the page; only load live "today"
    // figures when there is no selected range, so they never overwrite it.
    if (!viewDate) {
      fetchMXStats();
      fetchMTStats();
    }
    // fetchFolderSize();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch MX stats by date
  const fetchMXStatsByDate = async (date) => {
    try {
      const response = await axios.get(`${MX_API_BASE}/stats-by-date`, withAuthConfig({ params: { date } }));
      const data = response.data?.data;

      const printedCount = data?.stats?.printed?.total_printed || 0;
      const pendingCount = data?.stats?.pending?.total_pending || 0;
      const failedCount = data?.stats?.failed?.total_failed || 0;
      // Same definition as the MX Outgoing Files page: the number of MX files for this date.
      // (Adding printed + pending + failed drifted, because "printed" is counted by print date.)
      const totalCount = (data?.files || []).length || data?.stats?.total?.total_files || printedCount + pendingCount + failedCount;

      setApiStats({
        total: totalCount,
        printed: printedCount,
        pending: pendingCount,
        failed: failedCount,
        moved: data?.stats?.moved?.total_moved || 0,
        backedUp: 0,
      });

      const rawFiles = data?.files || [];
      setFiles(rawFiles.map(mapApiFile));
      setTableData(rawFiles);
      console.log('[fetchMXStatsByDate] MX tableData for date', date, ':', rawFiles);
      
      const byCurrency = rawFiles.reduce((acc, file) => {
        const curr = file.currency || 'Unknown';
        const found = acc.find(c => c.currency === curr);
        if (found) found.count++;
        else acc.push({ currency: curr, count: 1 });
        return acc;
      }, []).sort((a, b) => b.count - a.count);
      setMxTopCurrency(byCurrency[0] || null);
    } catch (error) {
      console.error('Error fetching MX stats by date:', error);
      toast.error('Failed to fetch MX stats for selected date');
    }
  };

  // Fetch MT stats by date
  const fetchMTStatsByDate = async (date) => {
    try {
      const response = await axios.get(`${MT_API_BASE}/stats-by-date`, withAuthConfig({ params: { date } }));
      const data = response.data?.data;

      const printedCount = data?.stats?.printed?.total_printed || 0;
      const pendingCount = data?.stats?.pending?.total_pending || 0;
      const failedCount = data?.stats?.failed?.total_failed || 0;
      // Same definition as the MT Outgoing Files page: the server's total for this date.
      const totalCount = data?.stats?.total?.total_files || (data?.files || []).length || printedCount + pendingCount + failedCount;

      setMtStats({
        total: totalCount,
        printed: printedCount,
        pending: pendingCount,
        failed: failedCount,
        moved: data?.stats?.moved?.total_moved || 0,
        backedUp: 0,
      });

      const rawFiles = data?.files || [];
      setMtFiles(rawFiles.map(mapApiFile));

      setMtTableData(rawFiles);
      console.log('[fetchMTStatsByDate] MT tableData for date', date, ':', rawFiles);
      
      const byCurrency = rawFiles.reduce((acc, file) => {
        const curr = file.currency || 'Unknown';
        const found = acc.find(c => c.currency === curr);
        if (found) found.count++;
        else acc.push({ currency: curr, count: 1 });
        return acc;
      }, []).sort((a, b) => b.count - a.count);
      setMtTopCurrency(byCurrency[0] || null);
    } catch (error) {
      console.error('Error fetching MT stats by date:', error);
      toast.error('Failed to fetch MT stats for selected date');
    }
  };

  // Handle date change
  useEffect(() => {
    if (!viewDate) {
      return;
    }
    if (activeTab === 'mx') {
      fetchMXStatsByDate(viewDate);
    } else {
      fetchMTStatsByDate(viewDate);
    }
  }, [viewDate, activeTab]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const systemTone = activeTab === 'mx' ? 'info' : 'violet';
  const systemLabel = activeTab === 'mx' ? 'MX' : 'MT';
  const CARD_STYLE = {
    outgoing: { label: `Total outgoing ${systemLabel} files`, tone: systemTone, hint: `Outgoing ${systemLabel} files` },
    pending: { label: 'Pending print jobs', tone: 'pending', hint: 'Ready to print' },
    failed: { label: 'Failed files', tone: 'failed', hint: currentStats.failed > 0 ? 'Requires attention' : 'All clear' },
  };
  const topShare = topCurrency && currentStats.total ? Math.round((topCurrency.count / currentStats.total) * 100) : 0;

  return (
    <Page>
      <ActionBar
        left={
          <>
            {/* System switcher */}
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" role="tablist" aria-label="System">
              {[
                { key: 'mx', label: 'MX outgoing', icon: BarChart3 },
                { key: 'mt', label: 'MT outgoing', icon: ArrowRightLeft },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                const colors = TONES[tab.key === 'mx' ? 'info' : 'violet'];
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.key)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-all ${active ? 'text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}
                    style={active ? { backgroundColor: colors.main } : undefined}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </>
        }
      />

      {/* Stat Cards — values from STAT_CARDS */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {STAT_CARDS.map((card, index) => (
          <MetricCard
            key={`${activeTab}-${card.key}`}
            label={CARD_STYLE[card.key]?.label || card.label}
            value={card.value}
            tone={CARD_STYLE[card.key]?.tone || 'navy'}
            icon={card.icon}
            hint={CARD_STYLE[card.key]?.hint}
            delay={`${40 + index * 50}ms`}
          />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Performance overview"
          subtitle={`Total files, pending prints and failed prints · ${String(viewDate).includes("..") ? "selected period" : "selected day"}`}
          icon={ActivityIcon}
          tone={systemTone}
          bodyClassName="p-5"
          delay="200ms"
        >
          <PerformanceChart systemType={activeTab} stats={currentStats} viewDate={viewDate} />
        </Panel>

        <div className="space-y-6">
          <Panel title="File status" subtitle={`${systemLabel} files by status`} icon={PieChartIcon} tone={systemTone} bodyClassName="p-5" delay="250ms">
            {!viewDate ? (
              <EmptyState icon={PieChartIcon} title="No data available" text="Pick a date in the top bar to see the status breakdown." />
            ) : (
              <FileStatusChart
                data={{
                  printed: currentStats.printed,
                  pending: currentStats.pending,
                  failed: currentStats.failed,
                }}
                total={currentStats.total}
                files={activeTab === 'mx' ? files : mtFiles}
                systemType={activeTab}
              />
            )}
          </Panel>

          <Panel title="Top currency" subtitle="Most frequent currency in this period" icon={Coins} tone="success" bodyClassName="p-5" delay="300ms">
            {topCurrency ? (
              <div>
                <div className="flex items-end justify-between gap-3">
                  <p className="text-3xl font-semibold tracking-tight text-slate-900">{topCurrency.currency}</p>
                  <p className="text-sm text-slate-500">
                    <span className="font-semibold text-slate-700">{topCurrency.count.toLocaleString()}</span> transactions
                  </p>
                </div>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-linear-to-r from-[#1d3fd8] to-[#7c3aed] transition-[width] duration-700" style={{ width: `${Math.min(topShare, 100)}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-500">{topShare}% of total files</p>
              </div>
            ) : (
              <EmptyState icon={Coins} title="No data available" text="Currency figures appear once files are processed." />
            )}
          </Panel>
        </div>
      </div>

      {/* Outgoing Files Log */}
      <Panel
        title={`${systemLabel} outgoing files log`}
        subtitle="Live transaction tracking and delivery status"
        icon={BarChart3}
        tone={systemTone}
        bodyClassName="p-5"
        delay="350ms"
      >
        <ActivityTable data={activeTab === 'mx' ? tableData : mtTableData} systemType={activeTab} />
      </Panel>
    </Page>
  );
}
