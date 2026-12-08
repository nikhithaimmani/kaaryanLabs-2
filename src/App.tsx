/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  CarFront,
  CheckCircle2,
  DoorOpen,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErpProvider, useErp } from './context/ErpContext';
import { DashboardView } from './components/DashboardView';
import { VisitorsView } from './components/VisitorsView';
import { StudentPassesView } from './components/StudentPassesView';
import {
  MaterialsView,
  StaffMovementView,
  VehiclesView,
  VendorsView,
} from './components/StaffAndVehiclesView';
import {
  EmergencyView,
  GatesView,
  GuardsView,
  IncidentsView,
} from './components/OperationsAndSafetyView';
import {
  AiAssistantView,
  ReportsView,
  SettingsView,
} from './components/ReportsAndAiView';
import { NavSectionId, ROLE_ALLOWED_SECTIONS, ROLE_LABELS } from './types/erp';

interface NavItem {
  id: NavSectionId;
  label: string;
  group: 'Overview' | 'Gate & Access' | 'Security & Operations' | 'Analytics & Admin';
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', group: 'Overview', icon: LayoutDashboard },
  { id: 'visitors', label: 'Visitor Management', group: 'Gate & Access', icon: Users },
  { id: 'approvals', label: 'Visitor Approvals', group: 'Gate & Access', icon: CheckCircle2 },
  { id: 'student-passes', label: 'Student Gate Pass', group: 'Gate & Access', icon: FileCheck2 },
  { id: 'staff-movement', label: 'Faculty & Staff Movement', group: 'Gate & Access', icon: UserCheck },
  { id: 'vehicles', label: 'Vehicle Entry/Exit', group: 'Gate & Access', icon: CarFront },
  { id: 'vendors', label: 'Vendors & Contractors', group: 'Gate & Access', icon: Briefcase },
  { id: 'materials', label: 'Material Register', group: 'Gate & Access', icon: PackageCheck },
  { id: 'guards', label: 'Security Guards', group: 'Security & Operations', icon: ShieldCheck },
  { id: 'gates', label: 'Gate Management', group: 'Security & Operations', icon: DoorOpen },
  { id: 'incidents', label: 'Incidents', group: 'Security & Operations', icon: ShieldAlert },
  { id: 'emergency', label: 'Emergency Management', group: 'Security & Operations', icon: AlertOctagon },
  { id: 'reports', label: 'Reports & Analytics', group: 'Analytics & Admin', icon: BarChart3 },
  { id: 'ai-assistant', label: 'AI Assistant', group: 'Analytics & Admin', icon: Bot },
  { id: 'settings', label: 'Settings', group: 'Analytics & Admin', icon: Settings },
];

const SignInScreen: React.FC = () => {
  const { signInWithGoogle, actionError } = useErp();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
            <Shield className="w-4 h-4" />
            University ERP · Security Module
          </div>
          <h1 className="text-xl font-semibold text-slate-900">
            Main Gate Security Management Console
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            Sign in with your verified university Google account to access visitor passes, student gate clearances, vehicle registers, and campus emergency controls.
          </p>
        </div>

        {actionError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
            {actionError}
          </div>
        )}

        <button
          type="button"
          onClick={signInWithGoogle}
          className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
        >
          Sign in with Google
        </button>

        <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
          <p className="font-medium text-slate-700">Role-Based Access Control</p>
          <p>
            Supports Super Admin, Security Administrator, Security Guard, Faculty / Department Approver, and Management access scopes.
          </p>
        </div>
      </div>
    </div>
  );
};

