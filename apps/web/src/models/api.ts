import { http, json, qs } from './http';
import type {
  AdminSummary,
  AuditLog,
  Delivery,
  DeliveryHistoryEntry,
  DeliveryUpdate,
  Me,
  MyDeliveries,
  ObligationType,
  ObligationTypeInput,
  Page,
  Permission,
  Role,
  Unit,
  UnitInput,
  UnitOption,
  User,
  UserInput,
} from './types';

type Q = Record<string, string | number | boolean | undefined | null>;

export const AuthApi = {
  me: () => http<Me>('/auth/me'),
  login: (email: string, password: string) => http<Me>('/auth/login', json('POST', { email, password })),
  logout: () => http<void>('/auth/logout', json('POST')),
  changePassword: (currentPassword: string, newPassword: string) =>
    http<Me>('/auth/change-password', json('POST', { currentPassword, newPassword })),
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
  list: (q: Q) => http<Page<Unit>>(`/admin/units${qs(q)}`),
  options: () => http<UnitOption[]>('/admin/units/options'),
  create: (b: UnitInput) => http<Unit>('/admin/units', json('POST', b)),
  update: (id: string, b: UnitInput) => http<Unit>(`/admin/units/${id}`, json('PATCH', b)),
  setStatus: (id: string, active: boolean) => http<Unit>(`/admin/units/${id}/status`, json('PATCH', { active })),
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
  update: (id: string, b: DeliveryUpdate) => http<Delivery>(`/deliveries/${id}`, json('PATCH', b)),
  history: (id: string) => http<DeliveryHistoryEntry[]>(`/deliveries/${id}/history`),
};
