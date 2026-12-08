import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  LogOut,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { canPerformWrite, VehicleCategory } from '../types/erp';
import {
  DataSourceInline,
  EmptyState,
  PaginationBar,
  StatusLabel,
  TableSkeleton,
} from './ui/StatusText';

/* ============================================================================
 * 6. FACULTY & STAFF MOVEMENT
 * ========================================================================== */
export const StaffMovementView: React.FC = () => {
  const {
    staffMovements,
    directory,
    gates,
    effectiveRole,
    loadingData,
    logStaffMovement,
  } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'All' | 'Entry' | 'Exit'>('All');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [showModal, setShowModal] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [direction, setDirection] = useState<'Entry' | 'Exit'>('Entry');
  const [purpose, setPurpose] = useState('Regular campus duty');
  const [gateId, setGateId] = useState('');
  const [authorizedStatus, setAuthorizedStatus] = useState<'Authorized' | 'Flagged' | 'Official Duty'>('Authorized');
  const [submitting, setSubmitting] = useState(false);

  const staffOptions = useMemo(
    () => directory.filter((d) => d.recordType === 'faculty' || d.recordType === 'staff'),
    [directory]
  );

  useEffect(() => {
    if (gates.length > 0 && !gateId) setGateId(gates[0].id);
  }, [gates, gateId]);

  useEffect(() => {
    if (staffOptions.length > 0 && !selectedEmpId) setSelectedEmpId(staffOptions[0].erpId);
  }, [staffOptions, selectedEmpId]);

  const canWrite = canPerformWrite(effectiveRole, 'staff');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return staffMovements.filter((m) => {
      if (directionFilter !== 'All' && m.direction !== directionFilter) return false;
      if (!q) return true;
      return (
        m.employeeErpId.toLowerCase().includes(q) ||
        m.employeeName.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q)
      );
    });
  }, [staffMovements, directionFilter, searchTerm]);

  const paged = useMemo(() => filtered.slice((page - 1) * pageSize, page * pageSize), [filtered, page]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = staffOptions.find((s) => s.erpId === selectedEmpId);
    if (!emp) return;
    const gate = gates.find((g) => g.id === gateId) || gates[0];
    setSubmitting(true);
    try {
      await logStaffMovement({
        employeeErpId: emp.erpId,
        employeeName: emp.fullName,
        staffRole: emp.recordType === 'faculty' ? 'Faculty' : 'Staff',
        department: emp.department,
        direction,
        purpose,
        gateId: gate ? gate.id : 'GATE_MAIN_NORTH',
        gateName: gate ? gate.name : 'Main North Gate',
        authorizedStatus,
      });
      setShowModal(false);
      setPurpose('Regular campus duty');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Employee ID', 'Name', 'Role', 'Department', 'Direction', 'Purpose', 'Gate', 'Authorization', 'Timestamp'],
      ...filtered.map((m) => [
        m.employeeErpId,
        m.employeeName,
        m.staffRole,
        m.department,
        m.direction,
        m.purpose,
        m.gateName,
        m.authorizedStatus,
        m.timestampStr,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faculty_staff_movement_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Faculty & Staff Movement</h2>
          <p className="text-xs text-slate-500">
            Track authorized faculty and staff entry/exit linked to ERP Employee IDs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Staff Movement
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search employee ID, name, or department..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(['All', 'Entry', 'Exit'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDirectionFilter(d);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                directionFilter === d ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {loadingData ? (
        <TableSkeleton rows={5} />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No Faculty or Staff Movement Logs"
          description="Log campus entry or exit movements for ERP faculty and staff members."
          actionLabel={canWrite ? 'Log Staff Movement' : undefined}
          onAction={canWrite ? () => setShowModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Faculty / Staff Name</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Direction</th>
                  <th className="py-3 px-4">Purpose</th>
                  <th className="py-3 px-4">Gate & Timestamp</th>
                  <th className="py-3 px-4">Authorization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paged.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                      <div>{m.employeeErpId}</div>
                      <DataSourceInline source={m.dataSource} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{m.employeeName}</div>
                      <div className="text-[11px] text-slate-500">{m.staffRole}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700">{m.department}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 font-medium ${m.direction === 'Entry' ? 'text-emerald-700' : 'text-slate-700'}`}>
                        {m.direction === 'Entry' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                        {m.direction}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[220px] truncate">{m.purpose}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="text-slate-800">{m.gateName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{m.timestampStr}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={m.authorizedStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Record Faculty / Staff Movement</h3>
            <div>
              <label className="block font-medium text-slate-700 mb-1">ERP Employee *</label>
              <select
                required
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                {staffOptions.map((s) => (
                  <option key={s.id} value={s.erpId}>
                    {s.erpId} — {s.fullName} ({s.department})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Direction</label>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as 'Entry' | 'Exit')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Entry">Entry</option>
                  <option value="Exit">Exit</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Authorization Status</label>
                <select
                  value={authorizedStatus}
                  onChange={(e) => setAuthorizedStatus(e.target.value as 'Authorized' | 'Flagged' | 'Official Duty')}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Authorized">Authorized</option>
                  <option value="Official Duty">Official Duty</option>
                  <option value="Flagged">Flagged</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Checkpoint Gate</label>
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
              <label className="block font-medium text-slate-700 mb-1">Movement Purpose *</label>
              <input
                required
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                {submitting ? 'Saving...' : 'Record Movement'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 7. VEHICLE ENTRY & EXIT MANAGEMENT
 * ========================================================================== */
const VEHICLE_CATEGORIES: VehicleCategory[] = [
  'Student',
  'Faculty',
  'Staff',
  'Visitor',
  'Delivery',
  'Vendor',
  'Emergency',
];

export const VehiclesView: React.FC<{
  openNewTrigger?: boolean;
  onConsumeTrigger?: () => void;
}> = ({ openNewTrigger, onConsumeTrigger }) => {
  const {
    vehicles,
    visitors,
    gates,
    effectiveRole,
    loadingData,
    registerVehicle,
    markVehicleExit,
  } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Inside Campus' | 'Exited'>('All');
  const [catFilter, setCatFilter] = useState<'All' | VehicleCategory>('All');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [showModal, setShowModal] = useState(false);
  const [plateNumber, setPlateNumber] = useState('');
  const [category, setCategory] = useState<VehicleCategory>('Visitor');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [linkedVisitorPassId, setLinkedVisitorPassId] = useState('');
  const [gateId, setGateId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (openNewTrigger) {
      setShowModal(true);
      onConsumeTrigger?.();
    }
  }, [openNewTrigger, onConsumeTrigger]);

  useEffect(() => {
    if (gates.length > 0 && !gateId) setGateId(gates[0].id);
  }, [gates, gateId]);

  const canWrite = canPerformWrite(effectiveRole, 'vehicles');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (catFilter !== 'All' && v.category !== catFilter) return false;
      if (!q) return true;
      return (
        v.plateNumber.toLowerCase().includes(q) ||
        v.driverName.toLowerCase().includes(q) ||
        v.linkedVisitorPassId.toLowerCase().includes(q)
      );
    });
  }, [vehicles, statusFilter, catFilter, searchTerm]);

  const paged = useMemo(() => filtered.slice((page - 1) * pageSize, page * pageSize), [filtered, page]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateNumber.trim() || !driverName.trim() || !purpose.trim()) return;
    const gate = gates.find((g) => g.id === gateId) || gates[0];
    setSubmitting(true);
    try {
      await registerVehicle({
        plateNumber,
        category,
        driverName,
        driverPhone,
        purpose,
        linkedVisitorPassId,
        gateId: gate ? gate.id : 'GATE_MAIN_NORTH',
        gateName: gate ? gate.name : 'Main North Gate',
      });
      setShowModal(false);
      setPlateNumber('');
      setDriverName('');
      setDriverPhone('');
      setPurpose('');
      setLinkedVisitorPassId('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Vehicle Entry & Exit Management</h2>
          <p className="text-xs text-slate-500">
            Register incoming vehicles, link visitor passes, and monitor vehicles currently inside campus.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Vehicle Entry
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search registration plate, driver name, or linked pass ID..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value as 'All' | VehicleCategory);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="All">All Categories</option>
            {VEHICLE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(['All', 'Inside Campus', 'Exited'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setStatusFilter(s);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                statusFilter === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loadingData ? (
        <TableSkeleton rows={5} />
      ) : paged.length === 0 ? (
        <EmptyState
          title="No Vehicle Logs Found"
          description="Register incoming campus vehicles or adjust your filters."
          actionLabel={canWrite ? 'Register Vehicle Entry' : undefined}
          onAction={canWrite ? () => setShowModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Registration Plate</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Driver Details</th>
                  <th className="py-3 px-4">Purpose & Visitor Link</th>
                  <th className="py-3 px-4">Gate</th>
                  <th className="py-3 px-4">Entry / Exit</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paged.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      <div>{v.plateNumber}</div>
                      <DataSourceInline source={v.dataSource} />
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{v.category}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{v.driverName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{v.driverPhone || '—'}</div>
                    </td>
                    <td className="py-3 px-4 max-w-[220px]">
                      <div className="text-slate-700 truncate">{v.purpose}</div>
                      {v.linkedVisitorPassId && (
                        <div className="text-[11px] font-mono text-blue-700">Linked: {v.linkedVisitorPassId}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{v.gateName}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      <div>In: {v.entryTime}</div>
                      <div>Out: {v.exitTime || '—'}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={v.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {v.status === 'Inside Campus' && canWrite && (
                        <button
                          type="button"
                          onClick={() => markVehicleExit(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Record Exit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Register Vehicle Entry</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Registration Plate *</label>
                <input
                  required
                  type="text"
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase"
                  placeholder="WG-22-EV-904"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Vehicle Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VehicleCategory)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {VEHICLE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Driver Name *</label>
                <input
                  required
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Driver Phone</label>
                <input
                  type="text"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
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
                <label className="block font-medium text-slate-700 mb-1">Link Visitor Pass (Optional)</label>
                <select
                  value={linkedVisitorPassId}
                  onChange={(e) => setLinkedVisitorPassId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">None</option>
                  {visitors.map((v) => (
                    <option key={v.id} value={v.passId}>
                      {v.passId} — {v.visitorName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Purpose *</label>
              <input
                required
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
              >
                {submitting ? 'Logging...' : 'Log Vehicle Entry'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 8. VENDORS & CONTRACTORS MANAGEMENT
 * ========================================================================== */
export const VendorsView: React.FC = () => {
  const { vendors, gates, effectiveRole, loadingData, registerVendor, updateVendorStatus } = useErp();

  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [vendorName, setVendorName] = useState('');
  const [organization, setOrganization] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [workPurpose, setWorkPurpose] = useState('');
  const [department, setDepartment] = useState('Campus Facilities');
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 10));
  const [validTo, setValidTo] = useState(new Date().toISOString().slice(0, 10));
  const [gateId, setGateId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (gates.length > 0 && !gateId) setGateId(gates[0].id);
  }, [gates, gateId]);

  const canWrite = canPerformWrite(effectiveRole, 'vendors');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return vendors.filter(
      (v) =>
        !q ||
        v.vendorName.toLowerCase().includes(q) ||
        v.organization.toLowerCase().includes(q) ||
        v.department.toLowerCase().includes(q)
    );
  }, [vendors, searchTerm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const gate = gates.find((g) => g.id === gateId) || gates[0];
    setSubmitting(true);
    try {
      await registerVendor({
        vendorName,
        organization,
        contactPhone,
        workPurpose,
        department,
        validFrom,
        validTo,
        gateId: gate ? gate.id : 'GATE_SERVICE_WEST',
        gateName: gate ? gate.name : 'West Freight & Service Gate',
      });
      setShowModal(false);
      setVendorName('');
      setOrganization('');
      setContactPhone('');
      setWorkPurpose('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Vendor & Contractor Access</h2>
          <p className="text-xs text-slate-500">
            Manage contractor permits, validity windows, and live inside-campus presence.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Vendor / Contractor
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search contractor name, organization, or assigned department..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
      </div>

      {loadingData ? (
        <TableSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No Vendor Permits Found"
          description="Register external contractors or service vendors for temporary gate clearance."
          actionLabel={canWrite ? 'Register Vendor' : undefined}
          onAction={canWrite ? () => setShowModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Contractor / Crew</th>
                  <th className="py-3 px-4">Organization</th>
                  <th className="py-3 px-4">Department & Purpose</th>
                  <th className="py-3 px-4">Permit Dates</th>
                  <th className="py-3 px-4">Entry / Exit</th>
                  <th className="py-3 px-4">Access Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{v.vendorName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{v.contactPhone}</div>
                      <DataSourceInline source={v.dataSource} />
                    </td>
                    <td className="py-3 px-4 text-slate-800">{v.organization}</td>
                    <td className="py-3 px-4 max-w-[230px]">
                      <div className="font-medium text-slate-900">{v.department}</div>
                      <div className="text-[11px] text-slate-500 truncate">{v.workPurpose}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {v.validFrom} → {v.validTo}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      <div>In: {v.entryTime || '—'}</div>
                      <div>Out: {v.exitTime || '—'}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={v.accessStatus} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canWrite && (
                        <div className="inline-flex items-center gap-1.5">
                          {v.accessStatus === 'Active Permit' && (
                            <button
                              type="button"
                              onClick={() => updateVendorStatus(v, 'Inside Campus')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Check In
                            </button>
                          )}
                          {v.accessStatus === 'Inside Campus' && (
                            <button
                              type="button"
                              onClick={() => updateVendorStatus(v, 'Checked Out')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              Check Out
                            </button>
                          )}
                          {v.accessStatus !== 'Revoked' && v.accessStatus !== 'Checked Out' && (
                            <button
                              type="button"
                              onClick={() => updateVendorStatus(v, 'Revoked')}
                              className="px-2.5 py-1.5 text-[11px] font-medium text-rose-700 border border-rose-200 rounded-md hover:bg-rose-50"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Register Vendor / Contractor</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Lead Contractor / Crew Name *</label>
                <input required type="text" value={vendorName} onChange={(e) => setVendorName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Organization *</label>
                <input required type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Contact Phone *</label>
                <input required type="text" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Department</label>
                <input required type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Valid From</label>
                <input required type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Valid To</label>
                <input required type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Entry Gate</label>
              <select value={gateId} onChange={(e) => setGateId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                {gates.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Work Purpose *</label>
              <textarea required rows={2} value={workPurpose} onChange={(e) => setWorkPurpose(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg">
                {submitting ? 'Saving...' : 'Check In Contractor'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 9. MATERIAL INWARD & OUTWARD REGISTER
 * ========================================================================== */
export const MaterialsView: React.FC = () => {
  const { materials, gates, effectiveRole, userProfile, loadingData, logMaterial } = useErp();

  const [dirFilter, setDirFilter] = useState<'All' | 'Inward' | 'Outward'>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [direction, setDirection] = useState<'Inward' | 'Outward'>('Inward');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('Units');
  const [sender, setSender] = useState('');
  const [receiver, setReceiver] = useState('');
  const [department, setDepartment] = useState('Campus Facilities');
  const [purpose, setPurpose] = useState('');
  const [documentRef, setDocumentRef] = useState('');
  const [authorizedBy, setAuthorizedBy] = useState(userProfile?.displayName || '');
  const [gateId, setGateId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (gates.length > 0 && !gateId) setGateId(gates[0].id);
  }, [gates, gateId]);

  const canWrite = canPerformWrite(effectiveRole, 'materials');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return materials.filter((m) => {
      if (dirFilter !== 'All' && m.direction !== dirFilter) return false;
      if (!q) return true;
      return (
        m.registerNo.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.sender.toLowerCase().includes(q) ||
        m.receiver.toLowerCase().includes(q)
      );
    });
  }, [materials, dirFilter, searchTerm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Number(quantity) || 1);
    setSubmitting(true);
    try {
      await logMaterial({
        direction,
        description,
        quantity: qty,
        unit,
        sender,
        receiver,
        department,
        purpose,
        documentRef,
        authorizedBy: authorizedBy || userProfile?.displayName || 'Security Gate',
        gateId: gateId || 'GATE_SERVICE_WEST',
      });
      setShowModal(false);
      setDescription('');
      setSender('');
      setReceiver('');
      setPurpose('');
      setDocumentRef('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Material Inward & Outward Register</h2>
          <p className="text-xs text-slate-500">
            Digital gate register for campus equipment, lab supplies, and authorized outward dispatches.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Material Entry / Exit
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search register number, material description, sender, or receiver..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(['All', 'Inward', 'Outward'] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirFilter(d)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                dirFilter === d ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {loadingData ? (
        <TableSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No Material Logs Recorded"
          description="Record inward deliveries or outward asset dispatches at the security gate."
          actionLabel={canWrite ? 'Log Material' : undefined}
          onAction={canWrite ? () => setShowModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Register No.</th>
                  <th className="py-3 px-4">Direction</th>
                  <th className="py-3 px-4">Material & Qty</th>
                  <th className="py-3 px-4">Sender → Receiver</th>
                  <th className="py-3 px-4">Department & Doc</th>
                  <th className="py-3 px-4">Authorized By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{m.registerNo}</div>
                      <div className="text-[11px] text-slate-400">{m.timestampStr}</div>
                      <DataSourceInline source={m.dataSource} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`font-semibold ${m.direction === 'Inward' ? 'text-emerald-700' : 'text-blue-700'}`}>
                        {m.direction}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-[230px]">
                      <div className="font-medium text-slate-900">{m.description}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        Qty: {m.quantity} {m.unit}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800">{m.sender}</div>
                      <div className="text-[11px] text-slate-500">→ {m.receiver}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800">{m.department}</div>
                      {m.documentRef && (
                        <div className="text-[11px] text-blue-700 font-mono">{m.documentRef}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{m.authorizedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Log Material Movement</h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Direction</label>
                <select value={direction} onChange={(e) => setDirection(e.target.value as 'Inward' | 'Outward')} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Inward">Inward</option>
                  <option value="Outward">Outward</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Quantity *</label>
                <input required type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Unit *</label>
                <input required type="text" value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Boxes / Units" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Material Description *</label>
              <input required type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Sender *</label>
                <input required type="text" value={sender} onChange={(e) => setSender(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Receiver *</label>
                <input required type="text" value={receiver} onChange={(e) => setReceiver(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Department *</label>
                <input required type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Authorized By *</label>
                <input required type="text" value={authorizedBy} onChange={(e) => setAuthorizedBy(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Purpose *</label>
              <input required type="text" value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Supporting Document (Challan / PO)</label>
              <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-slate-600">
                <Upload className="w-4 h-4 text-slate-400" />
                <span>{documentRef || 'Attach delivery challan or gate pass PDF'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setDocumentRef(file.name);
                  }}
                />
              </label>
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg">
                {submitting ? 'Saving...' : 'Save Material Entry'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
