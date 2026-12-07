import { EditOutlined, KeyOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { App, Button, Card, Flex, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Tooltip, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { useRolesController, useUnitOptions, useUsersController } from '../../../controllers/useAdminControllers';
import { useAuthController } from '../../../controllers/useAuthController';
import { useDebounced } from '../../../controllers/useDebounced';
import { roleLabel } from '../../../models/labels';
import type { UnitOption, User, UserInput } from '../../../models/types';
import { ActiveTag, PageHeader, QueryError, TemporaryPasswordModal } from '../../components/common';
import { Can } from '../../components/guards';

export function UsersPage() {
  const { message } = App.useApp();
  const { user: me, can } = useAuthController();
  const [search, setSearch] = useState('');
  const [roleId, setRoleId] = useState<string>();
  const [unitId, setUnitId] = useState<string>();
  const [active, setActive] = useState<string>('true');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const debounced = useDebounced(search);

  const ctl = useUsersController({ search: debounced, roleId, unitId, active, page, pageSize });
  const roles = useRolesController();
  const units = useUnitOptions();

  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [tempPassword, setTempPassword] = useState<{ name: string; email: string; password: string } | null>(null);

  const resetFilters = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const onStatus = async (u: User) => {
    try {
      await ctl.setStatus.mutateAsync({ id: u.id, active: !u.active });
      message.success(u.active ? 'Usuário desativado' : 'Usuário reativado');
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const onReset = async (u: User) => {
    try {
      const r = await ctl.resetPassword.mutateAsync(u.id);
      setTempPassword({ name: u.name, email: u.email, password: r.temporaryPassword });
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const columns: ColumnsType<User> = [
    {
      title: 'Usuário',
      key: 'name',
      render: (_, u) => (
        <div>
          <Typography.Text strong>{u.name}</Typography.Text>
          {u.id === me?.id && <Tag style={{ marginInlineStart: 8 }}>você</Tag>}
          <div>
            <Typography.Text type="secondary">{u.email}</Typography.Text>
          </div>
        </div>
      ),
    },
    { title: 'Perfil', key: 'role', render: (_, u) => <Tag color="blue">{roleLabel(u.role.name)}</Tag>, width: 160 },
    {
      title: 'Estabelecimentos',
      key: 'units',
      responsive: ['md'],
      render: (_, u) =>
        u.units.length === 0 ? (
          <Typography.Text type="warning">Nenhuma</Typography.Text>
        ) : (
          <Tooltip title={u.units.map((x) => `${x.code} · ${x.name}`).join(', ')}>
            <Space size={[4, 4]} wrap>
              {u.units.slice(0, 3).map((x) => (
                <Tag key={x.id}>{x.code}</Tag>
              ))}
              {u.units.length > 3 && <Tag>+{u.units.length - 3}</Tag>}
            </Space>
          </Tooltip>
        ),
    },
    {
      title: 'Situação',
      key: 'active',
      width: 150,
      render: (_, u) => (
        <Space size={[0, 4]} wrap>
          <ActiveTag active={u.active} />
          {u.active && u.pendingPasswordChange && (
            <Tooltip title="Ainda não trocou a senha temporária">
              <Tag color="gold">Primeiro acesso pendente</Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: 'Ações',
      key: 'actions',
      width: 120,
      render: (_, u) => (
        <Space size={0} wrap>
          <Can perm="users.update">
            <Tooltip title="Editar">
              <Button type="text" icon={<EditOutlined />} aria-label={`Editar ${u.name}`} onClick={() => setEditing(u)} />
            </Tooltip>
            <Popconfirm
              title="Gerar novo acesso?"
              description="A senha atual deixará de funcionar imediatamente."
              okText="Gerar"
              cancelText="Cancelar"
              onConfirm={() => onReset(u)}
              disabled={!u.active}
            >
              <Tooltip title={u.active ? 'Redefinir acesso' : 'Reative o usuário para redefinir o acesso'}>
                <Button type="text" icon={<KeyOutlined />} aria-label={`Redefinir acesso de ${u.name}`} disabled={!u.active} />
              </Tooltip>
            </Popconfirm>
          </Can>
          <Can perm="users.deactivate">
            <Popconfirm
              title={u.active ? 'Desativar usuário?' : 'Reativar usuário?'}
              description={u.active ? 'Ele perde o acesso, mas o histórico é mantido.' : undefined}
              okText={u.active ? 'Desativar' : 'Reativar'}
              okButtonProps={{ danger: u.active }}
              cancelText="Cancelar"
              onConfirm={() => onStatus(u)}
              disabled={u.id === me?.id}
            >
              <Button type="link" size="small" danger={u.active} disabled={u.id === me?.id}>
                {u.active ? 'Desativar' : 'Reativar'}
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
        title="Usuários"
        subtitle="Quem acessa o sistema, com qual perfil e em quais estabelecimentos (CNPJs)"
        extra={
          can('users.create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>
              Novo usuário
            </Button>
          )
        }
      />
      <Card>
        <Flex gap={8} wrap style={{ marginBottom: 16 }}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Buscar por nome ou e-mail"
            value={search}
            onChange={(e) => resetFilters(() => setSearch(e.target.value))}
            style={{ flex: '1 1 240px', maxWidth: 360 }}
          />
          <Select
            allowClear
            placeholder="Perfil"
            value={roleId}
            onChange={(v) => resetFilters(() => setRoleId(v))}
            options={roles.list.data?.map((r) => ({ value: r.id, label: roleLabel(r.name) }))}
            style={{ flex: '1 1 160px', maxWidth: 200 }}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Estabelecimento"
            value={unitId}
            onChange={(v) => resetFilters(() => setUnitId(v))}
            options={units.data?.map((u) => ({ value: u.id, label: unitLabel(u) }))}
            style={{ flex: '1 1 200px', maxWidth: 260 }}
          />
          <Select
            value={active}
            onChange={(v) => resetFilters(() => setActive(v))}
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
          dataSource={ctl.list.data?.items}
          loading={ctl.list.isFetching}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: 'Nenhum usuário encontrado' }}
          pagination={{
            current: page,
            pageSize,
            total: ctl.list.data?.total,
            showSizeChanger: true,
            showTotal: (t) => `${t} usuário(s)`,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            },
          }}
        />
      </Card>

      <UserFormModal
        editing={editing}
        onClose={() => setEditing(null)}
        roles={roles.list.data?.map((r) => ({ value: r.id, label: roleLabel(r.name) })) ?? []}
        units={units.data?.map((u) => ({ value: u.id, label: `${unitLabel(u)}${u.active ? '' : ' (inativo)'}` })) ?? []}
        saving={ctl.create.isPending || ctl.update.isPending}
        onSubmit={async (values) => {
          try {
            if (editing === 'new') {
              const r = await ctl.create.mutateAsync(values);
              setTempPassword({ name: r.user.name, email: r.user.email, password: r.temporaryPassword });
              message.success('Usuário criado');
            } else if (editing) {
              await ctl.update.mutateAsync({ id: editing.id, ...values });
              message.success('Usuário atualizado');
            }
            setEditing(null);
          } catch (e) {
            message.error((e as Error).message);
          }
        }}
      />
      <TemporaryPasswordModal data={tempPassword} onClose={() => setTempPassword(null)} />
    </>
  );
}

type Opt = { value: string; label: string };

function UserFormModal({
  editing,
  onClose,
  onSubmit,
  roles,
  units,
  saving,
}: {
  editing: User | 'new' | null;
  onClose: () => void;
  onSubmit: (v: UserInput) => Promise<void>;
  roles: Opt[];
  units: Opt[];
  saving: boolean;
}) {
  const [form] = Form.useForm<UserInput>();
  const isNew = editing === 'new';
  const initial: Partial<UserInput> =
    editing && editing !== 'new'
      ? { name: editing.name, email: editing.email, roleId: editing.role.id, unitIds: editing.units.map((u) => u.id) }
      : { unitIds: [] };

  return (
    <Modal
      open={!!editing}
      title={isNew ? 'Novo usuário' : 'Editar usuário'}
      okText={isNew ? 'Criar e gerar acesso' : 'Salvar'}
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
      afterOpenChange={(open) => open && form.setFieldsValue(initial)}
    >
      <Form form={form} layout="vertical" onFinish={onSubmit} preserve={false} initialValues={initial}>
        <Form.Item name="name" label="Nome" rules={[{ required: true, min: 2, message: 'Informe o nome' }]}>
          <Input maxLength={120} />
        </Form.Item>
        <Form.Item
          name="email"
          label="E-mail (login)"
          rules={[
            { required: true, message: 'Informe o e-mail' },
            { type: 'email', message: 'E-mail inválido' },
          ]}
        >
          <Input maxLength={160} autoComplete="off" />
        </Form.Item>
        <Form.Item name="roleId" label="Perfil" rules={[{ required: true, message: 'Selecione o perfil' }]}>
          <Select options={roles} placeholder="Selecione" />
        </Form.Item>
        <Form.Item
          name="unitIds"
          label="Estabelecimentos autorizados"
          extra="O usuário só verá entregas destes CNPJs. Quem é responsável por um estabelecimento ganha acesso a ele automaticamente."
        >
          <Select
            mode="multiple"
            allowClear
            options={units}
            optionFilterProp="label"
            placeholder="Selecione os estabelecimentos"
            maxTagCount="responsive"
            popupRender={(menu) => (
              <>
                <Space style={{ padding: '4px 8px' }}>
                  <Button size="small" onClick={() => form.setFieldValue('unitIds', units.map((u) => u.value))}>
                    Todos
                  </Button>
                  <Button size="small" onClick={() => form.setFieldValue('unitIds', [])}>
                    Nenhum
                  </Button>
                </Space>
                {menu}
              </>
            )}
          />
        </Form.Item>
        {isNew && (
          <Typography.Text type="secondary">
            Uma senha temporária será gerada e exibida uma única vez para você repassar.
          </Typography.Text>
        )}
      </Form>
    </Modal>
  );
}

/** "F001 · Matriz Centro — Grupo Exemplo": o cliente ajuda a achar o CNPJ certo na busca. */
function unitLabel(u: UnitOption) {
  return `${u.code} · ${u.name}${u.clientName ? ` — ${u.clientName}` : ''}`;
}
