import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Bot,
  Download,
  FileSpreadsheet,
  FileText,
  Send,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ROLE_LABELS, UserRole } from '../types/erp';
import { DataSourceInline, StatusLabel } from './ui/StatusText';

/* ============================================================================
 * 14. REPORTS & ANALYTICS
 * ========================================================================== */
type ReportKind =
  | 'daily_visitor'
  | 'monthly_visitor'
  | 'student_gate_pass'
  | 'faculty_staff'
  | 'vehicle'
  | 'vendor'
  | 'material'
  | 'guard_duty'
  | 'incident'
  | 'gate_wise';

const REPORT_TYPES: Array<{ id: ReportKind; label: string }> = [
  { id: 'daily_visitor', label: 'Daily Visitor Report' },
  { id: 'monthly_visitor', label: 'Monthly Visitor Report' },
  { id: 'student_gate_pass', label: 'Student Gate Pass Report' },
  { id: 'faculty_staff', label: 'Faculty & Staff Movement' },
  { id: 'vehicle', label: 'Vehicle Entry & Exit' },
  { id: 'vendor', label: 'Vendor & Contractor Report' },
  { id: 'material', label: 'Material Inward & Outward' },
  { id: 'guard_duty', label: 'Security Guard Duty Report' },
  { id: 'incident', label: 'Incident Report' },
  { id: 'gate_wise', label: 'Gate-Wise Activity Report' },
];

