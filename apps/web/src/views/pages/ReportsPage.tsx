import { DownloadOutlined, PrinterOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Card, Col, DatePicker, Empty, Flex, Input, Row, Select, Space, Statistic, Table, Tag, Typography, Button, Alert } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import { useAuthController } from '../../controllers/useAuthController';
import { ReportsApi, type ReportRow, type ReportSituation } from '../../models/api';
import { formatCnpj } from '../../models/cnpj';
import { fmtDateKey, STATUS_LABEL } from '../../models/labels';
import { BRAND } from '../brand';
import { PageHeader, QueryError } from '../components/common';

const SITUATION: Record<ReportSituation, { label: string; color: string }> = {
  OVERDUE: { label: 'Atrasada', color: 'red' },
  PENDING: { label: 'No prazo (pendente)', color: 'gold' },
  COMPLETED_ON_TIME: { label: 'Concluída no prazo', color: 'green' },
  COMPLETED_LATE: { label: 'Concluída com atraso', color: 'orange' },
};

const situationText = (r: ReportRow) =>
  r.daysLate > 0 ? `${SITUATION[r.situation].label} (${r.daysLate} ${r.daysLate === 1 ? 'dia' : 'dias'})` : SITUATION[r.situation].label;

const monthLabel = (ym: string) => dayjs(`${ym}-01`).format('MM/YYYY');

