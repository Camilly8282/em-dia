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
  cnpj: string | null;
  active: boolean;
  /** Para agrupar os selects por cliente. */
  clientName: string | null;
  companyName: string | null;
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

export type TaxRegime = 'SIMPLES_NACIONAL' | 'LUCRO_PRESUMIDO' | 'LUCRO_REAL';
export type UnitKind = 'HEADQUARTERS' | 'BRANCH' | 'DISTRIBUTION_CENTER';

/** Estabelecimento (CNPJ completo) de uma empresa cliente. */
export interface TreeUnit {
  id: string;
  code: string;
  name: string;
  cnpj: string | null;
  kind: UnitKind;
  responsible: { id: string; name: string } | null;
  address: string | null;
  active: boolean;
  usersCount: number;
  deliveriesCount: number;
}

export interface TreeCompany {
  id: string;
  legalName: string;
  tradeName: string | null;
  /** Raiz do CNPJ (8 posições); nula = "CNPJ a cadastrar". */
  cnpjRoot: string | null;
  taxRegime: TaxRegime;
  active: boolean;
  units: TreeUnit[];
}

/** Cliente do escritório com empresas e estabelecimentos (tela Clientes e CNPJs). */
export interface ClientTree {
  id: string;
  name: string;
  notes: string | null;
  active: boolean;
  companies: TreeCompany[];
  unitsCount: number;
}

export interface ClientInput {
  name: string;
  notes?: string | null;
}

export interface CompanyInput {
  clientId: string;
  legalName: string;
  tradeName?: string | null;
  cnpjRoot?: string | null;
  taxRegime: TaxRegime;
}

export interface UnitInput {
  companyId: string;
  code: string;
  name: string;
  cnpj?: string | null;
  kind: UnitKind;
  responsibleId?: string | null;
  address?: string | null;
}

export interface ResponsibleOption {
  id: string;
  name: string;
  role: string;
}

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

export type DeliveryStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export interface Competence {
  month: number;
  year: number;
}

export interface Delivery {
  id: string;
  unit: { id: string; code: string; name: string };
  obligationType: { id: string; name: string };
  assignee: { id: string; name: string } | null;
  competence: Competence;
  /** AAAA-MM-DD */
  dueDate: string;
  forecastDate: string | null;
  status: DeliveryStatus;
  /** Calculado pela API (fuso America/Manaus). */
  overdue: boolean;
  /** Dias até o prazo; negativo = dias de atraso; nulo quando concluída. */
  daysToDue: number | null;
  completedAt: string | null;
  notes: string | null;
  updatedAt: string;
}

export interface DeliverySummary {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
}

export type DeliveryScope = 'mine' | 'team';

export interface MyDeliveries {
  /** Hoje em America/Manaus (AAAA-MM-DD). */
  today: string;
  competence: Competence;
  scope: DeliveryScope;
  canSeeTeam: boolean;
  summary: DeliverySummary;
  items: Delivery[];
  units: { id: string; code: string; name: string }[];
  assignees: { id: string; name: string }[];
}

export interface DeliveryUpdate {
  status?: DeliveryStatus;
  forecastDate?: string | null;
  notes?: string | null;
}

export interface DeliveryHistoryEntry {
  id: string;
  field: string;
  from: string | null;
  to: string | null;
  changedBy: { id: string; name: string };
  createdAt: string;
}