export const ReportsView: React.FC = () => {
  const {
    visitors,
    studentPasses,
    staffMovements,
    vehicles,
    vendors,
    materials,
    guards,
    gates,
    incidents,
  } = useErp();

  const [reportKind, setReportKind] = useState<ReportKind>('daily_visitor');
  const [dateFilter, setDateFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [gateFilter, setGateFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const departments = useMemo(() => {
    const s = new Set<string>();
    visitors.forEach((v) => v.department && s.add(v.department));
    studentPasses.forEach((p) => p.department && s.add(p.department));
    staffMovements.forEach((m) => m.department && s.add(m.department));
    vendors.forEach((v) => v.department && s.add(v.department));
    materials.forEach((m) => m.department && s.add(m.department));
    return ['All', ...Array.from(s)];
  }, [visitors, studentPasses, staffMovements, vendors, materials]);

  const { columns, rows } = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const monthPrefix = today.slice(0, 7);

    const matchCommon = (opts: {
      date?: string;
      dept?: string;
      gate?: string;
      cat?: string;
      status?: string;
    }) => {
      if (dateFilter && opts.date && !opts.date.startsWith(dateFilter)) return false;
      if (deptFilter !== 'All' && opts.dept && opts.dept !== deptFilter) return false;
      if (gateFilter !== 'All' && opts.gate && opts.gate !== gateFilter) return false;
      if (categoryFilter !== 'All' && opts.cat && opts.cat !== categoryFilter) return false;
      if (statusFilter !== 'All' && opts.status && opts.status !== statusFilter) return false;
      return true;
    };

    switch (reportKind) {
      case 'daily_visitor':
      case 'monthly_visitor': {
        const list = visitors.filter((v) => {
          const d = v.scheduledDate || v.checkInTime;
          if (!dateFilter) {
            if (reportKind === 'daily_visitor' && d && !d.startsWith(today)) return false;
            if (reportKind === 'monthly_visitor' && d && !d.startsWith(monthPrefix)) return false;
          }
          return matchCommon({
            date: d,
            dept: v.department,
            gate: v.gateId,
            cat: v.category,
            status: v.status,
          });
        });
        return {
          columns: ['Pass ID', 'Visitor', 'Category', 'Department', 'Host', 'Gate', 'Check-In', 'Check-Out', 'Status'],
          rows: list.map((v) => [
            v.passId,
            v.visitorName,
            v.category,
            v.department,
            v.hostName,
            v.gateName,
            v.checkInTime || '—',
            v.checkOutTime || '—',
            v.status,
          ]),
        };
      }
      case 'student_gate_pass': {
        const list = studentPasses.filter((p) =>
          matchCommon({
            date: p.actualExitTime || p.expectedReturnTime,
            dept: p.department,
            gate: p.gateId,
            status: p.status,
          })
        );
        return {
          columns: ['Pass ID', 'Student ID', 'Name', 'Department', 'Gate', 'Expected Return', 'Exit', 'Return', 'Status'],
          rows: list.map((p) => [
            p.gatePassId,
            p.studentErpId,
            p.studentName,
            p.department,
            p.gateName,
            p.expectedReturnTime,
            p.actualExitTime || '—',
            p.actualReturnTime || '—',
            p.status,
          ]),
        };
      }
      case 'faculty_staff': {
        const list = staffMovements.filter((m) =>
          matchCommon({
            date: m.timestampStr,
            dept: m.department,
            gate: m.gateId,
            cat: m.staffRole,
            status: m.authorizedStatus,
          })
        );
        return {
          columns: ['Employee ID', 'Name', 'Role', 'Department', 'Direction', 'Gate', 'Timestamp', 'Status'],
          rows: list.map((m) => [
            m.employeeErpId,
            m.employeeName,
            m.staffRole,
            m.department,
            m.direction,
            m.gateName,
            m.timestampStr,
            m.authorizedStatus,
          ]),
        };
      }
      case 'vehicle': {
        const list = vehicles.filter((v) =>
          matchCommon({
            date: v.entryTime,
            gate: v.gateId,
            cat: v.category,
            status: v.status,
          })
        );
        return {
          columns: ['Plate', 'Category', 'Driver', 'Gate', 'Entry Time', 'Exit Time', 'Linked Pass', 'Status'],
          rows: list.map((v) => [
            v.plateNumber,
            v.category,
            v.driverName,
            v.gateName,
            v.entryTime,
            v.exitTime || '—',
            v.linkedVisitorPassId || '—',
            v.status,
          ]),
        };
      }
      case 'vendor': {
        const list = vendors.filter((v) =>
          matchCommon({
            date: v.validFrom,
            dept: v.department,
            gate: v.gateId,
            status: v.accessStatus,
          })
        );
        return {
          columns: ['Vendor', 'Organization', 'Department', 'Valid Window', 'Gate', 'Entry', 'Status'],
          rows: list.map((v) => [
            v.vendorName,
            v.organization,
            v.department,
            `${v.validFrom} to ${v.validTo}`,
            v.gateName,
            v.entryTime || '—',
            v.accessStatus,
          ]),
        };
      }
      case 'material': {
        const list = materials.filter((m) =>
          matchCommon({
            date: m.timestampStr,
            dept: m.department,
            gate: m.gateId,
            cat: m.direction,
          })
        );
        return {
          columns: ['Register No', 'Direction', 'Description', 'Quantity', 'Department', 'Authorized By', 'Timestamp'],
          rows: list.map((m) => [
            m.registerNo,
            m.direction,
            m.description,
            `${m.quantity} ${m.unit}`,
            m.department,
            m.authorizedBy,
            m.timestampStr,
          ]),
        };
      }
      case 'guard_duty': {
        const list = guards.filter((g) =>
          matchCommon({
            gate: g.assignedGateId,
            cat: g.shiftType,
            status: g.dutyStatus,
          })
        );
        return {
          columns: ['Guard ID', 'Name', 'Gate', 'Shift', 'Status', 'Attendance', 'Handover Notes'],
          rows: list.map((g) => [
            g.guardCode,
            g.fullName,
            g.assignedGateName,
            g.shiftType,
            g.dutyStatus,
            g.attendanceMarkedAt || '—',
            g.handoverNotes,
          ]),
        };
      }
      case 'incident': {
        const list = incidents.filter((i) =>
          matchCommon({
            date: i.occurredAt,
            gate: i.gateId,
            cat: i.category,
            status: i.status,
          })
        );
        return {
          columns: ['Code', 'Category', 'Priority', 'Location', 'Occurred At', 'Assigned To', 'Status'],
          rows: list.map((i) => [
            i.incidentCode,
            i.category,
            i.priority,
            i.location,
            i.occurredAt,
            i.assignedTo || 'Unassigned',
            i.status,
          ]),
        };
      }
      case 'gate_wise': {
        const list = gates.filter((g) => gateFilter === 'All' || g.id === gateFilter);
        return {
          columns: ['Gate Code', 'Gate Name', 'Status', 'Active Guards', 'Visitors', 'Vehicles', 'Student Passes'],
          rows: list.map((g) => [
            g.gateCode,
            g.name,
            g.status,
            String(guards.filter((gr) => gr.assignedGateId === g.id && gr.dutyStatus === 'On Duty').length),
            String(visitors.filter((v) => v.gateId === g.id).length),
            String(vehicles.filter((v) => v.gateId === g.id).length),
            String(studentPasses.filter((p) => p.gateId === g.id).length),
          ]),
        };
      }
    }
  }, [
    reportKind,
    dateFilter,
    deptFilter,
    gateFilter,
    categoryFilter,
    statusFilter,
    visitors,
    studentPasses,
    staffMovements,
    vehicles,
    vendors,
    materials,
    guards,
    gates,
    incidents,
  ]);

  const activeTitle = REPORT_TYPES.find((r) => r.id === reportKind)?.label || 'Security Report';

  const exportCsv = () => {
    const all = [columns, ...rows];
    const csv = all.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportKind}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportExcel = () => {
    const ws = XLSX.utils.aoa_to_sheet([columns, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Gate Report');
    XLSX.writeFile(wb, `${reportKind}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14);
    doc.text(`University ERP — ${activeTitle}`, 14, 16);
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString()} · Rows: ${rows.length}`, 14, 22);
    autoTable(doc, {
      head: [columns],
      body: rows,
      startY: 27,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [15, 23, 42] },
    });
    doc.save(`${reportKind}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Reports & Security Analytics</h2>
          <p className="text-xs text-slate-500">
            Generate filtered operational reports from connected ERP records and export as PDF, Excel, or CSV.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Report Selector & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {REPORT_TYPES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setReportKind(r.id)}
              className={`px-3 py-2 text-left text-xs font-medium rounded-lg border transition-colors ${
                reportKind === r.id
                  ? 'border-blue-600 bg-blue-50 text-blue-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Date Filter</label>
            <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg font-mono" />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Department</label>
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white">
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Gate</label>
            <select value={gateFilter} onChange={(e) => setGateFilter(e.target.value)} className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white">
              <option value="All">All Gates</option>
              {gates.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Category / Shift</label>
            <input type="text" value={categoryFilter === 'All' ? '' : categoryFilter} onChange={(e) => setCategoryFilter(e.target.value || 'All')} placeholder="All Categories" className="w-full px-3 py-1.5 border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Status</label>
            <input type="text" value={statusFilter === 'All' ? '' : statusFilter} onChange={(e) => setStatusFilter(e.target.value || 'All')} placeholder="All Statuses" className="w-full px-3 py-1.5 border border-slate-200 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Report Table Preview */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">{activeTitle}</span>
          <span className="text-xs font-mono text-slate-500 tabular-nums">{rows.length} rows</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                {columns.map((c) => (
                  <th key={c} className="py-2.5 px-4 whitespace-nowrap">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-8 text-center text-slate-400">
                    No records match the selected report filters.
                  </td>
                </tr>
              ) : (
                rows.map((r, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 15. AI-POWERED SECURITY ASSISTANT
 * ========================================================================== */
const SAMPLE_PROMPTS = [
  'How many visitors entered campus today?',
  'Show visitors currently inside campus.',
  'Which gate has the highest visitor activity?',
  'Show pending student gate pass approvals.',
  'Show vehicles that have not checked out.',
  "Generate this month's visitor report.",
  'Summarize security incidents reported this week.',
];

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export const AiAssistantView: React.FC = () => {
  const {
    effectiveRole,
    userProfile,
    visitors,
    studentPasses,
    staffMovements,
    vehicles,
    vendors,
    materials,
    guards,
    gates,
    incidents,
    emergencyAlerts,
  } = useErp();

  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildErpSnapshot = () => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      summary: {
        snapshotDate: today,
        totalVisitors: visitors.length,
        visitorsInsideCampus: visitors.filter((v) => v.status === 'Checked In').length,
        pendingVisitorApprovals: visitors.filter((v) => v.status === 'Pending').length,
        totalStudentPasses: studentPasses.length,
        pendingStudentPassApprovals: studentPasses.filter((p) => p.status === 'Pending').length,
        vehiclesInsideCampus: vehicles.filter((v) => v.status === 'Inside Campus').length,
        activeGuards: guards.filter((g) => g.dutyStatus === 'On Duty').length,
        contractorsInside: vendors.filter((v) => v.accessStatus === 'Inside Campus').length,
        totalIncidents: incidents.length,
      },
      visitors,
      studentGatePasses: studentPasses,
      staffMovements,
      vehicles,
      vendors,
      materials,
      guards,
      gates,
      incidents,
      emergencyAlerts,
    };
  };

  const sendQuery = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    const nextTurns: ChatTurn[] = [...turns, { role: 'user', text: trimmed }];
    setTurns(nextTurns);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          role: effectiveRole,
          department: userProfile?.department || '',
          history: turns.slice(-6),
          erpContext: buildErpSnapshot(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reach AI Security Assistant.');
      }
      setTurns([...nextTurns, { role: 'assistant', text: data.answer }]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete AI assistant request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">AI Security Operations Assistant</h2>
        <p className="text-xs text-slate-500">
          Grounded strictly in connected Firestore ERP records · Active Scope: {ROLE_LABELS[effectiveRole]}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Bot className="w-4 h-4 text-blue-700" />
            Verified Query Prompts
          </div>
          <p className="text-xs text-slate-500">
            Ask natural-language questions about live gate activity, pending approvals, or incident summaries.
          </p>
          <div className="space-y-2 pt-1">
            {SAMPLE_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => sendQuery(q)}
                className="w-full text-left px-3 py-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[480px] max-h-[640px]">
          <div className="flex-1 p-5 overflow-y-auto space-y-4">
            {turns.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
                <Bot className="w-8 h-8 mb-2 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">Security Assistant Ready</p>
                <p className="text-xs text-slate-500 max-w-md mt-1">
                  Select a prompt on the left or ask any operational question. Responses are strictly derived from live ERP records visible to your role.
                </p>
              </div>
            ) : (
              turns.map((t, idx) => (
                <div
                  key={idx}
                  className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      t.role === 'user'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-50 border border-slate-200 text-slate-800'
                    }`}
                  >
                    {t.text}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="text-xs text-slate-500 italic">Querying verified ERP records...</div>
            )}
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                {errorMsg}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="p-4 border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about today's visitors, overdue passes, or gate activity..."
              className="flex-1 px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Ask AI
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 16. SETTINGS, RBAC, ERP DIRECTORY & AUDIT LOGS
 * ========================================================================== */
export const SettingsView: React.FC = () => {
  const {
    userProfile,
    usersList,
    directory,
    auditLogs,
    effectiveRole,
    previewRole,
    setPreviewRole,
    updateUserAccountRole,
    addErpRecord,
    deleteErpEntity,
    loadSampleDataset,
    seeding,
    erpInitialized,
  } = useErp();

  const [tab, setTab] = useState<'rbac' | 'directory' | 'audit'>('rbac');
  const [showAddDir, setShowAddDir] = useState(false);

  const [erpId, setErpId] = useState('');
  const [recordType, setRecordType] = useState<'student' | 'faculty' | 'staff'>('student');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [yearOrTitle, setYearOrTitle] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [email, setEmail] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSuperAdmin = userProfile?.role === 'super_admin';

  const handleAddDir = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await addErpRecord({
        erpId: erpId.toUpperCase().trim(),
        recordType,
        fullName,
        department,
        yearOrTitle,
        contactPhone,
        email,
        vehiclePlate,
      });
      setShowAddDir(false);
      setErpId('');
      setFullName('');
      setYearOrTitle('');
      setContactPhone('');
      setEmail('');
      setVehiclePlate('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">System Settings, RBAC & ERP Integration</h2>
          <p className="text-xs text-slate-500">
            Manage user roles, preview permissions, maintain unified ERP student/faculty/staff records, and inspect audit logs.
          </p>
        </div>
        {!erpInitialized && (
          <button
            type="button"
            disabled={seeding}
            onClick={loadSampleDataset}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
          >
            {seeding ? 'Loading...' : 'Initialize Sample ERP Data'}
          </button>
        )}
      </div>

      {/* Super Admin Role Preview Switcher */}
      {isSuperAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Shield className="w-4 h-4 text-blue-700 shrink-0" />
            <div>
              <span className="font-semibold text-slate-900">Role Permission Preview (Super Admin Tool)</span>
              <p className="text-[11px] text-slate-500">
                Active preview: {ROLE_LABELS[effectiveRole]} {previewRole ? '(Simulated)' : '(Native Super Admin)'}
              </p>
            </div>
          </div>
          <select
            value={previewRole || 'super_admin'}
            onChange={(e) => {
              const val = e.target.value as UserRole;
              setPreviewRole(val === 'super_admin' ? null : val);
            }}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="super_admin">Super Admin (Full Access)</option>
            <option value="security_admin">Security Administrator</option>
            <option value="security_guard">Security Guard</option>
            <option value="faculty_approver">Faculty / Dept Approver</option>
            <option value="management">Management (Analytics Only)</option>
          </select>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('rbac')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            tab === 'rbac' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          User Roles & Permissions
        </button>
        <button
          type="button"
          onClick={() => setTab('directory')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            tab === 'directory' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          ERP Master Directory ({directory.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
            tab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          Security Audit Logs ({auditLogs.length})
        </button>
      </div>

      {tab === 'rbac' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">User Name</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4">Account Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{u.displayName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{u.uid}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{u.department}</td>
                    <td className="py-3 px-4">
                      {isSuperAdmin && u.uid !== userProfile?.uid ? (
                        <select
                          value={u.role}
                          onChange={(e) =>
                            updateUserAccountRole(u, e.target.value as UserRole, u.department, u.status)
                          }
                          className="px-2.5 py-1.5 border border-slate-200 rounded-md bg-white"
                        >
                          {Object.entries(ROLE_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>{label}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="font-medium text-slate-800">{ROLE_LABELS[u.role]}</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {isSuperAdmin && u.uid !== userProfile?.uid ? (
                        <select
                          value={u.status}
                          onChange={(e) =>
                            updateUserAccountRole(u, u.role, u.department, e.target.value as 'active' | 'suspended')
                          }
                          className="px-2.5 py-1.5 border border-slate-200 rounded-md bg-white"
                        >
                          <option value="active">Active</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      ) : (
                        <StatusLabel status={u.status} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'directory' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Single source of truth for students, faculty, and staff referenced across gate passes and visitor hosts.
            </p>
            {(isSuperAdmin || effectiveRole === 'security_admin') && (
              <button
                type="button"
                onClick={() => setShowAddDir(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Add ERP Record
              </button>
            )}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                    <th className="py-3 px-4">ERP ID</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Full Name</th>
                    <th className="py-3 px-4">Department & Year/Title</th>
                    <th className="py-3 px-4">Vehicle Plate</th>
                    <th className="py-3 px-4">Status</th>
                    {isSuperAdmin && <th className="py-3 px-4 text-right">Remove</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {directory.map((rec) => (
                    <tr key={rec.id}>
                      <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                        <div>{rec.erpId}</div>
                        <DataSourceInline source={rec.dataSource} />
                      </td>
                      <td className="py-3 px-4 capitalize text-slate-700">{rec.recordType}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{rec.fullName}</div>
                        <div className="text-[11px] text-slate-500">{rec.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">{rec.department}</div>
                        <div className="text-[11px] text-slate-500">{rec.yearOrTitle}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{rec.vehiclePlate || '—'}</td>
                      <td className="py-3 px-4"><StatusLabel status={rec.status} /></td>
                      {isSuperAdmin && (
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => deleteErpEntity('erp_directory', rec.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                            title="Delete ERP record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Actor & Role</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">{l.action}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">{l.entityType}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-medium text-slate-800">{l.actorName}</span>{' '}
                      <span className="text-slate-400">({l.actorRole})</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showAddDir && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAddDir} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Add Connected ERP Record</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">ERP ID *</label>
                <input required type="text" value={erpId} onChange={(e) => setErpId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase" placeholder="STU-2026-1099" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Record Type</label>
                <select value={recordType} onChange={(e) => setRecordType(e.target.value as 'student' | 'faculty' | 'staff')} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="staff">Staff</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Full Name *</label>
              <input required type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Department *</label>
                <input required type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Year / Designation *</label>
                <input required type="text" value={yearOrTitle} onChange={(e) => setYearOrTitle(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="2nd Year B.Tech" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Phone</label>
                <input type="text" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Vehicle Plate</label>
                <input type="text" value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">University Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddDir(false)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg">
                {submitting ? 'Saving...' : 'Save ERP Record'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
