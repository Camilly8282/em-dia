import { FilterOutlined, PlusOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { App, Badge, Button, Empty, Flex, Segmented, Select, Skeleton, Space, Tabs, theme } from 'antd';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useAuthController } from '../../controllers/useAuthController';
import { useDeliveryActions, useMyDeliveriesController, type DeliveryTab } from '../../controllers/useDeliveriesController';
import { competenceLabel, roleLabel, STATUS_LABEL } from '../../models/labels';
import type { Delivery, DeliveryStatus } from '../../models/types';
import { PageHeader, QueryError } from '../components/common';
import { CompetenceSelector } from '../components/deliveries';
import { DeliveryGroupCard, MySummary } from '../components/myDeliveries';
import { UpdateDeliveryDialog } from '../components/UpdateDeliveryDialog';
import { NewOwnActivityModal, type NewOwnActivity } from '../components/NewOwnActivityModal';
import { DeliveriesApi } from '../../models/api';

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
  const [creating, setCreating] = useState(false);
  const { can } = useAuthController();
  const qc = useQueryClient();
  const createOwn = useMutation({
    mutationFn: (b: NewOwnActivity) => DeliveriesApi.createOwn(b),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-deliveries'] });
      qc.invalidateQueries({ queryKey: ['panel'] });
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });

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
            {can('deliveries.update') && !isTeam && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
                Nova atividade
              </Button>
            )}
          </Space>
        }
      />

      {c.query.isError && <QueryError error={c.query.error} onRetry={() => c.query.refetch()} />}

      {!data && c.query.isLoading ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : data ? (
        <>
          <MySummary
            summary={data.summary}
            inProgress={data.items.filter((d) => d.status === 'IN_PROGRESS').length}
            onSelect={(t) => c.setTab(t)}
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
                <DeliveryGroupCard
                  key={g.key}
                  group={g}
                  today={data.today}
                  showAssignee={isTeam}
                  canEdit={c.canEdit}
                  busyId={busyId}
                  onOpen={setSelected}
                  onQuickStatus={quickStatus}
                />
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
      <NewOwnActivityModal
        open={creating}
        units={data?.units ?? []}
        obligations={c.obligationOptions}
        defaultCompetence={c.competence ?? null}
        saving={createOwn.isPending}
        onClose={() => setCreating(false)}
        onSubmit={async (v) => {
          try {
            await createOwn.mutateAsync(v);
            message.success('Atividade criada e atribuída a você');
            setCreating(false);
          } catch (e) {
            message.error((e as Error).message);
          }
        }}
      />
    </>
  );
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