const MainGateShell: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    userProfile,
    effectiveRole,
    previewRole,
    setPreviewRole,
    connectionStatus,
    loadingData,
    actionError,
    clearActionError,
    logout,
    refreshAll,
    visitors,
    studentPasses,
    vehicles,
    directory,
    notifications,
    markNotificationRead,
  } = useErp();

  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [quickModalSection, setQuickModalSection] = useState<NavSectionId | null>(null);
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('today');
  const [globalQuery, setGlobalQuery] = useState('');
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const allowedSections = useMemo(
    () => ROLE_ALLOWED_SECTIONS[effectiveRole] || ['dashboard'],
    [effectiveRole]
  );

  const visibleNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => allowedSections.includes(item.id)),
    [allowedSections]
  );

  const currentSection = allowedSections.includes(activeSection) ? activeSection : 'dashboard';

  const handleNavigate = (section: NavSectionId, quickModal?: string) => {
    if (!allowedSections.includes(section)) return;
    setActiveSection(section);
    setQuickModalSection(quickModal === 'new' ? section : null);
    setMobileMenuOpen(false);
    setGlobalQuery('');
  };

  const globalResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ label: string; sub: string; section: NavSectionId }> = [];

    visitors.forEach((v) => {
      if (
        v.visitorName.toLowerCase().includes(q) ||
        v.passId.toLowerCase().includes(q) ||
        v.mobile.toLowerCase().includes(q)
      ) {
        results.push({ label: v.visitorName, sub: `Visitor · ${v.passId} · ${v.status}`, section: 'visitors' });
      }
    });
    studentPasses.forEach((p) => {
      if (
        p.studentName.toLowerCase().includes(q) ||
        p.gatePassId.toLowerCase().includes(q) ||
        p.studentErpId.toLowerCase().includes(q)
      ) {
        results.push({ label: p.studentName, sub: `Gate Pass · ${p.gatePassId} · ${p.status}`, section: 'student-passes' });
      }
    });
    vehicles.forEach((veh) => {
      if (veh.plateNumber.toLowerCase().includes(q) || veh.driverName.toLowerCase().includes(q)) {
        results.push({ label: veh.plateNumber, sub: `Vehicle · ${veh.driverName} · ${veh.status}`, section: 'vehicles' });
      }
    });
    directory.forEach((d) => {
      if (d.fullName.toLowerCase().includes(q) || d.erpId.toLowerCase().includes(q)) {
        results.push({
          label: d.fullName,
          sub: `ERP ${d.recordType} · ${d.erpId} · ${d.department}`,
          section: d.recordType === 'student' ? 'student-passes' : 'staff-movement',
        });
      }
    });

    return results.filter((r) => allowedSections.includes(r.section)).slice(0, 8);
  }, [globalQuery, visitors, studentPasses, vehicles, directory, allowedSections]);

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs text-slate-500">
        Initializing security session...
      </div>
    );
  }

  if (!firebaseUser) {
    return <SignInScreen />;
  }

  if (userProfile?.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-rose-700">Account Suspended</h2>
          <p className="text-xs text-slate-600">
            Your University ERP Main Gate Security access is currently suspended. Contact a Super Administrator.
          </p>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const activeNavItem = NAV_ITEMS.find((n) => n.id === currentSection);
  const groups: NavItem['group'][] = [
    'Overview',
    'Gate & Access',
    'Security & Operations',
    'Analytics & Admin',
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <span className="text-sm font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
            University ERP
          </span>
          <p className="text-[11px] text-slate-500">Main Gate Security</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((grp) => {
          const items = visibleNavItems.filter((i) => i.group === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp} className="space-y-1">
              <p className="px-3 text-[11px] font-semibold text-slate-400">{grp}</p>
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = currentSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
        <div className="font-medium text-slate-700 truncate">
          {userProfile?.displayName || firebaseUser.email}
        </div>
        <div className="flex items-center justify-between">
          <span>{ROLE_LABELS[effectiveRole]}</span>
          {previewRole && (
            <button
              type="button"
              onClick={() => setPreviewRole(null)}
              className="text-blue-700 hover:underline font-medium"
            >
              Exit Preview
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full">{renderSidebarContent()}</div>
          <div
            className="flex-1 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg border border-slate-200"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              <span>University ERP</span>
              <span className="mx-1.5" aria-hidden="true">/</span>
              <span>Main Gate Security</span>
              <span className="mx-1.5" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900">{activeNavItem?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Global search (pass, plate, ID)..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              {globalResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
                  {globalResults.map((res, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleNavigate(res.section)}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 border-b border-slate-100 last:border-0"
                    >
                      <div className="text-xs font-medium text-slate-900">{res.label}</div>
                      <div className="text-[11px] text-slate-500">{res.sub}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Date Filter */}
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'today' | 'week' | 'month' | 'all')}
              aria-label="Dashboard date range"
              className="hidden sm:block px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="today">Today</option>
              <option value="week">Last 7 Days</option>
              <option value="month">This Month</option>
              <option value="all">All Records</option>
            </select>

            {/* Refresh */}
            <button
              type="button"
              onClick={refreshAll}
              disabled={loadingData}
              className="p-2 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50"
              title="Refresh live ERP records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifs((v) => !v);
                  setShowProfileMenu(false);
                }}
                className="relative p-2 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadNotifs > 0 && (
                  <span className="ml-1 text-[11px] font-mono font-semibold text-blue-700">
                    {unreadNotifs}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">Security Notifications</span>
                    <span className="text-[11px] text-slate-500">{unreadNotifs} unread</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-slate-400 text-center">No notifications</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className={`p-3 text-xs ${n.read ? 'bg-white' : 'bg-blue-50/40'}`}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900">{n.title}</p>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => markNotificationRead(n.id)}
                                className="text-[11px] text-blue-700 hover:underline shrink-0"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu((v) => !v);
                  setShowNotifs(false);
                }}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                {!avatarFailed ? (
                  <img
                    src="/src/assets/images/avatar_security_director_1796735806149.jpg"
                    alt={userProfile?.displayName || 'User profile'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-6 h-6 rounded-md object-cover"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-md bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center">
                    {(userProfile?.displayName || 'U').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline text-xs font-medium text-slate-800 max-w-[120px] truncate">
                  {userProfile?.displayName || 'ERP User'}
                </span>
              </button>

              {showProfileMenu && (
                <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-40 p-3 space-y-3 text-xs">
                  <div className="pb-2 border-b border-slate-100">
                    <p className="font-semibold text-slate-900 truncate">{userProfile?.displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{firebaseUser.email}</p>
                    <p className="text-[11px] text-blue-700 font-medium mt-0.5">
                      {ROLE_LABELS[effectiveRole]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full flex items-center gap-2 px-3 py-2 text-rose-700 hover:bg-rose-50 rounded-lg font-medium"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Connection / Action Error Banners */}
        {!connectionStatus.ok && connectionStatus.offline && (
          <div className="mx-4 lg:mx-6 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
            {connectionStatus.message}
          </div>
        )}
        {actionError && (
          <div className="mx-4 lg:mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-center justify-between gap-3">
            <span>{actionError}</span>
            <button type="button" onClick={clearActionError} className="font-semibold hover:underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Active Module Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {currentSection === 'dashboard' && (
            <DashboardView dateFilter={dateFilter} onNavigate={handleNavigate} />
          )}
          {currentSection === 'visitors' && (
            <VisitorsView
              mode="visitors"
              openNewTrigger={quickModalSection === 'visitors'}
              onConsumeTrigger={() => setQuickModalSection(null)}
            />
          )}
          {currentSection === 'approvals' && <VisitorsView mode="approvals" />}
          {currentSection === 'student-passes' && (
            <StudentPassesView
              openNewTrigger={quickModalSection === 'student-passes'}
              onConsumeTrigger={() => setQuickModalSection(null)}
            />
          )}
          {currentSection === 'staff-movement' && <StaffMovementView />}
          {currentSection === 'vehicles' && (
            <VehiclesView
              openNewTrigger={quickModalSection === 'vehicles'}
              onConsumeTrigger={() => setQuickModalSection(null)}
            />
          )}
          {currentSection === 'vendors' && <VendorsView />}
          {currentSection === 'materials' && <MaterialsView />}
          {currentSection === 'guards' && <GuardsView />}
          {currentSection === 'gates' && <GatesView />}
          {currentSection === 'incidents' && (
            <IncidentsView
              openNewTrigger={quickModalSection === 'incidents'}
              onConsumeTrigger={() => setQuickModalSection(null)}
            />
          )}
          {currentSection === 'emergency' && <EmergencyView />}
          {currentSection === 'reports' && <ReportsView />}
          {currentSection === 'ai-assistant' && <AiAssistantView />}
          {currentSection === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <MainGateShell />
      </ErpProvider>
    </ErrorBoundary>
  );
}
