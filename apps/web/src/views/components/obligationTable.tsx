import { EditOutlined, ExclamationCircleOutlined, HistoryOutlined } from '@ant-design/icons';
import { App, Button, DatePicker, Input, Popover, Select, Space, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import { useDeliveryActions } from '../../controllers/useDeliveriesController';
import { formatCnpj } from '../../models/cnpj';
import { competenceLabel, STATUS_LABEL } from '../../models/labels';
import type { DeliveryStatus, PanelDelivery } from '../../models/types';
import { BRAND } from '../brand';
import { StatusPill } from './deliveries';
import { ddmm, StackedBar, STATE_COLOR, weekdayShort } from './panel';

const STATUSES: DeliveryStatus[] = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'];

interface Group {
  key: string;
  name: string;
  dueDate: string;
  competence: PanelDelivery['competence'];
  items: PanelDelivery[];
}

/**
 * Acompanhamento por obrigação (ex.: DAM): empresa, quem faz, status em cores
 * (verde concluída · amarelo em andamento · vermelho pendente), observação e quem atualizou.
 * Status e observação podem ser alterados na própria linha por quem tem permissão.
 */
export function ObligationTables({
  items,
  canEdit,
  selectable,
  selected,
  onSelectionChange,
  onOpen,
}: {
  items: PanelDelivery[];
  canEdit: (d: PanelDelivery) => boolean;
  selectable: boolean;
  selected: Set<string>;
  onSelectionChange: (next: Set<string>) => void;
  onOpen: (d: PanelDelivery) => void;
}) {
  const { message } = App.useApp();
  const update = useDeliveryActions();
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const d of items) {
      const key = `${d.dueDate}|${d.obligationType.name}`;
      const g = map.get(key) ?? { key, name: d.obligationType.name, dueDate: d.dueDate, competence: d.competence, items: [] };
      g.items.push(d);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => a.key.localeCompare(b.key, 'pt-BR'));
  }, [items]);

  const changeStatus = async (d: PanelDelivery, status: DeliveryStatus) => {
    setBusy(d.id);
    try {
      await update.mutateAsync({ id: d.id, status });
      message.success(`${d.obligationType.name} · ${d.unit.name}: ${STATUS_LABEL[status].toLowerCase()}`);
      // Em andamento: já pede a previsão e o que está atrapalhando.
      if (status === 'IN_PROGRESS') setEditing(d.id);
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const columns: TableColumnsType<PanelDelivery> = [
    {
      title: 'Empresa',
      key: 'unit',
      render: (_, d) => (
        <>
          <Typography.Text strong style={{ display: 'block' }}>
            {d.unit.name}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {d.client?.name ?? 'Sem cliente'} · {formatCnpj(d.unit.cnpj) ?? 'CNPJ a cadastrar'}
          </Typography.Text>
        </>
      ),
    },
    {
      title: 'Quem faz',
      key: 'assignee',
      width: 160,
      render: (_, d) => d.assignee?.name ?? <Typography.Text type="secondary">sem responsável</Typography.Text>,
    },
    {
      title: 'Status',
      key: 'status',
      width: 190,
      render: (_, d) => (
        <Space direction="vertical" size={4}>
          {canEdit(d) ? (
            <Select<DeliveryStatus>
              size="small"
              value={d.status}
              loading={busy === d.id}
              disabled={busy === d.id}
              aria-label={`Status de ${d.obligationType.name} em ${d.unit.name}`}
              onChange={(s) => changeStatus(d, s)}
              variant="borderless"
              popupMatchSelectWidth={false}
              labelRender={({ value }) => <StatusPill status={value as DeliveryStatus} />}
              options={STATUSES.map((s) => ({ value: s, label: <StatusPill status={s} /> }))}
              style={{ minWidth: 150, marginInlineStart: -8 }}
            />
          ) : (
            <StatusPill status={d.status} />
          )}
          {d.overdue && (
            <span style={{ fontSize: 12, fontWeight: 600, color: STATE_COLOR.overdue }}>
              <ExclamationCircleOutlined /> Atrasada ({ddmm(d.dueDate)})
            </span>
          )}
        </Space>
      ),
    },
    {
      title: 'Observação',
      key: 'notes',
      width: 280,
      render: (_, d) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {d.forecastDate && d.status !== 'COMPLETED' && (
              <Typography.Text style={{ display: 'block', fontSize: 13 }}>
                Previsão: <strong>{dayjs(d.forecastDate).format('DD/MM')}</strong> ({weekdayShort(d.forecastDate)})
              </Typography.Text>
            )}
            {d.notes ? (
              <Typography.Paragraph ellipsis={{ rows: 2, tooltip: d.notes }} style={{ margin: 0, fontSize: 13 }}>
                {d.notes}
              </Typography.Paragraph>
            ) : (
              !d.forecastDate && <Typography.Text type="secondary" style={{ fontSize: 13 }}>—</Typography.Text>
            )}
          </div>
          {canEdit(d) && (
            <Popover
              trigger="click"
              open={editing === d.id}
              onOpenChange={(v) => setEditing(v ? d.id : null)}
              destroyOnHidden
              title={d.status === 'IN_PROGRESS' ? 'Em andamento: até que dia? Algo atrapalhando?' : 'Observação'}
              content={<ObservationForm d={d} onDone={() => setEditing(null)} />}
            >
              <Button size="small" type="text" icon={<EditOutlined />} aria-label={`Editar observação de ${d.unit.name}`} />
            </Popover>
          )}
        </div>
      ),
    },
    {
      title: 'Atualizado por',
      key: 'lastUpdate',
      width: 160,
      render: (_, d) =>
        d.lastUpdate ? (
          <>
            <Typography.Text style={{ display: 'block' }}>{d.lastUpdate.by.name}</Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {dayjs(d.lastUpdate.at).format('DD/MM [às] HH:mm')}
            </Typography.Text>
          </>
        ) : (
          <Typography.Text type="secondary">—</Typography.Text>
        ),
    },
    {
      key: 'history',
      width: 48,
      render: (_, d) => (
        <Button size="small" type="text" icon={<HistoryOutlined />} onClick={() => onOpen(d)} aria-label={`Detalhes e histórico de ${d.unit.name}`} />
      ),
    },
  ];

  return (
    <>
      {groups.map((g) => {
        const done = g.items.filter((d) => d.status === 'COMPLETED').length;
        const doing = g.items.filter((d) => d.status === 'IN_PROGRESS').length;
        const ids = g.items.map((d) => d.id);
        return (
          <section key={g.key} aria-label={`${g.name}, prazo ${ddmm(g.dueDate)}`} style={{ borderTop: '1px solid var(--em-border)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 16px', padding: '14px 24px 10px' }}>
              <span style={{ flex: '1 1 260px' }}>
                <strong style={{ fontSize: 17, color: BRAND.ink }}>{g.name}</strong>
                <span style={{ color: 'var(--em-text-3)', marginInlineStart: 8 }}>
                  prazo {ddmm(g.dueDate)} ({weekdayShort(g.dueDate)}) · competência {competenceLabel(g.competence)}
                </span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 1 280px' }}>
                <StackedBar completed={done} inProgress={doing} total={g.items.length} style={{ flex: 1, minWidth: 100 }} />
                <span style={{ whiteSpace: 'nowrap' }}>
                  <strong>{done}</strong> de {g.items.length} concluídas
                </span>
              </span>
            </div>
            <Table<PanelDelivery>
              rowKey="id"
              size="middle"
              pagination={false}
              columns={columns}
              dataSource={g.items}
              scroll={{ x: 1000 }}
              tableLayout="fixed"
              rowClassName={(d) => (d.overdue ? 'row-overdue' : '')}
              rowSelection={
                selectable
                  ? {
                      selectedRowKeys: ids.filter((id) => selected.has(id)),
                      getCheckboxProps: (d) => ({ disabled: d.status === 'COMPLETED', 'aria-label': `Selecionar ${d.unit.name}` }),
                      onChange: (keys) => {
                        const next = new Set([...selected].filter((id) => !ids.includes(id)));
                        for (const k of keys) next.add(String(k));
                        onSelectionChange(next);
                      },
                    }
                  : undefined
              }
            />
          </section>
        );
      })}
    </>
  );
}

