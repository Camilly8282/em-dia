import {
  AppstoreOutlined,
  CalendarOutlined,
  CheckOutlined,
  DownOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
  ThunderboltOutlined,
  UnorderedListOutlined,
  UserSwitchOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Dropdown,
  Empty,
  Flex,
  Form,
  Grid,
  Input,
  Modal,
  Pagination,
  Row,
  Segmented,
  Select,
  Skeleton,
  Space,
  Tooltip,
  Typography,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuthController } from '../../controllers/useAuthController';
import { usePanelController, type PanelFilters } from '../../controllers/usePanelController';
import { formatCnpj } from '../../models/cnpj';
import { competenceLabel, STATUS_LABEL } from '../../models/labels';
import type {
  CalendarDay,
  Competence,
  DeadlineRow,
  GenerateResult,
  ListStatus,
  NewDeliveryInput,
  PanelDelivery,
  PanelOptions,
} from '../../models/types';
import { BRAND } from '../brand';
import { QueryError } from '../components/common';
import { StatusBadge } from '../components/deliveries';
import {
  BreakdownRow,
  ddmm,
  Legend,
  OverduePill,
  SectionTitle,
  StackedBar,
  STATE_COLOR,
  StatTile,
  weekdayShort,
} from '../components/panel';
import { ObligationTables } from '../components/obligationTable';
import { UpdateDeliveryDialog } from '../components/UpdateDeliveryDialog';

const LIST_STATUS_LABEL: Record<ListStatus, string> = {
  OVERDUE: 'Atrasado',
  DUE_SOON: 'Vence nos próximos 7 dias',
  NOT_STARTED: 'Pendente',
  IN_PROGRESS: 'Em andamento',
  COMPLETED: 'Concluído',
};

const monthTitle = (c: Competence) => dayjs(`${c.year}-${String(c.month).padStart(2, '0')}-01`).format('MMMM [de] YYYY');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const ago = (days: number) => (days === 1 ? 'há 1 dia' : `há ${days} dias`);
const dueIn = (days: number) =>
  days === 0 ? 'vence hoje' : days === 1 ? 'vence amanhã' : days > 0 ? `vence em ${days} dias` : `venceu ${ago(-days)}`;

