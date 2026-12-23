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
  Glasses,
  LogOut,
  Menu,
  X,
  Stethoscope,
} from 'lucide-react';
import type { User } from '../types/domain';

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
  | 'xr-vr'
  | 'consultation'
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
  { id: 'xr-ar', label: 'AR Demonstration', icon: Camera },
  { id: 'xr-vr', label: 'VR Demonstration', icon: Glasses },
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
    <div className="mb-6">
      <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#1D4ED8]' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center">
            <Stethoscope className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0F172A] leading-tight">Pseutient</p>
            <p className="text-[11px] text-[#0891B2] font-medium">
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

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {renderNavSection(user.role === 'faculty' ? 'Faculty' : 'Clinical Training', primaryNav)}
        {renderNavSection('XR Experiences', XR_NAV)}
      </nav>

      <div className="p-3 border-t border-slate-200 bg-slate-50/70">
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
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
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
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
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
              <span className="inline-flex items-center rounded-full bg-[#EFF6FF] border border-blue-200 px-2.5 py-0.5 text-xs font-medium text-[#1D4ED8]">
                Demo Mode · Local Storage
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

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