/** Previsão + observação ("até que dia", "o que está atrapalhando"). */
function ObservationForm({ d, onDone }: { d: PanelDelivery; onDone: () => void }) {
  const { message } = App.useApp();
  const update = useDeliveryActions();
  const [forecast, setForecast] = useState<Dayjs | null>(d.forecastDate ? dayjs(d.forecastDate) : null);
  const [notes, setNotes] = useState(d.notes ?? '');

  const save = async () => {
    try {
      await update.mutateAsync({
        id: d.id,
        forecastDate: forecast ? forecast.format('YYYY-MM-DD') : null,
        notes: notes.trim() || null,
      });
      message.success('Observação salva');
      onDone();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  return (
    <div style={{ width: 320, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <label>
        <Typography.Text style={{ display: 'block', marginBottom: 4 }}>Previsão de conclusão</Typography.Text>
        <DatePicker value={forecast} onChange={setForecast} format="DD/MM/YYYY" style={{ width: '100%' }} placeholder="Até que dia?" />
      </label>
      <label>
        <Typography.Text style={{ display: 'block', marginBottom: 4 }}>Observação</Typography.Text>
        <Input.TextArea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          autoSize={{ minRows: 3, maxRows: 6 }}
          maxLength={1000}
          showCount
          placeholder="Ex.: aguardando notas do cliente; falta a guia do mês anterior…"
        />
      </label>
      <Space style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onDone}>Cancelar</Button>
        <Button type="primary" loading={update.isPending} onClick={save}>
          Salvar
        </Button>
      </Space>
    </div>
  );
}
