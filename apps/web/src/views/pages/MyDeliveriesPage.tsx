import { CalendarOutlined, ExclamationCircleOutlined, FilterOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import { App, Badge, Button, Col, Empty, Flex, Row, Segmented, Select, Skeleton, Space, Tabs, Typography, theme } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useAuthController } from '../../controllers/useAuthController';
import { useDeliveryActions, useMyDeliveriesController, type DeliveryTab } from '../../controllers/useDeliveriesController';
import { competenceLabel, roleLabel, STATUS_LABEL } from '../../models/labels';
import type { Delivery, DeliveryStatus } from '../../models/types';
import { PageHeader, QueryError } from '../components/common';
import { CompetenceSelector, DeliveryCard, SummaryCards } from '../components/deliveries';
import { UpdateDeliveryDialog } from '../components/UpdateDeliveryDialog';

const TAB_LABEL: Record<DeliveryTab, string> = {
  pending: 'Pendentes',
  overdue: 'Atrasadas',
  completed: 'Concluídas',
  all: 'Todas',
};

/** Painel "Minhas entregas": competência, indicadores e entregas agrupadas por vencimento. */
export function MyDeliveriesPage() {
  const { user } = useAuthController();
  const c = useMyDeliveriesController();
  const update = useDeliveryActions();
  const { message } = App.useApp();
  const { token } = theme.useToken();
  const [selected, setSelected] = useState<Delivery | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const data = c.data;
  const isTeam = c.scope === 'team';

  const quickStatus = async (d: Delivery, status: DeliveryStatus) => {
    setBusyId(d.id);
    try {
      await update.mutateAsync({ id: d.id, status });
      message.success(`${d.obligationType.name} (${d.unit.code}): ${STATUS_LABEL[status].toLowerCase()}`);
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const todayText = data ? dayjs(data.today).format('dddd, DD/MM/YYYY') : '';
  const summaryActive = c.tab === 'pending' ? 'pending' : c.tab === 'overdue' ? 'overdue' : c.tab === 'completed' ? 'completed' : 'all';

  return (
    <>
      <PageHeader
        title={isTeam ? 'Entregas da equipe' : 'Minhas entregas'}
        subtitle={
          user
            ? `${user.name} · ${roleLabel(user.role.name)}${todayText ? ` · Hoje: ${todayText}` : ''}`
            : undefined
        }
        extra={
          <Space wrap>
            {data?.canSeeTeam && (
              <Segmented<'mine' | 'team'>
                value={c.scope}
                onChange={c.setScope}
                options={[
                  { value: 'mine', label: 'Minhas', icon: <UserOutlined /> },
                  { value: 'team', label: 'Equipe', icon: <TeamOutlined /> },
                ]}
              />
            )}
            <CompetenceSelector value={c.competence} onChange={c.setCompetence} onShift={c.shiftCompetence} />
          </Space>
        }
      />

      {c.query.isError && <QueryError error={c.query.error} onRetry={() => c.query.refetch()} />}

      {!data && c.query.isLoading ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : data ? (
        <>
          <SummaryCards
            summary={data.summary}
            active={summaryActive}
            onSelect={(k) => c.setTab(k === 'all' ? 'all' : k)}
          />

          <Flex gap={8} wrap align="center" style={{ marginBottom: 8 }}>
            <FilterOutlined style={{ color: token.colorTextSecondary }} aria-hidden />
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Todas as filiais"
              aria-label="Filtrar por filial"
              value={c.unitId}
              onChange={c.setUnit}
              style={{ minWidth: 200 }}
              options={data.units.map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))}
            />
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Todas as obrigações"
              aria-label="Filtrar por obrigação"
              value={c.obligationTypeId}
              onChange={c.setObligation}
              style={{ minWidth: 200 }}
              options={c.obligationOptions.map((o) => ({ value: o.id, label: o.name }))}
            />
            {isTeam && (
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Todos os responsáveis"
                aria-label="Filtrar por responsável"
                value={c.assigneeId}
                onChange={c.setAssignee}
                style={{ minWidth: 200 }}
                options={data.assignees.map((a) => ({ value: a.id, label: a.name }))}
              />
            )}
            {c.hasFilters && (
              <Button type="link" onClick={c.clearFilters}>
                Limpar filtros
              </Button>
            )}
          </Flex>

          <Tabs
            activeKey={c.tab}
            onChange={(k) => c.setTab(k as DeliveryTab)}
            items={(Object.keys(TAB_LABEL) as DeliveryTab[]).map((k) => ({
              key: k,
              label: (
                <Space size={6}>
                  {TAB_LABEL[k]}
                  <Badge
                    count={
                      k === 'pending'
                        ? data.summary.pending
                        : k === 'overdue'
                          ? data.summary.overdue
                          : k === 'completed'
                            ? data.summary.completed
                            : data.summary.total
                    }
                    showZero
                    overflowCount={999}
                    color={k === 'overdue' && data.summary.overdue ? token.colorError : token.colorTextQuaternary}
                  />
                </Space>
              ),
            }))}
          />

          {c.visibleCount === 0 ? (
            <EmptyDeliveries
              tab={c.tab}
              competence={competenceLabel(data.competence)}
              hasUnits={data.units.length > 0}
              hasFilters={c.hasFilters}
              canSeeTeam={data.canSeeTeam && !isTeam}
              onClearFilters={c.clearFilters}
              onSeeTeam={() => c.setScope('team')}
              onSeeAll={() => c.setTab('all')}
            />
          ) : (
            <div style={{ opacity: c.query.isFetching && c.query.isPlaceholderData ? 0.6 : 1, transition: 'opacity .2s' }}>
              {c.groups.map((g) => (
                <section key={g.key} style={{ marginBottom: 24 }} aria-label={g.overdue ? 'Atrasadas' : `Vencimento ${g.dueDate}`}>
                  <Typography.Title
                    level={5}
                    style={{ margin: '0 0 8px', color: g.overdue ? token.colorError : undefined }}
                  >
                    {g.overdue ? (
                      <>
                        <ExclamationCircleOutlined /> Atrasadas
                      </>
                    ) : (
                      <>
                        <CalendarOutlined /> {groupTitle(g.dueDate!, data.today)}
                      </>
                    )}
                    <Typography.Text type="secondary" style={{ fontWeight: 400, fontSize: 13, marginInlineStart: 8 }}>
                      {g.items.length} {g.items.length === 1 ? 'entrega' : 'entregas'}
                    </Typography.Text>
                  </Typography.Title>
                  <Row gutter={[12, 12]}>
                    {g.items.map((d) => (
                      <Col key={d.id} xs={24} md={12} xl={8}>
                        <DeliveryCard
                          delivery={d}
                          showAssignee={isTeam}
                          canEdit={c.canEdit(d)}
                          busy={busyId === d.id}
                          onOpen={() => setSelected(d)}
                          onQuickStatus={(s) => quickStatus(d, s)}
                        />
                      </Col>
                    ))}
                  </Row>
                </section>
              ))}
            </div>
          )}
        </>
      ) : null}

      <UpdateDeliveryDialog
        delivery={selected}
        canEdit={!!selected && c.canEdit(selected)}
        showAssignee={isTeam}
        onClose={() => setSelected(null)}
        onUpdated={() => setSelected(null)}
      />
    </>
  );
}

