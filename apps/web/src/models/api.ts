import { http, json, qs } from './http';
import type {
  AdminSummary,
  AuditLog,
  ClientInput,
  ClientTree,
  DailyNotice,
  CompanyInput,
  Delivery,
  DeliveryHistoryEntry,
  DeliveryUpdate,
  GenerateResult,
  Me,
  MyDeliveries,
  NewDeliveryInput,
  ObligationType,
  ObligationTypeInput,
  Page,
  PanelCalendar,
  PanelDelivery,
  PanelList,
  PanelOptions,
  PanelSummary,
  Permission,
  DeliveryStatus,
  ResponsibleOption,
  Role,
  UnitInput,
  UnitOption,
  User,
  UserInput,
  NewDeliveryBatchInput,
  BatchResult,
} from './types';

export type ReportSituation = 'COMPLETED_ON_TIME' | 'COMPLETED_LATE' | 'OVERDUE' | 'PENDING';

export interface ReportRow {
  id: string;
  client: string | null;
  company: string | null;
  unit: { id: string; code: string; name: string; cnpj: string | null };
  obligation: { id: string; name: string };
  competence: string;
  dueDate: string;
  forecastDate: string | null;
  completedOn: string | null;
  status: DeliveryStatus;
  situation: ReportSituation;
  daysLate: number;
  assignee: { id: string; name: string } | null;
  notes: string | null;
}

interface ReportCounts {
  total: number;
  completed: number;
  completedOnTime: number;
  completedLate: number;
  pending: number;
  overdue: number;
  onTimeRate: number | null;
}

export interface DeliveryReport {
  today: string;
  from: string;
  to: string;
  scope: 'team' | 'mine';
  truncated: boolean;
  summary: ReportCounts;
  byAssignee: (ReportCounts & { name: string })[];
  items: ReportRow[];
}

export const ReportsApi = {
  deliveries: (from: string, to: string) => http<DeliveryReport>(`/reports/deliveries${qs({ from, to })}`),
};

/** Resultado do alerta diário por e-mail (prévia ou envio). */
export interface AlertRun {
  today: string;
  configured: boolean;
  status: 'preview' | 'not_configured' | 'already_sent' | 'sent';
  sent: number;
  failed: string[];
  recipients: {
    name: string;
    email: string;
    audience: 'assignee' | 'coordination';
    overdue: number;
    today: number;
    soon: number;
    total: number;
  }[];
}

export const AlertsApi = {
  preview: () => http<AlertRun>('/admin/alerts/preview'),
  send: () => http<AlertRun>('/admin/alerts/send', json('POST')),
};

type Q = Record<string, string | number | boolean | undefined | null>;

export const AuthApi = {
  me: () => http<Me>('/auth/me'),
  login: (email: string, password: string) => http<Me>('/auth/login', json('POST', { email, password })),
  logout: () => http<void>('/auth/logout', json('POST')),
  changePassword: (currentPassword: string, newPassword: string) =>
    http<Me>('/auth/change-password', json('POST', { currentPassword, newPassword })),
  forgotPassword: (email: string) => http<{ configured: boolean }>('/auth/forgot-password', json('POST', { email })),
  resetPassword: (token: string, newPassword: string) =>
    http<{ ok: boolean }>('/auth/reset-password', json('POST', { token, newPassword })),
};

export const UsersApi = {
  list: (q: Q) => http<Page<User>>(`/admin/users${qs(q)}`),
  create: (b: UserInput) => http<{ user: User; temporaryPassword: string }>('/admin/users', json('POST', b)),
  update: (id: string, b: UserInput) => http<User>(`/admin/users/${id}`, json('PATCH', b)),
  setStatus: (id: string, active: boolean) => http<User>(`/admin/users/${id}/status`, json('PATCH', { active })),
  resetPassword: (id: string) =>
    http<{ temporaryPassword: string }>(`/admin/users/${id}/reset-password`, json('POST')),
};

export const UnitsApi = {
  options: () => http<UnitOption[]>('/admin/units/options'),
  responsibleOptions: () => http<ResponsibleOption[]>('/admin/units/responsible-options'),
  create: (b: UnitInput) => http<unknown>('/admin/units', json('POST', b)),
  update: (id: string, b: UnitInput) => http<unknown>(`/admin/units/${id}`, json('PATCH', b)),
  setStatus: (id: string, active: boolean) => http<unknown>(`/admin/units/${id}/status`, json('PATCH', { active })),
};

