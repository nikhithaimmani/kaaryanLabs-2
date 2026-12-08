import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  canPerformWrite,
  VisitorCategory,
  VisitorPass,
  VisitorStatus,
} from '../types/erp';
import { QrCodeModal } from './QrCodeModal';
import {
  DataSourceInline,
  EmptyState,
  PaginationBar,
  StatusLabel,
  TableSkeleton,
} from './ui/StatusText';

interface VisitorsViewProps {
  mode: 'visitors' | 'approvals';
  openNewTrigger?: boolean;
  onConsumeTrigger?: () => void;
}

const CATEGORIES: VisitorCategory[] = [
  'Parent',
  'Guest Lecturer',
  'Official',
  'Alumni',
  'Delivery',
  'Vendor',
  'Interview',
  'Other',
];

const STATUS_FILTERS: Array<'All' | VisitorStatus> = [
  'All',
  'Pending',
  'Approved',
  'Checked In',
  'Checked Out',
  'Rejected',
  'Expired',
];

export const VisitorsView: React.FC<VisitorsViewProps> = ({
  mode,
  openNewTrigger,
  onConsumeTrigger,
}) => {
  const {
    visitors,
    directory,
    gates,
    auditLogs,
    effectiveRole,
    loadingData,
    registerVisitor,
    approveVisitor,
    rejectVisitor,
    checkInVisitor,
    checkOutVisitor,
  } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [dateSearch, setDateSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | VisitorStatus>(
    mode === 'approvals' ? 'Pending' : 'All'
  );
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'status'>('date');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [qrVisitor, setQrVisitor] = useState<VisitorPass | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VisitorPass | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyFeedback, setVerifyFeedback] = useState<{
    ok: boolean;
    message: string;
    visitor?: VisitorPass;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Form fields
  const [visitorName, setVisitorName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState<VisitorCategory>('Official');
  const [organization, setOrganization] = useState('');
  const [purpose, setPurpose] = useState('');
  const [selectedHostErpId, setSelectedHostErpId] = useState('');
  const [hostName, setHostName] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [gateId, setGateId] = useState('');
  const [idProofType, setIdProofType] = useState('National ID');
  const [idProofLast4, setIdProofLast4] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    setStatusFilter(mode === 'approvals' ? 'Pending' : 'All');
    setPage(1);
  }, [mode]);

  useEffect(() => {
    if (openNewTrigger) {
      setShowRegisterModal(true);
      onConsumeTrigger?.();
    }
  }, [openNewTrigger, onConsumeTrigger]);

  useEffect(() => {
    if (gates.length > 0 && !gateId) {
      setGateId(gates[0].id);
    }
  }, [gates, gateId]);

  const hostDirectoryOptions = useMemo(
    () => directory.filter((d) => d.recordType === 'faculty' || d.recordType === 'staff' || d.recordType === 'student'),
    [directory]
  );

  const departments = useMemo(() => {
    const set = new Set<string>(['Computer Science', 'Mechanical Engineering', 'Business Administration', 'Campus Facilities', 'IT Infrastructure']);
    directory.forEach((d) => {
      if (d.department) set.add(d.department);
    });
    return Array.from(set);
  }, [directory]);

  const handleHostSelect = (erpId: string) => {
    setSelectedHostErpId(erpId);
    const found = hostDirectoryOptions.find((h) => h.erpId === erpId);
    if (found) {
      setHostName(found.fullName);
      setDepartment(found.department);
    }
  };

  const canWrite = canPerformWrite(effectiveRole, 'visitors');
  const canApprove = canPerformWrite(effectiveRole, 'approvals');

  const filteredVisitors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return visitors
      .filter((v) => {
        if (statusFilter !== 'All' && v.status !== statusFilter) return false;
        if (dateSearch && v.scheduledDate !== dateSearch && !v.checkInTime.startsWith(dateSearch)) {
          return false;
        }
        if (!q) return true;
        return (
          v.visitorName.toLowerCase().includes(q) ||
          v.mobile.toLowerCase().includes(q) ||
          v.passId.toLowerCase().includes(q) ||
          v.hostName.toLowerCase().includes(q) ||
          v.department.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.visitorName.localeCompare(b.visitorName);
        if (sortBy === 'status') return a.status.localeCompare(b.status);
        return (b.scheduledDate || '').localeCompare(a.scheduledDate || '');
      });
  }, [visitors, statusFilter, dateSearch, searchTerm, sortBy]);

  const pagedVisitors = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredVisitors.slice(start, start + pageSize);
  }, [filteredVisitors, page]);

  const approvalAuditLogs = useMemo(
    () =>
      auditLogs
        .filter((l) => l.entityType === 'visitors')
        .slice(0, 8),
    [auditLogs]
  );

  const handleVerifyPass = (e: React.FormEvent) => {
    e.preventDefault();
    const token = verifyInput.trim().toLowerCase();
    if (!token) return;
    const match = visitors.find(
      (v) => v.passId.toLowerCase() === token || v.qrToken.toLowerCase() === token
    );
    if (!match) {
      setVerifyFeedback({ ok: false, message: 'No matching visitor pass found in ERP records.' });
      return;
    }
    if (match.status === 'Pending') {
      setVerifyFeedback({
        ok: false,
        message: `Entry Blocked: ${match.visitorName} (${match.passId}) is still Pending approval from ${match.department}.`,
        visitor: match,
      });
      return;
    }
    if (match.status === 'Rejected' || match.status === 'Expired') {
      setVerifyFeedback({
        ok: false,
        message: `Entry Denied: Pass ${match.passId} is marked ${match.status}.`,
        visitor: match,
      });
      return;
    }
    setVerifyFeedback({
      ok: true,
      message: `Verified: ${match.visitorName} (${match.passId}) — Status: ${match.status}.`,
      visitor: match,
    });
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!visitorName.trim() || !mobile.trim() || !purpose.trim() || !hostName.trim()) {
      setFormError('Visitor name, mobile, host, and purpose are required.');
      return;
    }
    const gate = gates.find((g) => g.id === gateId) || gates[0];
    setSubmitting(true);
    try {
      const created = await registerVisitor({
        visitorName,
        mobile,
        email,
        address,
        category,
        organization,
        purpose,
        hostName,
        hostErpId: selectedHostErpId,
        department,
        gateId: gate ? gate.id : 'GATE_MAIN_NORTH',
        gateName: gate ? gate.name : 'Main North Gate',
        idProofType,
        idProofLast4,
        documentName,
        scheduledDate,
      });
      setShowRegisterModal(false);
      setVisitorName('');
      setMobile('');
      setEmail('');
      setAddress('');
      setOrganization('');
      setPurpose('');
      setIdProofLast4('');
      setDocumentName('');
      setQrVisitor(created);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to register visitor.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setSubmitting(true);
    try {
      await rejectVisitor(rejectTarget, rejectReason);
      setRejectTarget(null);
      setRejectReason('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {mode === 'approvals' ? 'Visitor Approval Workflow' : 'Visitor Management & Gate Passes'}
          </h2>
          <p className="text-xs text-slate-500">
            {mode === 'approvals'
              ? 'Authorized faculty and security administrators review incoming visitor requests and prevent unauthorized entry.'
              : 'Register visitors against ERP hosts, generate QR passes, verify gate clearance, and log campus check-in/out.'}
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Register New Visitor
          </button>
        )}
      </div>

      {/* Checkpoint QR / Pass Verification Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <form onSubmit={handleVerifyPass} className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 shrink-0">
            <ShieldCheck className="w-4 h-4 text-blue-700" />
            Checkpoint Pass Verification
          </div>
          <input
            type="text"
            value={verifyInput}
            onChange={(e) => setVerifyInput(e.target.value)}
            placeholder="Enter Pass ID or QR token (e.g., VIS-2026-004)"
            className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            Verify Clearance
          </button>
        </form>
        {verifyFeedback && (
          <div className={`mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs ${verifyFeedback.ok ? 'text-emerald-800' : 'text-rose-700'}`}>
            <span className="font-medium">{verifyFeedback.message}</span>
            {verifyFeedback.visitor && canWrite && verifyFeedback.visitor.status === 'Approved' && (
              <button
                type="button"
                onClick={async () => {
                  await checkInVisitor(verifyFeedback.visitor!);
                  setVerifyFeedback(null);
                  setVerifyInput('');
                }}
                className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
              >
                Confirm Check-In Now
              </button>
            )}
            {verifyFeedback.visitor && canWrite && verifyFeedback.visitor.status === 'Checked In' && (
              <button
                type="button"
                onClick={async () => {
                  await checkOutVisitor(verifyFeedback.visitor!);
                  setVerifyFeedback(null);
                  setVerifyInput('');
                }}
                className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
              >
                Confirm Check-Out Now
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search visitor name, mobile, pass ID, host, or department..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
          <input
            type="date"
            value={dateSearch}
            onChange={(e) => {
              setDateSearch(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'name' | 'status')}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg text-slate-700 bg-white focus:outline-none focus:border-blue-600"
          >
            <option value="date">Sort: Scheduled Date</option>
            <option value="name">Sort: Visitor Name</option>
            <option value="status">Sort: Status</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loadingData ? (
        <TableSkeleton rows={6} />
      ) : pagedVisitors.length === 0 ? (
        <EmptyState
          title="No Matching Visitor Records"
          description="Try clearing your search filters or register a new visitor pass."
          actionLabel={canWrite ? 'Register Visitor' : undefined}
          onAction={canWrite ? () => setShowRegisterModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Pass ID</th>
                  <th className="py-3 px-4">Visitor Details</th>
                  <th className="py-3 px-4">Category & Purpose</th>
                  <th className="py-3 px-4">Host & Department</th>
                  <th className="py-3 px-4">Approval Authority</th>
                  <th className="py-3 px-4">Timestamps</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagedVisitors.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-medium text-slate-900">{v.passId}</div>
                      <div className="text-[11px] text-slate-400">{v.scheduledDate}</div>
                      <DataSourceInline source={v.dataSource} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{v.visitorName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{v.mobile}</div>
                      {v.organization && (
                        <div className="text-[11px] text-slate-500">{v.organization}</div>
                      )}
                      {v.idProofType && v.idProofLast4 && (
                        <div className="text-[11px] text-slate-400">
                          {v.idProofType} · ****{v.idProofLast4}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <div className="font-medium text-slate-800">{v.category}</div>
                      <div className="text-[11px] text-slate-500 truncate" title={v.purpose}>
                        {v.purpose}
                      </div>
                      {v.documentName && (
                        <div className="text-[11px] text-blue-700 truncate">Doc: {v.documentName}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{v.hostName}</div>
                      <div className="text-[11px] text-slate-500">{v.department}</div>
                      <div className="text-[11px] text-slate-400">{v.gateName}</div>
                    </td>
                    <td className="py-3 px-4">
                      {v.approvedBy ? (
                        <div>
                          <div className="text-slate-800 font-medium">{v.approvedBy}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{v.approvedAt}</div>
                          {v.rejectionReason && (
                            <div className="text-[11px] text-rose-600 mt-0.5">{v.rejectionReason}</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Awaiting review</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      <div>In: {v.checkInTime || '—'}</div>
                      <div>Out: {v.checkOutTime || '—'}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={v.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQrVisitor(v)}
                          className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50"
                          title="View QR Pass"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        {v.status === 'Pending' && canApprove && (
                          <>
                            <button
                              type="button"
                              onClick={() => approveVisitor(v)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 border border-emerald-200 rounded-md hover:bg-emerald-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(v);
                                setRejectReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {v.status === 'Approved' && canWrite && (
                          <button
                            type="button"
                            onClick={() => checkInVisitor(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
                          >
                            <LogIn className="w-3.5 h-3.5" />
                            Check In
                          </button>
                        )}
                        {v.status === 'Checked In' && canWrite && (
                          <button
                            type="button"
                            onClick={() => checkOutVisitor(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            Check Out
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={filteredVisitors.length}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Approval Audit Trail (visible in Approvals mode when accessible) */}
      {mode === 'approvals' && approvalAuditLogs.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Approval Audit Trail</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {approvalAuditLogs.map((log) => (
              <div key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-800">{log.details}</span>
                <span className="text-slate-500 font-mono text-[11px]">
                  {log.actorName} ({log.actorRole})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Register Visitor Modal */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Register Campus Visitor</h3>
                <p className="text-xs text-slate-500">Creates a QR visitor pass and dispatches approval request to the host department.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleRegisterSubmit} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Visitor Full Name *</label>
                  <input
                    required
                    type="text"
                    value={visitorName}
                    onChange={(e) => setVisitorName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="e.g., Dr. Sunita Verma"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Mobile Number *</label>
                  <input
                    required
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                    placeholder="+1-555-0190"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="visitor@organization.org"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Organization</label>
                  <input
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="Company or Institution"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Visitor Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VisitorCategory)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Scheduled Entry Date</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="Street, City"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Select Host from ERP Directory</label>
                  <select
                    value={selectedHostErpId}
                    onChange={(e) => handleHostSelect(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">Manual Host Entry</option>
                    {hostDirectoryOptions.map((h) => (
                      <option key={h.id} value={h.erpId}>
                        {h.fullName} ({h.recordType})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Host Name *</label>
                  <input
                    required
                    type="text"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="Faculty / Official to meet"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Department *</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Entry Gate</label>
                  <select
                    value={gateId}
                    onChange={(e) => setGateId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {gates.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">ID Proof Type (Policy)</label>
                  <select
                    value={idProofType}
                    onChange={(e) => setIdProofType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="National ID">National ID</option>
                    <option value="Driver License">Driver License</option>
                    <option value="Passport">Passport</option>
                    <option value="Gov Badge">Government / Official Badge</option>
                    <option value="Not Required">Exempt by Policy</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">ID Last 4 Digits</label>
                  <input
                    type="text"
                    maxLength={8}
                    value={idProofLast4}
                    onChange={(e) => setIdProofLast4(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                    placeholder="e.g., 4821"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Purpose of Visit *</label>
                <textarea
                  required
                  rows={2}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="Describe purpose of campus entry..."
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Supporting Document Attachment (Optional)</label>
                <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-slate-600">
                  <Upload className="w-4 h-4 text-slate-400" />
                  <span>{documentName || 'Attach invitation letter or authorization PDF'}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setDocumentName(file.name);
                    }}
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Generating Pass...' : 'Register & Generate QR Pass'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleRejectSubmit} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Reject Visitor Request ({rejectTarget.passId})
            </h3>
            <p className="text-xs text-slate-500">
              Provide an official reason for declining entry for {rejectTarget.visitorName}.
            </p>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3.5 py-2 text-xs font-medium text-white bg-rose-700 rounded-lg hover:bg-rose-800"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      <QrCodeModal
        pass={
          qrVisitor
            ? {
                code: qrVisitor.passId,
                qrToken: qrVisitor.qrToken,
                holderName: qrVisitor.visitorName,
                subtitle: qrVisitor.organization || qrVisitor.category,
                department: qrVisitor.department,
                gateName: qrVisitor.gateName,
                status: qrVisitor.status,
                validInfo: `Host: ${qrVisitor.hostName} · Scheduled: ${qrVisitor.scheduledDate}`,
                type: 'Visitor Pass',
              }
            : null
        }
        onClose={() => setQrVisitor(null)}
      />
    </div>
  );
};
