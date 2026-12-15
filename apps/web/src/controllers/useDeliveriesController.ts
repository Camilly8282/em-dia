import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DeliveriesApi, ObligationTypesApi } from '../models/api';
import type { Competence, Delivery, DeliveryScope, DeliveryUpdate } from '../models/types';
import { useAuthController } from './useAuthController';

/** Abas da lista. "Atrasadas" é condição calculada, não um status gravado. */
export type DeliveryTab = 'pending' | 'overdue' | 'completed' | 'all';
const TABS: DeliveryTab[] = ['pending', 'overdue', 'completed', 'all'];

export interface DeliveryGroup {
  key: string;
  /** Prazo do grupo (AAAA-MM-DD); nulo no grupo de atrasadas. */
  dueDate: string | null;
  /** Obrigação do grupo (prazo + obrigação, como no modelo); nula no grupo de atrasadas. */
  obligation: string | null;
  overdue: boolean;
  items: Delivery[];
}

function parseCompetence(v: string | null): Competence | null {
  const m = v?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const month = Number(m[2]);
  return month >= 1 && month <= 12 ? { year: Number(m[1]), month } : null;
}

/**
 * Controller do painel "Minhas entregas".
 * Os filtros ficam na URL (?competencia=2026-11&visao=equipe...) para sobreviver ao recarregar e poder ser compartilhados.
 */
export function useMyDeliveriesController() {
  const { user, can } = useAuthController();
  const [params, setParams] = useSearchParams();

  const competence = parseCompetence(params.get('competencia'));
  const scope: DeliveryScope = params.get('visao') === 'equipe' ? 'team' : 'mine';
  const unitId = params.get('filial') ?? undefined;
  const obligationTypeId = params.get('obrigacao') ?? undefined;
  const assigneeId = scope === 'team' ? (params.get('responsavel') ?? undefined) : undefined;
  const tabParam = params.get('aba') as DeliveryTab | null;
  const tab: DeliveryTab = tabParam && TABS.includes(tabParam) ? tabParam : 'pending';

  const set = (patch: Record<string, string | undefined>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        return next;
      },
      { replace: true },
    );

  const query = useQuery({
    queryKey: ['my-deliveries', { competence, scope, unitId, obligationTypeId, assigneeId }],
    queryFn: () =>
      DeliveriesApi.my({
        month: competence?.month,
        year: competence?.year,
        scope,
        unitId,
        obligationTypeId,
        assigneeId,
      }),
    placeholderData: keepPreviousData,
  });

  const obligationOptions = useQuery({
    queryKey: ['obligation-types', 'options'],
    queryFn: () => ObligationTypesApi.list({ active: true }),
    staleTime: 10 * 60 * 1000,
  });

  const data = query.data;
  const items = data?.items ?? [];

  const visible = useMemo(() => {
    switch (tab) {
      case 'pending':
        return items.filter((d) => d.status !== 'COMPLETED');
      case 'overdue':
        return items.filter((d) => d.overdue);
      case 'completed':
        return items.filter((d) => d.status === 'COMPLETED');
      default:
        return items;
    }
  }, [items, tab]);

  /** Atrasadas primeiro (nas abas com pendências); depois agrupadas por prazo + obrigação. */
  const groups = useMemo<DeliveryGroup[]>(() => {
    const out: DeliveryGroup[] = [];
    const late = tab === 'completed' ? [] : visible.filter((d) => d.overdue);
    if (late.length) out.push({ key: 'overdue', dueDate: null, obligation: null, overdue: true, items: late });
    const byKey = new Map<string, DeliveryGroup>();
    for (const d of visible) {
      if (late.includes(d)) continue;
      const key = `${d.dueDate}|${d.obligationType.name}`;
      const g = byKey.get(key) ?? { key, dueDate: d.dueDate, obligation: d.obligationType.name, overdue: false, items: [] };
      g.items.push(d);
      byKey.set(key, g);
    }
    out.push(...[...byKey.values()].sort((a, b) => a.key.localeCompare(b.key, 'pt-BR')));
    return out;
  }, [visible, tab]);

  /** Espelho visual da regra da API (quem decide de verdade é o backend). */
  const canEdit = (d: Delivery) =>
    can('deliveries.update') &&
    (d.assignee?.id === user?.id ||
      (!!d.createdById && d.createdById === user?.id) ||
      (can('deliveries.view_all') && !!user?.unitIds.includes(d.unit.id)));

  const shownCompetence = data?.competence ?? competence;
  const shiftCompetence = (delta: number) => {
    if (!shownCompetence) return;
    const idx = shownCompetence.year * 12 + (shownCompetence.month - 1) + delta;
    const next = { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
    setCompetence(next);
  };
  const setCompetence = (c: Competence) =>
    set({ competencia: `${c.year}-${String(c.month).padStart(2, '0')}` });

  return {
    query,
    data,
    competence: shownCompetence,
    scope,
    unitId,
    obligationTypeId,
    assigneeId,
    tab,
    groups,
    visibleCount: visible.length,
    obligationOptions: obligationOptions.data ?? [],
    hasFilters: !!(unitId || obligationTypeId || assigneeId),
    canEdit,
    setCompetence,
    shiftCompetence,
    setScope: (s: DeliveryScope) => set({ visao: s === 'team' ? 'equipe' : undefined, responsavel: undefined }),
    setUnit: (v?: string) => set({ filial: v }),
    setObligation: (v?: string) => set({ obrigacao: v }),
    setAssignee: (v?: string) => set({ responsavel: v }),
    setTab: (t: DeliveryTab) => set({ aba: t === 'pending' ? undefined : t }),
    clearFilters: () => set({ filial: undefined, obrigacao: undefined, responsavel: undefined }),
  };
}

/** Ações sobre uma entrega: atualização e histórico. */
export function useDeliveryActions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...b }: DeliveryUpdate & { id: string }) => DeliveriesApi.update(id, b),
    onSuccess: (_d, vars) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ['my-deliveries'] }),
        qc.invalidateQueries({ queryKey: ['panel'] }),
        qc.invalidateQueries({ queryKey: ['delivery-history', vars.id] }),
      ]),
  });
}

export function useDeliveryHistory(id: string | null) {
  return useQuery({
    queryKey: ['delivery-history', id],
    queryFn: () => DeliveriesApi.history(id!),
    enabled: !!id,
  });
}
