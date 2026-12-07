import { LockOutlined, PlusOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Badge,
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Flex,
  Form,
  Input,
  List,
  Modal,
  Row,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useRolesController } from '../../../controllers/useAdminControllers';
import { useAuthController } from '../../../controllers/useAuthController';
import { MODULE_LABEL, roleLabel } from '../../../models/labels';
import type { Permission, Role } from '../../../models/types';
import { PageHeader, QueryError } from '../../components/common';

export function RolesPage() {
  const { message } = App.useApp();
  const { can } = useAuthController();
  const ctl = useRolesController(true);
  const roles = ctl.list.data ?? [];
  const [selectedId, setSelectedId] = useState<string>();
  const [editing, setEditing] = useState<Role | 'new' | null>(null);
  const selected = roles.find((r) => r.id === selectedId) ?? roles[0];
  const canManage = can('roles.manage');

  return (
    <>
      <PageHeader
        title="Perfis e permissões"
        subtitle="Defina o que cada perfil pode ver e fazer. Os CNPJs que cada pessoa vê são definidos no cadastro do usuário."
        extra={
          canManage && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>
              Novo perfil
            </Button>
          )
        }
      />
      {ctl.list.isError && <QueryError error={ctl.list.error} onRetry={() => ctl.list.refetch()} />}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Perfis" styles={{ body: { padding: 0 } }}>
            <List
              loading={ctl.list.isLoading}
              dataSource={roles}
              renderItem={(r) => (
                <List.Item
                  onClick={() => setSelectedId(r.id)}
                  style={{
                    cursor: 'pointer',
                    padding: '12px 16px',
                    background: selected?.id === r.id ? 'rgba(22,119,255,0.08)' : undefined,
                  }}
                  aria-current={selected?.id === r.id}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        {roleLabel(r.name)}
                        {r.system && <LockOutlined title="Perfil do sistema" />}
                      </Space>
                    }
                    description={r.description}
                  />
                  <Space direction="vertical" align="end" size={0}>
                    <Badge count={r.usersCount} showZero color="#8c8c8c" title="Usuários" />
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {r.permissions.length} perm.
                    </Typography.Text>
                  </Space>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} lg={16}>
          {selected ? (
            <PermissionMatrix
              key={selected.id}
              role={selected}
              catalog={ctl.catalog.data}
              loading={ctl.catalog.isLoading}
              canManage={canManage}
              saving={ctl.setPermissions.isPending}
              onEdit={() => setEditing(selected)}
              onSave={async (perms) => {
                try {
                  await ctl.setPermissions.mutateAsync({ id: selected.id, permissions: perms });
                  message.success('Permissões salvas');
                } catch (e) {
                  message.error((e as Error).message);
                }
              }}
            />
          ) : (
            <Card>{ctl.list.isLoading ? <Skeleton active /> : <Empty description="Nenhum perfil" />}</Card>
          )}
        </Col>
      </Row>

      <RoleFormModal
        editing={editing}
        onClose={() => setEditing(null)}
        saving={ctl.create.isPending || ctl.update.isPending}
        onSubmit={async (v) => {
          try {
            if (editing === 'new') {
              const r = await ctl.create.mutateAsync(v);
              setSelectedId(r.id);
              message.success('Perfil criado. Agora marque as permissões.');
            } else if (editing) {
              await ctl.update.mutateAsync({ id: editing.id, ...v });
              message.success('Perfil atualizado');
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

/** Matriz de permissões agrupada por módulo. */
function PermissionMatrix({
  role,
  catalog,
  loading,
  canManage,
  saving,
  onSave,
  onEdit,
}: {
  role: Role;
  catalog?: Permission[];
  loading: boolean;
  canManage: boolean;
  saving: boolean;
  onSave: (perms: string[]) => Promise<void>;
  onEdit: () => void;
}) {
  const [checked, setChecked] = useState<string[]>(role.permissions);
  useEffect(() => setChecked(role.permissions), [role.permissions]);
  const readOnly = role.system || !canManage;
  const dirty = useMemo(
    () => [...checked].sort().join() !== [...role.permissions].sort().join(),
    [checked, role.permissions],
  );

  const modules = useMemo(() => {
    const map = new Map<string, Permission[]>();
    for (const p of catalog ?? []) map.set(p.module, [...(map.get(p.module) ?? []), p]);
    const order = Object.keys(MODULE_LABEL);
    const rank = (m: string) => (order.indexOf(m) === -1 ? order.length : order.indexOf(m));
    return [...map.entries()]
      .map(([module, perms]) => ({ module, perms }))
      .sort((a, b) => rank(a.module) - rank(b.module));
  }, [catalog]);

  const toggle = (key: string, on: boolean) =>
    setChecked((c) => (on ? [...new Set([...c, key])] : c.filter((k) => k !== key)));

  return (
    <Card
      title={
        <Space wrap>
          {roleLabel(role.name)}
          <Tag>{role.name}</Tag>
        </Space>
      }
      extra={
        canManage &&
        !role.system && (
          <Button type="link" onClick={onEdit}>
            Renomear
          </Button>
        )
      }
    >
      {role.system && (
        <Alert
          type="info"
          showIcon
          message="Perfil do sistema: sempre possui todas as permissões e não pode ser alterado."
          style={{ marginBottom: 16 }}
        />
      )}
      {loading ? (
        <Skeleton active />
      ) : (
        <Table
          rowKey="module"
          size="small"
          pagination={false}
          dataSource={modules}
          tableLayout="fixed"
          columns={[
            {
              title: 'Módulo',
              dataIndex: 'module',
              width: '34%',
              render: (m: string, row) => {
                const keys = row.perms.map((p) => p.key);
                const n = keys.filter((k) => checked.includes(k)).length;
                return (
                  <Checkbox
                    disabled={readOnly}
                    checked={n === keys.length}
                    indeterminate={n > 0 && n < keys.length}
                    onChange={(e) =>
                      setChecked((c) =>
                        e.target.checked ? [...new Set([...c, ...keys])] : c.filter((k) => !keys.includes(k)),
                      )
                    }
                  >
                    <strong>{MODULE_LABEL[m] ?? m}</strong>
                  </Checkbox>
                );
              },
            },
            {
              title: 'Ações permitidas',
              key: 'perms',
              render: (_, row) => (
                <Flex vertical gap={4}>
                  {row.perms.map((p) => (
                    <Checkbox
                      key={p.key}
                      disabled={readOnly}
                      checked={checked.includes(p.key)}
                      onChange={(e) => toggle(p.key, e.target.checked)}
                    >
                      <span title={p.key}>{p.description ?? p.key}</span>
                    </Checkbox>
                  ))}
                </Flex>
              ),
            },
          ]}
        />
      )}
      {!readOnly && (
        <Flex justify="end" gap={8} style={{ marginTop: 16 }}>
          <Button disabled={!dirty} onClick={() => setChecked(role.permissions)}>
            Descartar
          </Button>
          <Button type="primary" disabled={!dirty} loading={saving} onClick={() => onSave(checked)}>
            Salvar permissões
          </Button>
        </Flex>
      )}
    </Card>
  );
}

function RoleFormModal({
  editing,
  onClose,
  onSubmit,
  saving,
}: {
  editing: Role | 'new' | null;
  onClose: () => void;
  onSubmit: (v: { name: string; description?: string | null }) => Promise<void>;
  saving: boolean;
}) {
  const [form] = Form.useForm();
  const initial = editing && editing !== 'new' ? { name: editing.name, description: editing.description } : {};
  return (
    <Modal
      open={!!editing}
      title={editing === 'new' ? 'Novo perfil' : 'Editar perfil'}
      okText="Salvar"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
      afterOpenChange={(open) => open && form.setFieldsValue(initial)}
    >
      <Form form={form} layout="vertical" onFinish={onSubmit} preserve={false} initialValues={initial}>
        <Form.Item
          name="name"
          label="Nome (código)"
          extra="Será salvo em maiúsculas, ex.: SUPERVISOR"
          rules={[
            { required: true, min: 2, message: 'Informe o nome' },
            { pattern: /^[A-Za-z0-9_ -]+$/, message: 'Use letras, números, espaço, _ ou -' },
          ]}
        >
          <Input maxLength={40} />
        </Form.Item>
        <Form.Item name="description" label="Descrição">
          <Input.TextArea maxLength={255} autoSize={{ minRows: 2, maxRows: 4 }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