/** Painel da coordenação: o mês de vencimento inteiro, do resumo à tabela com ação em massa. */
export function PanelPage() {
  const c = usePanelController();
  const { can, user } = useAuthController();
  const [view, setView] = useState<'obligation' | 'list'>(() =>
    localStorage.getItem('emdia.painel.visao') === 'lista' ? 'list' : 'obligation',
  );
  const changeView = (v: 'obligation' | 'list') => {
    localStorage.setItem('emdia.painel.visao', v === 'list' ? 'lista' : 'obrigacao');
    setView(v);
  };
  /** Espelho visual da regra da API (quem decide é o backend). */
  const canEditDelivery = (d: PanelDelivery) =>
    can('deliveries.update') &&
    (d.assignee?.id === user?.id || (can('deliveries.view_all') && !!user?.unitIds.includes(d.unit.id)));
  const { message, modal } = App.useApp();
  const screens = Grid.useBreakpoint();
  const tableRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<PanelDelivery | null>(null);
  const [creating, setCreating] = useState(false);
  const [generating, setGenerating] = useState(false);

  const s = c.summary.data;
  const list = c.list.data;
  const opts = c.options.data;

  // Mudou o filtro ou o mês: a seleção antiga não vale mais.
  const filterKey = JSON.stringify([c.period, c.filters]);
  useEffect(() => setSelected(new Set()), [filterKey]);

  const focus = (f: PanelFilters) => {
    c.focus(f);
    setTimeout(() => tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const runBulk = async (b: { assigneeId?: string | null; status?: 'COMPLETED' }, okText: string) => {
    try {
      const r = await c.bulk.mutateAsync({ ids: [...selected], ...b });
      message.success(r.changed ? `${okText}: ${plural(r.changed, 'entrega', 'entregas')}` : 'Nada mudou: as entregas já estavam assim');
      setSelected(new Set());
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const confirmComplete = () =>
    modal.confirm({
      title: `Marcar ${plural(selected.size, 'entrega selecionada', 'entregas selecionadas')} como concluída${selected.size === 1 ? '' : 's'}?`,
      content: 'Fica registrado no histórico de cada entrega, com o seu nome e a data.',
      okText: 'Marcar como concluídas',
      cancelText: 'Cancelar',
      onOk: () => runBulk({ status: 'COMPLETED' }, 'Concluídas'),
    });

  if (c.summary.isError) return <QueryError error={c.summary.error} onRetry={() => c.summary.refetch()} />;
  if (!s) return <Skeleton active paragraph={{ rows: 12 }} />;

  const t = s.totals;
  const pct = t.total ? Math.round((t.completed / t.total) * 100) : 0;
  const assignable = (opts?.assignees ?? []).map((a) => ({ key: a.id, label: a.name }));

  return (
    <div style={{ paddingBottom: selected.size ? 88 : 0 }}>
      {/* Cabeçalho */}
      <Flex justify="space-between" align="flex-end" gap={12} wrap style={{ marginBottom: 20 }}>
        <div>
          <Typography.Title level={2} style={{ margin: 0, fontWeight: 700 }}>
            Painel de <span style={{ color: BRAND.royal }}>{monthTitle(s.period)}</span>
          </Typography.Title>
          <Typography.Text type="secondary" style={{ fontSize: 15 }}>
            Hoje é {dayjs(s.today).format('dddd, DD/MM/YYYY')}.
          </Typography.Text>
        </div>
        <Space wrap>
          <Space.Compact>
            <Button icon={<LeftOutlined />} aria-label="Mês anterior" onClick={() => c.shiftPeriod(-1)} />
            <DatePicker
              picker="month"
              format="MM/YYYY"
              allowClear={false}
              inputReadOnly
              aria-label="Mês de vencimento"
              value={dayjs(`${s.period.year}-${String(s.period.month).padStart(2, '0')}-01`)}
              onChange={(d) => d && c.setPeriod({ month: d.month() + 1, year: d.year() })}
              style={{ width: 116 }}
            />
            <Button icon={<RightOutlined />} aria-label="Próximo mês" onClick={() => c.shiftPeriod(1)} />
          </Space.Compact>
          {can('deliveries.create') && (
            <>
              <Button icon={<ThunderboltOutlined />} onClick={() => setGenerating(true)}>
                Gerar entregas do mês
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
                Nova entrega
              </Button>
            </>
          )}
        </Space>
      </Flex>

      {t.total === 0 ? (
        <Card>
          <Empty
            description={`Nenhuma entrega vence em ${monthTitle(s.period)}.`}
            children={
              can('deliveries.create') && (
                <Button type="primary" icon={<ThunderboltOutlined />} onClick={() => setGenerating(true)}>
                  Gerar as entregas da competência
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <>
          {/* Concluídas */}
          <Card style={{ marginBottom: 16 }} styles={{ body: { padding: '20px 24px' } }}>
            <Typography.Text style={{ fontWeight: 500, color: 'rgba(0,0,0,0.65)' }}>Concluídas</Typography.Text>
            <Flex align="baseline" gap={16} wrap>
              <span style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1, color: BRAND.navy, fontVariantNumeric: 'tabular-nums' }}>
                {pct}
                <span style={{ fontSize: 32 }}>%</span>
              </span>
              <span style={{ fontSize: 16 }}>
                <strong>{t.completed}</strong> de {plural(t.total, 'entrega', 'entregas')}
              </span>
            </Flex>
            <StackedBar completed={t.completed} inProgress={t.inProgress} total={t.total} height={10} style={{ margin: '14px 0 10px' }} />
            <Flex justify="space-between" wrap gap={8}>
              <Legend
                items={[
                  { color: STATE_COLOR.completed, label: 'Concluídas', value: t.completed },
                  { color: STATE_COLOR.inProgress, label: 'Em andamento', value: t.inProgress },
                  { color: STATE_COLOR.notStarted, label: 'Pendentes', value: t.notStarted },
                ]}
              />
              <Button type="link" size="small" style={{ padding: 0 }} onClick={() => focus({ status: 'COMPLETED' })}>
                Ver as concluídas na tabela <RightOutlined />
              </Button>
            </Flex>
          </Card>

          {/* Indicadores */}
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} sm={12} xl={6}>
              <StatTile
                title="Entregas do mês"
                value={t.total}
                hint={`${plural(s.obligationsCount, 'obrigação', 'obrigações')} em ${plural(s.unitsCount, 'CNPJ', 'CNPJs')}`}
                onClick={() => focus({})}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <StatTile
                title="Em andamento"
                value={t.inProgress}
                hint={s.inProgressOverdue ? `${s.inProgressOverdue} já ${s.inProgressOverdue === 1 ? 'atrasada' : 'atrasadas'}` : 'nenhuma atrasada'}
                onClick={() => focus({ status: 'IN_PROGRESS' })}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <StatTile
                title="Vencem nos próximos 7 dias"
                value={t.dueSoon}
                hint={s.dueSoonByObligation.map((o) => `${o.name} ${o.count}`).join(' · ') || 'nada vence nesta semana'}
                onClick={() => focus({ status: 'DUE_SOON' })}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <StatTile
                danger={t.overdue > 0}
                icon={t.overdue > 0 ? <WarningOutlined /> : undefined}
                title="Atrasadas"
                value={t.overdue}
                hint={s.overdueByAssignee.map((o) => `${o.name} ${o.count}`).join(' · ') || 'nenhuma entrega atrasada 🎉'}
                onClick={() => focus({ status: 'OVERDUE' })}
              />
            </Col>
          </Row>

          {/* Atenção + vence em breve */}
          <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 0 } }}>
            <div style={{ padding: '18px 24px 8px' }}>
              <SectionTitle extra={<OverduePill count={s.attentionTotal} />}>Precisa da sua atenção</SectionTitle>
              {s.attention.length === 0 ? (
                <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
                  Nenhuma entrega atrasada neste mês. Tudo em dia!
                </Typography.Paragraph>
              ) : (
                <>
                  {s.attention.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className="panel-row"
                      onClick={() => setOpen(d)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        width: '100%',
                        padding: '12px 0',
                        border: 0,
                        borderBottom: '1px solid #eef0f5',
                        background: 'transparent',
                        textAlign: 'left',
                        cursor: 'pointer',
                        font: 'inherit',
                      }}
                    >
                      <span>
                        <span style={{ display: 'block', fontWeight: 600 }}>{d.unit.name}</span>
                        <span style={{ display: 'block', color: 'rgba(0,0,0,0.6)', fontSize: 13 }}>
                          {d.obligationType.name} · prazo {ddmm(d.dueDate)}
                        </span>
                        <span style={{ display: 'block', fontSize: 13 }}>
                          <strong>{d.assignee?.name ?? 'Sem responsável'}</strong> · {STATUS_LABEL[d.status].toLowerCase()}
                          {d.forecastDate && `, previsão ${ddmm(d.forecastDate)}`}
                        </span>
                      </span>
                      <span style={{ color: STATE_COLOR.overdue, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap' }}>
                        {ago(-(d.daysToDue ?? 0))}
                      </span>
                    </button>
                  ))}
                  <Button type="link" style={{ padding: '8px 0' }} onClick={() => focus({ status: 'OVERDUE' })}>
                    Ver {s.attentionTotal > s.attention.length ? `as ${s.attentionTotal}` : 'as'} atrasadas na tabela <RightOutlined />
                  </Button>
                </>
              )}
            </div>
            <div style={{ padding: '14px 24px 18px', borderTop: '1px solid #eef0f5', background: '#fafbfd', borderRadius: '0 0 12px 12px' }}>
              <Typography.Text strong style={{ color: 'rgba(0,0,0,0.65)' }}>
                Vence em breve
              </Typography.Text>
              <Typography.Paragraph style={{ margin: '4px 0 0' }}>
                {s.todayDeadlines.length
                  ? `Hoje vence: ${s.todayDeadlines.map((d) => `${d.name} (${plural(d.pending, 'pendente', 'pendentes')})`).join(', ')}.`
                  : 'Hoje não tem prazo vencendo.'}{' '}
                {s.nextDeadline && s.nextDeadline.dueDate !== s.today
                  ? `O próximo prazo é ${s.nextDeadline.name}, ${dayjs(s.nextDeadline.dueDate).format('dddd')} (${ddmm(s.nextDeadline.dueDate)}), com ${plural(s.nextDeadline.pending, 'pendente', 'pendentes')}.`
                  : !s.nextDeadline
                    ? 'Não há mais prazos pendentes neste mês.'
                    : ''}
              </Typography.Paragraph>
            </div>
          </Card>

          {/* Obrigações do mês */}
          <Card style={{ marginBottom: 16 }} styles={{ body: { padding: '18px 24px' } }}>
            <SectionTitle
              extra={
                <Legend
                  items={[
                    { color: STATE_COLOR.completed, label: 'Concluídas' },
                    { color: STATE_COLOR.inProgress, label: 'Em andamento' },
                    { color: STATE_COLOR.notStarted, label: 'Pendentes' },
                  ]}
                />
              }
            >
              Obrigações do mês
            </SectionTitle>
            {c.calendar.data && <MonthStrip days={c.calendar.data.days} />}
            <div style={{ marginTop: 8 }}>
              {s.deadlines.map((d) => (
                <DeadlineLine key={`${d.dueDate}-${d.obligationTypeId}`} row={d} compact={!screens.md} onClick={() => focus({ obligationTypeId: d.obligationTypeId })} />
              ))}
            </div>
          </Card>

          {/* Por colaboradora / por empresa */}
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={24} lg={12}>
              <Card style={{ height: '100%' }} styles={{ body: { padding: '18px 24px' } }}>
                <SectionTitle>Por colaboradora</SectionTitle>
                {s.byAssignee.map((r) => (
                  <BreakdownRow key={r.id ?? 'none'} {...r} onClick={() => focus({ assigneeId: r.id ?? 'none' })} />
                ))}
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Card style={{ height: '100%' }} styles={{ body: { padding: '18px 24px' } }}>
                <SectionTitle>Por empresa</SectionTitle>
                {s.byClient.map((r) => (
                  <BreakdownRow key={r.id ?? 'none'} {...r} onClick={r.id ? () => focus({ clientId: r.id! }) : undefined} />
                ))}
              </Card>
            </Col>
          </Row>
        </>
      )}

      {/* Tabela de entregas */}
      <div ref={tableRef} style={{ scrollMarginTop: 120 }}>
        <Card styles={{ body: { padding: 0 } }}>
          <div style={{ padding: '18px 24px 12px' }}>
            <SectionTitle
              extra={
                <Space wrap>
                  {list && <span>{plural(list.total, 'entrega', 'entregas')}</span>}
                  <Segmented<'obligation' | 'list'>
                    value={view}
                    onChange={changeView}
                    options={[
                      { value: 'obligation', label: 'Por obrigação', icon: <AppstoreOutlined /> },
                      { value: 'list', label: 'Lista', icon: <UnorderedListOutlined /> },
                    ]}
                  />
                </Space>
              }
            >
              Entregas
            </SectionTitle>
            <Row gutter={[12, 12]}>
              <Col xs={24}>
                <Input
                  allowClear
                  prefix={<SearchOutlined />}
                  placeholder="Nome, código ou CNPJ"
                  aria-label="Buscar entregas"
                  defaultValue={c.filters.search}
                  onPressEnter={(e) => c.setFilter('search', (e.target as HTMLInputElement).value.trim() || undefined)}
                  onBlur={(e) => e.target.value.trim() !== (c.filters.search ?? '') && c.setFilter('search', e.target.value.trim() || undefined)}
                  onClear={() => c.setFilter('search', undefined)}
                />
              </Col>
              <FilterSelect label="Empresa" value={c.filters.clientId} onChange={(v) => c.setFilter('clientId', v)}
                options={(opts?.clients ?? []).map((o) => ({ value: o.id, label: o.name }))} />
              <FilterSelect label="Obrigação" value={c.filters.obligationTypeId} onChange={(v) => c.setFilter('obligationTypeId', v)}
                options={(opts?.obligationTypes ?? []).map((o) => ({ value: o.id, label: o.name }))} />
              <FilterSelect label="Responsável" value={c.filters.assigneeId} onChange={(v) => c.setFilter('assigneeId', v)}
                options={[...(opts?.assignees ?? []).map((o) => ({ value: o.id, label: o.name })), { value: 'none', label: 'Sem responsável' }]} />
              <FilterSelect label="Status" allLabel="Todos" value={c.filters.status} onChange={(v) => c.setFilter('status', v)}
                options={(Object.keys(LIST_STATUS_LABEL) as ListStatus[]).map((k) => ({ value: k, label: LIST_STATUS_LABEL[k] }))} />
            </Row>
            {c.hasFilters && (
              <Button type="link" size="small" style={{ padding: 0, marginTop: 8 }} onClick={c.clearFilters}>
                Limpar filtros
              </Button>
            )}
          </div>

          {c.list.isError ? (
            <div style={{ padding: 24 }}>
              <QueryError error={c.list.error} onRetry={() => c.list.refetch()} />
            </div>
          ) : !list ? (
            <Skeleton active style={{ padding: 24 }} />
          ) : list.total === 0 ? (
            <Empty style={{ padding: 32 }} description="Nenhuma entrega com esses filtros." />
          ) : (
            <div style={{ opacity: c.list.isPlaceholderData ? 0.6 : 1, transition: 'opacity .2s' }}>
              {(can('deliveries.update') || can('deliveries.assign')) && list.pendingIds.length > 0 && (
                <label style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '10px 24px', background: '#f6f7fb', borderBlock: '1px solid #eef0f5', cursor: 'pointer' }}>
                  <Checkbox
                    checked={list.pendingIds.every((id) => selected.has(id))}
                    indeterminate={selected.size > 0 && !list.pendingIds.every((id) => selected.has(id))}
                    onChange={(e) => setSelected(e.target.checked ? new Set(list.pendingIds) : new Set())}
                  />
                  Selecionar todas as pendentes da lista ({list.pendingIds.length})
                </label>
              )}
              {view === 'obligation' ? (
                <ObligationTables
                  items={list.items}
                  canEdit={canEditDelivery}
                  selectable={can('deliveries.update') || can('deliveries.assign')}
                  selected={selected}
                  onSelectionChange={setSelected}
                  onOpen={setOpen}
                />
              ) : list.items.map((d) => (
                <DeliveryLine
                  key={d.id}
                  d={d}
                  compact={!screens.md}
                  selectable={can('deliveries.update') || can('deliveries.assign')}
                  checked={selected.has(d.id)}
                  onCheck={(v) =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (v) next.add(d.id);
                      else next.delete(d.id);
                      return next;
                    })
                  }
                  onOpen={() => setOpen(d)}
                />
              ))}
              {list.total > list.pageSize && (
                <Flex justify="center" style={{ padding: 16 }}>
                  <Pagination current={list.page} pageSize={list.pageSize} total={list.total} showSizeChanger={false} onChange={c.setPage} />
                </Flex>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Barra de ação em massa */}
      {selected.size > 0 && (
        <div
          role="region"
          aria-label="Ações nas entregas selecionadas"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 20,
            transform: 'translateX(-50%)',
            zIndex: 20,
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 8,
            padding: '10px 12px 10px 20px',
            borderRadius: 14,
            background: BRAND.navy,
            color: '#fff',
            boxShadow: '0 10px 30px rgba(15,23,42,.35)',
            maxWidth: 'calc(100vw - 24px)',
          }}
        >
          <strong style={{ marginInlineEnd: 4 }}>{plural(selected.size, 'selecionada', 'selecionadas')}</strong>
          <Button type="text" style={{ color: '#fff' }} onClick={() => setSelected(new Set())}>
            Limpar seleção
          </Button>
          {can('deliveries.assign') && (
            <Dropdown
              trigger={['click']}
              menu={{
                items: [...assignable, { type: 'divider' as const }, { key: '__none', label: 'Sem responsável' }],
                onClick: ({ key }) => runBulk({ assigneeId: key === '__none' ? null : key }, 'Reatribuídas'),
              }}
            >
              <Button ghost icon={<UserSwitchOutlined />} loading={c.bulk.isPending}>
                Reatribuir <DownOutlined />
              </Button>
            </Dropdown>
          )}
          {can('deliveries.update') && (
            <Button icon={<CheckOutlined />} onClick={confirmComplete} loading={c.bulk.isPending}>
              Marcar como concluídas
            </Button>
          )}
        </div>
      )}

      <UpdateDeliveryDialog
        delivery={open}
        canEdit={!!open && can('deliveries.update')}
        showAssignee
        onClose={() => setOpen(null)}
        onUpdated={() => setOpen(null)}
      />
      {opts && (
        <>
          <NewDeliveryModal
            open={creating}
            options={opts}
            defaultCompetence={previousMonth(s.period)}
            saving={c.create.isPending}
            onClose={() => setCreating(false)}
            onSubmit={async (v) => {
              try {
                await c.create.mutateAsync(v);
                message.success('Entrega criada');
                setCreating(false);
              } catch (e) {
                message.error((e as Error).message);
              }
            }}
          />
          <GenerateModal
            open={generating}
            defaultCompetence={previousMonth(s.period)}
            run={(b) => c.generate.mutateAsync(b)}
            onClose={() => setGenerating(false)}
          />
        </>
      )}
    </div>
  );
}

