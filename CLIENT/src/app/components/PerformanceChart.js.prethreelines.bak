"use client";
import React, { useState, useEffect } from "react"
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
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

  return (
    <div className="h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id={`perfPrinted-${systemType}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={`perfTotal-${systemType}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={accent} stopOpacity={0.25} />
              <stop offset="95%" stopColor={accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#eef1f6" />
          <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
          <Tooltip contentStyle={{ borderRadius: 6, border: '1px solid #e2e8f0', boxShadow: '0 12px 30px -16px rgba(15,23,42,0.35)', fontSize: 12 }} />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} iconType="circle" iconSize={8} />
          <Area type="monotone" dataKey="total" stroke={accent} strokeWidth={2.5} fillOpacity={1} fill={`url(#perfTotal-${systemType})`} name="Total Files" />
          <Area type="monotone" dataKey="printed" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill={`url(#perfPrinted-${systemType})`} name="Printed Files" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
