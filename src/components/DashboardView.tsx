import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  CarFront,
  Check,
  Database,
  FileCheck2,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { canPerformWrite, NavSectionId } from '../types/erp';
import { DataSourceInline, StatusLabel } from './ui/StatusText';

interface DashboardViewProps {
  dateFilter: 'today' | 'week' | 'month' | 'all';
  onNavigate: (section: NavSectionId, quickModal?: string) => void;
}

const CHART_COLORS = ['#1d4ed8', '#0f172a', '#0284c7', '#059669', '#d97706', '#64748b'];

export const DashboardView: React.FC<DashboardViewProps> = ({ dateFilter, onNavigate }) => {
  const {
    visitors,
    studentPasses,
    vehicles,
    guards,
    vendors,
    incidents,
    gates,
    notifications,
    emergencyAlerts,
    effectiveRole,
    erpInitialized,
    seeding,
    loadSampleDataset,
    approveVisitor,
    rejectVisitor,
    approveStudentPass,
  } = useErp();

  const today = new Date().toISOString().slice(0, 10);

  const filterByDate = useMemo(() => {
    const now = new Date();
    return (dateText: string) => {
      if (dateFilter === 'all' || !dateText) return true;
      const day = dateText.slice(0, 10);
      if (dateFilter === 'today') return day === today;
      const parsed = new Date(day);
      if (Number.isNaN(parsed.getTime())) return true;
      const diffDays = (now.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24);
      if (dateFilter === 'week') return diffDays <= 7;
      if (dateFilter === 'month') return diffDays <= 31;
      return true;
    };
  }, [dateFilter, today]);

  const filteredVisitors = useMemo(
    () => visitors.filter((v) => filterByDate(v.scheduledDate || v.checkInTime)),
    [visitors, filterByDate]
  );

  const filteredVehicles = useMemo(
    () => vehicles.filter((v) => filterByDate(v.entryTime)),
    [vehicles, filterByDate]
  );

  const kpis = useMemo(() => {
    const visitorsInside = visitors.filter((v) => v.status === 'Checked In').length;
    const pendingApprovals =
      visitors.filter((v) => v.status === 'Pending').length +
      studentPasses.filter((p) => p.status === 'Pending').length;
    const activeGuards = guards.filter((g) => g.dutyStatus === 'On Duty').length;
    const vendorsInside = vendors.filter((v) => v.accessStatus === 'Inside Campus').length;

    return [
      {
        label: 'Total Visitors',
        sub: dateFilter === 'today' ? 'Scheduled / Entered Today' : 'In Selected Window',
        value: filteredVisitors.length,
        target: 'visitors' as NavSectionId,
      },
      {
        label: 'Visitors Inside Campus',
        sub: 'Active Check-Ins',
        value: visitorsInside,
        target: 'visitors' as NavSectionId,
      },
      {
        label: 'Student Gate Passes',
        sub: `${studentPasses.filter((p) => p.status === 'Used').length} currently out`,
        value: studentPasses.length,
        target: 'student-passes' as NavSectionId,
      },
      {
        label: 'Pending Approvals',
        sub: 'Visitors & Gate Passes',
        value: pendingApprovals,
        target: 'approvals' as NavSectionId,
      },
      {
        label: 'Vehicles Entered',
        sub: `${vehicles.filter((v) => v.status === 'Inside Campus').length} inside campus`,
        value: filteredVehicles.length,
        target: 'vehicles' as NavSectionId,
      },
      {
        label: 'Active Security Guards',
        sub: `${guards.length} total assigned`,
        value: activeGuards,
        target: 'guards' as NavSectionId,
      },
      {
        label: 'Contractors Inside',
        sub: `${vendors.length} registered vendors`,
        value: vendorsInside,
        target: 'vendors' as NavSectionId,
      },
      {
        label: 'Security Incidents',
        sub: `${incidents.filter((i) => i.status !== 'Closed' && i.status !== 'Resolved').length} open review`,
        value: incidents.length,
        target: 'incidents' as NavSectionId,
      },
    ];
  }, [filteredVisitors, visitors, studentPasses, guards, vendors, filteredVehicles, vehicles, incidents, dateFilter]);

  const hourlyTrafficData = useMemo(() => {
    const slots = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
    const buckets: Record<string, { hour: string; entries: number; exits: number }> = {};
    slots.forEach((s) => {
      buckets[s] = { hour: s, entries: 0, exits: 0 };
    });

    const mapTimeToSlot = (t: string): string => {
      const match = t.match(/(\d{2}):\d{2}/);
      if (!match) return '10:00';
      const h = parseInt(match[1], 10);
      if (h < 8) return '06:00';
      if (h < 10) return '08:00';
      if (h < 12) return '10:00';
      if (h < 14) return '12:00';
      if (h < 16) return '14:00';
      if (h < 18) return '16:00';
      if (h < 20) return '18:00';
      return '20:00';
    };

    visitors.forEach((v) => {
      if (v.checkInTime) buckets[mapTimeToSlot(v.checkInTime)].entries += 1;
      if (v.checkOutTime) buckets[mapTimeToSlot(v.checkOutTime)].exits += 1;
    });
    vehicles.forEach((veh) => {
      if (veh.entryTime) buckets[mapTimeToSlot(veh.entryTime)].entries += 1;
      if (veh.exitTime) buckets[mapTimeToSlot(veh.exitTime)].exits += 1;
    });
    studentPasses.forEach((p) => {
      if (p.actualExitTime) buckets[mapTimeToSlot(p.actualExitTime)].exits += 1;
      if (p.actualReturnTime) buckets[mapTimeToSlot(p.actualReturnTime)].entries += 1;
    });

    return slots.map((s) => buckets[s]);
  }, [visitors, vehicles, studentPasses]);

  const gateTrafficData = useMemo(() => {
    return gates.map((g) => ({
      gate: g.gateCode,
      name: g.name,
      visitors: visitors.filter((v) => v.gateId === g.id).length,
      vehicles: vehicles.filter((veh) => veh.gateId === g.id).length,
      passes: studentPasses.filter((p) => p.gateId === g.id).length,
    }));
  }, [gates, visitors, vehicles, studentPasses]);

  const categoryDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    visitors.forEach((v) => {
      counts[v.category] = (counts[v.category] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }, [visitors]);

  const pendingVisitors = useMemo(
    () => visitors.filter((v) => v.status === 'Pending').slice(0, 5),
    [visitors]
  );

  const pendingStudentPasses = useMemo(
    () => studentPasses.filter((p) => p.status === 'Pending').slice(0, 4),
    [studentPasses]
  );

  const activeAlerts = useMemo(
    () => emergencyAlerts.filter((a) => a.active),
    [emergencyAlerts]
  );

  const canWriteVisitors = canPerformWrite(effectiveRole, 'visitors');
  const canWritePasses = canPerformWrite(effectiveRole, 'student_passes');
  const canWriteVehicles = canPerformWrite(effectiveRole, 'vehicles');
  const canWriteIncidents = canPerformWrite(effectiveRole, 'incidents');
  const canApprove = canPerformWrite(effectiveRole, 'approvals');

  return (
    <div className="space-y-6">
      {/* ERP Connection & Sample Data Notice */}
      {!erpInitialized && (
        <div className="bg-white border border-blue-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-blue-800 text-sm font-semibold">
              <Database className="w-4 h-4 shrink-0" />
              No Pre-Existing University ERP Database Detected
            </div>
            <p className="text-xs text-slate-600 max-w-2xl">
              This workspace starts without a connected legacy ERP backend. Load the initial demonstration ERP directory and sample gate records (labeled separately as Sample Demo) or begin recording live transactions directly.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={loadSampleDataset}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {seeding ? 'Initializing ERP Data...' : 'Load Sample ERP Dataset'}
          </button>
        </div>
      )}

      {/* Active Emergency Banner if any */}
      {activeAlerts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-amber-900">
                {activeAlerts[0].severity}: {activeAlerts[0].title} · {activeAlerts[0].zone}
              </p>
              <p className="text-xs text-amber-800 mt-0.5">{activeAlerts[0].message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="text-xs font-semibold text-amber-900 hover:underline whitespace-nowrap shrink-0"
          >
            Open Emergency Console
          </button>
        </div>
      )}

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Main Gate Command Overview</h2>
          <p className="text-xs text-slate-500">
            Live Firestore telemetry · Sample demonstration records are tagged inline for clarity
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canWriteVisitors && (
            <button
              type="button"
              onClick={() => onNavigate('visitors', 'new')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Register Visitor
            </button>
          )}
          {canWritePasses && (
            <button
              type="button"
              onClick={() => onNavigate('student-passes', 'new')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              Create Gate Pass
            </button>
          )}
          {canWriteVehicles && (
            <button
              type="button"
              onClick={() => onNavigate('vehicles', 'new')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <CarFront className="w-3.5 h-3.5" />
              Vehicle Entry
            </button>
          )}
          {canWriteIncidents && (
            <button
              type="button"
              onClick={() => onNavigate('incidents', 'new')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition-colors whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Report Incident
            </button>
          )}
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.target)}
            className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 transition-colors" />
            </div>
            <div className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {kpi.value}
            </div>
            <div className="mt-1 text-xs text-slate-500">{kpi.sub}</div>
          </button>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Gate Entry & Exit Activity</h3>
              <p className="text-xs text-slate-500">Timestamped visitor, student pass, and vehicle movements</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span>Entries (Blue)</span>
              <span aria-hidden="true">·</span>
              <span>Exits (Slate)</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyTrafficData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="entries"
                  name="Entries"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="#dbeafe"
                  fillOpacity={0.6}
                />
                <Area
                  type="monotone"
                  dataKey="exits"
                  name="Exits"
                  stroke="#0f172a"
                  strokeWidth={2}
                  fill="#e2e8f0"
                  fillOpacity={0.45}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Visitor Category Breakdown</h3>
            <p className="text-xs text-slate-500">Distribution across registered visitor types</p>
          </div>
          {categoryDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              No visitor records yet
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryDistribution}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="category" width={92} tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Visitors" radius={[0, 4, 4, 0]}>
                    {categoryDistribution.map((entry, idx) => (
                      <Cell key={entry.category} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Gate-Wise Daily Traffic + Pending Approvals + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Daily Gate Traffic */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Daily Gate Traffic</h3>
              <p className="text-xs text-slate-500">Visitors, vehicles, and passes by gate</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gates')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              View Gates
            </button>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gateTrafficData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="gate" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="visitors" name="Visitors" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="vehicles" name="Vehicles" fill="#0f172a" radius={[3, 3, 0, 0]} />
                <Bar dataKey="passes" name="Student Passes" fill="#059669" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pending Approvals */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Pending Approvals</h3>
              <p className="text-xs text-slate-500">Requests awaiting faculty or admin clearance</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Queue
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {pendingVisitors.length === 0 && pendingStudentPasses.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No pending approvals right now.</p>
            ) : (
              <>
                {pendingVisitors.map((v) => (
                  <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{v.visitorName}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Visitor · {v.department} · {v.passId}
                      </p>
                    </div>
                    {canApprove && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => approveVisitor(v)}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded border border-emerald-200"
                          title="Approve visitor"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectVisitor(v, 'Declined from overview queue')}
                          className="p-1.5 text-rose-700 hover:bg-rose-50 rounded border border-rose-200"
                          title="Reject visitor"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {pendingStudentPasses.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{p.studentName}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Student Pass · {p.department} · {p.gatePassId}
                      </p>
                    </div>
                    {canApprove && (
                      <button
                        type="button"
                        onClick={() => approveStudentPass(p)}
                        className="px-2.5 py-1 text-[11px] font-medium text-emerald-700 border border-emerald-200 rounded hover:bg-emerald-50 whitespace-nowrap shrink-0"
                      >
                        Approve
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        {/* Security Alerts & Notifications */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Security Alerts & Notices</h3>
              <p className="text-xs text-slate-500">Real-time operational notifications</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('incidents')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Incidents
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No recent security notices.</p>
            ) : (
              notifications.slice(0, 5).map((n) => (
                <div key={n.id} className="py-2.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">{n.title}</span>
                    <StatusLabel status={n.category} />
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Visitor Activity Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Visitor Activity</h3>
            <p className="text-xs text-slate-500">Latest visitor passes, approvals, and gate timestamps</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('visitors')}
            className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
          >
            All Visitors
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-4">Pass ID</th>
                <th className="py-2.5 px-4">Visitor</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Host & Department</th>
                <th className="py-2.5 px-4">Gate</th>
                <th className="py-2.5 px-4">Check-In / Out</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visitors.slice(0, 6).map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                    <div>{v.passId}</div>
                    <DataSourceInline source={v.dataSource} />
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-slate-900">{v.visitorName}</div>
                    <div className="text-[11px] text-slate-500">{v.organization || v.mobile}</div>
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{v.category}</td>
                  <td className="py-2.5 px-4">
                    <div className="text-slate-900">{v.hostName}</div>
                    <div className="text-[11px] text-slate-500">{v.department}</div>
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">{v.gateName}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    <div>In: {v.checkInTime || '—'}</div>
                    <div>Out: {v.checkOutTime || '—'}</div>
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <StatusLabel status={v.status} />
                  </td>
                </tr>
              ))}
              {visitors.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    No visitor activity recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