/** Baixa o relatório em CSV (abre direto no Excel em português: separador ";" e acentos em UTF-8). */
function downloadCsv(rows: ReportRow[], from: string, to: string) {
  const header = [
    'Cliente', 'Empresa', 'Estabelecimento', 'CNPJ', 'Obrigação', 'Competência', 'Prazo', 'Previsão',
    'Status', 'Situação', 'Dias de atraso', 'Concluída em', 'Responsável', 'Observação',
  ];
  const cell = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r) =>
    [
      r.client, r.company, `${r.unit.code} · ${r.unit.name}`, formatCnpj(r.unit.cnpj), r.obligation.name, r.competence,
      fmtDateKey(r.dueDate), r.forecastDate ? fmtDateKey(r.forecastDate) : '', STATUS_LABEL[r.status],
      SITUATION[r.situation].label, r.daysLate || '', r.completedOn ? fmtDateKey(r.completedOn) : '',
      r.assignee?.name ?? 'Sem responsável', r.notes,
    ]
      .map(cell)
      .join(';'),
  );
  const blob = new Blob(['﻿' + [header.join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `relatorio-em-dia_${from}${from === to ? '' : `_a_${to}`}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Relatório de entregas: cada auxiliar vê as suas; a coordenação vê a equipe. */
export function ReportsPage() {
  const { user } = useAuthController();
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('month'), dayjs().startOf('month')]);
  const [situation, setSituation] = useState<ReportSituation | undefined>();
  const [obligation, setObligation] = useState<string | undefined>();
  const [unit, setUnit] = useState<string | undefined>();
  const [assignee, setAssignee] = useState<string | undefined>();
  const [search, setSearch] = useState('');
  /** Na impressão a tabela mostra todas as linhas (sem paginação). */
  const [printing, setPrinting] = useState(false);
  const print = () => {
    setPrinting(true);
    setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 100);
  };

  const from = range[0].format('YYYY-MM');
  const to = range[1].format('YYYY-MM');
  const q = useQuery({ queryKey: ['reports', 'deliveries', from, to], queryFn: () => ReportsApi.deliveries(from, to) });
  const r = q.data;
  const team = r?.scope === 'team';

  const options = useMemo(() => {
    const uniq = (list: { value: string; label: string }[]) =>
      [...new Map(list.map((o) => [o.value, o])).values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
    const items = r?.items ?? [];
    return {
      obligations: uniq(items.map((i) => ({ value: i.obligation.id, label: i.obligation.name }))),
      units: uniq(items.map((i) => ({ value: i.unit.id, label: `${i.unit.code} · ${i.unit.name}` }))),
      assignees: uniq(items.map((i) => ({ value: i.assignee?.id ?? 'none', label: i.assignee?.name ?? 'Sem responsável' }))),
    };
  }, [r]);

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    const digits = s.replace(/\D/g, '');
    return (r?.items ?? []).filter(
      (i) =>
        (!situation || i.situation === situation) &&
        (!obligation || i.obligation.id === obligation) &&
        (!unit || i.unit.id === unit) &&
        (!assignee || (i.assignee?.id ?? 'none') === assignee) &&
        (!s ||
          [i.client, i.company, i.unit.name, i.obligation.name, i.notes].some((t) => t?.toLowerCase().includes(s)) ||
          (digits.length >= 3 && (i.unit.cnpj ?? '').includes(digits))),
    );
  }, [r, situation, obligation, unit, assignee, search]);

  const summary = useMemo(() => {
    const n = (k: ReportSituation) => rows.filter((i) => i.situation === k).length;
    const onTime = n('COMPLETED_ON_TIME');
    const late = n('COMPLETED_LATE');
    return { total: rows.length, onTime, late, pending: n('PENDING'), overdue: n('OVERDUE'), rate: onTime + late ? Math.round((onTime / (onTime + late)) * 100) : null };
  }, [rows]);

  const columns: ColumnsType<ReportRow> = [
    {
      title: 'Estabelecimento',
      render: (_, i) => (
        <span>
          <strong>{i.unit.name}</strong>
          <br />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {[i.company ?? i.client, formatCnpj(i.unit.cnpj)].filter(Boolean).join(' · ')}
          </Typography.Text>
        </span>
      ),
    },
    { title: 'Obrigação', render: (_, i) => `${i.obligation.name} · ${i.competence}` },
    { title: 'Prazo', width: 110, dataIndex: 'dueDate', render: (v: string) => fmtDateKey(v), sorter: (a, b) => a.dueDate.localeCompare(b.dueDate), defaultSortOrder: 'ascend' },
    { title: 'Concluída em', width: 120, dataIndex: 'completedOn', render: (v: string | null) => (v ? fmtDateKey(v) : '—') },
    { title: 'Situação', width: 230, render: (_, i) => <Tag color={SITUATION[i.situation].color} style={{ whiteSpace: 'normal' }}>{situationText(i)}</Tag> },
    ...(team ? [{ title: 'Responsável', render: (_: unknown, i: ReportRow) => i.assignee?.name ?? <Typography.Text type="secondary">Sem responsável</Typography.Text> }] : []),
    { title: 'Observação', dataIndex: 'notes', render: (v: string | null) => v ?? '', ellipsis: true },
  ];

  const period = from === to ? monthLabel(from) : `${monthLabel(from)} a ${monthLabel(to)}`;

  return (
    <>
      <PageHeader
        title="Relatório de entregas"
        subtitle={team ? 'Entregas da equipe por mês de vencimento' : 'Suas entregas por mês de vencimento'}
        extra={
          <Space className="no-print" wrap>
            <Button icon={<DownloadOutlined />} disabled={!rows.length} onClick={() => downloadCsv(rows, from, to)}>
              Baixar Excel
            </Button>
            <Button icon={<PrinterOutlined />} disabled={!rows.length} onClick={print}>
              Imprimir / PDF
            </Button>
          </Space>
        }
      />

      <div className="print-only" style={{ marginBottom: 12 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {BRAND.company} · Relatório de entregas
        </Typography.Title>
        <Typography.Text>
          Vencimento: {period} · {team ? 'Equipe' : user?.name} · Emitido em {dayjs().format('DD/MM/YYYY HH:mm')}
        </Typography.Text>
      </div>

      <Card className="no-print" style={{ marginBottom: 16 }}>
        <Flex wrap gap={12}>
          <DatePicker.RangePicker
            picker="month"
            format="MM/YYYY"
            allowClear={false}
            value={range}
            onChange={(v) => v?.[0] && v[1] && setRange([v[0], v[1]])}
            aria-label="Período de vencimento"
          />
          <Select
            allowClear
            placeholder="Situação"
            style={{ minWidth: 200 }}
            value={situation}
            onChange={setSituation}
            options={(Object.keys(SITUATION) as ReportSituation[]).map((k) => ({ value: k, label: SITUATION[k].label }))}
          />
          <Select allowClear showSearch optionFilterProp="label" placeholder="Obrigação" style={{ minWidth: 180 }} value={obligation} onChange={setObligation} options={options.obligations} />
          <Select allowClear showSearch optionFilterProp="label" placeholder="Estabelecimento" style={{ minWidth: 220 }} value={unit} onChange={setUnit} options={options.units} />
          {team && (
            <Select allowClear showSearch optionFilterProp="label" placeholder="Responsável" style={{ minWidth: 180 }} value={assignee} onChange={setAssignee} options={options.assignees} />
          )}
          <Input.Search allowClear placeholder="Buscar empresa, CNPJ ou observação" style={{ width: 280 }} onSearch={setSearch} onChange={(e) => !e.target.value && setSearch('')} />
        </Flex>
      </Card>

      {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
      {r?.truncated && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="O período tem muitas entregas: mostrando as 5.000 primeiras. Diminua o período para ver todas." />
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {[
          { title: 'Entregas', value: summary.total },
          { title: 'Concluídas no prazo', value: summary.onTime, color: '#3f8600' },
          { title: 'Concluídas com atraso', value: summary.late, color: '#d46b08' },
          { title: 'Pendentes no prazo', value: summary.pending },
          { title: 'Atrasadas', value: summary.overdue, color: summary.overdue ? '#cf1322' : undefined },
          { title: '% no prazo', value: summary.rate ?? '—', suffix: summary.rate === null ? undefined : '%' },
        ].map((s) => (
          <Col key={s.title} xs={12} md={8} xl={4}>
            <Card size="small" loading={q.isLoading}>
              <Statistic title={s.title} value={s.value} suffix={s.suffix} valueStyle={{ color: s.color ?? BRAND.ink }} />
            </Card>
          </Col>
        ))}
      </Row>

      {team && !!r?.byAssignee.length && !assignee && (
        <Card title="Por colaboradora" size="small" style={{ marginBottom: 16 }}>
          <Table
            size="small"
            rowKey="name"
            pagination={false}
            dataSource={r.byAssignee}
            columns={[
              { title: 'Colaboradora', dataIndex: 'name' },
              { title: 'Entregas', dataIndex: 'total', align: 'right' },
              { title: 'No prazo', dataIndex: 'completedOnTime', align: 'right' },
              { title: 'Com atraso', dataIndex: 'completedLate', align: 'right' },
              { title: 'Pendentes', dataIndex: 'pending', align: 'right' },
              { title: 'Atrasadas', dataIndex: 'overdue', align: 'right', render: (n: number) => (n ? <Typography.Text type="danger" strong>{n}</Typography.Text> : 0) },
              { title: '% no prazo', dataIndex: 'onTimeRate', align: 'right', render: (v: number | null) => (v === null ? '—' : `${v}%`) },
            ]}
          />
        </Card>
      )}

      <Card size="small">
        <Table
          size="small"
          rowKey="id"
          loading={q.isLoading}
          dataSource={rows}
          columns={columns}
          scroll={{ x: 1100 }}
          pagination={printing ? false : { pageSize: 50, showSizeChanger: false, hideOnSinglePage: true, showTotal: (t) => `${t} entregas` }}
          locale={{ emptyText: <Empty description={`Nenhuma entrega com vencimento em ${period}`} /> }}
        />
      </Card>
    </>
  );
}
