'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { Cloud, HardDrive, Calendar, Download, Upload, Clock, CheckCircle, AlertCircle, RefreshCw, Settings, Filter } from 'lucide-react';
import BackupHistoryTable from '../components/BackupHistoryTable';
import { API_BASE_URL, withAuthConfig } from '../../lib/api';
import { useDashboardDate } from '../components/DashboardDateContext';
import { BackupSkeleton } from '../components/Skeletons';
import { useInitialLoad } from '../components/useInitialLoad';
import { ArrowRightLeft, BarChart3, History } from 'lucide-react';
import { ActionBar, MetricCard, Page, Panel, SelectInput, TONES } from '../components/ui';

const MX_API_BASE = `${API_BASE_URL}/mx-reports`;
const MT_API_BASE = `${API_BASE_URL}/mtFileTransfer`;

export default function BackupPage() {
  const [activeTab, setActiveTab] = useState('mx'); // 'mx' or 'mt'
  const { backupDate: viewDate } = useDashboardDate();
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [backupFiles, setBackupFiles] = useState([]);
  const [mtBackupFiles, setMtBackupFiles] = useState([]);
  const [backupStats, setBackupStats] = useState({
    totalBackupFiles: 0,
    uniqueTransfers: 0,
    latestBackup: null,
  });
  const [mtBackupStats, setMtBackupStats] = useState({
    totalBackupFiles: 0,
    uniqueTransfers: 0,
    latestBackup: null,
  });
  const [loading, setLoading] = useState(true);

  // Initialize with today's date on mount and fetch data
  useEffect(() => {
    // Load both MX and MT for the selected date range (shared across the app).
    const today = viewDate || new Date().toISOString().split('T')[0];
    
    const fetchBackupData = async () => {
      try {
        setLoading(true);
        
        // Fetch MX backup data for today
        const mxResponse = await axios.get(`${MX_API_BASE}/stats-by-date`, withAuthConfig({ params: { date: today } }));
        const mxData = mxResponse.data?.data;
        const mxBackups = mxData?.daily_transactions?.backup_files || [];
        const uniqueMxTransfers = new Set(mxBackups.map(f => f.transfer_reference)).size;
        setBackupFiles(mxBackups);
        setBackupStats({
          totalBackupFiles: mxBackups.length,
          uniqueTransfers: uniqueMxTransfers,
          latestBackup: mxBackups.length > 0 ? mxBackups[0].created_at : null,
        });

        // Fetch MT backup data for today using stats-by-date
        const mtResponse = await axios.get(`${MT_API_BASE}/stats-by-date`, withAuthConfig({ params: { date: today } }));
        const mtData = mtResponse.data?.data;
        const mtBackups = mtData?.daily_transactions?.backup_files || [];
        const uniqueMtTransfers = new Set(mtBackups.map(f => f.transfer_reference).filter(Boolean)).size;
        setMtBackupFiles(mtBackups);
        setMtBackupStats({
          totalBackupFiles: mtBackups.length,
          uniqueTransfers: uniqueMtTransfers,
          latestBackup: mtBackups.length > 0 ? mtBackups[0].created_at : null,
        });
      } catch (error) {
        console.error('Error fetching backup data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchBackupData();
  }, []);

  // Fetch MX backup data by date
  const fetchMXBackupByDate = async (date) => {
    try {
      setLoading(true);
      const response = await axios.get(`${MX_API_BASE}/stats-by-date`, withAuthConfig({ params: { date } }));
      const data = response.data?.data;

      const backups = data?.daily_transactions?.backup_files || [];
      setBackupFiles(backups);
      
      // Calculate backup stats from files
      const uniqueTransfers = new Set(backups.map(f => f.transfer_reference)).size;
      setBackupStats({
        totalBackupFiles: backups.length,
        uniqueTransfers: uniqueTransfers,
        latestBackup: backups.length > 0 ? backups[0].created_at : null,
      });
    } catch (error) {
      console.error('Error fetching MX backup data by date:', error);
      setBackupFiles([]);
      setBackupStats({
        totalBackupFiles: 0,
        uniqueTransfers: 0,
        latestBackup: null,
      });
    } finally {
      setLoading(false);
    }
  };

  // Fetch MT backup data by date
const fetchMTBackupByDate = async (date) => {
  try {
    setLoading(true);
    
    const mtResponse = await axios.get(`${MT_API_BASE}/stats-by-date`, withAuthConfig({ params: { date } }));
    const mtData = mtResponse.data?.data;
    const backupFiles = mtData?.daily_transactions?.backup_files || [];

    const uniqueTransfers = new Set(backupFiles.map(f => f.transfer_reference).filter(Boolean)).size;
    setMtBackupFiles(backupFiles);
    setMtBackupStats({
      totalBackupFiles: backupFiles.length,
      uniqueTransfers: uniqueTransfers,
      latestBackup: backupFiles.length > 0 ? backupFiles[0].created_at : null,
    });
  } catch (error) {
    console.error('[fetchMTBackupByDate] Error:', error);
    setMtBackupFiles([]);
    setMtBackupStats({ totalBackupFiles: 0, uniqueTransfers: 0, latestBackup: null });
  } finally {
    setLoading(false);
  }
};

// Fetch diagnostic backup data
const fetchDiagnosticBackupData = async (date) => {
  try {
    const response = await axios.get(`${MT_API_BASE}/diagnostic-backup-data`, withAuthConfig({ params: { date } }));
    setDiagnosticData(response.data);
  } catch (error) {
    console.error('[fetchDiagnosticBackupData] Error:', error);
  }
};

  // Handle date change
  useEffect(() => {
    if (!viewDate) {
      return;
    }
    if (activeTab === 'mx') {
      fetchMXBackupByDate(viewDate);
    } else {
      fetchMTBackupByDate(viewDate);
    }
  }, [viewDate, activeTab]);


 
  // Filter backups based on status
  const currentBackupFiles = activeTab === 'mx' ? backupFiles : mtBackupFiles;
  const currentBackupStats = activeTab === 'mx' ? backupStats : mtBackupStats;
  const filteredBackups = statusFilter === 'all' 
    ? currentBackupFiles
    : statusFilter === 'printed'
    ? currentBackupFiles.filter(b => b.is_printed === 'F')
    : currentBackupFiles.filter(b => b.is_printed === 'T');

  const printedCount = currentBackupFiles.filter(b => b.is_printed === 'F').length;
  const pendingCount = currentBackupFiles.filter(b => b.is_printed === 'T').length;


  const systemLabel = activeTab === 'mx' ? 'MX' : 'MT';
  const showSkeleton = useInitialLoad(loading);

  if (showSkeleton) return <BackupSkeleton />;

  return (
    <Page>
      <ActionBar
        left={
          <>
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" role="tablist" aria-label="System">
              {[
                { key: 'mx', label: 'MX data', icon: BarChart3 },
                { key: 'mt', label: 'MT data', icon: ArrowRightLeft },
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

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <MetricCard label="Total backups" value={currentBackupStats.totalBackupFiles} tone="navy" icon={Cloud} hint={`${systemLabel} files backed up`} delay="40ms" />
        <MetricCard
          label="Last backup"
          value={currentBackupStats.latestBackup ? new Date(currentBackupStats.latestBackup).toLocaleDateString() : 'N/A'}
          tone="success"
          icon={Clock}
          hint={currentBackupStats.latestBackup ? new Date(currentBackupStats.latestBackup).toLocaleTimeString() : 'No backups yet'}
          delay="90ms"
        />
        <MetricCard label="Backup files" value={currentBackupFiles.length} tone="pending" icon={HardDrive} hint={`${printedCount} printed · ${pendingCount} pending`} delay="140ms" />
      </div>

      {/* Backup History */}
      <Panel
        title="Backup history"
        subtitle="Complete log of all backup operations"
        icon={History}
        tone={activeTab === 'mx' ? 'info' : 'violet'}
        delay="200ms"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SelectInput value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40" aria-label="Status">
              <option value="all">All statuses</option>
              <option value="printed">Printed</option>
              <option value="pending">Pending</option>
            </SelectInput>
          </div>
        }
      >
        <BackupHistoryTable statusFilter={statusFilter} typeFilter={typeFilter} backupFiles={currentBackupFiles} loading={loading} />
      </Panel>
    </Page>
  );
}
