"use client";
import React, { useState, useEffect } from "react"
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { API_BASE_URL, authFetch } from '../../lib/api';
import { ChartSkeleton } from './Skeletons';
import { AlertCircle, LineChart as LineChartIcon } from 'lucide-react';
import { EmptyState } from './ui';

export default function PerformanceChart({ systemType = 'mx', stats = {}, viewDate = '' }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Select API endpoint based on active tab
        const apiUrl = systemType === 'mx' 
          ? `${API_BASE_URL}/mx-reports/analytics${viewDate ? `?date=${viewDate}` : ''}`
          : `${API_BASE_URL}/mtFileTransfer/getAnalytics${viewDate ? `?date=${viewDate}` : ''}`;
        
        const response = await authFetch(apiUrl);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const result = await response.json();
        console.log(`${systemType.toUpperCase()} Analytics data received:`, result);
        
        setData(result.data || []);
        setLoading(false);
      } catch (err) {
        console.error(`Error fetching ${systemType} analytics:`, err);
        setError(err.message);
        setLoading(false);
      }
    };

    fetchData();
  }, [systemType, viewDate]); // Re-fetch when systemType OR viewDate changes

  if (loading) return <ChartSkeleton height={300} />;
  if (error) return <div className="flex h-[300px] items-center justify-center"><EmptyState icon={AlertCircle} title="Couldn't load analytics" text={error} /></div>;
  if (!data.length) return <div className="flex h-[300px] items-center justify-center"><EmptyState icon={LineChartIcon} title="No data available" text="Analytics appear once files are processed for this period." /></div>;

  const accent = systemType === 'mx' ? '#1d3fd8' : '#7c3aed';
  const SERIES = [
    { key: 'total', name: 'Total files', color: accent },
    { key: 'pending', name: 'Pending prints', color: '#f59e0b' },
    { key: 'failed', name: 'Failed prints', color: '#ef4444' },
  ];
  const sums = SERIES.map((s) => ({ ...s, value: data.reduce((n, row) => n + (Number(row[s.key]) || 0), 0) }));
  const hourly = String(data[0]?.date || '').includes('T');

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {sums.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="text-slate-500">{s.name}</span>
            <span className="font-semibold tabular-nums text-slate-900">{s.value.toLocaleString()}</span>
          </span>
        ))}
        <span className="ml-auto self-center text-[11px] text-slate-400">{hourly ? 'By hour' : 'By day'}</span>
      </div>
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id={`perfTotal-${systemType}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={accent} stopOpacity={0.22} />
                <stop offset="95%" stopColor={accent} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#eef1f6" />
            <XAxis dataKey={data[0]?.label ? 'label' : 'date'} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} minTickGap={16} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
            <Tooltip contentStyle={{ borderRadius: 6, border: '1px solid #e2e8f0', boxShadow: '0 12px 30px -16px rgba(15,23,42,0.35)', fontSize: 12 }} />
            <Area type="monotone" dataKey="total" stroke={accent} strokeWidth={2.5} fillOpacity={1} fill={`url(#perfTotal-${systemType})`} name="Total files" dot={false} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="pending" stroke="#f59e0b" strokeWidth={2.5} name="Pending prints" dot={false} activeDot={{ r: 4 }} />
            <Line type="monotone" dataKey="failed" stroke="#ef4444" strokeWidth={2.5} strokeDasharray="5 4" name="Failed prints" dot={false} activeDot={{ r: 4 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
