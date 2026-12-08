export type UserRole =
  | 'super_admin'
  | 'security_admin'
  | 'security_guard'
  | 'faculty_approver'
  | 'management';

export type NavSectionId =
  | 'dashboard'
  | 'visitors'
  | 'approvals'
  | 'student-passes'
  | 'staff-movement'
  | 'vehicles'
  | 'vendors'
  | 'materials'
  | 'guards'
  | 'gates'
  | 'incidents'
  | 'emergency'
  | 'reports'
  | 'ai-assistant'
  | 'settings';

export type DataSourceTag = 'sample_demo' | 'live_erp' | 'sample_erp' | 'connected_erp';

export interface UserAccount {
  id: string;
  uid: string;
  displayName: string;
  role: UserRole;
  department: string;
  status: 'active' | 'suspended';
  assignedGateId: string;
  email?: string;
  phone?: string;
}

export interface ErpDirectoryRecord {
  id: string;
  erpId: string;
  recordType: 'student' | 'faculty' | 'staff' | 'department';
  fullName: string;
  department: string;
  yearOrTitle: string;
  contactPhone: string;
  email: string;
  vehiclePlate: string;
  status: 'Active' | 'On Leave' | 'Graduated' | 'Inactive';
  dataSource: 'sample_erp' | 'connected_erp';
}

export interface CampusGate {
  id: string;
  gateCode: string;
  name: string;
  locationZone: string;
  status: 'Open' | 'Restricted' | 'Closed' | 'Emergency Lockdown';
  laneCount: number;
  supervisorName: string;
  dataSource: 'sample_demo' | 'live_erp';
}

export interface SecurityGuard {
  id: string;
  guardCode: string;
  fullName: string;
  phone: string;
  assignedGateId: string;
  assignedGateName: string;
  shiftType: 'Day' | 'Night' | 'Rotational';
  dutyStatus: 'On Duty' | 'Off Duty' | 'On Break' | 'Absent';
  attendanceMarkedAt: string;
  handoverNotes: string;
  dataSource: 'sample_demo' | 'live_erp';
}

export type VisitorStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Checked In'
  | 'Checked Out'
  | 'Expired';

export type VisitorCategory =
  | 'Parent'
  | 'Guest Lecturer'
  | 'Official'
  | 'Alumni'
  | 'Delivery'
  | 'Vendor'
  | 'Interview'
  | 'Other';

export interface VisitorPass {
  id: string;
  passId: string;
  qrToken: string;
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
  checkInTime: string;
  checkOutTime: string;
  approvedBy: string;
  approvedAt: string;
  rejectionReason: string;
  status: VisitorStatus;
  dataSource: 'sample_demo' | 'live_erp';
}

export type GatePassStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Used'
  | 'Returned'
  | 'Expired';

export interface StudentGatePass {
  id: string;
  gatePassId: string;
  qrToken: string;
  studentErpId: string;
  studentName: string;
  department: string;
  year: string;
  reason: string;
  gateId: string;
  gateName: string;
  expectedReturnTime: string;
  actualExitTime: string;
  actualReturnTime: string;
  approvedBy: string;
  approvedAt: string;
  status: GatePassStatus;
  dataSource: 'sample_demo' | 'live_erp';
}

export interface StaffMovement {
  id: string;
  employeeErpId: string;
  employeeName: string;
  staffRole: 'Faculty' | 'Staff';
  department: string;
  direction: 'Entry' | 'Exit';
  purpose: string;
  gateId: string;
  gateName: string;
  authorizedStatus: 'Authorized' | 'Flagged' | 'Official Duty';
  timestampStr: string;
  dataSource: 'sample_demo' | 'live_erp';
}

export type VehicleCategory =
  | 'Student'
  | 'Faculty'
  | 'Staff'
  | 'Visitor'
  | 'Delivery'
  | 'Vendor'
  | 'Emergency';

export interface VehicleLog {
  id: string;
  plateNumber: string;
  category: VehicleCategory;
  driverName: string;
  driverPhone: string;
  purpose: string;
  linkedVisitorPassId: string;
  gateId: string;
  gateName: string;
  entryTime: string;
  exitTime: string;
  status: 'Inside Campus' | 'Exited';
  dataSource: 'sample_demo' | 'live_erp';
}

