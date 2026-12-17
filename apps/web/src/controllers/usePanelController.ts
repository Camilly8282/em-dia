import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { PanelApi } from '../models/api';
import type { Competence, DeliveryStatus, ListStatus, NewDeliveryInput, NewDeliveryBatchInput } from '../models/types';

export interface PanelFilters {
  clientId?: string;
  obligationTypeId?: string;
  assigneeId?: string;
  status?: ListStatus;
  search?: string;
}

const STATUSES: ListStatus[] = ['OVERDUE', 'DUE_SOON', 'NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];
const PARAM: Record<keyof PanelFilters, string> = {
  clientId: 'cliente',
  obligationTypeId: 'obrigacao',
  assigneeId: 'responsavel',
  status: 'status',
  search: 'busca',
};

function parseMonth(v: string | null): Competence | null {
  const m = v?.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const month = Number(m[2]);
  return month >= 1 && month <= 12 ? { year: Number(m[1]), month } : null;
}

/**
 * Painel da coordenação: mês de VENCIMENTO (padrão: o mês atual) e filtros da tabela na URL
 * (?mes=2026-12&status=OVERDUE...), para recarregar e compartilhar o link.
 */
export function usePanelController() {
  const [params, setParams] = useSearchParams();
  const period = parseMonth(params.get('mes'));
  const page = Math.max(1, Number(params.get('pagina')) || 1);
  const statusParam = params.get(PARAM.status) as ListStatus | null;
  const filters: PanelFilters = {
    clientId: params.get(PARAM.clientId) ?? undefined,
    obligationTypeId: params.get(PARAM.obligationTypeId) ?? undefined,
    assigneeId: params.get(PARAM.assigneeId) ?? undefined,
    status: statusParam && STATUSES.includes(statusParam) ? statusParam : undefined,
    search: params.get(PARAM.search) ?? undefined,
  };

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

  const q = { month: period?.month, year: period?.year };
  const summary = useQuery({ queryKey: ['panel', 'summary', q], queryFn: () => PanelApi.summary(q), placeholderData: keepPreviousData });
  const calendar = useQuery({ queryKey: ['panel', 'calendar', q], queryFn: () => PanelApi.calendar(q), placeholderData: keepPreviousData });
  const listQ = { ...q, ...filters, page, pageSize: 50 };
  const list = useQuery({ queryKey: ['panel', 'list', listQ], queryFn: () => PanelApi.list(listQ), placeholderData: keepPreviousData });
  const options = useQuery({ queryKey: ['panel', 'options'], queryFn: PanelApi.options, staleTime: 60_000 });

  const qc = useQueryClient();
  const invalidate = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['panel'] }),
      qc.invalidateQueries({ queryKey: ['my-deliveries'] }),
    ]);

  const current = summary.data?.period ?? period;

  return {
    period: current,
    today: summary.data?.today,
    summary,
    calendar,
    list,
    options,
    filters,
    page,
    hasFilters: Object.values(filters).some(Boolean),
    setPeriod: (c: Competence) => set({ mes: `${c.year}-${String(c.month).padStart(2, '0')}`, pagina: undefined }),
    shiftPeriod: (delta: number) => {
      if (!current) return;
      const d = new Date(Date.UTC(current.year, current.month - 1 + delta, 1));
      set({ mes: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`, pagina: undefined });
    },
    setFilter: (k: keyof PanelFilters, v: string | undefined) => set({ [PARAM[k]]: v, pagina: undefined }),
    /** Atalhos dos cartões e listas: troca o filtro todo de uma vez. */
    focus: (f: PanelFilters) =>
      set({
        ...Object.fromEntries(Object.values(PARAM).map((p) => [p, undefined])),
        ...Object.fromEntries(Object.entries(f).map(([k, v]) => [PARAM[k as keyof PanelFilters], v])),
        pagina: undefined,
      }),
    clearFilters: () => set({ ...Object.fromEntries(Object.values(PARAM).map((p) => [p, undefined])), pagina: undefined }),
    setPage: (p: number) => set({ pagina: p > 1 ? String(p) : undefined }),
    bulk: useMutation({
      mutationFn: (b: { ids: string[]; assigneeId?: string | null; status?: DeliveryStatus }) => PanelApi.bulk(b),
      onSuccess: invalidate,
    }),
    create: useMutation({ mutationFn: (b: NewDeliveryInput) => PanelApi.create(b), onSuccess: invalidate }),
    createBatch: useMutation({ mutationFn: (b: NewDeliveryBatchInput) => PanelApi.createBatch(b), onSuccess: invalidate }),
    generate: useMutation({
      mutationFn: (b: { month: number; year: number; dryRun: boolean }) => PanelApi.generate(b),
      onSuccess: (r) => (r.created ? invalidate() : undefined),
    }),
    refresh: invalidate,
  };
}
