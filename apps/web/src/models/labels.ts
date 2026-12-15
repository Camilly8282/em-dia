import dayjs from 'dayjs';
import type { DeliveryStatus, Recurrence, TaxRegime, UnitKind } from './types';

/** Textos em PT-BR para códigos vindos da API. */
export const ROLE_LABEL: Record<string, string> = {
  ADMIN: 'Administrador',
  COORDINATOR: 'Coordenador',
  ASSISTANT: 'Auxiliar',
};
export const roleLabel = (name: string) => ROLE_LABEL[name] ?? name;

export const MODULE_LABEL: Record<string, string> = {
  users: 'Usuários',
  roles: 'Perfis e permissões',
  units: 'Clientes e CNPJs',
  obligations: 'Obrigações',
  deliveries: 'Entregas',
  reports: 'Relatórios',
  settings: 'Configurações',
  audit: 'Auditoria',
};

export const ACTION_LABEL: Record<string, string> = {
  CREATE: 'Criação',
  ALERT_EMAIL: 'Alerta por e-mail',
  PASSWORD_RESET_REQUEST: 'Pedido de nova senha',
  UPDATE: 'Edição',
  ACTIVATE: 'Ativação',
  DEACTIVATE: 'Desativação',
  LOGIN: 'Login',
  LOGIN_FAILED: 'Login recusado',
  LOGOUT: 'Saída',
  PASSWORD_RESET: 'Redefinição de acesso',
  PASSWORD_CHANGE: 'Troca de senha',
  PERMISSION_CHANGE: 'Alteração de permissão',
  UNITS_CHANGE: 'Alteração de filiais',
};

export const RESOURCE_LABEL: Record<string, string> = {
  USER: 'Usuário',
  ALERT: 'Alertas',
  CLIENT: 'Cliente',
  COMPANY: 'Empresa',
  UNIT: 'Estabelecimento',
  ROLE: 'Perfil',
  OBLIGATION_TYPE: 'Tipo de obrigação',
  DELIVERY: 'Entrega',
  AUTH: 'Acesso',
};

export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  MONTHLY: 'Mensal',
  QUARTERLY: 'Trimestral',
  ANNUAL: 'Anual',
};

/** Descreve a regra de prazo, ex.: "Dia 10 do mês seguinte". */
export function dueRuleLabel(dueDay: number | null, offset: number) {
  if (!dueDay) return 'Prazo manual';
  const when = offset === 0 ? 'do próprio mês' : offset === 1 ? 'do mês seguinte' : `de ${offset} meses depois`;
  return `Dia ${dueDay} ${when}`;
}

export const fmtDateTime = (iso: string) => dayjs(iso).format('DD/MM/YYYY HH:mm');
export const fmtDate = (iso: string) => dayjs(iso).format('DD/MM/YYYY');

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  NOT_STARTED: 'Pendente',
  IN_PROGRESS: 'Em andamento',
  COMPLETED: 'Concluída',
};

export const HISTORY_FIELD_LABEL: Record<string, string> = {
  status: 'Status',
  forecastDate: 'Previsão',
  notes: 'Observação',
  assignee: 'Responsável',
  created: 'Entrega criada',
};

/** AAAA-MM-DD (data sem hora) → DD/MM/AAAA, sem conversão de fuso. */
export const fmtDateKey = (key: string) => {
  const [y, m, d] = key.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

/** Valor do histórico em texto legível. */
export function historyValue(field: string, v: string | null) {
  if (v === null || v === '') return field === 'assignee' ? 'sem responsável' : '—';
  if (field === 'created') return STATUS_LABEL[v as DeliveryStatus] ?? v;
  if (field === 'status') return STATUS_LABEL[v as DeliveryStatus] ?? v;
  if (field === 'forecastDate') return fmtDateKey(v);
  return v;
}

export const competenceLabel = (c: { month: number; year: number }) => `${String(c.month).padStart(2, '0')}/${c.year}`;

/** Texto do prazo relativo a hoje (não depende só da cor). */
export function dueText(daysToDue: number | null) {
  if (daysToDue === null) return null;
  if (daysToDue < -1) return `Atrasada há ${-daysToDue} dias`;
  if (daysToDue === -1) return 'Atrasada há 1 dia';
  if (daysToDue === 0) return 'Vence hoje';
  if (daysToDue === 1) return 'Vence amanhã';
  return `Vence em ${daysToDue} dias`;
}

export const TAX_REGIME_LABEL: Record<TaxRegime, string> = {
  SIMPLES_NACIONAL: 'Simples Nacional',
  LUCRO_PRESUMIDO: 'Lucro Presumido',
  LUCRO_REAL: 'Lucro Real',
};

export const UNIT_KIND_LABEL: Record<UnitKind, string> = {
  HEADQUARTERS: 'Matriz',
  BRANCH: 'Filial',
  DISTRIBUTION_CENTER: 'CD',
};
