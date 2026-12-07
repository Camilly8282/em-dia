import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuditApi, ObligationTypesApi, RolesApi, UnitsApi, UsersApi } from '../models/api';
import type { ObligationTypeInput, UnitInput, UserInput } from '../models/types';

/** Controllers da área administrativa: entregam dados e ações prontos para as Views. */

type Filters = Record<string, string | number | boolean | undefined>;

function useInvalidate(...keys: string[]) {
  const qc = useQueryClient();
  return () => Promise.all([...keys, 'admin-summary', 'audit'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

export function useAdminSummary() {
  return useQuery({ queryKey: ['admin-summary'], queryFn: AuditApi.summary });
}

export function useUsersController(filters: Filters) {
  const invalidate = useInvalidate('users', 'units', 'roles');
  return {
    list: useQuery({ queryKey: ['users', filters], queryFn: () => UsersApi.list(filters), placeholderData: keepPreviousData }),
    create: useMutation({ mutationFn: (b: UserInput) => UsersApi.create(b), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, ...b }: UserInput & { id: string }) => UsersApi.update(id, b), onSuccess: invalidate }),
    setStatus: useMutation({
      mutationFn: ({ id, active }: { id: string; active: boolean }) => UsersApi.setStatus(id, active),
      onSuccess: invalidate,
    }),
    resetPassword: useMutation({ mutationFn: (id: string) => UsersApi.resetPassword(id), onSuccess: invalidate }),
  };
}

export function useUnitOptions(enabled = true) {
  return useQuery({ queryKey: ['units', 'options'], queryFn: UnitsApi.options, enabled });
}

export function useUnitsController(filters: Filters) {
  const invalidate = useInvalidate('units', 'users');
  return {
    list: useQuery({ queryKey: ['units', filters], queryFn: () => UnitsApi.list(filters), placeholderData: keepPreviousData }),
    create: useMutation({ mutationFn: (b: UnitInput) => UnitsApi.create(b), onSuccess: invalidate }),
    update: useMutation({ mutationFn: ({ id, ...b }: UnitInput & { id: string }) => UnitsApi.update(id, b), onSuccess: invalidate }),
    setStatus: useMutation({
      mutationFn: ({ id, active }: { id: string; active: boolean }) => UnitsApi.setStatus(id, active),
      onSuccess: invalidate,
    }),
  };
}

export function useRolesController(withCatalog = false) {
  const invalidate = useInvalidate('roles', 'users');
  return {
    list: useQuery({ queryKey: ['roles'], queryFn: RolesApi.list }),
    catalog: useQuery({ queryKey: ['permissions'], queryFn: RolesApi.permissions, enabled: withCatalog }),
    create: useMutation({ mutationFn: RolesApi.create, onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, ...b }: { id: string; name: string; description?: string | null }) => RolesApi.update(id, b),
      onSuccess: invalidate,
    }),
    setPermissions: useMutation({
      mutationFn: ({ id, permissions }: { id: string; permissions: string[] }) => RolesApi.setPermissions(id, permissions),
      onSuccess: invalidate,
    }),
  };
}

export function useObligationTypesController(filters: Filters) {
  const invalidate = useInvalidate('obligation-types');
  return {
    list: useQuery({
      queryKey: ['obligation-types', filters],
      queryFn: () => ObligationTypesApi.list(filters),
      placeholderData: keepPreviousData,
    }),
    create: useMutation({ mutationFn: (b: ObligationTypeInput) => ObligationTypesApi.create(b), onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, ...b }: ObligationTypeInput & { id: string }) => ObligationTypesApi.update(id, b),
      onSuccess: invalidate,
    }),
    setStatus: useMutation({
      mutationFn: ({ id, active }: { id: string; active: boolean }) => ObligationTypesApi.setStatus(id, active),
      onSuccess: invalidate,
    }),
  };
}

export function useAuditController(filters: Filters) {
  return useQuery({
    queryKey: ['audit', filters],
    queryFn: () => AuditApi.list(filters),
    placeholderData: keepPreviousData,
  });
}

/** Lista de usuários para o filtro da auditoria (só quem pode ver usuários). */
export function useUserOptions(enabled: boolean) {
  return useQuery({
    queryKey: ['users', 'options'],
    queryFn: () => UsersApi.list({ pageSize: 100 }),
    enabled,
    select: (p) => p.items.map((u) => ({ value: u.id, label: u.name })),
  });
}
