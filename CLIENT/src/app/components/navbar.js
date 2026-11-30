"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { clearAuthSession, getAuthToken } from '../../lib/api';
import { useDashboardDate } from './DashboardDateContext';
import DateRangePicker, { todayIso } from './DateRangePicker';
import NotificationBell from './NotificationBell';
import RestartDialog from './RestartDialog';
import { useRole } from '../../lib/useRole';
import { ChevronDown, LogOut, RefreshCw, Mail, Menu, RotateCcw, UserRound } from 'lucide-react';

const ROUTE_META = {
	'/': {
		title: 'File Transfer Dashboard',
		subtitle: 'Monitor outgoing MX and MT file operations',
	},
	'/mxFiles': {
		title: 'MX Outgoing Files',
		subtitle: 'Review MX transfers, statuses, and file details',
	},
	'/mtFiles': {
		title: 'MT Outgoing Files',
		subtitle: 'Review MT transfers, statuses, and file details',
	},
	'/activity': {
		title: 'Activity & Analytics',
		subtitle: 'Real-time monitoring for MX and MT outgoing files',
	},
	'/backup': {
		title: 'Backup Management',
		subtitle: 'Manage backup records and recovery actions',
	},
	'/enquiry': {
		title: 'Transaction Enquiry',
		subtitle: 'Look up any outgoing MX or MT payment, its details and history',
	},
	'/reports': {
		title: 'Reports',
		subtitle: 'Generate, preview and export outgoing payment reports',
	},
	'/setup': {
		title: 'System Configuration',
		subtitle: 'Configure your MT/MX file processing routes and environment variables.',
	},
};

// Every signed-in page has an entry above, so any other address is the 404 page (app/not-found.js).
const NOT_FOUND_META = {
	title: 'Page Not Found',
	subtitle: "This address doesn't match any page",
};

