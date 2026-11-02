'use client';

import { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { API_BASE_URL, authFetch } from '../../lib/api';
import { ChartSkeleton } from './Skeletons';
import { AlertCircle, PieChart as PieChartIcon } from 'lucide-react';
import { EmptyState } from './ui';

export default function FileStatusChart({ data: propData, total: propTotal, files, systemType = 'mx' }) {
  const [data, setData] = useState([]);
  const [total, setTotal] = useState(propTotal || 0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // If propData is provided, transform it and use it
        if (propData && typeof propData === 'object') {
          const transformedData = Object.entries(propData).map(([key, value]) => ({
            name: key.charAt(0).toUpperCase() + key.slice(1),
            value: value,
            color: getColorForStatus(key),
          }));
          setData(transformedData);
          setTotal(propTotal || 0);
          setLoading(false);
          return;
        }

        // Otherwise, fetch from API
        const endpoint = systemType === 'mx' 
          ? `${API_BASE_URL}/mx-reports/printing-currency`
          : `${API_BASE_URL}/mtFileTransfer/printing-by-currency`;
        
        const response = await authFetch(endpoint);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const result = await response.json();
        console.log('Currency data received:', result);
        
        // Transform API data for the pie chart
        const chartData = result.data.map((item) => ({
          name: item.currency,
          value: item.total,
          color: getColorForCurrency(item.currency),
        }));
        
        const totalFiles = result.data.reduce((sum, item) => sum + item.total, 0);
        
        setData(chartData);
        setTotal(totalFiles);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching currency data:', err);
        setError(err.message);
        setLoading(false);
      }
    };

    fetchData();
  }, [systemType, propData, propTotal]);

  const getColorForStatus = (status) => {
    const colors = {
      'processed': '#10b981',
      'printed': '#6366f1',
      'failed': '#ef4444',
      'pending': '#f59e0b',
      'other': '#f59e0b',
    };
    return colors[status] || '#6366f1';
  };

  const getColorForCurrency = (currency) => {
    const colors = {
      // 'EUR': '#6366f1',
      // 'USD': '#10b981',
      // 'GBP': '#ef4444',
      // 'JPY': '#f59e0b',
      // 'CHF': '#8b5cf6',
      // 'CAD': '#ec4899',
      // 'AUD': '#14b8a6',
      // 'NZD': '#f97316',
      'EUR': '#1d4ed8',  // Deep Blued
'USD': '#047857',  // Emerald Green
'GBP': '#b91c1c',  // Dark Red
'KES': '#c2410c',  // Burnt Orange
'LRD': '#5f5f8d9',  // Royal Purple
'CAD': '#be185d',  // Raspberry
'AUD': '#0f766e',  // Teal
'NZD': '#7c2d12',  // Brown
    };
    return colors[currency] || '#6366f1';
  };

  if (loading) return <ChartSkeleton height={200} />;
  if (error) return <EmptyState icon={AlertCircle} title="Couldn't load file status" text={error} />;
  if (!data.length) return <EmptyState icon={PieChartIcon} title="No data available" />;

  const hasValues = data.some((item) => item.value > 0);
  // Recharts 3: per-slice `fill` instead of <Cell> children (avoids a React key warning).
  const chartData = (hasValues ? data.filter((item) => item.value > 0) : [{ name: 'None', value: 1, color: '#eef1f6' }])
    .map((item) => ({ ...item, fill: item.color }));

  return (
    <div>
      <div className="relative mx-auto h-[200px] max-w-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={66}
              outerRadius={90}
              paddingAngle={chartData.length > 1 ? 3 : 0}
              cornerRadius={chartData.length > 1 ? 6 : 0}
              dataKey="value"
              strokeWidth={0}
              startAngle={90}
              endAngle={-270}
            />
            {hasValues ? <Tooltip contentStyle={{ borderRadius: 6, border: '1px solid #e2e8f0', boxShadow: '0 12px 30px -16px rgba(15,23,42,0.35)', fontSize: 12 }} /> : null}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="text-[28px] font-semibold leading-none tabular-nums text-slate-900">{total.toLocaleString()}</p>
          <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">Total files</p>
        </div>
      </div>

      {/* Legend */}
      <ul className="mt-5 space-y-1">
        {data.map((item) => (
          <li key={item.name} className="flex items-center justify-between gap-3 rounded-md px-3 py-2 transition-colors hover:bg-slate-50">
            <span className="flex items-center gap-2.5 text-sm text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name}
            </span>
            <span className="text-sm font-semibold tabular-nums text-slate-900">
              {item.value.toLocaleString()} <span className="font-normal text-slate-400">files</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