const previousMonth = (c: Competence): Competence => (c.month === 1 ? { month: 12, year: c.year - 1 } : { month: c.month - 1, year: c.year });

function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel = 'Todas',
}: {
  label: string;
  value?: string;
  onChange: (v: string | undefined) => void;
  options: { value: string; label: string }[];
  allLabel?: string;
}) {
  return (
    <Col xs={24} sm={12} lg={6}>
      <Typography.Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 4 }}>
        {label}
      </Typography.Text>
      <Select
        allowClear
        showSearch
        optionFilterProp="label"
        aria-label={label}
        placeholder={allLabel}
        value={value}
        onChange={(v) => onChange(v ?? undefined)}
        options={options}
        style={{ width: '100%' }}
      />
    </Col>
  );
}

/** Faixa do mês: fins de semana/feriados sombreados, prazos como marcadores e o "hoje". */
function MonthStrip({ days }: { days: CalendarDay[] }) {
  const n = days.length;
  const labelDays = new Set(days.filter((d, i) => i === 0 || i === n - 1 || d.deadlines.length || d.isToday).map((d) => d.date));
  return (
    <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
      <div style={{ minWidth: 560 }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, height: 22, alignItems: 'end' }}>
          {days.map((d) => (
            <div key={d.date} style={{ textAlign: 'center' }}>
              {d.isToday && (
                <span style={{ background: BRAND.navy, color: '#fff', fontSize: 11, fontWeight: 700, borderRadius: 4, padding: '1px 5px' }}>hoje</span>
              )}
            </div>
          ))}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${n}, 1fr)`,
            height: 46,
            borderRadius: 6,
            overflow: 'hidden',
            background: '#f8f9fc',
            border: '1px solid #eef0f5',
          }}
        >
          {days.map((d) => {
            const off = d.weekend || d.holiday?.kind === 'holiday';
            const tip = [
              dayjs(d.date).format('DD/MM, dddd'),
              d.holiday && `${d.holiday.kind === 'holiday' ? 'feriado' : 'ponto facultativo'}: ${d.holiday.name}`,
              ...d.deadlines.map(
                (x) => `prazo de ${x.name} (${x.overdue ? `${x.overdue} ${x.overdue === 1 ? 'atrasada' : 'atrasadas'}` : x.pending ? `${x.pending} pendentes` : 'cumprido'})`,
              ),
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <Tooltip key={d.date} title={tip}>
                <div
                  aria-label={tip}
                  style={{
                    background: off ? STATE_COLOR.weekend : undefined,
                    borderInlineStart: d.isToday ? `2px solid ${BRAND.navy}` : undefined,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                  }}
                >
                  {d.deadlines.map((x) => (
                    <span
                      key={x.obligationTypeId}
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 10,
                        border: `2px solid ${x.overdue ? STATE_COLOR.overdue : x.pending ? BRAND.navy : BRAND.navy}`,
                        background: x.overdue ? STATE_COLOR.overdue : x.pending ? '#fff' : BRAND.navy,
                      }}
                    />
                  ))}
                </div>
              </Tooltip>
            );
          })}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, fontSize: 11, color: 'rgba(0,0,0,0.55)', marginTop: 2 }}>
          {days.map((d) => (
            <span key={d.date} style={{ textAlign: 'center', fontWeight: d.deadlines.length ? 600 : 400 }}>
              {labelDays.has(d.date) ? d.date.slice(8) : ''}
            </span>
          ))}
        </div>
        <div style={{ marginTop: 8 }}>
          <Legend
            items={[
              { color: BRAND.navy, label: 'Prazo a vencer', outline: true },
              { color: STATE_COLOR.overdue, label: 'Prazo com atraso' },
              { color: BRAND.navy, label: 'Prazo cumprido' },
              { color: '#d5d9e4', label: 'Sem expediente' },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

function DeadlineLine({ row: d, compact, onClick }: { row: DeadlineRow; compact: boolean; onClick: () => void }) {
  const pending = d.total - d.completed;
  const status = (
    <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.6)' }}>
      {pending ? plural(pending, 'pendente', 'pendentes') : <span style={{ color: BRAND.navy, fontWeight: 600 }}>✓ tudo entregue</span>}
      <span style={{ display: 'block' }}>
        {d.overdue ? <OverduePill count={d.overdue} /> : pending ? dueIn(d.daysToDue) : null}
      </span>
    </span>
  );
  return (
    <button
      type="button"
      className="panel-row"
      onClick={onClick}
      aria-label={`Ver as entregas de ${d.name} na tabela`}
      style={{
        display: 'grid',
        gridTemplateColumns: compact ? '56px 1fr auto' : '64px minmax(160px, 1.4fr) minmax(120px, 1fr) 80px 150px',
        alignItems: 'center',
        gap: 16,
        width: '100%',
        padding: '14px 4px',
        border: 0,
        borderTop: '1px solid #eef0f5',
        background: 'transparent',
        textAlign: 'left',
        cursor: 'pointer',
        font: 'inherit',
      }}
    >
      <span>
        <strong style={{ display: 'block', fontSize: 15 }}>{ddmm(d.dueDate)}</strong>
        <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.5)' }}>{weekdayShort(d.dueDate)}</span>
      </span>
      <span>
        <span style={{ display: 'block', fontWeight: 600 }}>{d.name}</span>
        <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.5)' }}>competência {d.competences.join(', ')}</span>
        {compact && <StackedBar completed={d.completed} inProgress={d.inProgress} total={d.total} style={{ marginTop: 6 }} />}
      </span>
      {!compact && <StackedBar completed={d.completed} inProgress={d.inProgress} total={d.total} />}
      <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', textAlign: compact ? 'right' : undefined }}>
        <strong style={{ fontSize: 16 }}>{d.completed}</strong> <span style={{ color: 'rgba(0,0,0,0.55)' }}>de {d.total}</span>
        {compact && <span style={{ display: 'block' }}>{status}</span>}
      </span>
      {!compact && status}
    </button>
  );
}

function DeliveryLine({
  d,
  compact,
  selectable,
  checked,
  onCheck,
  onOpen,
}: {
  d: PanelDelivery;
  compact: boolean;
  selectable: boolean;
  checked: boolean;
  onCheck: (v: boolean) => void;
  onOpen: () => void;
}) {
  const cnpj = formatCnpj(d.unit.cnpj) ?? 'CNPJ a cadastrar';
  const state = d.overdue ? (
    <Space size={6} wrap>
      <OverduePill count={1} label="Atrasado" />
      <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.6)' }}>
        {STATUS_LABEL[d.status].toLowerCase()}
        {d.forecastDate && ` · previsão ${ddmm(d.forecastDate)}`}
      </span>
    </Space>
  ) : (
    <Space size={6} wrap>
      <StatusBadge status={d.status} />
      {d.forecastDate && d.status !== 'COMPLETED' && <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.6)' }}>previsão {ddmm(d.forecastDate)}</span>}
    </Space>
  );
  return (
    <div
      className="panel-row"
      style={{
        display: 'grid',
        gridTemplateColumns: compact ? '28px 1fr' : '28px minmax(180px, 1.5fr) minmax(150px, 1.2fr) 90px 130px minmax(170px, 1.2fr)',
        alignItems: 'center',
        gap: 12,
        padding: '12px 24px',
        borderTop: '1px solid #eef0f5',
        background: checked ? '#f0f3ff' : undefined,
      }}
    >
      <span>
        {selectable && d.status !== 'COMPLETED' && (
          <Checkbox checked={checked} onChange={(e) => onCheck(e.target.checked)} aria-label={`Selecionar ${d.obligationType.name} de ${d.unit.name}`} />
        )}
      </span>
      <button type="button" onClick={onOpen} style={{ all: 'unset', cursor: 'pointer', display: compact ? 'block' : 'contents' }}>
        <span style={{ display: 'block' }}>
          <span style={{ display: 'block', fontWeight: 600 }}>{d.unit.name}</span>
          <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.55)' }}>
            {d.client?.name ?? 'Sem cliente'} · {cnpj}
          </span>
        </span>
        <span style={{ display: 'block' }}>
          <span style={{ display: 'block' }}>{d.obligationType.name}</span>
          <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.55)' }}>competência {competenceLabel(d.competence)}</span>
        </span>
        <span style={{ display: 'block', whiteSpace: 'nowrap' }}>
          {compact && 'Prazo '}
          <strong>{ddmm(d.dueDate)}</strong> <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.55)' }}>{weekdayShort(d.dueDate)}</span>
          {compact && ` · ${d.assignee?.name ?? 'sem responsável'}`}
        </span>
        {!compact && <span style={{ display: 'block' }}>{d.assignee?.name ?? <Typography.Text type="secondary">sem responsável</Typography.Text>}</span>}
        <span style={{ display: 'block', marginTop: compact ? 4 : 0 }}>{state}</span>
      </button>
    </div>
  );
}

/** Data de vencimento pela regra do tipo (espelha a API; a API decide). */
function ruleDueDate(t: PanelOptions['obligationTypes'][number] | undefined, c: Competence | null) {
  if (!t?.dueDay || !c) return null;
  const base = dayjs(`${c.year}-${String(c.month).padStart(2, '0')}-01`).add(t.dueMonthOffset, 'month');
  return base.date(Math.min(t.dueDay, base.daysInMonth()));
}

interface NewDeliveryForm {
  unitId: string;
  obligationTypeId: string;
  competence: Dayjs;
  dueDate: Dayjs | null;
  assigneeId?: string | null;
  notes?: string;
}

function NewDeliveryModal({
  open,
  options,
  defaultCompetence,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  options: PanelOptions;
  defaultCompetence: Competence;
  saving: boolean;
  onClose: () => void;
  onSubmit: (v: NewDeliveryInput) => Promise<void>;
}) {
  const [form] = Form.useForm<NewDeliveryForm>();
  const unitId = Form.useWatch('unitId', form);
  const typeId = Form.useWatch('obligationTypeId', form);
  const comp = Form.useWatch('competence', form);
  const type = options.obligationTypes.find((t) => t.id === typeId);
  const competence = comp ? { month: comp.month() + 1, year: comp.year() } : null;

  // Vencimento sugerido pela regra sempre que obrigação ou competência mudam.
  useEffect(() => {
    const due = ruleDueDate(type, competence);
    if (due) form.setFieldValue('dueDate', due);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeId, comp?.valueOf()]);

  // Responsável sugerido: o do estabelecimento.
  useEffect(() => {
    const u = options.units.find((x) => x.id === unitId);
    if (u) form.setFieldValue('assigneeId', u.responsibleId ?? null);
  }, [unitId, options.units, form]);

  const unitGroups = useMemo(() => {
    const map = new Map<string, { label: string; options: { value: string; label: string }[] }>();
    for (const u of options.units.filter((x) => x.active)) {
      const g = u.clientName ?? 'Sem cliente';
      if (!map.has(g)) map.set(g, { label: g, options: [] });
      map.get(g)!.options.push({ value: u.id, label: `${u.code} · ${u.name}` });
    }
    return [...map.values()];
  }, [options.units]);

  const assignees = options.assignees.filter((a) => !unitId || a.unitIds.includes(unitId));

  return (
    <Modal
      open={open}
      title="Nova entrega"
      okText="Criar entrega"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
    >
      <Form<NewDeliveryForm>
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={{ competence: dayjs(`${defaultCompetence.year}-${String(defaultCompetence.month).padStart(2, '0')}-01`) }}
        onFinish={(v) =>
          onSubmit({
            unitId: v.unitId,
            obligationTypeId: v.obligationTypeId,
            month: v.competence.month() + 1,
            year: v.competence.year(),
            dueDate: v.dueDate ? v.dueDate.format('YYYY-MM-DD') : null,
            assigneeId: v.assigneeId ?? null,
            notes: v.notes?.trim() || null,
          })
        }
      >
        <Form.Item name="unitId" label="Estabelecimento" rules={[{ required: true, message: 'Escolha o estabelecimento' }]}>
          <Select showSearch optionFilterProp="label" placeholder="Escolha" options={unitGroups} />
        </Form.Item>
        <Form.Item name="obligationTypeId" label="Obrigação" rules={[{ required: true, message: 'Escolha a obrigação' }]}>
          <Select showSearch optionFilterProp="label" placeholder="Escolha" options={options.obligationTypes.map((t) => ({ value: t.id, label: t.name }))} />
        </Form.Item>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="competence" label="Competência" rules={[{ required: true, message: 'Informe a competência' }]}>
              <DatePicker picker="month" format="MM/YYYY" allowClear={false} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="dueDate"
              label="Vencimento"
              extra={type ? (type.dueDay ? 'Sugerido pela regra da obrigação' : 'Esta obrigação não tem regra: informe a data') : undefined}
              rules={[{ required: !!type && !type.dueDay, message: 'Informe o vencimento' }]}
            >
              <DatePicker format="DD/MM/YYYY" placeholder="DD/MM/AAAA" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="assigneeId" label="Responsável" extra="Só aparecem pessoas com acesso ao estabelecimento.">
          <Select allowClear placeholder="Sem responsável" options={assignees.map((a) => ({ value: a.id, label: a.name }))} />
        </Form.Item>
        <Form.Item name="notes" label="Observação">
          <Input.TextArea rows={2} maxLength={1000} placeholder="Opcional" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** Gera as entregas de uma competência, com prévia antes de confirmar. */
function GenerateModal({
  open,
  defaultCompetence,
  run,
  onClose,
}: {
  open: boolean;
  defaultCompetence: Competence;
  run: (b: { month: number; year: number; dryRun: boolean }) => Promise<GenerateResult>;
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const [comp, setComp] = useState<Competence>(defaultCompetence);
  const [preview, setPreview] = useState<GenerateResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setComp(defaultCompetence);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setPreview(null);
    setError(null);
    run({ ...comp, dryRun: true })
      .then((r) => alive && setPreview(r))
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, comp.month, comp.year]);

  const confirm = async () => {
    setBusy(true);
    try {
      const r = await run({ ...comp, dryRun: false });
      message.success(`${plural(r.created, 'entrega criada', 'entregas criadas')} para a competência ${competenceLabel(comp)}`);
      onClose();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Gerar entregas da competência"
      okText={preview?.toCreate ? `Gerar ${plural(preview.toCreate, 'entrega', 'entregas')}` : 'Gerar'}
      okButtonProps={{ disabled: !preview?.toCreate }}
      cancelText="Fechar"
      confirmLoading={busy}
      onOk={confirm}
      onCancel={onClose}
      destroyOnHidden
    >
      <Typography.Paragraph type="secondary">
        Cria, para cada estabelecimento ativo, as obrigações que se aplicam ao mês, com o vencimento da regra e o
        responsável do estabelecimento. O que já existe não é duplicado.
      </Typography.Paragraph>
      <Space style={{ marginBottom: 16 }}>
        <CalendarOutlined />
        Competência
        <DatePicker
          picker="month"
          format="MM/YYYY"
          allowClear={false}
          value={dayjs(`${comp.year}-${String(comp.month).padStart(2, '0')}-01`)}
          onChange={(d) => d && setComp({ month: d.month() + 1, year: d.year() })}
        />
      </Space>
      {error ? (
        <Alert type="error" showIcon message={error} />
      ) : !preview ? (
        <Skeleton active paragraph={{ rows: 2 }} />
      ) : (
        <Space direction="vertical" style={{ width: '100%' }}>
          <Alert
            type={preview.toCreate ? 'info' : 'success'}
            showIcon
            message={
              preview.toCreate
                ? `${plural(preview.toCreate, 'entrega será criada', 'entregas serão criadas')}.`
                : 'Nada a gerar: as entregas desta competência já existem.'
            }
            description={preview.existing ? `${plural(preview.existing, 'já existia', 'já existiam')} e ${preview.existing === 1 ? 'fica' : 'ficam'} como está.` : undefined}
          />
          {preview.withoutRule.length > 0 && (
            <Alert type="warning" showIcon message={`Sem regra de prazo (lance com "Nova entrega"): ${preview.withoutRule.join(', ')}`} />
          )}
          {preview.notApplicable.length > 0 && (
            <Typography.Text type="secondary">Não se aplicam a esta competência: {preview.notApplicable.join(', ')}.</Typography.Text>
          )}
        </Space>
      )}
    </Modal>
  );
}
