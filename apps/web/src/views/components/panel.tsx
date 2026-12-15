import { ExclamationCircleOutlined, RightOutlined } from '@ant-design/icons';
import { Card, Typography } from 'antd';
import dayjs from 'dayjs';
import type { CSSProperties, ReactNode } from 'react';
import { BRAND } from '../brand';

/** Status: verde = concluída, amarelo = em andamento, vermelho = pendente (sempre com texto e ícone). */
export const STATUS_COLOR = { COMPLETED: '#16a34a', IN_PROGRESS: '#ca8a04', NOT_STARTED: '#dc2626' } as const;
export const STATUS_BG = { COMPLETED: 'var(--em-success-bg)', IN_PROGRESS: 'var(--em-warning-bg)', NOT_STARTED: 'var(--em-danger-bg)' } as const;

/** Cores dos estados (mesma lógica do modelo: concluídas / em andamento / não iniciadas / atraso). */
export const STATE_COLOR = {
  completed: '#16a34a',
  inProgress: '#eab308',
  notStarted: '#fca5a5',
  overdue: '#b91c1c',
  overdueBg: 'var(--em-danger-bg)',
  weekend: 'var(--em-border)',
} as const;

const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const weekdayShort = (date: string) => WEEKDAY_SHORT[dayjs(date).day()];
export const ddmm = (date: string) => dayjs(date).format('DD/MM');

/** Barra empilhada: concluídas, em andamento e o resto (não iniciadas). */
export function StackedBar({
  completed,
  inProgress,
  total,
  height = 8,
  style,
}: {
  completed: number;
  inProgress: number;
  total: number;
  height?: number;
  style?: CSSProperties;
}) {
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  return (
    <div
      role="img"
      aria-label={`${completed} concluídas, ${inProgress} em andamento, ${total - completed - inProgress} não iniciadas, de ${total}`}
      style={{
        display: 'flex',
        gap: 2,
        height,
        borderRadius: height,
        overflow: 'hidden',
        background: STATE_COLOR.notStarted,
        ...style,
      }}
    >
      {completed > 0 && <span style={{ width: `${pct(completed)}%`, background: STATE_COLOR.completed }} />}
      {inProgress > 0 && <span style={{ width: `${pct(inProgress)}%`, background: STATE_COLOR.inProgress }} />}
    </div>
  );
}

export function Legend({ items }: { items: { color: string; label: string; value?: number; outline?: boolean }[] }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', fontSize: 13 }}>
      {items.map((i) => (
        <span key={i.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span
            aria-hidden
            style={{
              width: 9,
              height: 9,
              borderRadius: 9,
              background: i.outline ? 'transparent' : i.color,
              border: `2px solid ${i.color}`,
            }}
          />
          <span style={{ color: 'var(--em-text-2)' }}>{i.label}</span>
          {i.value !== undefined && <strong>{i.value}</strong>}
        </span>
      ))}
    </div>
  );
}

/** Selo "⚠ 4 atrasadas" (ícone + texto, não só cor). */
export function OverduePill({ count, label }: { count: number; label?: string }) {
  if (!count) return null;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '1px 8px',
        borderRadius: 999,
        background: STATE_COLOR.overdue,
        color: '#fff',
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      <ExclamationCircleOutlined aria-hidden /> {label ?? `${count} ${count === 1 ? 'atrasada' : 'atrasadas'}`}
    </span>
  );
}

/** Cartão de indicador clicável ("Ver na tabela"). */
export function StatTile({
  title,
  value,
  hint,
  danger,
  icon,
  onClick,
  actionLabel = 'Ver na tabela',
}: {
  title: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  danger?: boolean;
  icon?: ReactNode;
  onClick?: () => void;
  actionLabel?: string;
}) {
  const fg = danger ? '#fff' : undefined;
  return (
    <Card
      hoverable={!!onClick}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => onClick && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick())}
      style={{ height: '100%', background: danger ? STATE_COLOR.overdue : undefined, borderColor: danger ? STATE_COLOR.overdue : undefined }}
      styles={{ body: { padding: '18px 20px', display: 'flex', flexDirection: 'column', height: '100%' } }}
    >
      <Typography.Text style={{ color: fg ?? 'var(--em-text-2)', fontWeight: 500 }}>
        {icon} {title}
      </Typography.Text>
      <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.25, color: fg ?? BRAND.ink, fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </div>
      {hint && <div style={{ fontSize: 13, color: fg ? 'rgba(255,255,255,0.9)' : 'var(--em-text-3)', flex: 1 }}>{hint}</div>}
      {onClick && (
        <span className="sr-only">
          {actionLabel} <RightOutlined />
        </span>
      )}
    </Card>
  );
}

/** Cabeçalho de seção dentro de um card ("Obrigações do mês", "Por colaboradora"...). */
export function SectionTitle({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
      <Typography.Title level={5} style={{ margin: 0 }}>
        {children}
      </Typography.Title>
      {extra}
    </div>
  );
}

/** Linha "Nome [atrasadas] ███░░ X de Y" (por colaboradora / por empresa). */
export function BreakdownRow({
  name,
  total,
  completed,
  inProgress,
  overdue,
  onClick,
}: {
  name: string;
  total: number;
  completed: number;
  inProgress: number;
  overdue: number;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="panel-row"
      aria-label={`Ver as entregas de ${name} na tabela`}
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(110px, 1fr) minmax(120px, 2fr) auto',
        alignItems: 'center',
        gap: 16,
        width: '100%',
        padding: '12px 4px',
        border: 0,
        borderTop: '1px solid var(--em-border)',
        background: 'transparent',
        textAlign: 'left',
        cursor: onClick ? 'pointer' : 'default',
        font: 'inherit',
      }}
    >
      <span>
        <span style={{ display: 'block', fontWeight: 500 }}>{name}</span>
        <OverduePill count={overdue} />
      </span>
      <StackedBar completed={completed} inProgress={inProgress} total={total} />
      <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        <strong>{completed}</strong> <span style={{ color: 'var(--em-text-3)' }}>de {total}</span>
      </span>
    </button>
  );
}
