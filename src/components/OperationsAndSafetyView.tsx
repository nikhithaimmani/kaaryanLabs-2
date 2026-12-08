import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  DoorOpen,
  PhoneCall,
  Plus,
  Radio,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  CampusGate,
  canPerformWrite,
  IncidentStatus,
  SecurityGuard,
  SecurityIncident,
} from '../types/erp';
import {
  DataSourceInline,
  EmptyState,
  StatusLabel,
  TableSkeleton,
} from './ui/StatusText';

/* ============================================================================
 * 10. SECURITY GUARD & SHIFT MANAGEMENT
 * ========================================================================== */
export const GuardsView: React.FC = () => {
  const { guards, gates, effectiveRole, loadingData, registerGuard, updateGuardDuty } = useErp();

  const [showModal, setShowModal] = useState(false);
  const [guardCode, setGuardCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [assignedGateId, setAssignedGateId] = useState('');
  const [shiftType, setShiftType] = useState<'Day' | 'Night' | 'Rotational'>('Day');
  const [handoverDrafts, setHandoverDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (gates.length > 0 && !assignedGateId) setAssignedGateId(gates[0].id);
  }, [gates, assignedGateId]);

  const canManage = effectiveRole === 'super_admin' || effectiveRole === 'security_admin';
  const canUpdateDuty = canPerformWrite(effectiveRole, 'guards') || effectiveRole === 'security_guard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const gate = gates.find((g) => g.id === assignedGateId) || gates[0];
    setSubmitting(true);
    try {
      await registerGuard({
        guardCode: guardCode.toUpperCase().trim(),
        fullName,
        phone,
        assignedGateId: gate ? gate.id : 'GATE_MAIN_NORTH',
        assignedGateName: gate ? gate.name : 'Main North Gate',
        shiftType,
      });
      setShowModal(false);
      setGuardCode('');
      setFullName('');
      setPhone('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Security Guard & Shift Management</h2>
          <p className="text-xs text-slate-500">
            Assign security personnel to campus gates, manage Day/Night/Rotational shifts, attendance, and handover logs.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Register Security Guard
          </button>
        )}
      </div>

      {loadingData ? (
        <TableSkeleton rows={4} />
      ) : guards.length === 0 ? (
        <EmptyState
          title="No Security Guards Assigned"
          description="Register security guards and assign them to active campus gates."
          actionLabel={canManage ? 'Register Guard' : undefined}
          onAction={canManage ? () => setShowModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Guard ID & Name</th>
                  <th className="py-3 px-4">Assigned Gate</th>
                  <th className="py-3 px-4">Shift</th>
                  <th className="py-3 px-4">Duty Status & Attendance</th>
                  <th className="py-3 px-4">Shift Handover Notes</th>
                  {canUpdateDuty && <th className="py-3 px-4 text-right">Controls</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {guards.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-slate-500">{g.guardCode}</div>
                      <div className="font-semibold text-slate-900">{g.fullName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{g.phone}</div>
                      <DataSourceInline source={g.dataSource} />
                    </td>
                    <td className="py-3 px-4">
                      {canManage ? (
                        <select
                          value={g.assignedGateId}
                          onChange={(e) => {
                            const gate = gates.find((gt) => gt.id === e.target.value);
                            if (gate) {
                              updateGuardDuty(g, {
                                assignedGateId: gate.id,
                                assignedGateName: gate.name,
                              });
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          {gates.map((gt) => (
                            <option key={gt.id} value={gt.id}>{gt.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-800">{g.assignedGateName}</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {canManage ? (
                        <select
                          value={g.shiftType}
                          onChange={(e) =>
                            updateGuardDuty(g, { shiftType: e.target.value as SecurityGuard['shiftType'] })
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="Day">Day</option>
                          <option value="Night">Night</option>
                          <option value="Rotational">Rotational</option>
                        </select>
                      ) : (
                        <span>{g.shiftType}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={g.dutyStatus} />
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {g.attendanceMarkedAt || '—'}
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[240px]">
                      {canUpdateDuty ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={handoverDrafts[g.id] ?? g.handoverNotes}
                            onChange={(e) =>
                              setHandoverDrafts((prev) => ({ ...prev, [g.id]: e.target.value }))
                            }
                            className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateGuardDuty(g, {
                                handoverNotes: handoverDrafts[g.id] ?? g.handoverNotes,
                              })
                            }
                            className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-600">{g.handoverNotes}</span>
                      )}
                    </td>
                    {canUpdateDuty && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <select
                          value={g.dutyStatus}
                          onChange={(e) =>
                            updateGuardDuty(g, {
                              dutyStatus: e.target.value as SecurityGuard['dutyStatus'],
                            })
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          <option value="On Duty">On Duty</option>
                          <option value="On Break">On Break</option>
                          <option value="Off Duty">Off Duty</option>
                          <option value="Absent">Absent</option>
                        </select>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Register Security Guard</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Guard ID *</label>
                <input required type="text" value={guardCode} onChange={(e) => setGuardCode(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase" placeholder="SEC-120" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Shift Type</label>
                <select value={shiftType} onChange={(e) => setShiftType(e.target.value as SecurityGuard['shiftType'])} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Day">Day</option>
                  <option value="Night">Night</option>
                  <option value="Rotational">Rotational</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Full Name *</label>
              <input required type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Contact Phone *</label>
              <input required type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Assign to Gate</label>
              <select value={assignedGateId} onChange={(e) => setAssignedGateId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                {gates.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg">
                {submitting ? 'Saving...' : 'Assign Guard'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 11. GATE MANAGEMENT
 * ========================================================================== */
export const GatesView: React.FC = () => {
  const {
    gates,
    guards,
    visitors,
    vehicles,
    studentPasses,
    effectiveRole,
    createGate,
    updateGateStatus,
  } = useErp();

  const [selectedGateId, setSelectedGateId] = useState<string>('');
  const [showModal, setShowModal] = useState(false);
  const [gateCode, setGateCode] = useState('');
  const [name, setName] = useState('');
  const [locationZone, setLocationZone] = useState('');
  const [laneCount, setLaneCount] = useState('2');
  const [supervisorName, setSupervisorName] = useState('');
  const [imgFailed, setImgFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (gates.length > 0 && !selectedGateId) setSelectedGateId(gates[0].id);
  }, [gates, selectedGateId]);

  const canManage = effectiveRole === 'super_admin' || effectiveRole === 'security_admin';
  const activeGate = useMemo(() => gates.find((g) => g.id === selectedGateId) || gates[0], [gates, selectedGateId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createGate({
        gateCode: gateCode.toUpperCase().trim(),
        name,
        locationZone,
        laneCount: Math.max(1, parseInt(laneCount, 10) || 2),
        supervisorName,
      });
      setShowModal(false);
      setGateCode('');
      setName('');
      setLocationZone('');
      setSupervisorName('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Campus Gate Management</h2>
          <p className="text-xs text-slate-500">
            Configure multiple campus gates, control operational status, and inspect gate-wise security activity.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Campus Gate
          </button>
        )}
      </div>

      {/* Campus Main Gate Banner */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-3 items-stretch">
        <div className="relative min-h-[180px] bg-slate-900">
          {!imgFailed ? (
            <img
              src="/src/assets/images/campus_main_gate_1796735806660.jpg"
              alt="University Main Entrance Gatehouse"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:h-full"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-slate-300 bg-gradient-to-br from-slate-800 to-slate-900">
              <Building2 className="w-8 h-8 mb-2 text-slate-400" />
              <span className="text-xs font-medium">Main Gate Perimeter Checkpoint</span>
            </div>
          )}
        </div>
        <div className="lg:col-span-2 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">Campus Perimeter Overview</p>
              <h3 className="text-base font-semibold text-slate-900">
                {gates.length} Configured Campus Gates · {guards.filter((g) => g.dutyStatus === 'On Duty').length} Active Guards Deployed
              </h3>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {gates.map((gate) => {
              const gateGuards = guards.filter((g) => g.assignedGateId === gate.id && g.dutyStatus === 'On Duty').length;
              const gateVisitors = visitors.filter((v) => v.gateId === gate.id).length;
              const gateVehicles = vehicles.filter((v) => v.gateId === gate.id).length;
              const selected = activeGate?.id === gate.id;
              return (
                <div
                  key={gate.id}
                  onClick={() => setSelectedGateId(gate.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedGateId(gate.id);
                  }}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    selected ? 'border-blue-600 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      <span className="font-mono text-slate-500 mr-1.5">{gate.gateCode}</span>
                      {gate.name}
                    </span>
                    <StatusLabel status={gate.status} />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{gate.locationZone}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] font-mono text-slate-600">
                    <span>{gateGuards} guards</span>
                    <span>·</span>
                    <span>{gateVisitors} visitors</span>
                    <span>·</span>
                    <span>{gateVehicles} vehicles</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Gate Activity Breakdown */}
      {activeGate && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <DoorOpen className="w-4 h-4 text-slate-700" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {activeGate.name} ({activeGate.gateCode})
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeGate.locationZone} · {activeGate.laneCount} lanes · Supervisor: {activeGate.supervisorName || 'Unassigned'}
              </p>
            </div>
            {canManage && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Gate Status:</span>
                <select
                  value={activeGate.status}
                  onChange={(e) => updateGateStatus(activeGate, e.target.value as CampusGate['status'])}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white font-medium"
                >
                  <option value="Open">Open</option>
                  <option value="Restricted">Restricted</option>
                  <option value="Closed">Closed</option>
                  <option value="Emergency Lockdown">Emergency Lockdown</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
              <p className="font-semibold text-slate-900 mb-2">Active Security Personnel</p>
              {guards.filter((g) => g.assignedGateId === activeGate.id).length === 0 ? (
                <p className="text-slate-400">No guards assigned to this gate.</p>
              ) : (
                <ul className="space-y-1.5">
                  {guards
                    .filter((g) => g.assignedGateId === activeGate.id)
                    .map((g) => (
                      <li key={g.id} className="flex items-center justify-between">
                        <span className="text-slate-800">{g.fullName} ({g.shiftType})</span>
                        <StatusLabel status={g.dutyStatus} />
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
              <p className="font-semibold text-slate-900 mb-2">Recent Visitors at Gate</p>
              {visitors.filter((v) => v.gateId === activeGate.id).length === 0 ? (
                <p className="text-slate-400">No visitor entries at this gate.</p>
              ) : (
                <ul className="space-y-1.5">
                  {visitors
                    .filter((v) => v.gateId === activeGate.id)
                    .slice(0, 5)
                    .map((v) => (
                      <li key={v.id} className="flex items-center justify-between">
                        <span className="text-slate-800 truncate mr-2">{v.visitorName}</span>
                        <StatusLabel status={v.status} />
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
              <p className="font-semibold text-slate-900 mb-2">Vehicles & Student Passes</p>
              <div className="space-y-1.5">
                {vehicles
                  .filter((veh) => veh.gateId === activeGate.id)
                  .slice(0, 3)
                  .map((veh) => (
                    <div key={veh.id} className="flex items-center justify-between">
                      <span className="font-mono text-slate-800">{veh.plateNumber}</span>
                      <StatusLabel status={veh.status} />
                    </div>
                  ))}
                {studentPasses
                  .filter((p) => p.gateId === activeGate.id)
                  .slice(0, 2)
                  .map((p) => (
                    <div key={p.id} className="flex items-center justify-between">
                      <span className="text-slate-700 truncate mr-2">{p.studentName}</span>
                      <StatusLabel status={p.status} />
                    </div>
                  ))}
                {vehicles.filter((veh) => veh.gateId === activeGate.id).length === 0 &&
                  studentPasses.filter((p) => p.gateId === activeGate.id).length === 0 && (
                    <p className="text-slate-400">No vehicle or pass logs at this gate.</p>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Add Campus Gate</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Gate Code *</label>
                <input required type="text" value={gateCode} onChange={(e) => setGateCode(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono uppercase" placeholder="G-05" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Lanes</label>
                <input required type="number" min={1} max={20} value={laneCount} onChange={(e) => setLaneCount(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Gate Name *</label>
              <input required type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="North Athletic Gate" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Location Zone *</label>
              <input required type="text" value={locationZone} onChange={(e) => setLocationZone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Supervisor Name</label>
              <input type="text" value={supervisorName} onChange={(e) => setSupervisorName(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg">
                {submitting ? 'Creating...' : 'Create Gate'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 12. INCIDENT & SECURITY REPORTING
 * ========================================================================== */
const INCIDENT_STATUSES: IncidentStatus[] = [
  'Reported',
  'Under Review',
  'Assigned',
  'Resolved',
  'Closed',
];

export const IncidentsView: React.FC<{
  openNewTrigger?: boolean;
  onConsumeTrigger?: () => void;
}> = ({ openNewTrigger, onConsumeTrigger }) => {
  const { incidents, gates, usersList, effectiveRole, loadingData, reportIncident, updateIncident } = useErp();

  const [statusFilter, setStatusFilter] = useState<'All' | IncidentStatus>('All');
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<SecurityIncident | null>(null);
  const [editStatus, setEditStatus] = useState<IncidentStatus>('Under Review');
  const [editAssignee, setEditAssignee] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const [category, setCategory] = useState<SecurityIncident['category']>('Unauthorized Entry');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [gateId, setGateId] = useState('');
  const [priority, setPriority] = useState<SecurityIncident['priority']>('High');
  const [evidenceName, setEvidenceName] = useState('');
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

  const canReport = canPerformWrite(effectiveRole, 'incidents');
  const canResolve = effectiveRole === 'super_admin' || effectiveRole === 'security_admin';

  const filtered = useMemo(
    () => incidents.filter((i) => statusFilter === 'All' || i.status === statusFilter),
    [incidents, statusFilter]
  );

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await reportIncident({
        category,
        description,
        location,
        gateId: gateId || 'GATE_MAIN_NORTH',
        priority,
        evidenceName,
      });
      setShowModal(false);
      setDescription('');
      setLocation('');
      setEvidenceName('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSubmitting(true);
    try {
      await updateIncident(editTarget, {
        status: editStatus,
        assignedTo: editAssignee,
        resolutionNotes: editNotes,
      });
      setEditTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Incident & Security Reporting</h2>
          <p className="text-xs text-slate-500">
            Log campus gate incidents, attach evidence, assign investigators, and track resolution lifecycle.
          </p>
        </div>
        {canReport && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-rose-700 rounded-lg hover:bg-rose-800 whitespace-nowrap"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Report Security Incident
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(['All', ...INCIDENT_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {loadingData ? (
        <TableSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No Security Incidents Found"
          description="All reported incidents and perimeter security reviews appear here."
          actionLabel={canReport ? 'Report Incident' : undefined}
          onAction={canReport ? () => setShowModal(true) : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Code & Timestamp</th>
                  <th className="py-3 px-4">Category & Location</th>
                  <th className="py-3 px-4">Description & Evidence</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Assigned To</th>
                  <th className="py-3 px-4">Status</th>
                  {canResolve && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{inc.incidentCode}</div>
                      <div className="text-[11px] text-slate-400">{inc.occurredAt}</div>
                      <DataSourceInline source={inc.dataSource} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{inc.category}</div>
                      <div className="text-[11px] text-slate-500">{inc.location}</div>
                    </td>
                    <td className="py-3 px-4 max-w-[280px]">
                      <div className="text-slate-700">{inc.description}</div>
                      {inc.evidenceName && (
                        <div className="text-[11px] text-blue-700 font-mono mt-0.5">File: {inc.evidenceName}</div>
                      )}
                      {inc.resolutionNotes && (
                        <div className="text-[11px] text-slate-500 mt-0.5">Note: {inc.resolutionNotes}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={inc.priority} />
                    </td>
                    <td className="py-3 px-4 text-slate-800">{inc.assignedTo || 'Unassigned'}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusLabel status={inc.status} />
                    </td>
                    {canResolve && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {inc.status !== 'Closed' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditTarget(inc);
                              setEditStatus(inc.status);
                              setEditAssignee(inc.assignedTo || 'Capt. Vikram Rao');
                              setEditNotes(inc.resolutionNotes || '');
                            }}
                            className="px-3 py-1.5 text-[11px] font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                          >
                            Manage
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleReport} className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">Report Security Incident</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as SecurityIncident['category'])} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Unauthorized Entry">Unauthorized Entry</option>
                  <option value="Tailgating">Tailgating</option>
                  <option value="Vehicle Violation">Vehicle Violation</option>
                  <option value="Disturbance">Disturbance</option>
                  <option value="Safety Hazard">Safety Hazard</option>
                  <option value="Lost Property">Lost Property</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value as SecurityIncident['priority'])} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Gate</label>
                <select value={gateId} onChange={(e) => setGateId(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  {gates.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Specific Location *</label>
                <input required type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Gate Lane 1 / Courtyard" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Incident Description *</label>
              <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Evidence Attachment (Optional)</label>
              <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 text-slate-600">
                <Upload className="w-4 h-4 text-slate-400" />
                <span>{evidenceName || 'Attach CCTV frame or incident photo'}</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setEvidenceName(f.name);
                  }}
                />
              </label>
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-rose-700 rounded-lg">
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}

      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleUpdate} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="text-base font-semibold text-slate-900">
              Update Incident ({editTarget.incidentCode})
            </h3>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Investigation Status</label>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value as IncidentStatus)} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                {INCIDENT_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Assigned Security Administrator</label>
              <input
                type="text"
                list="sec-admins-list"
                value={editAssignee}
                onChange={(e) => setEditAssignee(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
              <datalist id="sec-admins-list">
                {usersList.map((u) => (
                  <option key={u.id} value={u.displayName} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Resolution / Investigation Notes</label>
              <textarea rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-slate-900 rounded-lg">
                Save Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 13. EMERGENCY & CAMPUS OCCUPANCY DASHBOARD
 * ========================================================================== */
const EMERGENCY_CONTACTS = [
  { unit: 'Campus Security Control Room (24x7)', ext: 'Ext. 9110', phone: '+1-555-0100' },
  { unit: 'University Health & Ambulance Desk', ext: 'Ext. 9112', phone: '+1-555-0102' },
  { unit: 'Fire Safety & Hazardous Materials', ext: 'Ext. 9115', phone: '+1-555-0105' },
  { unit: 'Dean of Student Welfare (Emergency)', ext: 'Ext. 9120', phone: '+1-555-0118' },
];

export const EmergencyView: React.FC = () => {
  const {
    visitors,
    studentPasses,
    staffMovements,
    vehicles,
    vendors,
    gates,
    emergencyAlerts,
    effectiveRole,
    issueEmergencyAlert,
    toggleEmergencyAlert,
  } = useErp();

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<'Advisory' | 'Warning' | 'Emergency'>('Emergency');
  const [zone, setZone] = useState('All Campus Gates');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canIssueAlert = effectiveRole === 'super_admin' || effectiveRole === 'security_admin';
  const showFullMovement = effectiveRole !== 'faculty_approver';

  const visitorsInside = visitors.filter((v) => v.status === 'Checked In');
  const activeVehicles = vehicles.filter((v) => v.status === 'Inside Campus');
  const activeVendors = vendors.filter((v) => v.accessStatus === 'Inside Campus');
  const studentsOut = studentPasses.filter((p) => p.status === 'Used');
  const overdueStudents = studentsOut.filter((p) => {
    const exp = new Date(p.expectedReturnTime.replace(' ', 'T'));
    return !Number.isNaN(exp.getTime()) && Date.now() > exp.getTime();
  });

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await issueEmergencyAlert({ title, severity, message, zone });
      setShowModal(false);
      setTitle('');
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Emergency & Gate-Logged Occupancy</h2>
          <p className="text-xs text-slate-500">
            Displays verified gate check-in/out records only (does not estimate unlogged footfall without turnstile sensors).
          </p>
        </div>
        {canIssueAlert && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-rose-700 rounded-lg hover:bg-rose-800 whitespace-nowrap"
          >
            <Radio className="w-3.5 h-3.5" />
            Issue Emergency Alert
          </button>
        )}
      </div>

      {/* Verified Gate-Logged Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Verified Visitors Inside</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{visitorsInside.length}</p>
          <p className="mt-1 text-[11px] text-slate-500">Based on active gate check-ins</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Active Vehicles Inside</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
            {showFullMovement ? activeVehicles.length : 'Restricted'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Vehicles without logged exit</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Contractors Inside Campus</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
            {showFullMovement ? activeVendors.length : 'Restricted'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Active temporary work permits</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Students Out / Overdue</p>
          <p className="mt-2 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
            {studentsOut.length} <span className="text-sm text-rose-700">/ {overdueStudents.length} overdue</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Logged via Student Gate Pass</p>
        </div>
      </div>

      {/* Gate-Wise Occupancy & Pending Check-outs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Gate-Wise Active Check-Ins & Status</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2 pr-4">Gate</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Visitors Inside</th>
                  <th className="py-2 px-3 text-right">Vehicles Inside</th>
                  <th className="py-2 pl-3 text-right">Staff Logs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gates.map((g) => (
                  <tr key={g.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      <span className="font-mono text-slate-500 mr-1.5">{g.gateCode}</span>
                      {g.name}
                    </td>
                    <td className="py-2.5 px-3"><StatusLabel status={g.status} /></td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {visitorsInside.filter((v) => v.gateId === g.id).length}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {showFullMovement ? activeVehicles.filter((v) => v.gateId === g.id).length : '—'}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums">
                      {showFullMovement ? staffMovements.filter((m) => m.gateId === g.id).length : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pending Checkouts & Overdue List */}
          <div className="pt-3 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-900 mb-2">Pending Check-Outs & Overdue Returns</h4>
            {visitorsInside.length === 0 && overdueStudents.length === 0 ? (
              <p className="text-xs text-slate-400">No overdue returns or unclosed visitor check-ins.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {overdueStudents.map((s) => (
                  <div key={s.id} className="py-2 flex items-center justify-between">
                    <span className="text-rose-800 font-medium">
                      Overdue Student: {s.studentName} ({s.gatePassId})
                    </span>
                    <span className="font-mono text-[11px] text-rose-700">Due {s.expectedReturnTime}</span>
                  </div>
                ))}
                {visitorsInside.map((v) => (
                  <div key={v.id} className="py-2 flex items-center justify-between">
                    <span className="text-slate-800">
                      Visitor Inside: {v.visitorName} ({v.passId}) · {v.department}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">Checked in {v.checkInTime}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Emergency Contacts & Active Broadcasts */}
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <PhoneCall className="w-4 h-4 text-rose-700" />
              Emergency Coordination Desk
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {EMERGENCY_CONTACTS.map((c) => (
                <div key={c.ext} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">{c.unit}</p>
                    <p className="text-[11px] text-slate-500">{c.ext}</p>
                  </div>
                  <span className="font-mono font-semibold text-slate-800">{c.phone}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Emergency Notifications & Drills</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {emergencyAlerts.map((al) => (
                <div key={al.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{al.title}</span>
                    <StatusLabel status={al.active ? al.severity : 'Closed'} />
                  </div>
                  <p className="text-[11px] text-slate-600">{al.message}</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{al.zone}</span>
                    {canIssueAlert && (
                      <button
                        type="button"
                        onClick={() => toggleEmergencyAlert(al)}
                        className="text-blue-700 hover:underline font-medium"
                      >
                        {al.active ? 'Resolve / Clear' : 'Reactivate'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {emergencyAlerts.length === 0 && (
                <p className="text-xs text-slate-400 py-4 text-center">No active emergency alerts.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleIssue} className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-rose-700">
              <AlertTriangle className="w-4 h-4" />
              <h3 className="text-base font-semibold text-slate-900">Issue Campus Emergency Alert</h3>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Alert Title *</label>
              <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Gate Lockdown / Evacuation Directive" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Severity</label>
                <select value={severity} onChange={(e) => setSeverity(e.target.value as 'Advisory' | 'Warning' | 'Emergency')} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Advisory">Advisory</option>
                  <option value="Warning">Warning</option>
                  <option value="Emergency">Emergency</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Target Zone *</label>
                <input required type="text" value={zone} onChange={(e) => setZone(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Directive Message *</label>
              <textarea required rows={3} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 font-medium text-slate-700 border border-slate-200 rounded-lg">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 font-medium text-white bg-rose-700 rounded-lg">
                {submitting ? 'Broadcasting...' : 'Broadcast Alert'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
