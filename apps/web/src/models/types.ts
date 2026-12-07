export interface Me {
  id: string;
  name: string;
  email: string;
  role: { id: string; name: string };
  permissions: string[];
  unitIds: string[];
  /** true enquanto estiver com senha temporária: o sistema exige a troca antes de liberar o resto. */
  mustChangePassword: boolean;
}

export interface Page<T> {
  total: number;
  page: number;
  pageSize: number;
  items: T[];
}

export interface UnitOption {
  id: string;
  code: string;
  name: string;
  active: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  active: boolean;
  /** Ainda com a senha temporária gerada pelo administrador. */
  pendingPasswordChange: boolean;
  role: { id: string; name: string };
  units: UnitOption[];
  createdAt: string;
  updatedAt: string;
}

export interface UserInput {
  name: string;
  email: string;
  roleId: string;
  unitIds: string[];
}

export interface Unit {
  id: string;
  code: string;
  name: string;
  companyName: string | null;
  groupName: string | null;
  address: string | null;
  active: boolean;
  usersCount: number;
  deliveriesCount: number;
  updatedAt: string;
}

export type UnitInput = Pick<Unit, 'code' | 'name' | 'companyName' | 'groupName' | 'address'>;

export interface Role {
  id: string;
  name: string;
  description: string | null;
  system: boolean;
  permissions: string[];
  usersCount: number;
  updatedAt: string;
}

export interface Permission {
  key: string;
  module: string;
  description: string | null;
}

export type Recurrence = 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';

export interface ObligationType {
  id: string;
  name: string;
  description: string | null;
  dueDay: number | null;
  dueMonthOffset: number;
  recurrence: Recurrence;
  active: boolean;
  deliveriesCount: number;
  updatedAt: string;
}

export type ObligationTypeInput = Pick<ObligationType, 'name' | 'description' | 'dueDay' | 'dueMonthOffset' | 'recurrence'>;

export interface AuditLog {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  details: unknown;
  ipAddress: string | null;
  user: { id: string; name: string; email: string } | null;
  createdAt: string;
}

export interface AdminSummary {
  users: { active: number; inactive: number; withoutUnits: number };
  units: { active: number; inactive: number };
  roles: number;
  obligationTypes: number;
  access: { logins7d: number; failed7d: number } | null;
  recentActivity: AuditLog[];
}
