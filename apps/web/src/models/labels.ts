import dayjs from 'dayjs';
import type { Recurrence } from './types';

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
  units: 'Filiais',
  obligations: 'Obrigações',
  deliveries: 'Entregas',
  reports: 'Relatórios',
  settings: 'Configurações',
  audit: 'Auditoria',
};

export const ACTION_LABEL: Record<string, string> = {
  CREATE: 'Criação',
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
  UNIT: 'Filial',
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
