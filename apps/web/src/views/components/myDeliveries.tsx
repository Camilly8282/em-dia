import { DownOutlined, ExclamationCircleOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Card, Col, Popconfirm, Row, Typography } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import type { DeliveryGroup, DeliveryTab } from '../../controllers/useDeliveriesController';
import { competenceLabel, fmtDateKey } from '../../models/labels';
import type { Delivery, DeliveryStatus, DeliverySummary } from '../../models/types';
import { BRAND } from '../brand';
import { DueHint, StatusBadge } from './deliveries';
import { Legend, OverduePill, STATE_COLOR, StackedBar } from './panel';

/** Resumo no formato do modelo: "105 pendentes · 87 de 192 concluídas" + cartão de atrasadas. */
export function MySummary({
  summary,
  inProgress,
  onSelect,
}: {
  summary: DeliverySummary;
  inProgress: number;
  onSelect: (tab: DeliveryTab) => void;
}) {
  const pct = summary.total ? Math.round((summary.completed / summary.total) * 100) : 0;
  return (
    <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
      <Col xs={24} md={summary.overdue ? 16 : 24}>
        <Card style={{ height: '100%' }} styles={{ body: { padding: '20px 24px' } }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 24px', marginBottom: 12 }}>
            <button type="button" className="link-reset" onClick={() => onSelect('pending')} aria-label="Ver pendentes">
              <span style={{ fontSize: 40, fontWeight: 700, color: BRAND.ink, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                {summary.pending}
              </span>{' '}
              <span style={{ fontSize: 18, fontWeight: 500 }}>{summary.pending === 1 ? 'pendente' : 'pendentes'}</span>
            </button>
            <button type="button" className="link-reset" onClick={() => onSelect('completed')} style={{ color: 'var(--em-text-2)' }}>
              <strong style={{ color: BRAND.ink }}>{summary.completed}</strong> de {summary.total} concluídas ({pct}%)
            </button>
          </div>
          <StackedBar completed={summary.completed} inProgress={inProgress} total={summary.total} height={12} style={{ marginBottom: 10 }} />
          <Legend
            items={[
              { color: STATE_COLOR.completed, label: 'Concluídas', value: summary.completed },
              { color: STATE_COLOR.inProgress, label: 'Em andamento', value: inProgress },
              { color: STATE_COLOR.notStarted, label: 'Pendentes', value: summary.total - summary.completed - inProgress },
            ]}
          />
        </Card>
      </Col>
      {summary.overdue > 0 && (
        <Col xs={24} md={8}>
          <Card
            hoverable
            role="button"
            tabIndex={0}
            onClick={() => onSelect('overdue')}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect('overdue'))}
            style={{ height: '100%', background: STATE_COLOR.overdue, borderColor: STATE_COLOR.overdue, color: '#fff' }}
            styles={{ body: { padding: '20px 24px' } }}
          >
            <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.1 }}>
              <ExclamationCircleOutlined /> {summary.overdue} {summary.overdue === 1 ? 'atrasada' : 'atrasadas'}
            </div>
            <div style={{ opacity: 0.9, marginTop: 4 }}>o prazo já passou · ver agora</div>
          </Card>
        </Col>
      )}
    </Row>
  );
}

function groupHeading(g: DeliveryGroup, today: string) {
  if (g.overdue) return { title: 'Atrasadas', sub: 'o prazo já passou' };
  const d = dayjs(g.dueDate!);
  const diff = d.diff(dayjs(today), 'day');
  const when =
    diff === 0 ? 'vence hoje' : diff === 1 ? 'vence amanhã' : diff > 1 ? `vence em ${diff} dias` : `venceu há ${-diff} dias`;
  return { title: `${d.format('DD/MM')} ${g.obligation}`, sub: `${d.format('dddd')} · ${when}` };
}