export interface VendorAccess {
  id: string;
  vendorName: string;
  organization: string;
  contactPhone: string;
  workPurpose: string;
  department: string;
  validFrom: string;
  validTo: string;
  gateId: string;
  gateName: string;
  entryTime: string;
  exitTime: string;
  accessStatus: 'Active Permit' | 'Inside Campus' | 'Checked Out' | 'Revoked' | 'Expired';
  dataSource: 'sample_demo' | 'live_erp';
}

export interface MaterialLog {
  id: string;
  registerNo: string;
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
  timestampStr: string;
  dataSource: 'sample_demo' | 'live_erp';
}

export type IncidentStatus = 'Reported' | 'Under Review' | 'Assigned' | 'Resolved' | 'Closed';

export interface SecurityIncident {
  id: string;
  incidentCode: string;
  category:
    | 'Unauthorized Entry'
    | 'Tailgating'
    | 'Vehicle Violation'
    | 'Disturbance'
    | 'Safety Hazard'
    | 'Lost Property'
    | 'Other';
  description: string;
  occurredAt: string;
  location: string;
  gateId: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  evidenceName: string;
  assignedTo: string;
  resolutionNotes: string;
  status: IncidentStatus;
  dataSource: 'sample_demo' | 'live_erp';
}

export interface EmergencyAlert {
  id: string;
  title: string;
  severity: 'Advisory' | 'Warning' | 'Emergency';
  message: string;
  zone: string;
  issuedBy: string;
  active: boolean;
  dataSource: 'sample_demo' | 'live_erp';
}

export interface SecurityNotification {
  id: string;
  title: string;
  message: string;
  targetRole: string;
  department: string;
  read: boolean;
  category: 'Approval' | 'Security' | 'Overdue' | 'Emergency';
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorName: string;
  actorRole: string;
  details: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  security_admin: 'Security Administrator',
  security_guard: 'Security Guard',
  faculty_approver: 'Faculty / Dept Approver',
  management: 'Management',
};

export const ROLE_ALLOWED_SECTIONS: Record<UserRole, NavSectionId[]> = {
  super_admin: [
    'dashboard',
    'visitors',
    'approvals',
    'student-passes',
    'staff-movement',
    'vehicles',
    'vendors',
    'materials',
    'guards',
    'gates',
    'incidents',
    'emergency',
    'reports',
    'ai-assistant',
    'settings',
  ],
  security_admin: [
    'dashboard',
    'visitors',
    'approvals',
    'student-passes',
    'staff-movement',
    'vehicles',
    'vendors',
    'materials',
    'guards',
    'gates',
    'incidents',
    'emergency',
    'reports',
    'ai-assistant',
    'settings',
  ],
  security_guard: [
    'dashboard',
    'visitors',
    'student-passes',
    'staff-movement',
    'vehicles',
    'vendors',
    'materials',
    'guards',
    'gates',
    'incidents',
    'emergency',
    'ai-assistant',
  ],
  faculty_approver: [
    'dashboard',
    'approvals',
    'student-passes',
    'visitors',
    'emergency',
    'ai-assistant',
  ],
  management: [
    'dashboard',
    'visitors',
    'student-passes',
    'staff-movement',
    'vehicles',
    'vendors',
    'materials',
    'guards',
    'gates',
    'incidents',
    'emergency',
    'reports',
    'ai-assistant',
  ],
};

export function canPerformWrite(role: UserRole, module: 'visitors' | 'approvals' | 'student_passes' | 'staff' | 'vehicles' | 'vendors' | 'materials' | 'guards' | 'gates' | 'incidents' | 'emergency' | 'settings'): boolean {
  if (role === 'super_admin') return true;
  if (role === 'management') return false;
  if (role === 'security_admin') return module !== 'settings';
  if (role === 'security_guard') {
    return ['visitors', 'student_passes', 'staff', 'vehicles', 'vendors', 'materials', 'incidents'].includes(module);
  }
  if (role === 'faculty_approver') {
    return ['approvals', 'student_passes'].includes(module);
  }
  return false;
}