export const ClientsApi = {
  tree: (q: Q) => http<ClientTree[]>(`/admin/clients/tree${qs(q)}`),
  create: (b: ClientInput) => http<unknown>('/admin/clients', json('POST', b)),
  update: (id: string, b: ClientInput) => http<unknown>(`/admin/clients/${id}`, json('PATCH', b)),
  setStatus: (id: string, active: boolean) => http<unknown>(`/admin/clients/${id}/status`, json('PATCH', { active })),
  createCompany: (b: CompanyInput) => http<unknown>('/admin/companies', json('POST', b)),
  updateCompany: (id: string, b: CompanyInput) => http<unknown>(`/admin/companies/${id}`, json('PATCH', b)),
  setCompanyStatus: (id: string, active: boolean) =>
    http<unknown>(`/admin/companies/${id}/status`, json('PATCH', { active })),
};

export const RolesApi = {
  list: () => http<Role[]>('/admin/roles'),
  permissions: () => http<Permission[]>('/admin/permissions'),
  create: (b: { name: string; description?: string | null }) => http<Role>('/admin/roles', json('POST', b)),
  update: (id: string, b: { name: string; description?: string | null }) =>
    http<Role>(`/admin/roles/${id}`, json('PATCH', b)),
  setPermissions: (id: string, permissions: string[]) =>
    http<Role>(`/admin/roles/${id}/permissions`, json('PUT', { permissions })),
};

export const ObligationTypesApi = {
  list: (q: Q) => http<ObligationType[]>(`/obligation-types${qs(q)}`),
  create: (b: ObligationTypeInput) => http<ObligationType>('/obligation-types', json('POST', b)),
  update: (id: string, b: ObligationTypeInput) => http<ObligationType>(`/obligation-types/${id}`, json('PATCH', b)),
  setStatus: (id: string, active: boolean) =>
    http<ObligationType>(`/obligation-types/${id}/status`, json('PATCH', { active })),
};

export const AuditApi = {
  list: (q: Q) => http<Page<AuditLog>>(`/admin/audit-logs${qs(q)}`),
  summary: () => http<AdminSummary>('/admin/summary'),
};

export const DeliveriesApi = {
  my: (q: Q) => http<MyDeliveries>(`/dashboard/my-deliveries${qs(q)}`),
  /** Atividade lançada pela própria colaboradora (fica como responsável). */
  createOwn: (b: { unitId: string; obligationTypeId: string; month: number; year: number; dueDate: string | null; notes: string | null }) =>
    http<{ id: string }>('/my-deliveries', json('POST', b)),
  update: (id: string, b: DeliveryUpdate) => http<Delivery>(`/deliveries/${id}`, json('PATCH', b)),
  history: (id: string) => http<DeliveryHistoryEntry[]>(`/deliveries/${id}/history`),
};

/** Painel da coordenação (rotas do plano: /dashboard/* e /deliveries). */
export const PanelApi = {
  summary: (q: Q) => http<PanelSummary>(`/dashboard/summary${qs(q)}`),
  calendar: (q: Q) => http<PanelCalendar>(`/dashboard/calendar${qs(q)}`),
  notice: () => http<DailyNotice>('/dashboard/notice'),
  list: (q: Q) => http<PanelList>(`/deliveries${qs(q)}`),
  options: () => http<PanelOptions>('/deliveries/options'),
  create: (b: NewDeliveryInput) => http<PanelDelivery>('/deliveries', json('POST', b)),
  createBatch: (b: NewDeliveryBatchInput) => http<BatchResult>('/deliveries/batch', json('POST', b)),
  generate: (b: { month: number; year: number; dryRun: boolean }) =>
    http<GenerateResult>('/deliveries/generate', json('POST', b)),
  bulk: (b: { ids: string[]; assigneeId?: string | null; status?: DeliveryStatus }) =>
    http<{ selected: number; changed: number }>('/deliveries/bulk-update', json('POST', b)),
};