/** Grupo recolhível "09/12 DAM · quarta-feira · vence em 5 dias" com as entregas em linhas. */
export function DeliveryGroupCard({
  group: g,
  today,
  showAssignee,
  canEdit,
  busyId,
  onOpen,
  onQuickStatus,
}: {
  group: DeliveryGroup;
  today: string;
  showAssignee: boolean;
  canEdit: (d: Delivery) => boolean;
  busyId: string | null;
  onOpen: (d: Delivery) => void;
  onQuickStatus: (d: Delivery, s: DeliveryStatus) => void;
}) {
  const [open, setOpen] = useState(true);
  const h = groupHeading(g, today);
  const done = g.items.filter((d) => d.status === 'COMPLETED').length;
  return (
    <Card
      style={{ marginBottom: 12, borderColor: g.overdue ? STATE_COLOR.overdue : undefined }}
      styles={{ body: { padding: 0 } }}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="panel-row"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          width: '100%',
          padding: '14px 20px',
          border: 0,
          background: g.overdue ? STATE_COLOR.overdueBg : 'transparent',
          borderRadius: open ? '12px 12px 0 0' : 12,
          font: 'inherit',
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        {open ? <DownOutlined aria-hidden /> : <RightOutlined aria-hidden />}
        <span style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ fontSize: 16, color: g.overdue ? STATE_COLOR.overdue : BRAND.ink }}>
            {g.overdue && <ExclamationCircleOutlined />} {h.title}
          </strong>
          <span style={{ color: 'var(--em-text-3)', marginInlineStart: 8 }}>{h.sub}</span>
        </span>
        <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
          {g.overdue ? (
            <OverduePill count={g.items.length} />
          ) : (
            <>
              <strong>{done}</strong> <span style={{ color: 'var(--em-text-3)' }}>de {g.items.length}</span>
            </>
          )}
        </span>
      </button>
      {open &&
        g.items.map((d) => (
          <DeliveryRow
            key={d.id}
            d={d}
            showObligationDate={g.overdue}
            showAssignee={showAssignee}
            canEdit={canEdit(d)}
            busy={busyId === d.id}
            onOpen={() => onOpen(d)}
            onQuickStatus={(s) => onQuickStatus(d, s)}
          />
        ))}
    </Card>
  );
}

function DeliveryRow({
  d,
  showObligationDate,
  showAssignee,
  canEdit,
  busy,
  onOpen,
  onQuickStatus,
}: {
  d: Delivery;
  showObligationDate: boolean;
  showAssignee: boolean;
  canEdit: boolean;
  busy: boolean;
  onOpen: () => void;
  onQuickStatus: (s: DeliveryStatus) => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px 16px',
        padding: '12px 20px',
        borderTop: '1px solid var(--em-border)',
      }}
    >
      <button type="button" className="link-reset" onClick={onOpen} style={{ flex: '1 1 260px', minWidth: 0, textAlign: 'left' }}>
        <Typography.Text strong style={{ display: 'block' }}>
          {d.unit.code} · {d.unit.name}
        </Typography.Text>
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          {d.obligationType.name} · competência {competenceLabel(d.competence)}
          {showObligationDate && <> · prazo {fmtDateKey(d.dueDate)}</>}
          {d.forecastDate && <> · previsão {dayjs(d.forecastDate).format('DD/MM')}</>}
          {showAssignee && <> · {d.assignee?.name ?? 'sem responsável'}</>}
        </Typography.Text>
        {d.notes && (
          <Typography.Paragraph ellipsis={{ rows: 2, tooltip: d.notes }} style={{ margin: '2px 0 0', fontSize: 13 }}>
            Obs.: {d.notes}
          </Typography.Paragraph>
        )}
        {d.lastUpdate && (
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
            Atualizado por {d.lastUpdate.by.name} em {dayjs(d.lastUpdate.at).format('DD/MM [às] HH:mm')}
          </Typography.Text>
        )}
      </button>
      <DueHint delivery={d} />
      <StatusBadge status={d.status} overdue={false} />
      <span style={{ display: 'inline-flex', gap: 6 }}>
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
        <Button size="small" type="link" onClick={onOpen} style={{ paddingInline: 4 }}>
          {canEdit ? 'Atualizar' : 'Detalhes'}
        </Button>
      </span>
    </div>
  );
}
