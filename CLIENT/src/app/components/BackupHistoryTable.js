'use client';

import { useState, useEffect } from 'react';
import { CheckCircle, XCircle, AlertCircle, Download, Loader } from 'lucide-react';
import { TableSkeleton } from './Skeletons';
import { HardDrive } from 'lucide-react';
import { EmptyState, Pagination, StatusPill, TABLE, Tag } from './ui';

export default function BackupHistoryTable({ statusFilter, typeFilter, backupFiles = [], loading = false }) {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // Log received data

  // Filter backups based on status and type
  let filteredBackups = backupFiles;

  // Filter by status (is_printed)
  if (statusFilter === 'printed') {
    filteredBackups = filteredBackups.filter(b => b.is_printed === 'F');
  } else if (statusFilter === 'pending') {
    filteredBackups = filteredBackups.filter(b => b.is_printed === 'T');
  }

  // Back to page 1 when the filter or the data changes (otherwise a later page can look empty)
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, backupFiles]);

  // Pagination
  const totalPages = Math.ceil(filteredBackups.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedBackups = filteredBackups.slice(startIndex, startIndex + itemsPerPage);


  const getStatusIcon = (isPrinted) => {
    return isPrinted === 'F' 
      ? <CheckCircle className="h-5 w-5 text-green-600" />
      : <AlertCircle className="h-5 w-5 text-orange-600" />;
  };

  const getStatusBadge = (isPrinted) => {
    const isComplete = isPrinted === 'F';
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium ${
        isComplete
          ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
          : 'bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-400'
      }`}>
        {getStatusIcon(isPrinted)}
        {isPrinted === 'F' ? 'Printed' : 'Pending'}
      </span>
    );
  };

  const getTypeBadge = (type) => {
    const isManual = type === 'Manual';
    return (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium ${
        isManual 
          ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
          : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
      }`}>
        {type}
      </span>
    );
  };

  return (
    <div>
      {loading ? (
        <TableSkeleton rows={6} columns={5} />
      ) : backupFiles.length === 0 ? (
        <EmptyState icon={HardDrive} title="No backup files found" text="Backed-up files for this date will be listed here." />
      ) : (
        <>
          <div className={TABLE.wrap}>
            <table className={TABLE.table}>
              <thead>
                <tr className={TABLE.headRow}>
                  <th className={TABLE.th}>File name</th>
                  <th className={TABLE.th}>Transfer ref</th>
                  <th className={TABLE.th}>Created date</th>
                  <th className={TABLE.th}>Status</th>
                  <th className={TABLE.th}>Transfer status</th>
                </tr>
              </thead>
              <tbody>
                {paginatedBackups.map((backup, index) => (
                  <tr key={`${backup.file_ref_id ?? backup.file_name}-${startIndex + index}`} className={TABLE.row}>
                    <td className={`${TABLE.td} max-w-[320px]`}>
                      <p className="truncate font-medium text-slate-900" title={backup.file_name}>{backup.file_name}</p>
                    </td>
                    <td className={`${TABLE.td} whitespace-nowrap font-[ui-monospace,Consolas,monospace] text-xs text-slate-500`}>
                      {backup.transfer_reference || 'N/A'}
                    </td>
                    <td className={`${TABLE.td} whitespace-nowrap text-slate-500`}>{new Date(backup.created_at).toLocaleDateString()}</td>
                    <td className={TABLE.td}><StatusPill status={backup.is_printed === 'F' ? 'printed' : 'pending'} /></td>
                    <td className={TABLE.td}>{backup.transfer_status ? <StatusPill status={backup.transfer_status} /> : <Tag>N/A</Tag>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            from={filteredBackups.length === 0 ? 0 : startIndex + 1}
            to={Math.min(startIndex + itemsPerPage, filteredBackups.length)}
            total={filteredBackups.length}
            onPrev={() => setCurrentPage(Math.max(1, currentPage - 1))}
            onNext={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
            prevDisabled={currentPage === 1}
            nextDisabled={currentPage >= totalPages}
          />
        </>
      )}
    </div>
  );
}
