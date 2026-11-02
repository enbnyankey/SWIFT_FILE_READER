const statusConfig = {
  pending: {
    label: 'Pending',
    color: 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400',
  },
  processed: {
    label: 'Processing',
    color: 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400',
  },
  printed: {
    label: 'Failed',
    color: 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400',
  },
  email_sent: {
    label: 'Printed',
    color: 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400',
  },
};

export default function StatusBadge({ status }) {
  const config = statusConfig[status];
  
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium ${config.color}`}>
      {config.label}
    </span>
  );
}
