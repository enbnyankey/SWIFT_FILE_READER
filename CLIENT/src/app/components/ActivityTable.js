'use client';

import { useState, useEffect } from 'react';
import { API_BASE_URL, authFetch } from '../../lib/api';
import { TableSkeleton } from './Skeletons';
import { AlertCircle, Inbox, Search, X } from 'lucide-react';
import { EmptyState, Pagination, SearchInput, SelectInput, StatusPill, TABLE, Tag } from './ui';

export default function ActivityTable({ data: propData , systemType = 'mx' }) {
  const [recentFiles, setRecentFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCurrency, setFilterCurrency] = useState('');
  const [filterMessageType, setFilterMessageType] = useState('');
  const itemsPerPage = 5;

  const parseAccountDisplay = (rawValue, preferredName = '') => {
    const raw = String(rawValue || '').trim();
    const preferred = String(preferredName || '').trim();

    const numberMatch = raw.match(/^\/?\d+/);
    const number = numberMatch ? numberMatch[0] : 'N/A';
    const extractedName = raw.replace(/^\/?\d+\s*/, '').trim();

    return {
      name: preferred || extractedName || raw || 'Account Name Unavailable',
      number,
    };
  };

  const formatAmount = (value) => {
    const numeric = Number(String(value ?? '').replace(/,/g, ''));
    if (!Number.isFinite(numeric)) {
      return '0.00';
    }

    return numeric.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        // If propData is provided, use it directly
        if (propData && Array.isArray(propData)) {
          setRecentFiles(propData);
          setLoading(false);
          return;
        }

        // Otherwise fetch from API based on systemType
        const endpoint = systemType === 'mx'
          ? `${API_BASE_URL}/mx-reports/dashboard-stats`
          : `${API_BASE_URL}/mtFileTransfer/dashboard-stats`;

        const response = await authFetch(endpoint);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const result = await response.json();
        console.log('Dashboard stats received:', result);
        console.log('Recent files data:', result.data?.daily_transactions?.recent_files);
        const files = result.data?.daily_transactions?.recent_files || [];
        setRecentFiles(files);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching dashboard stats:', err);
        setError(err.message);
        setLoading(false);
      }
    };

    fetchData();
  }, [systemType, propData]);

  const getStatusDot = (isPrinted) => {
    return isPrinted === 'F' ? 'bg-green-500' : 'bg-yellow-500';
  };

  const getStatusText = (isPrinted) => {
    return isPrinted === 'F' ? 'Printed' : 'Pending';
  };

  // Get unique currencies and message types for filter dropdowns
  const commonCurrencies = ['USD', 'EUR', 'GBP', 'JPY'];
  const uniqueCurrencies = [...new Set([
    ...recentFiles.map(file => file.currency).filter(Boolean),
    ...commonCurrencies
  ])].sort();
  const mtTypes = ['MT103', 'MT202', 'MT940'];
  const uniqueMessageTypes = [...new Set([
    ...recentFiles.map(file => file.message_type).filter(Boolean),
    ...mtTypes
  ])].sort();

  // Apply filters and search
  const filteredFiles = recentFiles.filter(file => {
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = !searchQuery || 
      (file.file_name && file.file_name.toLowerCase().includes(searchLower)) ||
      (file.currency && file.currency.toLowerCase().includes(searchLower)) ||
      (file.message_type && file.message_type.toLowerCase().includes(searchLower)) ||
      (file.amount && file.amount.toString().toLowerCase().includes(searchLower)) ||
      (file.transaction_reference && file.transaction_reference.toLowerCase().includes(searchLower)) ||
      (file.ordering_customer && file.ordering_customer.toLowerCase().includes(searchLower)) ||
      (file.beneficiary_customer && file.beneficiary_customer.toLowerCase().includes(searchLower)) ||
      (file.debtor_name && file.debtor_name.toLowerCase().includes(searchLower)) ||
      (file.creditor_name && file.creditor_name.toLowerCase().includes(searchLower)) ||
      (file.debtor_account && String(file.debtor_account).toLowerCase().includes(searchLower)) ||
      (file.creditor_account && String(file.creditor_account).toLowerCase().includes(searchLower)) ||
      (file.transfer_reference && file.transfer_reference.toLowerCase().includes(searchLower)) ||
      (file.mx_id && file.mx_id.toString().toLowerCase().includes(searchLower)) ||
      (file.mt_id && file.mt_id.toString().toLowerCase().includes(searchLower));
    
    const matchesCurrency = !filterCurrency || file.currency === filterCurrency;
    const matchesMessageType = !filterMessageType || file.message_type === filterMessageType;
    return matchesSearch && matchesCurrency && matchesMessageType;
  });

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCurrency, filterMessageType]);

  const totalPages = Math.ceil(filteredFiles.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const displayedFiles = filteredFiles.slice(startIndex, startIndex + itemsPerPage);

  if (loading) return <TableSkeleton rows={8} columns={6} />;
  if (error) return <EmptyState icon={AlertCircle} title="Couldn't load recent files" text={error} />;
  if (!recentFiles.length) return <EmptyState icon={Inbox} title="No recent files" text="Outgoing files will be listed here as they are processed." />;

  const hasFilters = Boolean(searchQuery || filterCurrency || filterMessageType);

  return (
    <div>
      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search file name, amount, account, reference, ID…"
        />
        <SelectInput value={filterCurrency} onChange={(e) => setFilterCurrency(e.target.value)} className="w-40" aria-label="Currency">
          <option value="">All currencies</option>
          {uniqueCurrencies.map((currency) => (
            <option key={currency} value={currency}>{currency}</option>
          ))}
        </SelectInput>
        <SelectInput value={filterMessageType} onChange={(e) => setFilterMessageType(e.target.value)} className="w-40" aria-label="Message type">
          <option value="">All types</option>
          {uniqueMessageTypes.map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </SelectInput>
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterCurrency('');
              setFilterMessageType('');
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
          >
            <X className="h-4 w-4" /> Clear filters
          </button>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-md border border-slate-200/80">
        <div className={TABLE.wrap}>
          <table className={TABLE.table}>
            <thead>
              <tr className={TABLE.headRow}>
                <th className={TABLE.th}>File name</th>
                <th className={TABLE.th}>Currency</th>
                <th className={TABLE.th}>Type</th>
                <th className={`${TABLE.th} text-right`}>Amount</th>
                <th className={TABLE.th}>Transaction ref</th>
                <th className={TABLE.th}>Sender account</th>
                <th className={TABLE.th}>Receiver account</th>
                <th className={TABLE.th}>Timestamp</th>
                <th className={TABLE.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {displayedFiles.length > 0 ? (
                displayedFiles.map((item, index) => {
                  const sender = parseAccountDisplay(item.debtor_account, item.ordering_customer);
                  const receiver = parseAccountDisplay(item.creditor_account, item.beneficiary_customer);
                  return (
                    <tr key={`${item.mx_id ?? item.mt_id ?? 'row'}-${startIndex + index}`} className={TABLE.row}>
                      <td className={`${TABLE.td} max-w-[240px]`}>
                        <p className="truncate font-medium text-slate-900" title={item.file_name}>{item.file_name}</p>
                      </td>
                      <td className={TABLE.td}>{item.currency ? <Tag>{item.currency}</Tag> : <span className="text-slate-400">N/A</span>}</td>
                      <td className={TABLE.td}>{item.message_type ? <Tag tone="violet">{item.message_type}</Tag> : <span className="text-slate-400">N/A</span>}</td>
                      <td className={`${TABLE.td} text-right font-semibold tabular-nums text-slate-900`}>{formatAmount(item.amount)}</td>
                      <td className={`${TABLE.td} font-[ui-monospace,Consolas,monospace] text-xs text-slate-500`}>
                        {item.transfer_reference || item.transaction_reference || 'N/A'}
                      </td>
                      <td className={`${TABLE.td} max-w-[200px]`}><p className="truncate" title={sender.name}>{sender.name}</p></td>
                      <td className={`${TABLE.td} max-w-[200px]`}><p className="truncate" title={receiver.name}>{receiver.name}</p></td>
                      <td className={`${TABLE.td} whitespace-nowrap text-slate-500`}>{new Date(item.created_at).toLocaleString()}</td>
                      <td className={TABLE.td}><StatusPill status={getStatusText(item.is_printed)} /></td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="9">
                    <EmptyState icon={Search} title="No files match your filters" text="Try a different search term, currency or type." />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          from={Math.min(startIndex + 1, filteredFiles.length)}
          to={Math.min(startIndex + itemsPerPage, filteredFiles.length)}
          total={filteredFiles.length.toLocaleString()}
          onPrev={() => setCurrentPage(Math.max(1, currentPage - 1))}
          onNext={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
          prevDisabled={currentPage === 1}
          nextDisabled={currentPage >= totalPages}
        />
      </div>
    </div>
  );
}
