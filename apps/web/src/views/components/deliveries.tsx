import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  LeftOutlined,
  MinusCircleOutlined,
  RightOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { Button, Card, DatePicker, Flex, Popconfirm, Space, Tag, Typography, theme } from 'antd';
import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import { competenceLabel, dueText, fmtDateKey, STATUS_LABEL } from '../../models/labels';
import type { Competence, Delivery, DeliveryStatus, DeliverySummary } from '../../models/types';
import { STATE_COLOR, STATUS_BG, STATUS_COLOR } from './panel';

const STATUS_ICON: Record<DeliveryStatus, ReactNode> = {
  NOT_STARTED: <MinusCircleOutlined />,
  IN_PROGRESS: <SyncOutlined />,
  COMPLETED: <CheckCircleOutlined />,
};

/** Pílula de status: verde concluída, amarela em andamento, vermelha pendente (com ícone e texto, não só cor). */
export function StatusPill({ status }: { status: DeliveryStatus }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '1px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        color: STATUS_COLOR[status],
        background: STATUS_BG[status],
        border: `1px solid ${STATUS_COLOR[status]}33`,
      }}
    >
      {STATUS_ICON[status]} {STATUS_LABEL[status]}
    </span>
  );
}

/** Status com ícone + texto. "Atrasada" é condição calculada, exibida à parte. */
export function StatusBadge({ status, overdue }: { status: DeliveryStatus; overdue?: boolean }) {
  return (
    <Space size={4} wrap>
      <StatusPill status={status} />
      {overdue && (
        <Tag color={STATE_COLOR.overdue} icon={<ExclamationCircleOutlined />} style={{ marginInlineEnd: 0 }}>
          Atrasada
        </Tag>
      )}
    </Space>
  );
}

/** Prazo relativo a hoje: vermelho se atrasada, laranja se vence em até 2 dias. */
export function DueHint({ delivery }: { delivery: Delivery }) {
  const { token } = theme.useToken();
  const text = dueText(delivery.daysToDue);
  if (!text) return null;
  const color = delivery.overdue
    ? token.colorError
    : delivery.daysToDue! <= 2
      ? token.colorWarningText
      : token.colorTextSecondary;
  const icon = delivery.overdue ? <ExclamationCircleOutlined /> : <ClockCircleOutlined />;
  return (
    <Typography.Text style={{ color, fontSize: 13, whiteSpace: 'nowrap' }}>
      {icon} {text}
    </Typography.Text>
  );
}

type SummaryKey = 'all' | 'completed' | 'pending' | 'overdue';

