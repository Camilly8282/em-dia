import { EditOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { App, Button, Card, Col, Flex, Form, Input, Modal, Popconfirm, Row, Select, Space, Table, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { useUnitsController } from '../../../controllers/useAdminControllers';
import { useAuthController } from '../../../controllers/useAuthController';
import { useDebounced } from '../../../controllers/useDebounced';
import type { Unit, UnitInput } from '../../../models/types';
import { ActiveTag, PageHeader, QueryError } from '../../components/common';
import { Can } from '../../components/guards';

export function UnitsPage() {
  const { message } = App.useApp();
  const { can } = useAuthController();
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<string>('true');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const debounced = useDebounced(search);
  const ctl = useUnitsController({ search: debounced, active, page, pageSize });
  const [editing, setEditing] = useState<Unit | 'new' | null>(null);

  const onStatus = async (u: Unit) => {
    try {
      await ctl.setStatus.mutateAsync({ id: u.id, active: !u.active });
      message.success(u.active ? 'Filial inativada' : 'Filial reativada');
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const columns: ColumnsType<Unit> = [
    { title: 'Código', dataIndex: 'code', width: 100, render: (c) => <Typography.Text strong>{c}</Typography.Text> },
    { title: 'Filial', dataIndex: 'name' },
    {
      title: 'Empresa / grupo',
      key: 'company',
      responsive: ['md'],
      render: (_, u) => (
        <div>
          {u.companyName ?? '—'}
          {u.groupName && (
            <div>
              <Typography.Text type="secondary">{u.groupName}</Typography.Text>
            </div>
          )}
        </div>
      ),
    },
    { title: 'Usuários', dataIndex: 'usersCount', width: 100, align: 'right', responsive: ['lg'] },
    { title: 'Entregas', dataIndex: 'deliveriesCount', width: 100, align: 'right', responsive: ['lg'] },
    { title: 'Situação', key: 'active', width: 110, render: (_, u) => <ActiveTag active={u.active} /> },
    {
      title: 'Ações',
      key: 'actions',
      width: 130,
      render: (_, u) => (
        <Space size={0}>
          <Can perm="units.update">
            <Tooltip title="Editar">
              <Button type="text" icon={<EditOutlined />} aria-label={`Editar ${u.name}`} onClick={() => setEditing(u)} />
            </Tooltip>
          </Can>
          <Can perm="units.deactivate">
            <Popconfirm
              title={u.active ? 'Inativar filial?' : 'Reativar filial?'}
              description={
                u.active ? 'A filial não é excluída: entregas e histórico continuam preservados.' : undefined
              }
              okText={u.active ? 'Inativar' : 'Reativar'}
              okButtonProps={{ danger: u.active }}
              cancelText="Cancelar"
              onConfirm={() => onStatus(u)}
            >
              <Button type="link" size="small" danger={u.active}>
                {u.active ? 'Inativar' : 'Reativar'}
              </Button>
            </Popconfirm>
          </Can>
        </Space>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Filiais"
        subtitle="Unidades/lojas onde as obrigações são cumpridas"
        extra={
          can('units.create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>
              Nova filial
            </Button>
          )
        }
      />
      <Card>
        <Flex gap={8} wrap style={{ marginBottom: 16 }}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Buscar por código, nome, empresa ou grupo"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            style={{ flex: '1 1 260px', maxWidth: 400 }}
          />
          <Select
            value={active}
            onChange={(v) => {
              setActive(v);
              setPage(1);
            }}
            options={[
              { value: 'true', label: 'Ativas' },
              { value: 'false', label: 'Inativas' },
              { value: '', label: 'Todas' },
            ]}
            style={{ width: 120 }}
          />
        </Flex>
        {ctl.list.isError && <QueryError error={ctl.list.error} onRetry={() => ctl.list.refetch()} />}
        <Table
          rowKey="id"
          columns={columns}
          dataSource={ctl.list.data?.items}
          loading={ctl.list.isFetching}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Nenhuma filial encontrada' }}
          pagination={{
            current: page,
            pageSize,
            total: ctl.list.data?.total,
            showSizeChanger: true,
            showTotal: (t) => `${t} filial(is)`,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            },
          }}
        />
      </Card>

      <UnitFormModal
        editing={editing}
        onClose={() => setEditing(null)}
        saving={ctl.create.isPending || ctl.update.isPending}
        onSubmit={async (values) => {
          try {
            if (editing === 'new') {
              await ctl.create.mutateAsync(values);
              message.success('Filial cadastrada');
            } else if (editing) {
              await ctl.update.mutateAsync({ id: editing.id, ...values });
              message.success('Filial atualizada');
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

function UnitFormModal({
  editing,
  onClose,
  onSubmit,
  saving,
}: {
  editing: Unit | 'new' | null;
  onClose: () => void;
  onSubmit: (v: UnitInput) => Promise<void>;
  saving: boolean;
}) {
  const [form] = Form.useForm<UnitInput>();
  const initial = editing && editing !== 'new' ? editing : {};
  return (
    <Modal
      open={!!editing}
      title={editing === 'new' ? 'Nova filial' : 'Editar filial'}
      okText="Salvar"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
      afterOpenChange={(open) => open && form.setFieldsValue(initial)}
    >
      <Form form={form} layout="vertical" onFinish={onSubmit} preserve={false} initialValues={initial}>
        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              name="code"
              label="Código"
              rules={[{ required: true, message: 'Informe o código' }]}
              normalize={(v: string) => v?.toUpperCase()}
            >
              <Input maxLength={20} placeholder="Ex.: F006" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={16}>
            <Form.Item name="name" label="Nome" rules={[{ required: true, min: 2, message: 'Informe o nome' }]}>
              <Input maxLength={120} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="companyName" label="Empresa">
          <Input maxLength={160} placeholder="Razão social (opcional)" />
        </Form.Item>
        <Form.Item name="groupName" label="Grupo / marca">
          <Input maxLength={120} placeholder="Opcional" />
        </Form.Item>
        <Form.Item name="address" label="Endereço">
          <Input.TextArea maxLength={255} autoSize={{ minRows: 2, maxRows: 4 }} placeholder="Opcional" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