const getInitials = (user) => {
	if (!user) {
		return 'U';
	}

	const firstName = user.firstName || user.first_name || '';
	const lastName = user.lastName || user.last_name || '';

	if (firstName || lastName) {
		return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase() || 'U';
	}

	const fullNameParts = String(user.fullName || user.full_name || '').trim().split(/\s+/).filter(Boolean);
	if (fullNameParts.length >= 2) {
		return `${fullNameParts[0][0]}${fullNameParts[fullNameParts.length - 1][0]}`.toUpperCase();
	}

	const username = String(user.username || user.userName || '').trim();
	if (username) {
		const usernameParts = username.split(/[^a-zA-Z0-9]+/).filter(Boolean);
		if (usernameParts.length >= 2) {
			return `${usernameParts[0][0]}${usernameParts[1][0]}`.toUpperCase();
		}

		return username.slice(0, 2).toUpperCase();
	}

	const email = String(user.email || '').trim();
	const parts = email.split(/[@.\s_-]+/).filter(Boolean);

	if (parts.length === 0) {
		return 'U';
	}

	if (parts.length === 1) {
		return parts[0].slice(0, 2).toUpperCase();
	}

	return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

const getDisplayName = (user) => {
	if (!user) {
		return 'User';
	}

	const firstName = String(user.firstName || user.first_name || '').trim();
	const lastName = String(user.lastName || user.last_name || '').trim();
	if (firstName || lastName) {
		return `${firstName} ${lastName}`.trim();
	}

	const fullName = String(user.fullName || user.full_name || '').trim();
	if (fullName) {
		return fullName;
	}

	return String(user.username || user.userName || user.email || 'User').trim();
};

const maskEmail = (email) => {
	const value = String(email || '').trim();
	if (!value || !value.includes('@')) {
		return value;
	}

	const [localPart, domainPart] = value.split('@');
	if (!localPart || !domainPart) {
		return value;
	}

	const visibleStart = localPart.slice(0, 1);
	const visibleEnd = localPart.length > 3 ? localPart.slice(-1) : '';
	const maskedMiddle = '*'.repeat(Math.max(localPart.length - visibleStart.length - visibleEnd.length, 2));

	return `${visibleStart}${maskedMiddle}${visibleEnd}@${domainPart}`;
};

export default function Navbar({ onMenuClick = () => {} }) {
	const pathname = usePathname();
	const profileRef = useRef(null);
	const [user, setUser] = useState(null);
	const [profileOpen, setProfileOpen] = useState(false);
	const [restartOpen, setRestartOpen] = useState(false);
	const { isAdmin } = useRole();
	const {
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
	} = useDashboardDate();

	useEffect(() => {
		const token = getAuthToken();

		if (!token) {
			setUser(null);
			return;
		}

		try {
			const storedUser = localStorage.getItem('authUser');
			setUser(storedUser ? JSON.parse(storedUser) : null);
		} catch (_) {
			setUser(null);
		}
	}, [pathname]);

	useEffect(() => {
		const handleClickOutside = (event) => {
			if (!profileRef.current || profileRef.current.contains(event.target)) {
				return;
			}

			setProfileOpen(false);
		};

		const handleEscape = (event) => {
			if (event.key === 'Escape') {
				setProfileOpen(false);
			}
		};

		document.addEventListener('mousedown', handleClickOutside);
		document.addEventListener('keydown', handleEscape);

		return () => {
			document.removeEventListener('mousedown', handleClickOutside);
			document.removeEventListener('keydown', handleEscape);
		};
	}, []);

	const routeMeta = useMemo(
		() => ROUTE_META[pathname] || NOT_FOUND_META,
		[pathname],
	);
	const initials = useMemo(() => getInitials(user), [user]);
	const displayName = useMemo(() => getDisplayName(user), [user]);
	const displayEmail = useMemo(() => maskEmail(user?.email || ''), [user]);
	const dateStateByRoute = useMemo(
		() => ({
			'/': { date: selectedDate, setDate: setSelectedDate },
			'/mxFiles': { date: mxDate, setDate: setMxDate },
			'/mtFiles': { date: mtDate, setDate: setMtDate },
			'/activity': { date: activityDate, setDate: setActivityDate },
			'/backup': { date: backupDate, setDate: setBackupDate },
			'/enquiry': { date: backupDate, setDate: setBackupDate },
			'/reports': { date: backupDate, setDate: setBackupDate },
		}),
		[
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
		],
	);
	const activeDateControl = dateStateByRoute[pathname] || null;
	const today = todayIso();

	const handleLogout = () => {
		clearAuthSession();
		setProfileOpen(false);
		window.location.href = '/login';
	};

	return (
		<header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
			<div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5">
				<div className="flex min-w-0 items-center gap-3">
					<button
						type="button"
						onClick={onMenuClick}
						aria-label="Open menu"
						className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-slate-50 lg:hidden"
					>
						<Menu className="h-5 w-5" />
					</button>
					<div className="min-w-0">
						<h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg">{routeMeta.title}</h1>
						<p className="mt-0.5 hidden truncate text-sm text-slate-500 sm:block">{routeMeta.subtitle}</p>
					</div>
				</div>

				<div className="flex shrink-0 items-center gap-2 sm:gap-3" ref={profileRef}>
					{activeDateControl ? (
						<div className="flex items-center gap-2">
							{activeDateControl.date !== today ? (
								<button
									type="button"
									onClick={() => activeDateControl.setDate(today)}
									className="inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-xs font-semibold text-[#000083] transition-colors hover:bg-[#eef1fb]"
								>
									<RotateCcw className="h-3.5 w-3.5" />
									<span className="hidden sm:inline">Back to today</span>
								</button>
							) : null}
							<DateRangePicker value={activeDateControl.date || today} onChange={activeDateControl.setDate} maxDate={today} />
						</div>
					) : null}

					<NotificationBell />

					<div className="relative">
						<button
							type="button"
							onClick={() => setProfileOpen((current) => !current)}
							aria-expanded={profileOpen}
							aria-label="Open user menu"
							className="flex items-center gap-2.5 rounded-md py-1 pl-1 pr-2.5 transition-colors hover:bg-slate-50"
						>
							<span className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-[#1b2bd6] to-[#000083] text-xs font-semibold text-white shadow-[0_8px_18px_-10px_rgba(0,0,131,0.8)]">
								{initials}
							</span>
							<span className="hidden max-w-[140px] truncate text-sm font-medium text-slate-700 lg:block">{displayName}</span>
							<ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`} />
						</button>

						{profileOpen ? (
							<div className="absolute right-0 top-14 z-30 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_24px_55px_-22px_rgba(15,23,42,0.38)]">
								<div className="p-4">
									<div className="flex items-start gap-3">
										<div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-[#1b2bd6] to-[#000083] text-sm font-semibold text-white">
											{initials}
										</div>
										<div className="min-w-0 flex-1">
											<p className="truncate text-sm font-semibold text-slate-900">{displayName}</p>
											<div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
												<UserRound className="h-3.5 w-3.5 shrink-0 text-slate-400" />
												<span className="truncate">{user?.username || displayName}</span>
											</div>
											<div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
												<Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
												<span className="truncate">{displayEmail || 'No email available'}</span>
											</div>
										</div>
									</div>
								</div>
								<div className="border-t border-slate-100 p-2">
{isAdmin ? (
									<button
										type="button"
										onClick={() => {
											setProfileOpen(false);
											setRestartOpen(true);
										}}
										className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
									>
										<RefreshCw className="h-4 w-4" />
										Restart app
									</button>
									) : null}
									<button
										type="button"
										onClick={handleLogout}
										className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
									>
										<LogOut className="h-4 w-4" />
										Sign out
									</button>
								</div>
							</div>
						) : null}
					</div>
				</div>
			</div>
			<RestartDialog open={restartOpen} onClose={() => setRestartOpen(false)} />
		</header>
	);
}