/** "Vence hoje · 07/12 (segunda)" etc. */
function groupTitle(dueDate: string, today: string) {
  const d = dayjs(dueDate);
  const diff = d.diff(dayjs(today), 'day');
  const prefix = diff === 0 ? 'Vence hoje' : diff === 1 ? 'Vence amanhã' : diff < 0 ? 'Venceu em' : 'Vence em';
  const date = d.format('DD/MM/YYYY');
  const weekday = d.format('dddd');
  return diff === 0 || diff === 1 ? `${prefix} · ${date} (${weekday})` : `${prefix} ${date} (${weekday})`;
}

function EmptyDeliveries({
  tab,
  competence,
  hasUnits,
  hasFilters,
  canSeeTeam,
  onClearFilters,
  onSeeTeam,
  onSeeAll,
}: {
  tab: DeliveryTab;
  competence: string;
  hasUnits: boolean;
  hasFilters: boolean;
  canSeeTeam: boolean;
  onClearFilters: () => void;
  onSeeTeam: () => void;
  onSeeAll: () => void;
}) {
  if (!hasUnits) {
    return (
      <Empty description="Você ainda não está vinculado a nenhuma filial. Peça ao administrador para fazer o vínculo." />
    );
  }
  const text =
    tab === 'pending'
      ? `Nenhuma entrega pendente na competência ${competence}.`
      : tab === 'overdue'
        ? `Nenhuma entrega atrasada na competência ${competence}.`
        : tab === 'completed'
          ? `Nenhuma entrega concluída na competência ${competence}.`
          : `Nenhuma entrega na competência ${competence}.`;
  return (
    <Empty description={text}>
      <Space wrap>
        {hasFilters && <Button onClick={onClearFilters}>Limpar filtros</Button>}
        {tab !== 'all' && <Button onClick={onSeeAll}>Ver todas</Button>}
        {canSeeTeam && (
          <Button type="primary" icon={<TeamOutlined />} onClick={onSeeTeam}>
            Ver entregas da equipe
          </Button>
        )}
      </Space>
    </Empty>
  );
}