/** Indicadores do topo. Clicáveis: selecionam a aba correspondente. */
export function SummaryCards({
  summary,
  active,
  onSelect,
}: {
  summary: DeliverySummary;
  active: SummaryKey;
  onSelect: (k: SummaryKey) => void;
}) {
  const { token } = theme.useToken();
  const cards: { key: SummaryKey; label: string; value: number; color?: string; icon: ReactNode }[] = [
    { key: 'all', label: 'Total', value: summary.total, icon: <ClockCircleOutlined /> },
    { key: 'pending', label: 'Pendentes', value: summary.pending, color: token.colorPrimary, icon: <SyncOutlined /> },
    { key: 'overdue', label: 'Atrasadas', value: summary.overdue, color: token.colorError, icon: <ExclamationCircleOutlined /> },
    { key: 'completed', label: 'Concluídas', value: summary.completed, color: token.colorSuccess, icon: <CheckCircleOutlined /> },
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
      {cards.map((c) => {
        const selected = active === c.key;
        return (
          <Card
            key={c.key}
            size="small"
            hoverable
            role="button"
            tabIndex={0}
            aria-pressed={selected}
            onClick={() => onSelect(c.key)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(c.key))}
            style={{
              borderColor: selected ? (c.color ?? token.colorText) : undefined,
              boxShadow: selected ? `inset 0 -3px 0 ${c.color ?? token.colorText}` : undefined,
            }}
          >
            <Typography.Text type="secondary">
              <span style={{ color: c.color }}>{c.icon}</span> {c.label}
            </Typography.Text>
            <div style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.3, color: c.value && c.key === 'overdue' ? c.color : undefined }}>
              {c.value}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

/** Seletor de competência (mês/ano) com atalhos para o mês anterior e o seguinte. */
export function CompetenceSelector({
  value,
  onChange,
  onShift,
}: {
  value: Competence | null;
  onChange: (c: Competence) => void;
  onShift: (delta: number) => void;
}) {
  return (
    <Space.Compact>
      <Button icon={<LeftOutlined />} aria-label="Competência anterior" onClick={() => onShift(-1)} disabled={!value} />
      <DatePicker
        picker="month"
        format="MM/YYYY"
        allowClear={false}
        inputReadOnly
        aria-label="Competência"
        value={value ? dayjs(`${value.year}-${String(value.month).padStart(2, '0')}-01`) : null}
        onChange={(d) => d && onChange({ month: d.month() + 1, year: d.year() })}
        style={{ width: 120 }}
      />
      <Button icon={<RightOutlined />} aria-label="Próxima competência" onClick={() => onShift(1)} disabled={!value} />
    </Space.Compact>
  );
}

/** Cartão de entrega: filial, obrigação, competência, prazo, previsão, status e ações rápidas. */
export function DeliveryCard({
  delivery: d,
  showAssignee,
  canEdit,
  busy,
  onOpen,
  onQuickStatus,
}: {
  delivery: Delivery;
  showAssignee: boolean;
  canEdit: boolean;
  busy: boolean;
  onOpen: () => void;
  onQuickStatus: (status: DeliveryStatus) => void;
}) {
  const { token } = theme.useToken();
  const accent = d.overdue ? token.colorError : d.status === 'COMPLETED' ? token.colorSuccess : undefined;

  return (
    <Card
      size="small"
      style={{ height: '100%', borderInlineStart: accent ? `4px solid ${accent}` : undefined }}
      styles={{ body: { display: 'flex', flexDirection: 'column', gap: 6, height: '100%' } }}
    >
      <Flex justify="space-between" align="flex-start" gap={8} wrap>
        <StatusBadge status={d.status} overdue={d.overdue} />
        <DueHint delivery={d} />
      </Flex>
      <div>
        <Typography.Text strong style={{ fontSize: 15 }}>
          {d.obligationType.name}
        </Typography.Text>
        <Typography.Text type="secondary" style={{ display: 'block' }}>
          {d.unit.code} · {d.unit.name}
        </Typography.Text>
      </div>
      <Typography.Text style={{ fontSize: 13 }}>
        Prazo <strong>{fmtDateKey(d.dueDate)}</strong>
        {d.forecastDate && (
          <>
            {' · '}Previsão <strong>{fmtDateKey(d.forecastDate)}</strong>
          </>
        )}
        {' · '}Comp. {competenceLabel(d.competence)}
      </Typography.Text>
      {d.status === 'COMPLETED' && d.completedAt && (
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          Concluída em {dayjs(d.completedAt).format('DD/MM/YYYY')}
        </Typography.Text>
      )}
      {showAssignee && (
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          Responsável: {d.assignee?.name ?? 'sem responsável'}
        </Typography.Text>
      )}
      {d.notes && (
        <Typography.Paragraph type="secondary" ellipsis={{ rows: 2 }} style={{ fontSize: 13, margin: 0 }}>
          “{d.notes}”
        </Typography.Paragraph>
      )}
      <Flex gap={8} wrap style={{ marginTop: 'auto', paddingTop: 4 }}>
        {canEdit && d.status === 'NOT_STARTED' && (
          <Button size="small" loading={busy} onClick={() => onQuickStatus('IN_PROGRESS')}>
            Iniciar
          </Button>
        )}
        {canEdit && d.status !== 'COMPLETED' && (
          <Popconfirm
            title="Marcar como concluída?"
            description={`${d.obligationType.name} — ${d.unit.code}`}
            okText="Concluir"
            cancelText="Cancelar"
            onConfirm={() => onQuickStatus('COMPLETED')}
          >
            <Button size="small" type="primary" loading={busy}>
              Concluir
            </Button>
          </Popconfirm>
        )}
        <Button size="small" type="link" onClick={onOpen} style={{ paddingInline: 0 }}>
          {canEdit ? 'Atualizar' : 'Detalhes'}
        </Button>
      </Flex>
    </Card>
  );
}
