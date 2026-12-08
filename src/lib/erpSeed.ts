import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function initializeSampleErpData(uid: string, actorName: string): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();
  const today = todayStr();

  // 1. Sentinel meta document
  batch.set(doc(db, 'erp_meta', 'seed_status'), {
    key: 'seed_status',
    initialized: true,
    institutionName: 'Westgate University ERP',
    dataSourceLabel: 'Sample ERP Demonstration Dataset (distinguished from live records)',
    createdByUid: uid,
    createdAt: now,
    updatedAt: now,
  });

  // 2. ERP Master Directory (Students, Faculty, Staff, Departments — zero duplicates)
  const directoryRecords = [
    {
      id: 'ERP_STU_1001',
      erpId: 'STU-2026-1001',
      recordType: 'student',
      fullName: 'Aarav Mehta',
      department: 'Computer Science',
      yearOrTitle: '3rd Year B.Tech',
      contactPhone: '+1-555-0141',
      email: 'aarav.mehta@westgate.edu',
      vehiclePlate: 'WG-14-ST-442',
      status: 'Active',
      dataSource: 'sample_erp',
    },
    {
      id: 'ERP_STU_1002',
      erpId: 'STU-2026-1002',
      recordType: 'student',
      fullName: 'Elena Vance',
      department: 'Mechanical Engineering',
      yearOrTitle: '4th Year B.Eng',
      contactPhone: '+1-555-0142',
      email: 'elena.vance@westgate.edu',
      vehiclePlate: '',
      status: 'Active',
      dataSource: 'sample_erp',
    },
    {
      id: 'ERP_STU_1003',
      erpId: 'STU-2026-1003',
      recordType: 'student',
      fullName: 'Rohan Nair',
      department: 'Business Administration',
      yearOrTitle: '2nd Year MBA',
      contactPhone: '+1-555-0143',
      email: 'rohan.nair@westgate.edu',
      vehiclePlate: 'WG-09-ST-889',
      status: 'Active',
      dataSource: 'sample_erp',
    },
    {
      id: 'ERP_FAC_2001',
      erpId: 'FAC-2019-2001',
      recordType: 'faculty',
      fullName: 'Dr. Priya Ramanathan',
      department: 'Computer Science',
      yearOrTitle: 'Professor & HOD',
      contactPhone: '+1-555-0201',
      email: 'p.ramanathan@westgate.edu',
      vehiclePlate: 'WG-01-FC-110',
      status: 'Active',
      dataSource: 'sample_erp',
    },
    {
      id: 'ERP_FAC_2002',
      erpId: 'FAC-2021-2002',
      recordType: 'faculty',
      fullName: 'Dr. Marcus Holloway',
      department: 'Mechanical Engineering',
      yearOrTitle: 'Associate Professor',
      contactPhone: '+1-555-0202',
      email: 'm.holloway@westgate.edu',
      vehiclePlate: 'WG-02-FC-215',
      status: 'Active',
      dataSource: 'sample_erp',
    },
    {
      id: 'ERP_STF_3001',
      erpId: 'STF-2020-3001',
      recordType: 'staff',
      fullName: 'Sanjay Kulkarni',
      department: 'Campus Facilities',
      yearOrTitle: 'Chief Facilities Engineer',
      contactPhone: '+1-555-0301',
      email: 's.kulkarni@westgate.edu',
      vehiclePlate: 'WG-05-SF-308',
      status: 'Active',
      dataSource: 'sample_erp',
    },
  ];

  for (const rec of directoryRecords) {
    batch.set(doc(db, 'erp_directory', rec.id), {
      erpId: rec.erpId,
      recordType: rec.recordType,
      fullName: rec.fullName,
      department: rec.department,
      yearOrTitle: rec.yearOrTitle,
      contactPhone: rec.contactPhone,
      email: rec.email,
      vehiclePlate: rec.vehiclePlate,
      status: rec.status,
      dataSource: rec.dataSource,
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 3. Campus Gates
  const gates = [
    {
      id: 'GATE_MAIN_NORTH',
      gateCode: 'G-01',
      name: 'Main North Gate',
      locationZone: 'North Academic Boulevard',
      status: 'Open',
      laneCount: 4,
      supervisorName: 'Capt. Vikram Rao',
    },
    {
      id: 'GATE_EAST_ENG',
      gateCode: 'G-02',
      name: 'East Engineering Gate',
      locationZone: 'Research & Engineering Wing',
      status: 'Open',
      laneCount: 2,
      supervisorName: 'Officer David Chen',
    },
    {
      id: 'GATE_SOUTH_HOSTEL',
      gateCode: 'G-03',
      name: 'South Hostel Gate',
      locationZone: 'Residential & Student Union',
      status: 'Restricted',
      laneCount: 2,
      supervisorName: 'Officer Maria Alvarez',
    },
    {
      id: 'GATE_SERVICE_WEST',
      gateCode: 'G-04',
      name: 'West Freight & Service Gate',
      locationZone: 'Logistics & Central Stores',
      status: 'Open',
      laneCount: 2,
      supervisorName: 'Officer Samuel Boateng',
    },
  ];

  for (const g of gates) {
    const { id, ...gateFields } = g;
    batch.set(doc(db, 'gates', id), {
      ...gateFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Security Guards
  const guards = [
    {
      id: 'GRD_01',
      guardCode: 'SEC-101',
      fullName: 'Vikram Rao',
      phone: '+1-555-0811',
      assignedGateId: 'GATE_MAIN_NORTH',
      assignedGateName: 'Main North Gate',
      shiftType: 'Day',
      dutyStatus: 'On Duty',
      attendanceMarkedAt: `${today} 06:00`,
      handoverNotes: 'Morning shift active; diplomatic delegation expected at 11:00.',
    },
    {
      id: 'GRD_02',
      guardCode: 'SEC-104',
      fullName: 'David Chen',
      phone: '+1-555-0814',
      assignedGateId: 'GATE_EAST_ENG',
      assignedGateName: 'East Engineering Gate',
      shiftType: 'Day',
      dutyStatus: 'On Duty',
      attendanceMarkedAt: `${today} 06:05`,
      handoverNotes: 'Boom barrier lane 2 calibrated and active.',
    },
    {
      id: 'GRD_03',
      guardCode: 'SEC-109',
      fullName: 'Maria Alvarez',
      phone: '+1-555-0819',
      assignedGateId: 'GATE_SOUTH_HOSTEL',
      assignedGateName: 'South Hostel Gate',
      shiftType: 'Rotational',
      dutyStatus: 'On Duty',
      attendanceMarkedAt: `${today} 07:00`,
      handoverNotes: 'Student gate pass QR scanner verified.',
    },
    {
      id: 'GRD_04',
      guardCode: 'SEC-112',
      fullName: 'Samuel Boateng',
      phone: '+1-555-0822',
      assignedGateId: 'GATE_SERVICE_WEST',
      assignedGateName: 'West Freight & Service Gate',
      shiftType: 'Night',
      dutyStatus: 'Off Duty',
      attendanceMarkedAt: `${today} 22:00`,
      handoverNotes: 'Scheduled for 22:00 freight perimeter shift.',
    },
  ];

  for (const grd of guards) {
    const { id, ...guardFields } = grd;
    batch.set(doc(db, 'guards', id), {
      ...guardFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 5. Visitors
  const visitors = [
    {
      id: 'VIS_2026_001',
      passId: 'VIS-2026-001',
      qrToken: 'ERP-VIS-2026-001-AUTH',
      visitorName: 'Dr. Kavita Deshmukh',
      mobile: '+1-555-0911',
      email: 'k.deshmukh@ieee-chapter.org',
      address: '420 Innovation Park, Metro City',
      category: 'Guest Lecturer',
      organization: 'IEEE Robotics Council',
      purpose: 'Keynote seminar on Autonomous Embedded Systems',
      hostName: 'Dr. Priya Ramanathan',
      hostErpId: 'FAC-2019-2001',
      department: 'Computer Science',
      gateId: 'GATE_MAIN_NORTH',
      gateName: 'Main North Gate',
      idProofType: 'National ID',
      idProofLast4: '4821',
      documentName: 'Invitation_Letter_CS.pdf',
      scheduledDate: today,
      checkInTime: `${today} 09:15`,
      checkOutTime: '',
      approvedBy: 'Dr. Priya Ramanathan',
      approvedAt: `${today} 08:40`,
      rejectionReason: '',
      status: 'Checked In',
    },
    {
      id: 'VIS_2026_002',
      passId: 'VIS-2026-002',
      qrToken: 'ERP-VIS-2026-002-AUTH',
      visitorName: 'Robert Thornton',
      mobile: '+1-555-0912',
      email: 'r.thornton@acme-robotics.io',
      address: '88 Harbor Industrial Ave',
      category: 'Vendor',
      organization: 'Acme Lab Calibration Ltd',
      purpose: 'Annual CNC & Robotics lab sensor calibration',
      hostName: 'Dr. Marcus Holloway',
      hostErpId: 'FAC-2021-2002',
      department: 'Mechanical Engineering',
      gateId: 'GATE_EAST_ENG',
      gateName: 'East Engineering Gate',
      idProofType: 'Driver License',
      idProofLast4: '9032',
      documentName: 'Service_Contract_ME26.pdf',
      scheduledDate: today,
      checkInTime: '',
      checkOutTime: '',
      approvedBy: '',
      approvedAt: '',
      rejectionReason: '',
      status: 'Pending',
    },
    {
      id: 'VIS_2026_003',
      passId: 'VIS-2026-003',
      qrToken: 'ERP-VIS-2026-003-AUTH',
      visitorName: 'Meera & Anil Nair',
      mobile: '+1-555-0913',
      email: 'anil.nair@outlook.com',
      address: '19 Cedar Crest Rd',
      category: 'Parent',
      organization: 'Family Visit',
      purpose: 'Parent academic progress meeting',
      hostName: 'Rohan Nair',
      hostErpId: 'STU-2026-1003',
      department: 'Business Administration',
      gateId: 'GATE_MAIN_NORTH',
      gateName: 'Main North Gate',
      idProofType: 'Passport',
      idProofLast4: '7714',
      documentName: '',
      scheduledDate: today,
      checkInTime: `${today} 10:05`,
      checkOutTime: `${today} 11:40`,
      approvedBy: 'Capt. Vikram Rao',
      approvedAt: `${today} 10:02`,
      rejectionReason: '',
      status: 'Checked Out',
    },
    {
      id: 'VIS_2026_004',
      passId: 'VIS-2026-004',
      qrToken: 'ERP-VIS-2026-004-AUTH',
      visitorName: 'Nadia Patel',
      mobile: '+1-555-0914',
      email: 'n.patel@accreditation-board.org',
      address: '101 Capitol Plaza',
      category: 'Official',
      organization: 'Higher Education Accreditation Board',
      purpose: 'Campus safety and laboratory compliance audit',
      hostName: 'Dr. Priya Ramanathan',
      hostErpId: 'FAC-2019-2001',
      department: 'Computer Science',
      gateId: 'GATE_MAIN_NORTH',
      gateName: 'Main North Gate',
      idProofType: 'Gov Badge',
      idProofLast4: '3309',
      documentName: 'Accreditation_Mandate.pdf',
      scheduledDate: today,
      checkInTime: '',
      checkOutTime: '',
      approvedBy: 'Dr. Priya Ramanathan',
      approvedAt: `${today} 09:00`,
      rejectionReason: '',
      status: 'Approved',
    },
  ];

  for (const v of visitors) {
    const { id, ...visitorFields } = v;
    batch.set(doc(db, 'visitors', id), {
      ...visitorFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 6. Student Gate Passes
  const passes = [
    {
      id: 'SGP_2026_101',
      gatePassId: 'SGP-2026-101',
      qrToken: 'ERP-SGP-2026-101-AUTH',
      studentErpId: 'STU-2026-1001',
      studentName: 'Aarav Mehta',
      department: 'Computer Science',
      year: '3rd Year B.Tech',
      reason: 'Dental clinic appointment at City Medical',
      gateId: 'GATE_SOUTH_HOSTEL',
      gateName: 'South Hostel Gate',
      expectedReturnTime: `${today} 13:30`,
      actualExitTime: `${today} 10:15`,
      actualReturnTime: '',
      approvedBy: 'Dr. Priya Ramanathan',
      approvedAt: `${today} 09:50`,
      status: 'Used',
    },
    {
      id: 'SGP_2026_102',
      gatePassId: 'SGP-2026-102',
      qrToken: 'ERP-SGP-2026-102-AUTH',
      studentErpId: 'STU-2026-1002',
      studentName: 'Elena Vance',
      department: 'Mechanical Engineering',
      year: '4th Year B.Eng',
      reason: 'Industrial fabrication part pickup for capstone',
      gateId: 'GATE_EAST_ENG',
      gateName: 'East Engineering Gate',
      expectedReturnTime: `${today} 17:00`,
      actualExitTime: '',
      actualReturnTime: '',
      approvedBy: '',
      approvedAt: '',
      status: 'Pending',
    },
    {
      id: 'SGP_2026_103',
      gatePassId: 'SGP-2026-103',
      qrToken: 'ERP-SGP-2026-103-AUTH',
      studentErpId: 'STU-2026-1003',
      studentName: 'Rohan Nair',
      department: 'Business Administration',
      year: '2nd Year MBA',
      reason: 'External bank documentation',
      gateId: 'GATE_MAIN_NORTH',
      gateName: 'Main North Gate',
      expectedReturnTime: `${today} 12:30`,
      actualExitTime: `${today} 09:30`,
      actualReturnTime: `${today} 12:12`,
      approvedBy: 'Capt. Vikram Rao',
      approvedAt: `${today} 09:15`,
      status: 'Returned',
    },
  ];

  for (const p of passes) {
    const { id, ...passFields } = p;
    batch.set(doc(db, 'student_gate_passes', id), {
      ...passFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 7. Faculty & Staff Movements
  const movements = [
    {
      id: 'MOV_001',
      employeeErpId: 'FAC-2019-2001',
      employeeName: 'Dr. Priya Ramanathan',
      staffRole: 'Faculty',
      department: 'Computer Science',
      direction: 'Entry',
      purpose: 'Morning lecture & department administration',
      gateId: 'GATE_MAIN_NORTH',
      gateName: 'Main North Gate',
      authorizedStatus: 'Authorized',
      timestampStr: `${today} 08:18`,
    },
    {
      id: 'MOV_002',
      employeeErpId: 'STF-2020-3001',
      employeeName: 'Sanjay Kulkarni',
      staffRole: 'Staff',
      department: 'Campus Facilities',
      direction: 'Exit',
      purpose: 'Municipal substation inspection',
      gateId: 'GATE_SERVICE_WEST',
      gateName: 'West Freight & Service Gate',
      authorizedStatus: 'Official Duty',
      timestampStr: `${today} 10:42`,
    },
  ];

  for (const m of movements) {
    const { id, ...movementFields } = m;
    batch.set(doc(db, 'staff_movements', id), {
      ...movementFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 8. Vehicles
  const vehicles = [
    {
      id: 'VEH_001',
      plateNumber: 'WG-01-FC-110',
      category: 'Faculty',
      driverName: 'Dr. Priya Ramanathan',
      driverPhone: '+1-555-0201',
      purpose: 'Faculty campus parking',
      linkedVisitorPassId: '',
      gateId: 'GATE_MAIN_NORTH',
      gateName: 'Main North Gate',
      entryTime: `${today} 08:16`,
      exitTime: '',
      status: 'Inside Campus',
    },
    {
      id: 'VEH_002',
      plateNumber: 'MC-88-DL-4920',
      category: 'Delivery',
      driverName: 'Carlos Mendez',
      driverPhone: '+1-555-0744',
      purpose: 'Server rack cooling equipment delivery',
      linkedVisitorPassId: '',
      gateId: 'GATE_SERVICE_WEST',
      gateName: 'West Freight & Service Gate',
      entryTime: `${today} 09:50`,
      exitTime: '',
      status: 'Inside Campus',
    },
    {
      id: 'VEH_003',
      plateNumber: 'WG-74-VS-319',
      category: 'Visitor',
      driverName: 'Anil Nair',
      driverPhone: '+1-555-0913',
      purpose: 'Parent visit drop-off',
      linkedVisitorPassId: 'VIS-2026-003',
      gateId: 'GATE_MAIN_NORTH',
      gateName: 'Main North Gate',
      entryTime: `${today} 10:04`,
      exitTime: `${today} 11:42`,
      status: 'Exited',
    },
  ];

  for (const veh of vehicles) {
    const { id, ...vehicleFields } = veh;
    batch.set(doc(db, 'vehicles', id), {
      ...vehicleFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 9. Vendors & Contractors
  const vendors = [
    {
      id: 'VND_001',
      vendorName: 'Apex HVAC Engineering Crew',
      organization: 'Apex Climate Systems',
      contactPhone: '+1-555-0650',
      workPurpose: 'Chiller plant quarterly maintenance in Science Block',
      department: 'Campus Facilities',
      validFrom: today,
      validTo: today,
      gateId: 'GATE_SERVICE_WEST',
      gateName: 'West Freight & Service Gate',
      entryTime: `${today} 08:45`,
      exitTime: '',
      accessStatus: 'Inside Campus',
    },
    {
      id: 'VND_002',
      vendorName: 'Metro Fiber Technicians',
      organization: 'MetroNet Telecom',
      contactPhone: '+1-555-0658',
      workPurpose: 'Backbone optical splice inspection',
      department: 'IT Infrastructure',
      validFrom: today,
      validTo: today,
      gateId: 'GATE_EAST_ENG',
      gateName: 'East Engineering Gate',
      entryTime: '',
      exitTime: '',
      accessStatus: 'Active Permit',
    },
  ];

  for (const vnd of vendors) {
    const { id, ...vendorFields } = vnd;
    batch.set(doc(db, 'vendors', id), {
      ...vendorFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 10. Material Register
  const materials = [
    {
      id: 'MAT_001',
      registerNo: 'MAT-IN-2026-041',
      direction: 'Inward',
      description: 'Precision Oscilloscope Units & Probe Kits',
      quantity: 12,
      unit: 'Boxes',
      sender: 'Tektronix Regional Logistics',
      receiver: 'Central Lab Stores',
      department: 'Mechanical Engineering',
      purpose: 'Undergraduate Instrumentation Lab upgrade',
      documentRef: 'PO-2026-8841.pdf',
      authorizedBy: 'Sanjay Kulkarni',
      gateId: 'GATE_SERVICE_WEST',
      timestampStr: `${today} 09:55`,
    },
    {
      id: 'MAT_002',
      registerNo: 'MAT-OUT-2026-019',
      direction: 'Outward',
      description: 'Decommissioned Network Switches for E-Waste Recycling',
      quantity: 18,
      unit: 'Units',
      sender: 'IT Infrastructure',
      receiver: 'GreenCycle Certified Recyclers',
      department: 'IT Infrastructure',
      purpose: 'Authorized asset disposal',
      documentRef: 'GATE-CHALLAN-119.pdf',
      authorizedBy: 'Capt. Vikram Rao',
      gateId: 'GATE_SERVICE_WEST',
      timestampStr: `${today} 11:10`,
    },
  ];

  for (const mat of materials) {
    const { id, ...materialFields } = mat;
    batch.set(doc(db, 'materials', id), {
      ...materialFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 11. Incidents
  const incidents = [
    {
      id: 'INC_2026_011',
      incidentCode: 'INC-2026-011',
      category: 'Tailgating',
      description: 'Unregistered two-wheeler attempted to follow a faculty vehicle through East Engineering Gate barrier lane.',
      occurredAt: `${today} 09:22`,
      location: 'East Engineering Gate — Lane 1',
      gateId: 'GATE_EAST_ENG',
      priority: 'High',
      evidenceName: 'Gate02_Cam03_0922.jpg',
      assignedTo: 'Capt. Vikram Rao',
      resolutionNotes: 'Driver stopped at inner bollard, ID verified, warning logged.',
      status: 'Under Review',
    },
  ];

  for (const inc of incidents) {
    const { id, ...incidentFields } = inc;
    batch.set(doc(db, 'incidents', id), {
      ...incidentFields,
      dataSource: 'sample_demo',
      createdByUid: uid,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 12. Emergency Alerts
  batch.set(doc(db, 'emergency_alerts', 'ALT_001'), {
    title: 'Scheduled Fire & Evacuation Drill — Science Wing',
    severity: 'Advisory',
    message: 'Routine perimeter muster verification scheduled at 16:30. All gates remain operational.',
    zone: 'East Engineering & Science Block',
    issuedBy: 'Campus Safety Directorate',
    active: true,
    dataSource: 'sample_demo',
    createdByUid: uid,
    createdAt: now,
    updatedAt: now,
  });

  // 13. Notifications
  batch.set(doc(db, 'notifications', 'NTF_001'), {
    title: 'Pending Visitor Approval: Robert Thornton',
    message: 'Mechanical Engineering host approval requested for Acme Lab Calibration Ltd.',
    targetRole: 'faculty_approver',
    department: 'Mechanical Engineering',
    read: false,
    category: 'Approval',
    createdByUid: uid,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'notifications', 'NTF_002'), {
    title: 'High Priority Incident: Tailgating at Gate G-02',
    message: 'Incident INC-2026-011 flagged for Security Administrator review.',
    targetRole: 'security_admin',
    department: '',
    read: false,
    category: 'Security',
    createdByUid: uid,
    createdAt: now,
    updatedAt: now,
  });

  // 14. Audit Log
  batch.set(doc(db, 'audit_logs', 'AUD_INIT_001'), {
    action: 'INITIALIZE_ERP_DEMO_DATA',
    entityType: 'erp_meta',
    entityId: 'seed_status',
    actorName,
    actorRole: 'super_admin',
    details: 'Loaded initial demonstration ERP directory and sample Main Gate operational dataset.',
    createdByUid: uid,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'erp_meta/seed_status');
  }
}
