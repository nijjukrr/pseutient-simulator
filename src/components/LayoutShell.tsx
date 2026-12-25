import React, { useState } from 'react';
import {
  LayoutDashboard,
  FolderHeart,
  ClipboardList,
  BarChart3,
  UserCircle,
  Users,
  FileCheck2,
  Settings,
  Box,
  Camera,
  ScanFace,
  Glasses,
  LogOut,
  Menu,
  X,
  Stethoscope,
  HeartPulse,
  Brain,
  Scissors,
} from 'lucide-react';
import type { User } from '../types/domain';
import './dashboardExperience.css';

export type AppRoute =
  | 'dashboard'
  | 'cases'
  | 'simulations'
  | 'performance'
  | 'profile'
  | 'case-management'
  | 'students'
  | 'reports'
  | 'settings'
  | 'xr-3d'
  | 'xr-ar'
  | 'xr-mirror'
  | 'xr-vr'
  | 'consultation'
  | 'surgery-dissection'
  | 'surgery-heart'
  | 'surgery-aneurysm'
  | 'surgery-thorax'
  | 'report-detail';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDENT_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'cases', label: 'Clinical Cases', icon: FolderHeart },
  { id: 'simulations', label: 'My Simulations', icon: ClipboardList },
  { id: 'performance', label: 'Performance', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: UserCircle },
];

const FACULTY_NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'case-management', label: 'Case Management', icon: FolderHeart },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'simulations', label: 'Simulations', icon: ClipboardList },
  { id: 'reports', label: 'Assessment Reports', icon: FileCheck2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const XR_NAV: NavItem[] = [
  { id: 'xr-3d', label: '3D Patient', icon: Box },
  { id: 'xr-mirror', label: 'X-Ray Mirror', icon: ScanFace },
  { id: 'xr-ar', label: 'AR Demonstration', icon: Camera },
  { id: 'xr-vr', label: 'VR Demonstration', icon: Glasses },
];

const SURGERY_NAV: NavItem[] = [
  { id: 'surgery-thorax', label: 'Respiratory Surgery', icon: Stethoscope },
  { id: 'surgery-dissection', label: 'Body Surgery', icon: Scissors },
  { id: 'surgery-heart', label: 'Heart Surgery', icon: HeartPulse },
  { id: 'surgery-aneurysm', label: 'Brain Surgery', icon: Brain },
];

interface LayoutShellProps {
  user: User;
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  user,
  activeRoute,
  onNavigate,
  onSignOut,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const primaryNav = user.role === 'faculty' ? FACULTY_NAV : STUDENT_NAV;

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  const renderNavSection = (title: string, items: NavItem[]) => (
    <div className="mb-7">
      <p className="px-3 mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
        {title}
      </p>
      <ul className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeRoute === item.id ||
            (activeRoute === 'consultation' && item.id === 'cases') ||
            (activeRoute === 'report-detail' &&
              (item.id === 'simulations' || item.id === 'reports'));

          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleNav(item.id)}
                className={`app-nav-item w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'app-nav-active'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  if (activeRoute.startsWith('surgery-')) return <main className="min-h-screen bg-[#070e17]">{children}</main>

  const sidebarContent = (
    <div className="app-sidebar flex flex-col h-full">
      <div className="px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="app-brand-icon h-10 w-10 rounded-xl text-white flex items-center justify-center">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold text-[#12262a] leading-tight tracking-tight">Pseutient<span className="text-[#eaa995]">.</span></p>
            <p className="text-[10px] text-[#559485] font-bold uppercase tracking-[0.12em]">
              {user.role === 'faculty' ? 'Faculty Portal' : 'Student Portal'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-6" aria-label="Main navigation">
        {renderNavSection(user.role === 'faculty' ? 'Faculty' : 'Clinical Training', primaryNav)}
        {renderNavSection('Surgery', SURGERY_NAV)}
        {renderNavSection('XR Experiences', XR_NAV)}
      </nav>

      <div className="app-sidebar-footer p-4 border-t border-slate-200/70">
        <div className="px-2 py-1.5 mb-2">
          <p className="text-xs font-semibold text-slate-900 truncate">{user.name}</p>
          <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5 text-slate-500" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="app-shell min-h-screen flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-[252px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-full h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="app-topbar sticky top-0 z-30 px-4 sm:px-8 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="app-mode-badge inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold tracking-wide">
                <span className="mr-2 h-1.5 w-1.5 rounded-full bg-emerald-500" /> LIVE LEARNING DEMO
              </span>
              <span className="hidden sm:inline text-xs text-slate-500">
                Educational simulation only — not for clinical diagnosis
              </span>
            </div>
          </div>

          <div className="text-xs text-slate-600 hidden md:block">
            Signed in as <span className="font-semibold text-slate-900">{user.name}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1500px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
