'use client';

import { Activity, ArrowRightLeft, ClipboardList, FileSearch, FileText, HardDrive, LayoutDashboard, Settings, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRole } from '../../lib/useRole';

const SECTIONS = [
  {
    label: 'Monitoring',
    items: [
      { name: 'Overview', icon: LayoutDashboard, href: '/' },
      { name: 'MX Outgoing Files', icon: FileText, href: '/mxFiles' },
      { name: 'MT Outgoing Files', icon: ArrowRightLeft, href: '/mtFiles' },
      { name: 'Activity', icon: Activity, href: '/activity' },
      { name: 'Enquiry', icon: FileSearch, href: '/enquiry' },
      { name: 'Reports', icon: ClipboardList, href: '/reports' },
    ],
  },
  {
    label: 'System',
    items: [
      { name: 'Backup', icon: HardDrive, href: '/backup' },
      { name: 'Setup', icon: Settings, href: '/setup', adminOnly: true },
    ],
  },
];

export default function Sidebar({ open = false, onClose = () => {} }) {
  const pathname = usePathname();
  const { isAdmin } = useRole();

  return (
    <>
      {/* Backdrop for the mobile drawer */}
      <div
        className={`fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] transition-opacity duration-200 lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={onClose}
        aria-hidden="true"
      />
    <aside
      className={`fixed left-0 top-0 z-40 flex h-screen w-64 flex-col border-r border-slate-200/80 bg-white transition-transform duration-200 ease-out lg:translate-x-0 ${
        open ? 'translate-x-0 shadow-[0_20px_60px_-15px_rgba(15,23,42,0.45)]' : '-translate-x-full'
      }`}
      aria-label="Main navigation"
    >
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#000083] text-white shadow-[0_10px_20px_-10px_rgba(0,0,131,0.65)]">
          <FileText className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight text-slate-900">MX File Monitor</p>
          <p className="truncate text-[11px] text-slate-500">MT / MX outgoing payments</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pt-2">
        {SECTIONS.map((section) => (
          <div key={section.label}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{section.label}</p>
            <ul className="space-y-1">
              {section.items.filter((item) => !item.adminOnly || isAdmin).map((item) => {
                const Icon = item.icon;
                const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors duration-150 ${
                        isActive
                          ? 'bg-[#eef1fb] font-semibold text-[#000083]'
                          : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {isActive ? <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-[#000083]" /> : null}
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors duration-150 ${
                          isActive ? 'bg-[#000083] text-white shadow-[0_6px_14px_-8px_rgba(0,0,131,0.8)]' : 'bg-slate-100/80 text-slate-500 group-hover:bg-white group-hover:text-[#000083]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="truncate">{item.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-100 px-5 py-4">
        <p className="text-[11px] text-slate-400">MX File Monitor · v0.1</p>
      </div>
    </aside>
    </>
  );
}
