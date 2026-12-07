import { EditOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import {
  App,
  Button,
  Card,
  Col,
  Flex,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { useObligationTypesController } from '../../../controllers/useAdminControllers';
import { useAuthController } from '../../../controllers/useAuthController';
import { useDebounced } from '../../../controllers/useDebounced';
import { dueRuleLabel, RECURRENCE_LABEL } from '../../../models/labels';
import type { ObligationType, ObligationTypeInput } from '../../../models/types';
import { ActiveTag, PageHeader, QueryError } from '../../components/common';

export function ObligationTypesPage() {
  const { message } = App.useApp();
  const { can } = useAuthController();
  // A coordenação consulta as regras; só quem tem obligations.manage altera.
  const canManage = can('obligations.manage');
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<string>('true');
  const debounced = useDebounced(search);
  const ctl = useObligationTypesController({ search: debounced, active });
  const [editing, setEditing] = useState<ObligationType | 'new' | null>(null);

  const onStatus = async (o: ObligationType) => {
    try {
      await ctl.setStatus.mutateAsync({ id: o.id, active: !o.active });
      message.success(o.active ? 'Tipo inativado' : 'Tipo reativado');
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const columns: ColumnsType<ObligationType> = [
    {
      title: 'Obrigação',
      key: 'name',
      render: (_, o) => (
        <div>
          <Typography.Text strong>{o.name}</Typography.Text>
          {o.description && (
            <div>
              <Typography.Text type="secondary">{o.description}</Typography.Text>
            </div>
          )}
        </div>
      ),
    },
    { title: 'Prazo', key: 'rule', render: (_, o) => dueRuleLabel(o.dueDay, o.dueMonthOffset), width: 220 },
    {
      title: 'Recorrência',
      dataIndex: 'recurrence',
      width: 130,
      responsive: ['md'],
      render: (r: ObligationType['recurrence']) => <Tag>{RECURRENCE_LABEL[r]}</Tag>,
    },
    { title: 'Entregas', dataIndex: 'deliveriesCount', width: 100, align: 'right', responsive: ['lg'] },
    { title: 'Situação', key: 'active', width: 110, render: (_, o) => <ActiveTag active={o.active} /> },
    ...(!canManage ? [] : [{
      title: 'Ações',
      key: 'actions',
      width: 130,
      render: (_, o) => (
        <Space size={0}>
          <Tooltip title="Editar">
            <Button type="text" icon={<EditOutlined />} aria-label={`Editar ${o.name}`} onClick={() => setEditing(o)} />
          </Tooltip>
          <Popconfirm
            title={o.active ? 'Inativar tipo de obrigação?' : 'Reativar tipo de obrigação?'}
            description={o.active ? 'Novas entregas deste tipo não poderão ser criadas. As existentes são mantidas.' : undefined}
            okText={o.active ? 'Inativar' : 'Reativar'}
            okButtonProps={{ danger: o.active }}
            cancelText="Cancelar"
            onConfirm={() => onStatus(o)}
          >
            <Button type="link" size="small" danger={o.active}>
              {o.active ? 'Inativar' : 'Reativar'}
            </Button>
          </Popconfirm>
        </Space>
      ),
    } satisfies ColumnsType<ObligationType>[number]]),
  ];

  return (
    <>
      <PageHeader
        title="Obrigações e prazos"
        subtitle="Obrigações fiscais/contábeis e a regra de prazo usada para calcular o vencimento de cada competência"
        extra={
          canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>
              Nova obrigação
            </Button>
          )
        }
      />
      <Card>
        <Flex gap={8} wrap style={{ marginBottom: 16 }}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Buscar por nome"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: '1 1 240px', maxWidth: 360 }}
          />
          <Select
            value={active}
            onChange={setActive}
            options={[
              { value: 'true', label: 'Ativos' },
              { value: 'false', label: 'Inativos' },
              { value: '', label: 'Todos' },
            ]}
            style={{ width: 120 }}
          />
        </Flex>
        {ctl.list.isError && <QueryError error={ctl.list.error} onRetry={() => ctl.list.refetch()} />}
        <Table
          rowKey="id"
          columns={columns}
          dataSource={ctl.list.data}
          loading={ctl.list.isFetching}
          scroll={{ x: 'max-content' }}
          pagination={false}
          locale={{ emptyText: 'Nenhum tipo de obrigação encontrado' }}
        />
      </Card>

      <ObligationFormModal
        editing={editing}
        onClose={() => setEditing(null)}
        saving={ctl.create.isPending || ctl.update.isPending}
        onSubmit={async (values) => {
          try {
            if (editing === 'new') {
              await ctl.create.mutateAsync(values);
              message.success('Tipo de obrigação cadastrado');
            } else if (editing) {
              await ctl.update.mutateAsync({ id: editing.id, ...values });
              message.success('Tipo de obrigação atualizado');
            }
            setEditing(null);
          } catch (e) {
            message.error((e as Error).message);
          }
        }}
      />
    </>
  );
}

type FormValues = ObligationTypeInput & { hasRule: boolean };

function ObligationFormModal({
  editing,
  onClose,
  onSubmit,
  saving,
}: {
  editing: ObligationType | 'new' | null;
  onClose: () => void;
  onSubmit: (v: ObligationTypeInput) => Promise<void>;
  saving: boolean;
}) {
  const [form] = Form.useForm<FormValues>();
  const hasRule = Form.useWatch('hasRule', form);
  const dueDay = Form.useWatch('dueDay', form);
  const offset = Form.useWatch('dueMonthOffset', form);

  const initial: Partial<FormValues> =
    editing && editing !== 'new'
      ? { ...editing, hasRule: editing.dueDay !== null }
      : { hasRule: true, dueDay: 10, dueMonthOffset: 1, recurrence: 'MONTHLY' };

  return (
    <Modal
      open={!!editing}
      title={editing === 'new' ? 'Novo tipo de obrigação' : 'Editar tipo de obrigação'}
      okText="Salvar"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
      afterOpenChange={(open) => open && form.setFieldsValue(initial)}
    >
      <Form
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={initial}
        onFinish={({ hasRule: rule, ...v }) =>
          onSubmit({
            name: v.name,
            description: v.description ?? null,
            recurrence: v.recurrence,
            dueDay: rule ? v.dueDay : null,
            dueMonthOffset: rule ? v.dueMonthOffset : 1,
          })
        }
      >
        <Form.Item name="name" label="Nome" rules={[{ required: true, min: 2, message: 'Informe o nome' }]}>
          <Input maxLength={80} placeholder="Ex.: SPED Fiscal" />
        </Form.Item>
        <Form.Item name="description" label="Descrição">
          <Input.TextArea maxLength={255} autoSize={{ minRows: 2, maxRows: 4 }} />
        </Form.Item>
        <Form.Item name="recurrence" label="Recorrência" rules={[{ required: true }]}>
          <Select
            options={Object.entries(RECURRENCE_LABEL).map(([value, label]) => ({ value, label }))}
            style={{ maxWidth: 200 }}
          />
        </Form.Item>
        <Form.Item name="hasRule" label="Calcular o prazo automaticamente" valuePropName="checked">
          <Switch />
        </Form.Item>
        {hasRule && (
          <Row gutter={12}>
            <Col xs={24} sm={10}>
              <Form.Item
                name="dueDay"
                label="Dia do vencimento"
                rules={[{ required: true, message: 'Informe o dia' }]}
                extra="Se o mês tiver menos dias, vence no último dia."
              >
                <InputNumber min={1} max={31} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={14}>
              <Form.Item name="dueMonthOffset" label="Mês do vencimento" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 0, label: 'No próprio mês da competência' },
                    { value: 1, label: 'No mês seguinte' },
                    { value: 2, label: '2 meses depois' },
                    { value: 3, label: '3 meses depois' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
        )}
        <Typography.Text type="secondary">
          Regra: <strong>{hasRule ? dueRuleLabel(dueDay ?? null, offset ?? 1) : 'Prazo informado em cada entrega'}</strong>
          {hasRule && dueDay ? ' — ex.: competência 11/2026 vence em ' + exampleDue(dueDay, offset ?? 1) : ''}
        </Typography.Text>
      </Form>
    </Modal>
  );
}

function exampleDue(day: number, offset: number) {
  const base = new Date(Date.UTC(2026, 10 + offset, 1));
  const last = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
  const d = Math.min(day, last);
  return `${String(d).padStart(2, '0')}/${String(base.getUTCMonth() + 1).padStart(2, '0')}/${base.getUTCFullYear()}`;
}
