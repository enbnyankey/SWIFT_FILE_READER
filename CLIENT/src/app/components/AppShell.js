'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';
import Navbar from './navbar';
import LiveNotifications from './LiveNotifications';
import Sidebar from './Sidebar';
import { DashboardDateContext } from './DashboardDateContext';
import { todayIso } from './DateRangePicker';
import axios from 'axios';
import { API_BASE_URL, clearAuthSession, getAuthToken, handleSessionExpired, isSessionValid } from '../../lib/api';
import { AppShellSkeleton } from './Skeletons';

const DATE_KEY = 'mxfm.dateRange';

export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  // If the server rejects the session mid-use (401), sign out cleanly instead of showing errors everywhere.
  useEffect(() => {
    const isApiCall = (url) => typeof url === 'string' && API_BASE_URL && url.includes(`${API_BASE_URL}/`) && !url.includes('/auth/');
    const shouldExpire = (status, url) => status === 401 && isApiCall(url) && Boolean(getAuthToken());

    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      const url = typeof args[0] === 'string' ? args[0] : args[0]?.url;
      if (shouldExpire(response.status, url)) handleSessionExpired();
      return response;
    };

    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (shouldExpire(error?.response?.status, error?.config?.url)) handleSessionExpired();
        return Promise.reject(error);
      },
    );

    return () => {
      window.fetch = originalFetch;
      axios.interceptors.response.eject(interceptorId);
    };
  }, []);

  // Mobile/tablet: the sidebar becomes a slide-in drawer.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  useEffect(() => {
    setSidebarOpen(false); // close the drawer after navigating
  }, [pathname]);
  // One date range for the whole app: picking it in the top bar updates every page.
  // "2026-11-04" for one day, "2026-11-01..2026-11-04" for a range. Kept for this browser tab.
  const [dateRange, setDateRangeState] = useState(todayIso);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(DATE_KEY) || 'null');
      // A saved "today" means today, not the day it was saved.
      if (saved?.value && !(saved.value === saved.savedOn && saved.savedOn !== todayIso())) setDateRangeState(saved.value);
    } catch (_) {
      /* storage unavailable - keep today */
    }
  }, []);
  const setDateRange = useCallback((value) => {
    const next = value || todayIso();
    setDateRangeState(next);
    try {
      sessionStorage.setItem(DATE_KEY, JSON.stringify({ value: next, savedOn: todayIso() }));
    } catch (_) {
      /* ignore */
    }
  }, []);
  // The pages read their date under these names; they all share the same range now.
  const selectedDate = dateRange;
  const mxDate = dateRange;
  const mtDate = dateRange;
  const activityDate = dateRange;
  const backupDate = dateRange;
  const setSelectedDate = setDateRange;
  const setMxDate = setDateRange;
  const setMtDate = setDateRange;
  const setActivityDate = setDateRange;
  const setBackupDate = setDateRange;
  const isPublicRoute = pathname === '/landing' || pathname === '/signup' || pathname === '/login' || pathname === '/forgot-password' || pathname === '/reset-password' || pathname === '/xauth/complete';
  useEffect(() => {
    // /login?signout=1 (opened by the start .bat files): end any old session and stay on the login page.
    if (pathname === '/login' && new URLSearchParams(window.location.search).get('signout') === '1') {
      clearAuthSession();
      window.history.replaceState(null, '', '/login');
      setIsAuthorized(false);
      setIsAuthChecked(true);
      return;
    }
    const token = getAuthToken();
    // A stored token is only a session if it hasn't expired (tokens last 8h; the cookie used to last 7 days).
    const isAuthenticated = isSessionValid(token);

    setIsAuthorized(isAuthenticated);

    if (token && !isAuthenticated) {
      if (isPublicRoute) {
        clearAuthSession();
      } else {
        handleSessionExpired();
        return;
      }
    }

    if (!isAuthenticated && !isPublicRoute) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
    }

    if (isAuthenticated && (pathname === '/login' || pathname === '/signup' || pathname === '/forgot-password' || pathname === '/reset-password')) {
      router.replace('/');
    }

    setIsAuthChecked(true);
  }, [isPublicRoute, pathname, router]);

  if (isPublicRoute) {
    return <main>{children}</main>;
  }

  // Show the app frame with shimmering placeholders instead of a blank screen
  // while the session is checked (or while redirecting to /login).
  if (!isAuthorized || !isAuthChecked) {
    return <AppShellSkeleton pathname={pathname} />;
  }

  return (
    <DashboardDateContext.Provider
      value={{
        selectedDate,
        setSelectedDate,
        mxDate,
        setMxDate,
        mtDate,
        setMtDate,
        activityDate,
        setActivityDate,
        backupDate,
        setBackupDate,
        dateRange,
        setDateRange,
      }}
    >
      <div className="flex min-h-screen bg-[#f5f6fb]">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="min-w-0 flex-1 lg:ml-64">
          <LiveNotifications />
          <Navbar onMenuClick={() => setSidebarOpen(true)} />
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </DashboardDateContext.Provider>
  );
}
