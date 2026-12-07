import { Card, DatePicker, Descriptions, Flex, Select, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import { useState } from 'react';
import { useAuditController, useUserOptions } from '../../../controllers/useAdminControllers';
import { useAuthController } from '../../../controllers/useAuthController';
import { ACTION_LABEL, fmtDateTime, RESOURCE_LABEL } from '../../../models/labels';
import type { AuditLog } from '../../../models/types';
import { PageHeader, QueryError } from '../../components/common';

const ACTION_COLOR: Record<string, string> = {
  CREATE: 'green',
  UPDATE: 'blue',
  ACTIVATE: 'cyan',
  DEACTIVATE: 'orange',
  LOGIN_FAILED: 'red',
  PASSWORD_RESET: 'purple',
  PERMISSION_CHANGE: 'magenta',
};

export function AuditPage() {
  const { can } = useAuthController();
  const [userId, setUserId] = useState<string>();
  const [action, setAction] = useState<string>();
  const [resourceType, setResourceType] = useState<string>();
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const users = useUserOptions(can('users.view'));

  const q = useAuditController({
    userId,
    action,
    resourceType,
    from: range?.[0]?.format('YYYY-MM-DD'),
    to: range?.[1]?.format('YYYY-MM-DD'),
    page,
    pageSize,
  });

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  const columns: ColumnsType<AuditLog> = [
    { title: 'Data/hora', dataIndex: 'createdAt', width: 150, render: fmtDateTime },
    {
      title: 'Usuário',
      key: 'user',
      render: (_, a) => a.user?.name ?? <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Ação',
      dataIndex: 'action',
      width: 190,
      render: (a: string) => <Tag color={ACTION_COLOR[a]}>{ACTION_LABEL[a] ?? a}</Tag>,
    },
    { title: 'Módulo', dataIndex: 'resourceType', width: 150, render: (r: string) => RESOURCE_LABEL[r] ?? r },
    { title: 'Resumo', key: 'summary', responsive: ['md'], render: (_, a) => summarize(a) },
  ];

  return (
    <>
      <PageHeader title="Auditoria" subtitle="Registro das ações administrativas e de acesso" />
      <Card>
        <Flex gap={8} wrap style={{ marginBottom: 16 }}>
          {can('users.view') && (
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Usuário"
              value={userId}
              onChange={reset(setUserId)}
              options={users.data}
              style={{ flex: '1 1 200px', maxWidth: 260 }}
            />
          )}
          <Select
            allowClear
            placeholder="Ação"
            value={action}
            onChange={reset(setAction)}
            options={Object.entries(ACTION_LABEL).map(([value, label]) => ({ value, label }))}
            style={{ flex: '1 1 180px', maxWidth: 220 }}
          />
          <Select
            allowClear
            placeholder="Módulo"
            value={resourceType}
            onChange={reset(setResourceType)}
            options={Object.entries(RESOURCE_LABEL).map(([value, label]) => ({ value, label }))}
            style={{ flex: '1 1 160px', maxWidth: 200 }}
          />
          <DatePicker.RangePicker
            format="DD/MM/YYYY"
            value={range}
            onChange={reset(setRange)}
            placeholder={['De', 'Até']}
            style={{ flex: '1 1 240px', maxWidth: 280 }}
          />
        </Flex>
        {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
        <Table
          rowKey="id"
          size="middle"
          columns={columns}
          dataSource={q.data?.items}
          loading={q.isFetching}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Nenhum registro no período' }}
          expandable={{
            expandedRowRender: (a) => <AuditDetails log={a} />,
            rowExpandable: (a) => !!a.details || !!a.ipAddress,
          }}
          pagination={{
            current: page,
            pageSize,
            total: q.data?.total,
            showSizeChanger: true,
            showTotal: (t) => `${t} registro(s)`,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            },
          }}
        />
      </Card>
    </>
  );
}

type Changes = Record<string, { from: unknown; to: unknown }>;

const FIELD_LABEL: Record<string, string> = {
  name: 'Nome',
  email: 'E-mail',
  role: 'Perfil',
  unitIds: 'Estabelecimentos',
  code: 'Código',
  companyName: 'Empresa',
  groupName: 'Grupo',
  address: 'Endereço',
  description: 'Descrição',
  dueDay: 'Dia do vencimento',
  dueMonthOffset: 'Meses após a competência',
  recurrence: 'Recorrência',
  wasTemporary: 'Era senha temporária',
};

const show = (v: unknown) =>
  Array.isArray(v)
    ? `${v.length} item(ns)`
    : typeof v === 'boolean'
      ? v
        ? 'Sim'
        : 'Não'
      : v === null || v === ''
        ? '—'
        : String(v);

function isChanges(d: unknown): d is Changes {
  return (
    !!d &&
    typeof d === 'object' &&
    Object.values(d).every((v) => v && typeof v === 'object' && 'from' in v && 'to' in v)
  );
}

function summarize(a: AuditLog): string {
  const d = a.details as Record<string, unknown> | null;
  if (!d) return '';
  if (isChanges(d)) return `Alterou ${Object.keys(d).map((k) => FIELD_LABEL[k] ?? k).join(', ')}`;
  if (Array.isArray(d.added) || Array.isArray(d.removed)) {
    const add = (d.added as string[]).length;
    const rem = (d.removed as string[]).length;
    return `${d.role}: +${add} / −${rem} permissões`;
  }
  return String(d.name ?? d.code ?? d.email ?? '');
}

function AuditDetails({ log }: { log: AuditLog }) {
  const d = log.details;
  return (
    <Descriptions size="small" column={1} bordered>
      {isChanges(d) &&
        Object.entries(d).map(([k, v]) => (
          <Descriptions.Item key={k} label={FIELD_LABEL[k] ?? k}>
            {show(v.from)} → <strong>{show(v.to)}</strong>
          </Descriptions.Item>
        ))}
      {!isChanges(d) && d !== null && typeof d === 'object' &&
        Object.entries(d as Record<string, unknown>).map(([k, v]) => (
          <Descriptions.Item key={k} label={FIELD_LABEL[k] ?? k}>
            {Array.isArray(v) ? (v.length ? v.map((x) => <Tag key={String(x)}>{String(x)}</Tag>) : '—') : show(v)}
          </Descriptions.Item>
        ))}
      {log.ipAddress && <Descriptions.Item label="IP">{log.ipAddress}</Descriptions.Item>}
    </Descriptions>
  );
}
