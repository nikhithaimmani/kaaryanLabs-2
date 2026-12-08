import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  LogIn,
  LogOut,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { canPerformWrite, GatePassStatus, StudentGatePass } from '../types/erp';
import { QrCodeModal } from './QrCodeModal';
import {
  DataSourceInline,
  EmptyState,
  PaginationBar,
  StatusLabel,
  TableSkeleton,
} from './ui/StatusText';

interface StudentPassesViewProps {
  openNewTrigger?: boolean;
  onConsumeTrigger?: () => void;
}

const PASS_STATUSES: Array<'All' | 'Overdue' | GatePassStatus> = [
  'All',
  'Pending',
  'Approved',
  'Used',
  'Overdue',
  'Returned',
  'Rejected',
  'Expired',
];

function isPassOverdue(pass: StudentGatePass): boolean {
  if (pass.status !== 'Used' || !pass.expectedReturnTime) return false;
  const expected = new Date(pass.expectedReturnTime.replace(' ', 'T'));
  if (Number.isNaN(expected.getTime())) return false;
  return Date.now() > expected.getTime();
}

export const StudentPassesView: React.FC<StudentPassesViewProps> = ({
  openNewTrigger,
  onConsumeTrigger,
}) => {
  const {
    studentPasses,
    directory,
    gates,
    effectiveRole,
    loadingData,
    createStudentPass,
    approveStudentPass,
    rejectStudentPass,
    verifyStudentExit,
    markStudentReturn,
  } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Overdue' | GatePassStatus>('All');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [qrPass, setQrPass] = useState<StudentGatePass | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyMsg, setVerifyMsg] = useState<{ ok: boolean; text: string; pass?: StudentGatePass } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create form bound to ERP student records
  const studentsDirectory = useMemo(
    () => directory.filter((d) => d.recordType === 'student'),
    [directory]
  );
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentErpId, setSelectedStudentErpId] = useState('');
  const [reason, setReason] = useState('');
  const [gateId, setGateId] = useState('');
  const [expectedReturnTime, setExpectedReturnTime] = useState(() => {
    const d = new Date(Date.now() + 3 * 3600 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });

  useEffect(() => {
    if (openNewTrigger) {
      setShowCreateModal(true);
      onConsumeTrigger?.();
    }
  }, [openNewTrigger, onConsumeTrigger]);

  useEffect(() => {
    if (gates.length > 0 && !gateId) setGateId(gates[0].id);
  }, [gates, gateId]);

  useEffect(() => {
    if (studentsDirectory.length > 0 && !selectedStudentErpId) {
      setSelectedStudentErpId(studentsDirectory[0].erpId);
    }
  }, [studentsDirectory, selectedStudentErpId]);

  const canWrite = canPerformWrite(effectiveRole, 'student_passes');
  const canApprove = canPerformWrite(effectiveRole, 'approvals');
  const canVerifyCheckpoint =
    effectiveRole === 'super_admin' ||
    effectiveRole === 'security_admin' ||
    effectiveRole === 'security_guard';

  const overdueCount = useMemo(
    () => studentPasses.filter(isPassOverdue).length,
    [studentPasses]
  );

  const filteredPasses = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return studentPasses.filter((p) => {
      const overdue = isPassOverdue(p);
      if (statusFilter === 'Overdue') {
        if (!overdue) return false;
      } else if (statusFilter !== 'All' && p.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.gatePassId.toLowerCase().includes(q) ||
        p.studentErpId.toLowerCase().includes(q) ||
        p.studentName.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q) ||
        p.year.toLowerCase().includes(q)
      );
    });
  }, [studentPasses, statusFilter, searchTerm]);

  const pagedPasses = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredPasses.slice(start, start + pageSize);
  }, [filteredPasses, page]);

  const matchedStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return studentsDirectory;
    return studentsDirectory.filter(
      (s) =>
        s.erpId.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.yearOrTitle.toLowerCase().includes(q)
    );
  }, [studentsDirectory, studentSearch]);

  const selectedStudent = useMemo(
    () => studentsDirectory.find((s) => s.erpId === selectedStudentErpId) || null,
    [studentsDirectory, selectedStudentErpId]
  );

  const handleVerifyCheckpoint = (e: React.FormEvent) => {
    e.preventDefault();
    const token = verifyCode.trim().toLowerCase();
    if (!token) return;
    const found = studentPasses.find(
      (p) => p.gatePassId.toLowerCase() === token || p.qrToken.toLowerCase() === token
    );
    if (!found) {
      setVerifyMsg({ ok: false, text: 'No matching student gate pass found.' });
      return;
    }
    if (found.status === 'Pending' || found.status === 'Rejected' || found.status === 'Expired') {
      setVerifyMsg({
        ok: false,
        text: `Exit Blocked: ${found.studentName} (${found.gatePassId}) is ${found.status}.`,
        pass: found,
      });
      return;
    }
    setVerifyMsg({
      ok: true,
      text: `Pass Verified: ${found.studentName} (${found.studentErpId}) — Status: ${found.status}.`,
      pass: found,
    });
  };

  const handleCreatePass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !reason.trim()) return;
    const gate = gates.find((g) => g.id === gateId) || gates[0];
    setSubmitting(true);
    try {
      const created = await createStudentPass({
        studentErpId: selectedStudent.erpId,
        studentName: selectedStudent.fullName,
        department: selectedStudent.department,
        year: selectedStudent.yearOrTitle,
        reason,
        gateId: gate ? gate.id : 'GATE_SOUTH_HOSTEL',
        gateName: gate ? gate.name : 'South Hostel Gate',
        expectedReturnTime,
      });
      setShowCreateModal(false);
      setReason('');
      setQrPass(created);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Student Gate Pass Management</h2>
          <p className="text-xs text-slate-500">
            Integrated directly with ERP student records. Tracks faculty approvals, QR exit verification, and overdue returns.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Student Gate Pass
          </button>
        )}
      </div>

      {/* Overdue Alert Strip */}
      {overdueCount > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-800 font-medium">
            <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>
              {overdueCount} student{overdueCount > 1 ? 's have' : ' has'} not returned to campus within expected return time.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('Overdue')}
            className="text-xs font-semibold text-rose-800 hover:underline whitespace-nowrap"
          >
            Filter Overdue
          </button>
        </div>
      )}

      {/* Checkpoint Verification */}
      {canVerifyCheckpoint && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <form onSubmit={handleVerifyCheckpoint} className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 shrink-0">
              <ShieldCheck className="w-4 h-4 text-blue-700" />
              Gate Pass Checkpoint Scanner
            </div>
            <input
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="Scan QR token or enter Gate Pass ID (e.g., SGP-2026-101)"
              className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
            >
              Verify Gate Pass
            </button>
          </form>
          {verifyMsg && (
            <div className={`mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs ${verifyMsg.ok ? 'text-emerald-800' : 'text-rose-700'}`}>
              <span className="font-medium">{verifyMsg.text}</span>
              {verifyMsg.pass && verifyMsg.pass.status === 'Approved' && (
                <button
                  type="button"
                  onClick={async () => {
                    await verifyStudentExit(verifyMsg.pass!);
                    setVerifyMsg(null);
                    setVerifyCode('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
                >
                  Record Student Exit
                </button>
              )}
              {verifyMsg.pass && verifyMsg.pass.status === 'Used' && (
                <button
                  type="button"
                  onClick={async () => {
                    await markStudentReturn(verifyMsg.pass!);
                    setVerifyMsg(null);
                    setVerifyCode('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                >
                  Record Student Return
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Search & Status Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search by student ID, name, department, year, or gate pass ID..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {PASS_STATUSES.map((st) => (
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
              {st}{st === 'Overdue' && overdueCount > 0 ? ` (${overdueCount})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Passes Table */}
      {loadingData ? (
        <TableSkeleton rows={5} />
      ) : pagedPasses.length === 0 ? (
        <EmptyState
          title="No Student Gate Passes Found"
          description="Create a gate pass linked to an existing ERP student profile or adjust filters."
          actionLabel={canWrite ? 'Create Gate Pass' : undefined}
          onAction={canWrite ? () => setShowCreateModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Pass ID</th>
                  <th className="py-3 px-4">Student (ERP Linked)</th>
                  <th className="py-3 px-4">Reason & Gate</th>
                  <th className="py-3 px-4">Return Window</th>
                  <th className="py-3 px-4">Actual Exit / Return</th>
                  <th className="py-3 px-4">Approver</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagedPasses.map((p) => {
                  const overdue = isPassOverdue(p);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono whitespace-nowrap">
                        <div className="font-medium text-slate-900">{p.gatePassId}</div>
                        <DataSourceInline source={p.dataSource} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{p.studentName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{p.studentErpId}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.department} · {p.year}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-[220px]">
                        <div className="text-slate-800 truncate" title={p.reason}>{p.reason}</div>
                        <div className="text-[11px] text-slate-400">{p.gateName}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        <div>{p.expectedReturnTime}</div>
                        {overdue && (
                          <span className="text-rose-700 font-semibold">Overdue Return</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        <div>Out: {p.actualExitTime || '—'}</div>
                        <div>In: {p.actualReturnTime || '—'}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {p.approvedBy ? (
                          <div>
                            <div className="font-medium">{p.approvedBy}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{p.approvedAt}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel status={overdue ? 'Overdue' : p.status} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQrPass(p)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-md hover:bg-slate-50"
                            title="View QR Gate Pass"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          {p.status === 'Pending' && canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => approveStudentPass(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 border border-emerald-200 rounded-md hover:bg-emerald-50"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => rejectStudentPass(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                          {p.status === 'Approved' && canVerifyCheckpoint && (
                            <button
                              type="button"
                              onClick={() => verifyStudentExit(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              Log Exit
                            </button>
                          )}
                          {p.status === 'Used' && canVerifyCheckpoint && (
                            <button
                              type="button"
                              onClick={() => markStudentReturn(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                            >
                              <LogIn className="w-3.5 h-3.5" />
                              Log Return
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={filteredPasses.length}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create Student Gate Pass Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Create Student Gate Pass</h3>
                <p className="text-xs text-slate-500">Pulls verified student details directly from the ERP Student Directory.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs text-slate-500 hover:text-slate-900"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleCreatePass} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Filter ERP Students (ID, Name, Dept, Year)</label>
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Type to filter student directory..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg mb-2"
                />
                <select
                  required
                  value={selectedStudentErpId}
                  onChange={(e) => setSelectedStudentErpId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {matchedStudents.map((s) => (
                    <option key={s.id} value={s.erpId}>
                      {s.erpId} — {s.fullName} ({s.department}, {s.yearOrTitle})
                    </option>
                  ))}
                </select>
              </div>

              {selectedStudent && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500">Department:</span>{' '}
                    <span className="font-medium text-slate-900">{selectedStudent.department}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Academic Year:</span>{' '}
                    <span className="font-medium text-slate-900">{selectedStudent.yearOrTitle}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Exit Gate</label>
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
                  <label className="block font-medium text-slate-700 mb-1">Expected Return Date & Time</label>
                  <input
                    required
                    type="text"
                    value={expectedReturnTime}
                    onChange={(e) => setExpectedReturnTime(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                    placeholder="YYYY-MM-DD HH:MM"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Reason for Leaving Campus *</label>
                <textarea
                  required
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="Medical appointment, official hackathon, family emergency..."
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedStudent}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? 'Creating Pass...' : 'Submit Gate Pass Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrCodeModal
        pass={
          qrPass
            ? {
                code: qrPass.gatePassId,
                qrToken: qrPass.qrToken,
                holderName: qrPass.studentName,
                subtitle: `${qrPass.studentErpId} · ${qrPass.year}`,
                department: qrPass.department,
                gateName: qrPass.gateName,
                status: qrPass.status,
                validInfo: `Expected Return: ${qrPass.expectedReturnTime} · Reason: ${qrPass.reason}`,
                type: 'Student Gate Pass',
              }
            : null
        }
        onClose={() => setQrPass(null)}
      />
    </div>
  );
};
