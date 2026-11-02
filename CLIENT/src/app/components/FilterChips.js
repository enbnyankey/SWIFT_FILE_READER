'use client';

import { X } from 'lucide-react';

export default function FilterChips({ filters, onRemove, onClearAll }) {
  if (filters.length === 0) return null;

  return (
    <div className="flex items-center gap-2 mb-4">
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">ACTIVE:</span>
      {filters.map((filter) => (
        <div
          key={filter.label}
          className="flex items-center gap-2 px-3 py-1 bg-gray-100 dark:bg-gray-800 rounded-full text-sm"
        >
          <span className="text-gray-700 dark:text-gray-300">
            {filter.label}: {filter.value}
          </span>
          <button
            onClick={() => onRemove(filter.label)}
            className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
