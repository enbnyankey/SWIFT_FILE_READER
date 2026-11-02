'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';
import Navbar from './navbar';
import Sidebar from './Sidebar';
import { DashboardDateContext } from './DashboardDateContext';
import axios from 'axios';
import { API_BASE_URL, clearAuthSession, getAuthToken, handleSessionExpired, isSessionValid } from '../../lib/api';
import { AppShellSkeleton } from './Skeletons';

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
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [mxDate, setMxDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [mtDate, setMtDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [activityDate, setActivityDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [backupDate, setBackupDate] = useState(() => new Date().toISOString().split('T')[0]);
  const isPublicRoute = pathname === '/landing' || pathname === '/signup' || pathname === '/login' || pathname === '/forgot-password' || pathname === '/reset-password' || pathname === '/xauth/complete';
  useEffect(() => {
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
      }}
    >
      <div className="flex min-h-screen bg-[#f5f6fb]">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="min-w-0 flex-1 lg:ml-64">
          <Navbar onMenuClick={() => setSidebarOpen(true)} />
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </DashboardDateContext.Provider>
  );
}
