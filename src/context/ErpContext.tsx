import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { initializeSampleErpData } from '../lib/erpSeed';
import {
  AuditLog,
  CampusGate,
  EmergencyAlert,
  ErpDirectoryRecord,
  IncidentStatus,
  MaterialLog,
  SecurityGuard,
  SecurityIncident,
  SecurityNotification,
  StaffMovement,
  StudentGatePass,
  UserAccount,
  UserRole,
  VehicleCategory,
  VehicleLog,
  VendorAccess,
  VisitorCategory,
  VisitorPass,
} from '../types/erp';

interface ErpContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserAccount | null;
  effectiveRole: UserRole;
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
  connectionStatus: { ok: boolean; offline: boolean; message?: string };
  loadingData: boolean;
  erpInitialized: boolean;
  seeding: boolean;
  actionError: string | null;
  clearActionError: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAll: () => Promise<void>;
  loadSampleDataset: () => Promise<void>;

  // Data collections
  directory: ErpDirectoryRecord[];
  gates: CampusGate[];
  guards: SecurityGuard[];
  visitors: VisitorPass[];
  studentPasses: StudentGatePass[];
  staffMovements: StaffMovement[];
  vehicles: VehicleLog[];
  vendors: VendorAccess[];
  materials: MaterialLog[];
  incidents: SecurityIncident[];
  emergencyAlerts: EmergencyAlert[];
  notifications: SecurityNotification[];
  auditLogs: AuditLog[];
  usersList: UserAccount[];

  // Actions
  registerVisitor: (input: {
    visitorName: string;
    mobile: string;
    email: string;
    address: string;
    category: VisitorCategory;
    organization: string;
    purpose: string;
    hostName: string;
    hostErpId: string;
    department: string;
    gateId: string;
    gateName: string;
    idProofType: string;
    idProofLast4: string;
    documentName: string;
    scheduledDate: string;
    autoApprove?: boolean;
  }) => Promise<VisitorPass>;
  approveVisitor: (visitor: VisitorPass) => Promise<void>;
  rejectVisitor: (visitor: VisitorPass, reason: string) => Promise<void>;
  checkInVisitor: (visitor: VisitorPass) => Promise<void>;
  checkOutVisitor: (visitor: VisitorPass) => Promise<void>;

  createStudentPass: (input: {
    studentErpId: string;
    studentName: string;
    department: string;
    year: string;
    reason: string;
    gateId: string;
    gateName: string;
    expectedReturnTime: string;
  }) => Promise<StudentGatePass>;
  approveStudentPass: (pass: StudentGatePass) => Promise<void>;
  rejectStudentPass: (pass: StudentGatePass) => Promise<void>;
  verifyStudentExit: (pass: StudentGatePass) => Promise<void>;
  markStudentReturn: (pass: StudentGatePass) => Promise<void>;

  logStaffMovement: (input: {
    employeeErpId: string;
    employeeName: string;
    staffRole: 'Faculty' | 'Staff';
    department: string;
    direction: 'Entry' | 'Exit';
    purpose: string;
    gateId: string;
    gateName: string;
    authorizedStatus: 'Authorized' | 'Flagged' | 'Official Duty';
  }) => Promise<void>;

  registerVehicle: (input: {
    plateNumber: string;
    category: VehicleCategory;
    driverName: string;
    driverPhone: string;
    purpose: string;
    linkedVisitorPassId: string;
    gateId: string;
    gateName: string;
  }) => Promise<void>;
  markVehicleExit: (vehicle: VehicleLog) => Promise<void>;

  registerVendor: (input: {
    vendorName: string;
    organization: string;
    contactPhone: string;
    workPurpose: string;
    department: string;
    validFrom: string;
    validTo: string;
    gateId: string;
    gateName: string;
  }) => Promise<void>;
  updateVendorStatus: (
    vendor: VendorAccess,
    nextStatus: 'Inside Campus' | 'Checked Out' | 'Revoked'
  ) => Promise<void>;

  logMaterial: (input: {
    direction: 'Inward' | 'Outward';
    description: string;
    quantity: number;
    unit: string;
    sender: string;
    receiver: string;
    department: string;
    purpose: string;
    documentRef: string;
    authorizedBy: string;
    gateId: string;
  }) => Promise<void>;

  registerGuard: (input: {
    guardCode: string;
    fullName: string;
    phone: string;
    assignedGateId: string;
    assignedGateName: string;
    shiftType: 'Day' | 'Night' | 'Rotational';
  }) => Promise<void>;
  updateGuardDuty: (
    guard: SecurityGuard,
    updates: Partial<Pick<SecurityGuard, 'dutyStatus' | 'shiftType' | 'assignedGateId' | 'assignedGateName' | 'handoverNotes'>>
  ) => Promise<void>;

  createGate: (input: {
    gateCode: string;
    name: string;
    locationZone: string;
    laneCount: number;
    supervisorName: string;
  }) => Promise<void>;
  updateGateStatus: (gate: CampusGate, status: CampusGate['status']) => Promise<void>;

  reportIncident: (input: {
    category: SecurityIncident['category'];
    description: string;
    location: string;
    gateId: string;
    priority: SecurityIncident['priority'];
    evidenceName: string;
  }) => Promise<void>;
  updateIncident: (
    incident: SecurityIncident,
    updates: { status?: IncidentStatus; assignedTo?: string; priority?: SecurityIncident['priority']; resolutionNotes?: string }
  ) => Promise<void>;

  issueEmergencyAlert: (input: {
    title: string;
    severity: EmergencyAlert['severity'];
    message: string;
    zone: string;
  }) => Promise<void>;
  toggleEmergencyAlert: (alert: EmergencyAlert) => Promise<void>;

  markNotificationRead: (notifId: string) => Promise<void>;
  updateUserAccountRole: (targetUser: UserAccount, role: UserRole, department: string, status: 'active' | 'suspended') => Promise<void>;
  addErpRecord: (input: {
    erpId: string;
    recordType: ErpDirectoryRecord['recordType'];
    fullName: string;
    department: string;
    yearOrTitle: string;
    contactPhone: string;
    email: string;
    vehiclePlate: string;
  }) => Promise<void>;
  deleteErpEntity: (collectionName: string, docId: string) => Promise<void>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

function nowTimestampStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function makeDocId(prefix: string): string {
  const rnd = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}_${Date.now()}_${rnd}`;
}

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<{ ok: boolean; offline: boolean; message?: string }>({
    ok: true,
    offline: false,
  });
  const [loadingData, setLoadingData] = useState(false);
  const [erpInitialized, setErpInitialized] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [directory, setDirectory] = useState<ErpDirectoryRecord[]>([]);
  const [gates, setGates] = useState<CampusGate[]>([]);
  const [guards, setGuards] = useState<SecurityGuard[]>([]);
  const [visitors, setVisitors] = useState<VisitorPass[]>([]);
  const [studentPasses, setStudentPasses] = useState<StudentGatePass[]>([]);
  const [staffMovements, setStaffMovements] = useState<StaffMovement[]>([]);
  const [vehicles, setVehicles] = useState<VehicleLog[]>([]);
  const [vendors, setVendors] = useState<VendorAccess[]>([]);
  const [materials, setMaterials] = useState<MaterialLog[]>([]);
  const [incidents, setIncidents] = useState<SecurityIncident[]>([]);
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlert[]>([]);
  const [notifications, setNotifications] = useState<SecurityNotification[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [usersList, setUsersList] = useState<UserAccount[]>([]);

  const clearActionError = useCallback(() => setActionError(null), []);

  useEffect(() => {
    testConnection().then(setConnectionStatus).catch(() => {});
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setPreviewRole(null);
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        let snap = await getDoc(userRef);
        if (!snap.exists()) {
          const isBootstrap = user.email?.toLowerCase() === 'nikhithaimmani07@gmail.com';
          const initialRole: UserRole = isBootstrap ? 'super_admin' : 'management';
          await setDoc(userRef, {
            uid: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'ERP User',
            role: initialRole,
            department: isBootstrap ? 'Campus Security Directorate' : 'Administration',
            status: 'active',
            assignedGateId: 'GATE_MAIN_NORTH',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', user.uid, 'private', 'contact'), {
            uid: user.uid,
            email: user.email || '',
            phone: user.phoneNumber || '',
            updatedAt: serverTimestamp(),
          });
          snap = await getDoc(userRef);
        }

        if (snap.exists()) {
          const data = snap.data();
          setUserProfile({
            id: snap.id,
            uid: data.uid,
            displayName: data.displayName,
            role: data.role as UserRole,
            department: data.department,
            status: data.status,
            assignedGateId: data.assignedGateId,
            email: user.email || '',
          });
        }
      } catch (err) {
        console.error('Profile initialization error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const effectiveRole: UserRole = useMemo(() => {
    if (!userProfile) return 'management';
    if (userProfile.role === 'super_admin' && previewRole) return previewRole;
    return userProfile.role;
  }, [userProfile, previewRole]);

  const fetchCollection = useCallback(async <T extends { id: string }>(
    colName: string,
    constraints: Parameters<typeof query>[1][] = []
  ): Promise<T[]> => {
    try {
      const q = query(collection(db, colName), ...constraints, limit(120));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    if (!firebaseUser || !userProfile) return;
    setLoadingData(true);
    try {
      const metaSnap = await getDoc(doc(db, 'erp_meta', 'seed_status'));
      setErpInitialized(metaSnap.exists());

      const role = userProfile.role;
      const isFaculty = role === 'faculty_approver';
      const isSecurityOrAdmin = role === 'super_admin' || role === 'security_admin' || role === 'security_guard';
      const isAdminOrMgmt = role === 'super_admin' || role === 'security_admin' || role === 'management';

      const [dirList, gateList] = await Promise.all([
        fetchCollection<ErpDirectoryRecord>('erp_directory', [orderBy('createdAt', 'desc')]),
        fetchCollection<CampusGate>('gates', [orderBy('gateCode', 'asc')]),
      ]);
      setDirectory(dirList);
      setGates(gateList);

      if (isFaculty) {
        const [visList, passList] = await Promise.all([
          fetchCollection<VisitorPass>('visitors', [where('department', '==', userProfile.department), orderBy('createdAt', 'desc')]),
          fetchCollection<StudentGatePass>('student_gate_passes', [where('department', '==', userProfile.department), orderBy('createdAt', 'desc')]),
        ]);
        setVisitors(visList);
        setStudentPasses(passList);
        setGuards([]);
        setStaffMovements([]);
        setVehicles([]);
        setVendors([]);
        setMaterials([]);
        setIncidents([]);
        setAuditLogs([]);
        setUsersList([]);
      } else {
        const [
          visList,
          passList,
          staffList,
          vehList,
          vndList,
          matList,
          grdList,
          incList,
        ] = await Promise.all([
          fetchCollection<VisitorPass>('visitors', [orderBy('createdAt', 'desc')]),
          fetchCollection<StudentGatePass>('student_gate_passes', [orderBy('createdAt', 'desc')]),
          isSecurityOrAdmin || isAdminOrMgmt
            ? fetchCollection<StaffMovement>('staff_movements', [orderBy('createdAt', 'desc')])
            : Promise.resolve([]),
          fetchCollection<VehicleLog>('vehicles', [orderBy('createdAt', 'desc')]),
          fetchCollection<VendorAccess>('vendors', [orderBy('createdAt', 'desc')]),
          fetchCollection<MaterialLog>('materials', [orderBy('createdAt', 'desc')]),
          fetchCollection<SecurityGuard>('guards', [orderBy('guardCode', 'asc')]),
          fetchCollection<SecurityIncident>('incidents', [orderBy('createdAt', 'desc')]),
        ]);
        setVisitors(visList);
        setStudentPasses(passList);
        setStaffMovements(staffList);
        setVehicles(vehList);
        setVendors(vndList);
        setMaterials(matList);
        setGuards(grdList);
        setIncidents(incList);

        if (isAdminOrMgmt) {
          const logs = await fetchCollection<AuditLog>('audit_logs', [orderBy('createdAt', 'desc')]);
          setAuditLogs(logs);
        }

        if (role === 'super_admin' || role === 'security_admin') {
          const usrs = await fetchCollection<UserAccount>('users', [orderBy('createdAt', 'desc')]);
          setUsersList(usrs);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load ERP security records.';
      setActionError(msg);
    } finally {
      setLoadingData(false);
    }
  }, [firebaseUser, userProfile, fetchCollection]);

  useEffect(() => {
    if (authReady && firebaseUser && userProfile) {
      refreshAll();
    }
  }, [authReady, firebaseUser, userProfile, refreshAll]);

  // Real-time listeners for notifications & emergency alerts only (quota-efficient)
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile) return;

    const notifQ = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(25));
    const unsubNotif = onSnapshot(
      notifQ,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SecurityNotification, 'id'>) }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    const alertQ = query(collection(db, 'emergency_alerts'), orderBy('createdAt', 'desc'), limit(20));
    const unsubAlerts = onSnapshot(
      alertQ,
      (snap) => {
        setEmergencyAlerts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmergencyAlert, 'id'>) }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'emergency_alerts');
      }
    );

    return () => {
      unsubNotif();
      unsubAlerts();
    };
  }, [authReady, firebaseUser, userProfile]);

  const signInWithGoogle = useCallback(async () => {
    setActionError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setVisitors([]);
    setStudentPasses([]);
    setDirectory([]);
  }, []);

  const writeAudit = useCallback(
    async (action: string, entityType: string, entityId: string, details: string) => {
      if (!firebaseUser || !userProfile) return;
      const logId = makeDocId('AUD');
      try {
        await setDoc(doc(db, 'audit_logs', logId), {
          action,
          entityType,
          entityId,
          actorName: userProfile.displayName,
          actorRole: effectiveRole,
          details: details.slice(0, 355),
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Audit log error:', err);
      }
    },
    [firebaseUser, userProfile, effectiveRole]
  );

  const pushNotification = useCallback(
    async (title: string, message: string, targetRole: string, department: string, category: SecurityNotification['category']) => {
      if (!firebaseUser) return;
      const notifId = makeDocId('NTF');
      try {
        await setDoc(doc(db, 'notifications', notifId), {
          title: title.slice(0, 138),
          message: message.slice(0, 295),
          targetRole,
          department,
          read: false,
          category,
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Notification error:', err);
      }
    },
    [firebaseUser]
  );

  const loadSampleDataset = useCallback(async () => {
    if (!firebaseUser || !userProfile) return;
    setSeeding(true);
    setActionError(null);
    try {
      await initializeSampleErpData(firebaseUser.uid, userProfile.displayName);
      await refreshAll();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load sample ERP dataset.');
    } finally {
      setSeeding(false);
    }
  }, [firebaseUser, userProfile, refreshAll]);

  const registerVisitor: ErpContextValue['registerVisitor'] = useCallback(
    async (input) => {
      if (!firebaseUser || !userProfile) throw new Error('Not signed in');
      const id = makeDocId('VIS');
      const passId = `VIS-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
      const qrToken = `ERP-${passId}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const status = input.autoApprove ? 'Approved' : 'Pending';
      const nowStr = nowTimestampStr();

      const payload = {
        passId,
        qrToken,
        visitorName: input.visitorName.trim(),
        mobile: input.mobile.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        category: input.category,
        organization: input.organization.trim(),
        purpose: input.purpose.trim(),
        hostName: input.hostName.trim(),
        hostErpId: input.hostErpId.trim(),
        department: input.department.trim(),
        gateId: input.gateId,
        gateName: input.gateName,
        idProofType: input.idProofType.trim(),
        idProofLast4: input.idProofLast4.trim(),
        documentName: input.documentName.trim(),
        scheduledDate: input.scheduledDate,
        checkInTime: '',
        checkOutTime: '',
        approvedBy: input.autoApprove ? userProfile.displayName : '',
        approvedAt: input.autoApprove ? nowStr : '',
        rejectionReason: '',
        status,
        dataSource: 'live_erp' as const,
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'visitors', id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `visitors/${id}`);
      }

      await writeAudit('REGISTER_VISITOR', 'visitors', id, `Registered visitor ${input.visitorName} (${passId}) for ${input.department}`);
      if (!input.autoApprove) {
        await pushNotification(
          `Approval Needed: ${input.visitorName}`,
          `Visitor request ${passId} to meet ${input.hostName} (${input.department}).`,
          'faculty_approver',
          input.department,
          'Approval'
        );
      }
      await refreshAll();
      return { id, ...payload, status } as unknown as VisitorPass;
    },
    [firebaseUser, userProfile, writeAudit, pushNotification, refreshAll]
  );

  const approveVisitor = useCallback(
    async (visitor: VisitorPass) => {
      if (!userProfile) return;
      const nowStr = nowTimestampStr();
      try {
        await updateDoc(doc(db, 'visitors', visitor.id), {
          status: 'Approved',
          approvedBy: userProfile.displayName,
          approvedAt: nowStr,
          rejectionReason: '',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `visitors/${visitor.id}`);
      }
      await writeAudit('APPROVE_VISITOR', 'visitors', visitor.id, `Approved visitor pass ${visitor.passId} (${visitor.visitorName})`);
      await pushNotification(
        `Visitor Approved: ${visitor.passId}`,
        `${visitor.visitorName} cleared for entry at ${visitor.gateName}.`,
        'security_guard',
        visitor.department,
        'Approval'
      );
      await refreshAll();
    },
    [userProfile, writeAudit, pushNotification, refreshAll]
  );

  const rejectVisitor = useCallback(
    async (visitor: VisitorPass, reason: string) => {
      if (!userProfile) return;
      const nowStr = nowTimestampStr();
      try {
        await updateDoc(doc(db, 'visitors', visitor.id), {
          status: 'Rejected',
          approvedBy: userProfile.displayName,
          approvedAt: nowStr,
          rejectionReason: reason.trim() || 'Denied by approving authority',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `visitors/${visitor.id}`);
      }
      await writeAudit('REJECT_VISITOR', 'visitors', visitor.id, `Rejected visitor pass ${visitor.passId}: ${reason}`);
      await refreshAll();
    },
    [userProfile, writeAudit, refreshAll]
  );

  const checkInVisitor = useCallback(
    async (visitor: VisitorPass) => {
      const nowStr = nowTimestampStr();
      try {
        await updateDoc(doc(db, 'visitors', visitor.id), {
          status: 'Checked In',
          checkInTime: nowStr,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `visitors/${visitor.id}`);
      }
      await writeAudit('CHECK_IN_VISITOR', 'visitors', visitor.id, `Checked in ${visitor.visitorName} (${visitor.passId}) at ${visitor.gateName}`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const checkOutVisitor = useCallback(
    async (visitor: VisitorPass) => {
      const nowStr = nowTimestampStr();
      try {
        await updateDoc(doc(db, 'visitors', visitor.id), {
          status: 'Checked Out',
          checkOutTime: nowStr,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `visitors/${visitor.id}`);
      }
      await writeAudit('CHECK_OUT_VISITOR', 'visitors', visitor.id, `Checked out ${visitor.visitorName} (${visitor.passId})`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const createStudentPass: ErpContextValue['createStudentPass'] = useCallback(
    async (input) => {
      if (!firebaseUser) throw new Error('Not signed in');
      const id = makeDocId('SGP');
      const gatePassId = `SGP-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
      const qrToken = `ERP-${gatePassId}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      const payload = {
        gatePassId,
        qrToken,
        studentErpId: input.studentErpId,
        studentName: input.studentName,
        department: input.department,
        year: input.year,
        reason: input.reason.trim(),
        gateId: input.gateId,
        gateName: input.gateName,
        expectedReturnTime: input.expectedReturnTime,
        actualExitTime: '',
        actualReturnTime: '',
        approvedBy: '',
        approvedAt: '',
        status: 'Pending' as const,
        dataSource: 'live_erp' as const,
        createdByUid: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'student_gate_passes', id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `student_gate_passes/${id}`);
      }
      await writeAudit('CREATE_STUDENT_PASS', 'student_gate_passes', id, `Created gate pass ${gatePassId} for ${input.studentName} (${input.studentErpId})`);
      await pushNotification(
        `Student Gate Pass: ${input.studentName}`,
        `${input.department} pass ${gatePassId} awaits approval.`,
        'faculty_approver',
        input.department,
        'Approval'
      );
      await refreshAll();
      return { id, ...payload } as unknown as StudentGatePass;
    },
    [firebaseUser, writeAudit, pushNotification, refreshAll]
  );

  const approveStudentPass = useCallback(
    async (pass: StudentGatePass) => {
      if (!userProfile) return;
      try {
        await updateDoc(doc(db, 'student_gate_passes', pass.id), {
          status: 'Approved',
          approvedBy: userProfile.displayName,
          approvedAt: nowTimestampStr(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `student_gate_passes/${pass.id}`);
      }
      await writeAudit('APPROVE_STUDENT_PASS', 'student_gate_passes', pass.id, `Approved gate pass ${pass.gatePassId}`);
      await refreshAll();
    },
    [userProfile, writeAudit, refreshAll]
  );

  const rejectStudentPass = useCallback(
    async (pass: StudentGatePass) => {
      if (!userProfile) return;
      try {
        await updateDoc(doc(db, 'student_gate_passes', pass.id), {
          status: 'Rejected',
          approvedBy: userProfile.displayName,
          approvedAt: nowTimestampStr(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `student_gate_passes/${pass.id}`);
      }
      await writeAudit('REJECT_STUDENT_PASS', 'student_gate_passes', pass.id, `Rejected gate pass ${pass.gatePassId}`);
      await refreshAll();
    },
    [userProfile, writeAudit, refreshAll]
  );

  const verifyStudentExit = useCallback(
    async (pass: StudentGatePass) => {
      try {
        await updateDoc(doc(db, 'student_gate_passes', pass.id), {
          status: 'Used',
          actualExitTime: nowTimestampStr(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `student_gate_passes/${pass.id}`);
      }
      await writeAudit('STUDENT_EXIT_VERIFIED', 'student_gate_passes', pass.id, `Verified exit for ${pass.studentName} (${pass.gatePassId})`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const markStudentReturn = useCallback(
    async (pass: StudentGatePass) => {
      try {
        await updateDoc(doc(db, 'student_gate_passes', pass.id), {
          status: 'Returned',
          actualReturnTime: nowTimestampStr(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `student_gate_passes/${pass.id}`);
      }
      await writeAudit('STUDENT_RETURN_VERIFIED', 'student_gate_passes', pass.id, `Recorded return for ${pass.studentName} (${pass.gatePassId})`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const logStaffMovement: ErpContextValue['logStaffMovement'] = useCallback(
    async (input) => {
      if (!firebaseUser) return;
      const id = makeDocId('MOV');
      try {
        await setDoc(doc(db, 'staff_movements', id), {
          ...input,
          timestampStr: nowTimestampStr(),
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `staff_movements/${id}`);
      }
      await writeAudit('LOG_STAFF_MOVEMENT', 'staff_movements', id, `${input.direction} logged for ${input.employeeName} (${input.employeeErpId})`);
      await refreshAll();
    },
    [firebaseUser, writeAudit, refreshAll]
  );

  const registerVehicle: ErpContextValue['registerVehicle'] = useCallback(
    async (input) => {
      if (!firebaseUser) return;
      const id = makeDocId('VEH');
      try {
        await setDoc(doc(db, 'vehicles', id), {
          plateNumber: input.plateNumber.toUpperCase().trim(),
          category: input.category,
          driverName: input.driverName.trim(),
          driverPhone: input.driverPhone.trim(),
          purpose: input.purpose.trim(),
          linkedVisitorPassId: input.linkedVisitorPassId.trim(),
          gateId: input.gateId,
          gateName: input.gateName,
          entryTime: nowTimestampStr(),
          exitTime: '',
          status: 'Inside Campus',
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `vehicles/${id}`);
      }
      await writeAudit('VEHICLE_ENTRY', 'vehicles', id, `Logged vehicle ${input.plateNumber.toUpperCase()} (${input.category}) at ${input.gateName}`);
      await refreshAll();
    },
    [firebaseUser, writeAudit, refreshAll]
  );

  const markVehicleExit = useCallback(
    async (vehicle: VehicleLog) => {
      try {
        await updateDoc(doc(db, 'vehicles', vehicle.id), {
          status: 'Exited',
          exitTime: nowTimestampStr(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `vehicles/${vehicle.id}`);
      }
      await writeAudit('VEHICLE_EXIT', 'vehicles', vehicle.id, `Marked vehicle ${vehicle.plateNumber} exited`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const registerVendor: ErpContextValue['registerVendor'] = useCallback(
    async (input) => {
      if (!firebaseUser) return;
      const id = makeDocId('VND');
      try {
        await setDoc(doc(db, 'vendors', id), {
          ...input,
          entryTime: nowTimestampStr(),
          exitTime: '',
          accessStatus: 'Inside Campus',
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `vendors/${id}`);
      }
      await writeAudit('REGISTER_VENDOR', 'vendors', id, `Checked in contractor ${input.vendorName} (${input.organization})`);
      await refreshAll();
    },
    [firebaseUser, writeAudit, refreshAll]
  );

  const updateVendorStatus = useCallback(
    async (vendor: VendorAccess, nextStatus: 'Inside Campus' | 'Checked Out' | 'Revoked') => {
      const nowStr = nowTimestampStr();
      const patch: Record<string, unknown> = {
        accessStatus: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'Inside Campus') patch.entryTime = nowStr;
      if (nextStatus === 'Checked Out') patch.exitTime = nowStr;
      try {
        await updateDoc(doc(db, 'vendors', vendor.id), patch);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `vendors/${vendor.id}`);
      }
      await writeAudit('UPDATE_VENDOR_STATUS', 'vendors', vendor.id, `${vendor.vendorName} status set to ${nextStatus}`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const logMaterial: ErpContextValue['logMaterial'] = useCallback(
    async (input) => {
      if (!firebaseUser) return;
      const id = makeDocId('MAT');
      const prefix = input.direction === 'Inward' ? 'MAT-IN' : 'MAT-OUT';
      const registerNo = `${prefix}-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
      try {
        await setDoc(doc(db, 'materials', id), {
          registerNo,
          ...input,
          timestampStr: nowTimestampStr(),
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `materials/${id}`);
      }
      await writeAudit('LOG_MATERIAL', 'materials', id, `${input.direction} ${registerNo}: ${input.description} (${input.quantity} ${input.unit})`);
      await refreshAll();
    },
    [firebaseUser, writeAudit, refreshAll]
  );

  const registerGuard: ErpContextValue['registerGuard'] = useCallback(
    async (input) => {
      if (!firebaseUser) return;
      const id = makeDocId('GRD');
      try {
        await setDoc(doc(db, 'guards', id), {
          ...input,
          dutyStatus: 'On Duty',
          attendanceMarkedAt: nowTimestampStr(),
          handoverNotes: 'Assigned to active gate duty.',
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `guards/${id}`);
      }
      await writeAudit('REGISTER_GUARD', 'guards', id, `Registered guard ${input.fullName} (${input.guardCode}) at ${input.assignedGateName}`);
      await refreshAll();
    },
    [firebaseUser, writeAudit, refreshAll]
  );

  const updateGuardDuty: ErpContextValue['updateGuardDuty'] = useCallback(
    async (guard, updates) => {
      try {
        await updateDoc(doc(db, 'guards', guard.id), {
          ...updates,
          attendanceMarkedAt: nowTimestampStr(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `guards/${guard.id}`);
      }
      await writeAudit('UPDATE_GUARD_DUTY', 'guards', guard.id, `Updated guard ${guard.fullName} assignment/status`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const createGate: ErpContextValue['createGate'] = useCallback(
    async (input) => {
      if (!firebaseUser) return;
      const id = makeDocId('GATE');
      try {
        await setDoc(doc(db, 'gates', id), {
          ...input,
          status: 'Open',
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `gates/${id}`);
      }
      await writeAudit('CREATE_GATE', 'gates', id, `Added campus gate ${input.name} (${input.gateCode})`);
      await refreshAll();
    },
    [firebaseUser, writeAudit, refreshAll]
  );

  const updateGateStatus = useCallback(
    async (gate: CampusGate, status: CampusGate['status']) => {
      try {
        await updateDoc(doc(db, 'gates', gate.id), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `gates/${gate.id}`);
      }
      await writeAudit('UPDATE_GATE_STATUS', 'gates', gate.id, `Set gate ${gate.name} status to ${status}`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const reportIncident: ErpContextValue['reportIncident'] = useCallback(
    async (input) => {
      if (!firebaseUser || !userProfile) return;
      const id = makeDocId('INC');
      const incidentCode = `INC-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`;
      try {
        await setDoc(doc(db, 'incidents', id), {
          incidentCode,
          category: input.category,
          description: input.description.trim(),
          occurredAt: nowTimestampStr(),
          location: input.location.trim(),
          gateId: input.gateId,
          priority: input.priority,
          evidenceName: input.evidenceName.trim(),
          assignedTo: 'Unassigned',
          resolutionNotes: '',
          status: 'Reported',
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `incidents/${id}`);
      }
      await writeAudit('REPORT_INCIDENT', 'incidents', id, `Reported ${input.priority} incident ${incidentCode} at ${input.location}`);
      await pushNotification(
        `Incident ${incidentCode} (${input.priority})`,
        `${input.category} reported at ${input.location} by ${userProfile.displayName}.`,
        'security_admin',
        '',
        'Security'
      );
      await refreshAll();
    },
    [firebaseUser, userProfile, writeAudit, pushNotification, refreshAll]
  );

  const updateIncident: ErpContextValue['updateIncident'] = useCallback(
    async (incident, updates) => {
      try {
        await updateDoc(doc(db, 'incidents', incident.id), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `incidents/${incident.id}`);
      }
      await writeAudit('UPDATE_INCIDENT', 'incidents', incident.id, `Updated incident ${incident.incidentCode} (${updates.status || incident.status})`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const issueEmergencyAlert: ErpContextValue['issueEmergencyAlert'] = useCallback(
    async (input) => {
      if (!firebaseUser || !userProfile) return;
      const id = makeDocId('ALT');
      try {
        await setDoc(doc(db, 'emergency_alerts', id), {
          ...input,
          issuedBy: userProfile.displayName,
          active: true,
          dataSource: 'live_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `emergency_alerts/${id}`);
      }
      await writeAudit('ISSUE_EMERGENCY_ALERT', 'emergency_alerts', id, `${input.severity}: ${input.title} (${input.zone})`);
      await pushNotification(
        `${input.severity}: ${input.title}`,
        input.message,
        'all',
        '',
        'Emergency'
      );
    },
    [firebaseUser, userProfile, writeAudit, pushNotification]
  );

  const toggleEmergencyAlert = useCallback(
    async (alert: EmergencyAlert) => {
      try {
        await updateDoc(doc(db, 'emergency_alerts', alert.id), {
          active: !alert.active,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `emergency_alerts/${alert.id}`);
      }
      await writeAudit('TOGGLE_EMERGENCY_ALERT', 'emergency_alerts', alert.id, `${!alert.active ? 'Activated' : 'Cleared'} alert: ${alert.title}`);
    },
    [writeAudit]
  );

  const markNotificationRead = useCallback(async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
    }
  }, []);

  const updateUserAccountRole = useCallback(
    async (targetUser: UserAccount, role: UserRole, department: string, status: 'active' | 'suspended') => {
      try {
        await updateDoc(doc(db, 'users', targetUser.id), {
          role,
          department,
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.id}`);
      }
      await writeAudit('UPDATE_USER_ROLE', 'users', targetUser.id, `Updated ${targetUser.displayName} role to ${role} (${status})`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const addErpRecord: ErpContextValue['addErpRecord'] = useCallback(
    async (input) => {
      if (!firebaseUser) return;
      const id = makeDocId('ERP');
      try {
        await setDoc(doc(db, 'erp_directory', id), {
          ...input,
          status: 'Active',
          dataSource: 'connected_erp',
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `erp_directory/${id}`);
      }
      await writeAudit('ADD_ERP_DIRECTORY_RECORD', 'erp_directory', id, `Added ${input.recordType} ${input.fullName} (${input.erpId})`);
      await refreshAll();
    },
    [firebaseUser, writeAudit, refreshAll]
  );

  const deleteErpEntity = useCallback(
    async (collectionName: string, docId: string) => {
      try {
        await deleteDoc(doc(db, collectionName, docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${docId}`);
      }
      await writeAudit('DELETE_RECORD', collectionName, docId, `Deleted record ${docId} from ${collectionName}`);
      await refreshAll();
    },
    [writeAudit, refreshAll]
  );

  const value: ErpContextValue = {
    authReady,
    firebaseUser,
    userProfile,
    effectiveRole,
    previewRole,
    setPreviewRole,
    connectionStatus,
    loadingData,
    erpInitialized,
    seeding,
    actionError,
    clearActionError,
    signInWithGoogle,
    logout,
    refreshAll,
    loadSampleDataset,
    directory,
    gates,
    guards,
    visitors,
    studentPasses,
    staffMovements,
    vehicles,
    vendors,
    materials,
    incidents,
    emergencyAlerts,
    notifications,
    auditLogs,
    usersList,
    registerVisitor,
    approveVisitor,
    rejectVisitor,
    checkInVisitor,
    checkOutVisitor,
    createStudentPass,
    approveStudentPass,
    rejectStudentPass,
    verifyStudentExit,
    markStudentReturn,
    logStaffMovement,
    registerVehicle,
    markVehicleExit,
    registerVendor,
    updateVendorStatus,
    logMaterial,
    registerGuard,
    updateGuardDuty,
    createGate,
    updateGateStatus,
    reportIncident,
    updateIncident,
    issueEmergencyAlert,
    toggleEmergencyAlert,
    markNotificationRead,
    updateUserAccountRole,
    addErpRecord,
    deleteErpEntity,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
