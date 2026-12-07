import {
  ApartmentOutlined,
  EditOutlined,
  MoreOutlined,
  PlusOutlined,
  SearchOutlined,
  ShopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  App,
  Button,
  Card,
  Col,
  Collapse,
  Dropdown,
  Empty,
  Flex,
  Form,
  Input,
  Modal,
  Radio,
  Row,
  Select,
  Skeleton,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useMemo, useState } from 'react';
import { useClientsController } from '../../../controllers/useAdminControllers';
import { useAuthController } from '../../../controllers/useAuthController';
import { useDebounced } from '../../../controllers/useDebounced';
import { formatCnpj, isValidCnpj, maskCnpj, maskCnpjRoot, normalizeCnpj } from '../../../models/cnpj';
import { roleLabel, TAX_REGIME_LABEL, UNIT_KIND_LABEL } from '../../../models/labels';
import type {
  ClientInput,
  ClientTree,
  CompanyInput,
  ResponsibleOption,
  TaxRegime,
  TreeCompany,
  TreeUnit,
  UnitInput,
  UnitKind,
} from '../../../models/types';
import { ActiveTag, PageHeader, QueryError } from '../../components/common';

type Editing =
  | { type: 'client'; client?: ClientTree }
  | { type: 'company'; clientId: string; company?: TreeCompany }
  | { type: 'unit'; companyId: string; unit?: TreeUnit }
  | null;

const REGIME_COLOR: Record<TaxRegime, string> = {
  SIMPLES_NACIONAL: 'green',
  LUCRO_PRESUMIDO: 'blue',
  LUCRO_REAL: 'purple',
};

/** CNPJ com máscara ou aviso "a cadastrar" (texto + ícone, não só cor). */
function CnpjText({ value }: { value: string | null }) {
  const f = formatCnpj(value);
  return f ? (
    <Typography.Text copyable={{ text: f, tooltips: ['Copiar', 'Copiado'] }} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {f}
    </Typography.Text>
  ) : (
    <Tag icon={<WarningOutlined />} color="warning">
      CNPJ a cadastrar
    </Tag>
  );
}

/** Carteira do escritório: clientes → empresas (raiz do CNPJ) → estabelecimentos (CNPJ completo). */
export function ClientsPage() {
  const { message } = App.useApp();
  const { can } = useAuthController();
  const { token } = theme.useToken();
  const [search, setSearch] = useState('');
  const [taxRegime, setTaxRegime] = useState<string>();
  const [active, setActive] = useState<string>('true');
  const [editing, setEditing] = useState<Editing>(null);
  const [expanded, setExpanded] = useState<string[] | null>(null);
  const debounced = useDebounced(search);
  const ctl = useClientsController({ search: debounced, taxRegime, active }, { withResponsibles: !!editing });

  const clients = ctl.tree.data ?? [];
  const totals = useMemo(() => {
    const companies = clients.flatMap((c) => c.companies);
    const units = companies.flatMap((c) => c.units);
    return {
      clients: clients.length,
      companies: companies.length,
      units: units.length,
      pending: units.filter((u) => !u.cnpj).length,
    };
  }, [clients]);
  // Com busca ou poucos clientes, tudo aberto; senão o usuário escolhe o que abrir.
  const activeKeys = expanded ?? (debounced || clients.length <= 5 ? clients.map((c) => c.id) : []);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      message.success(ok);
      return true;
    } catch (e) {
      message.error((e as Error).message);
      return false;
    }
  };

  const confirmStatus = (what: string, name: string, isActive: boolean, onOk: () => Promise<unknown>) =>
    Modal.confirm({
      title: `${isActive ? 'Inativar' : 'Reativar'} ${what}?`,
      content: isActive
        ? `${name} sai das listas de ativos. Nada é excluído: entregas e histórico continuam preservados.`
        : `${name} volta a aparecer nas listas de ativos.`,
      okText: isActive ? 'Inativar' : 'Reativar',
      okButtonProps: { danger: isActive },
      cancelText: 'Cancelar',
      onOk,
    });

  const unitColumns = (company: TreeCompany): ColumnsType<TreeUnit> => [
    { title: 'Código', dataIndex: 'code', width: 90, render: (c) => <Typography.Text strong>{c}</Typography.Text> },
    {
      title: 'Estabelecimento',
      key: 'name',
      render: (_, u) => (
        <div>
          {u.name}
          {u.address && (
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              {u.address}
            </Typography.Text>
          )}
        </div>
      ),
    },
    { title: 'CNPJ', key: 'cnpj', width: 210, render: (_, u) => <CnpjText value={u.cnpj} /> },
    {
      title: 'Tipo',
      dataIndex: 'kind',
      width: 90,
      responsive: ['md'],
      render: (k: UnitKind) => <Tag color={k === 'HEADQUARTERS' ? 'geekblue' : k === 'DISTRIBUTION_CENTER' ? 'gold' : 'default'}>{UNIT_KIND_LABEL[k]}</Tag>,
    },
    {
      title: 'Responsável',
      key: 'responsible',
      width: 190,
      responsive: ['md'],
      render: (_, u) => u.responsible?.name ?? <Typography.Text type="secondary">sem responsável</Typography.Text>,
    },
    { title: 'Entregas', dataIndex: 'deliveriesCount', width: 90, align: 'right', responsive: ['lg'] },
    { title: 'Situação', key: 'active', width: 100, render: (_, u) => <ActiveTag active={u.active} /> },
    {
      title: <span className="sr-only">Ações</span>,
      key: 'actions',
      width: 120,
      render: (_, u) => (
        <Space size={0}>
          {can('units.update') && (
            <Tooltip title="Editar">
              <Button
                type="text"
                icon={<EditOutlined />}
                aria-label={`Editar ${u.name}`}
                onClick={() => setEditing({ type: 'unit', companyId: company.id, unit: u })}
              />
            </Tooltip>
          )}
          {can('units.deactivate') && (
            <Button
              type="link"
              size="small"
              danger={u.active}
              onClick={() =>
                confirmStatus('estabelecimento', `${u.code} · ${u.name}`, u.active, () =>
                  run(() => ctl.setUnitStatus.mutateAsync({ id: u.id, active: !u.active }), u.active ? 'Estabelecimento inativado' : 'Estabelecimento reativado'),
                )
              }
            >
              {u.active ? 'Inativar' : 'Reativar'}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const companyBlock = (client: ClientTree, co: TreeCompany) => (
    <section
      key={co.id}
      aria-label={co.tradeName ?? co.legalName}
      style={{ border: `1px solid ${token.colorBorderSecondary}`, borderRadius: token.borderRadius, marginBottom: 12, overflow: 'hidden' }}
    >
      <Flex
        justify="space-between"
        align="center"
        gap={8}
        wrap
        style={{ padding: '10px 12px', background: token.colorFillQuaternary }}
      >
        <div>
          <Space size={8} wrap>
            <ShopOutlined aria-hidden />
            <Typography.Text strong>{co.tradeName ?? co.legalName}</Typography.Text>
            <Tag color={REGIME_COLOR[co.taxRegime]}>{TAX_REGIME_LABEL[co.taxRegime]}</Tag>
            {!co.active && <ActiveTag active={false} />}
          </Space>
          <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>
            {co.tradeName && `${co.legalName} · `}
            {co.cnpjRoot ? `Raiz ${formatCnpj(co.cnpjRoot)}` : 'Raiz do CNPJ a cadastrar'} · {co.units.length}{' '}
            {co.units.length === 1 ? 'estabelecimento' : 'estabelecimentos'}
          </Typography.Text>
        </div>
        <Space size={4} wrap>
          {can('units.create') && (
            <Button size="small" icon={<PlusOutlined />} onClick={() => setEditing({ type: 'unit', companyId: co.id })}>
              Estabelecimento
            </Button>
          )}
          {(can('units.update') || can('units.deactivate')) && (
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  ...(can('units.update') ? [{ key: 'edit', icon: <EditOutlined />, label: 'Editar empresa' }] : []),
                  ...(can('units.deactivate')
                    ? [{ key: 'status', danger: co.active, label: co.active ? 'Inativar empresa' : 'Reativar empresa' }]
                    : []),
                ],
                onClick: ({ key }) =>
                  key === 'edit'
                    ? setEditing({ type: 'company', clientId: client.id, company: co })
                    : confirmStatus('empresa', co.legalName, co.active, () =>
                        run(() => ctl.setCompanyStatus.mutateAsync({ id: co.id, active: !co.active }), co.active ? 'Empresa inativada' : 'Empresa reativada'),
                      ),
              }}
            >
              <Button size="small" type="text" icon={<MoreOutlined />} aria-label={`Mais ações de ${co.legalName}`} />
            </Dropdown>
          )}
        </Space>
      </Flex>
      <Table
        rowKey="id"
        size="small"
        columns={unitColumns(co)}
        dataSource={co.units}
        pagination={false}
        tableLayout="fixed"
        // Colunas fixas somam ~890px; o restante (≥ 240px) fica para o nome do estabelecimento.
        scroll={{ x: 1130 }}
        locale={{ emptyText: 'Nenhum estabelecimento cadastrado' }}
      />
    </section>
  );

  return (
    <>
      <PageHeader
        title="Clientes e CNPJs"
        subtitle="Carteira do escritório: clientes, empresas (raiz do CNPJ) e estabelecimentos"
        extra={
          can('units.create') && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ type: 'client' })}>
              Novo cliente
            </Button>
          )
        }
      />

      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
        <Flex gap={8} wrap align="center">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Buscar por cliente, empresa, estabelecimento ou CNPJ"
            aria-label="Buscar"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setExpanded(null);
            }}
            style={{ flex: '1 1 280px', maxWidth: 440 }}
          />
          <Select
            allowClear
            placeholder="Todos os regimes"
            aria-label="Regime tributário"
            value={taxRegime}
            onChange={setTaxRegime}
            options={(Object.keys(TAX_REGIME_LABEL) as TaxRegime[]).map((k) => ({ value: k, label: TAX_REGIME_LABEL[k] }))}
            style={{ width: 180 }}
          />
          <Select
            aria-label="Situação"
            value={active}
            onChange={setActive}
            options={[
              { value: 'true', label: 'Ativos' },
              { value: 'false', label: 'Inativos' },
              { value: '', label: 'Todos' },
            ]}
            style={{ width: 120 }}
          />
          <Typography.Text type="secondary" style={{ marginInlineStart: 'auto' }}>
            {totals.clients} {totals.clients === 1 ? 'cliente' : 'clientes'} · {totals.companies}{' '}
            {totals.companies === 1 ? 'empresa' : 'empresas'} · {totals.units} CNPJs
            {totals.pending > 0 && (
              <Typography.Text type="warning">
                {' '}
                · <WarningOutlined /> {totals.pending} a cadastrar
              </Typography.Text>
            )}
          </Typography.Text>
        </Flex>
      </Card>

      {ctl.tree.isError && <QueryError error={ctl.tree.error} onRetry={() => ctl.tree.refetch()} />}

      {ctl.tree.isLoading ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : !clients.length ? (
        <Card>
          <Empty description={debounced || taxRegime ? 'Nada encontrado com esses filtros' : 'Nenhum cliente cadastrado ainda'}>
            {can('units.create') && !debounced && (
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing({ type: 'client' })}>
                Cadastrar o primeiro cliente
              </Button>
            )}
          </Empty>
        </Card>
      ) : (
        <Collapse
          activeKey={activeKeys}
          onChange={(k) => setExpanded(k as string[])}
          style={{ background: token.colorBgContainer, opacity: ctl.tree.isPlaceholderData ? 0.6 : 1 }}
          items={clients.map((client) => ({
            key: client.id,
            label: (
              <Space size={8} wrap>
                <ApartmentOutlined aria-hidden />
                <Typography.Text strong style={{ fontSize: 15 }}>
                  {client.name}
                </Typography.Text>
                <Typography.Text type="secondary">
                  {client.companies.length} {client.companies.length === 1 ? 'empresa' : 'empresas'} · {client.unitsCount} CNPJs
                </Typography.Text>
                {!client.active && <ActiveTag active={false} />}
              </Space>
            ),
            extra: (
              // Ações do cliente não abrem/fecham o painel.
              <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                <Space size={4}>
                  {can('units.create') && (
                    <Button size="small" icon={<PlusOutlined />} onClick={() => setEditing({ type: 'company', clientId: client.id })}>
                      Empresa
                    </Button>
                  )}
                  {(can('units.update') || can('units.deactivate')) && (
                    <Dropdown
                      trigger={['click']}
                      menu={{
                        items: [
                          ...(can('units.update') ? [{ key: 'edit', icon: <EditOutlined />, label: 'Editar cliente' }] : []),
                          ...(can('units.deactivate')
                            ? [{ key: 'status', danger: client.active, label: client.active ? 'Inativar cliente' : 'Reativar cliente' }]
                            : []),
                        ],
                        onClick: ({ key }) =>
                          key === 'edit'
                            ? setEditing({ type: 'client', client })
                            : confirmStatus('cliente', client.name, client.active, () =>
                                run(
                                  () => ctl.setClientStatus.mutateAsync({ id: client.id, active: !client.active }),
                                  client.active ? 'Cliente inativado' : 'Cliente reativado',
                                ),
                              ),
                      }}
                    >
                      <Button size="small" type="text" icon={<MoreOutlined />} aria-label={`Mais ações de ${client.name}`} />
                    </Dropdown>
                  )}
                </Space>
              </span>
            ),
            children: client.companies.length ? (
              <>
                {client.notes && (
                  <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
                    {client.notes}
                  </Typography.Paragraph>
                )}
                {client.companies.map((co) => companyBlock(client, co))}
              </>
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma empresa cadastrada para este cliente" />
            ),
          }))}
        />
      )}

      <ClientFormModal
        open={editing?.type === 'client'}
        client={editing?.type === 'client' ? editing.client : undefined}
        saving={ctl.createClient.isPending || ctl.updateClient.isPending}
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          const c = editing?.type === 'client' ? editing.client : undefined;
          const ok = await run(
            () => (c ? ctl.updateClient.mutateAsync({ id: c.id, ...v }) : ctl.createClient.mutateAsync(v)),
            c ? 'Cliente atualizado' : 'Cliente cadastrado',
          );
          if (ok) setEditing(null);
        }}
      />

      <CompanyFormModal
        open={editing?.type === 'company'}
        clientId={editing?.type === 'company' ? editing.clientId : undefined}
        company={editing?.type === 'company' ? editing.company : undefined}
        clients={clients}
        saving={ctl.createCompany.isPending || ctl.updateCompany.isPending}
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          const co = editing?.type === 'company' ? editing.company : undefined;
          const ok = await run(
            () => (co ? ctl.updateCompany.mutateAsync({ id: co.id, ...v }) : ctl.createCompany.mutateAsync(v)),
            co ? 'Empresa atualizada' : 'Empresa cadastrada',
          );
          if (ok) setEditing(null);
        }}
      />

      <UnitFormModal
        open={editing?.type === 'unit'}
        companyId={editing?.type === 'unit' ? editing.companyId : undefined}
        unit={editing?.type === 'unit' ? editing.unit : undefined}
        clients={clients}
        responsibles={ctl.responsibles.data ?? []}
        saving={ctl.createUnit.isPending || ctl.updateUnit.isPending}
        onClose={() => setEditing(null)}
        onSubmit={async (v) => {
          const u = editing?.type === 'unit' ? editing.unit : undefined;
          const ok = await run(
            () => (u ? ctl.updateUnit.mutateAsync({ id: u.id, ...v }) : ctl.createUnit.mutateAsync(v)),
            u ? 'Estabelecimento atualizado' : 'Estabelecimento cadastrado',
          );
          if (ok) setEditing(null);
        }}
      />
    </>
  );
}

// ---------------- Formulários ----------------

function ClientFormModal({
  open,
  client,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  client?: ClientTree;
  saving: boolean;
  onClose: () => void;
  onSubmit: (v: ClientInput) => Promise<void>;
}) {
  const [form] = Form.useForm<ClientInput>();
  return (
    <Modal
      open={open}
      title={client ? 'Editar cliente' : 'Novo cliente'}
      okText="Salvar"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={onSubmit}
        initialValues={client ? { name: client.name, notes: client.notes } : {}}
      >
        <Form.Item
          name="name"
          label="Nome do cliente"
          extra="Normalmente o grupo econômico. Ex.: um grupo com várias marcas."
          rules={[{ required: true, min: 2, message: 'Informe o nome do cliente' }]}
        >
          <Input maxLength={120} autoFocus />
        </Form.Item>
        <Form.Item name="notes" label="Observações">
          <Input.TextArea maxLength={1000} autoSize={{ minRows: 2, maxRows: 5 }} placeholder="Opcional" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

function CompanyFormModal({
  open,
  clientId,
  company,
  clients,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  clientId?: string;
  company?: TreeCompany;
  clients: ClientTree[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (v: CompanyInput) => Promise<void>;
}) {
  const [form] = Form.useForm<CompanyInput>();
  return (
    <Modal
      open={open}
      title={company ? 'Editar empresa' : 'Nova empresa'}
      okText="Salvar"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={(v) => onSubmit({ ...v, cnpjRoot: v.cnpjRoot ? normalizeCnpj(v.cnpjRoot) : null })}
        initialValues={
          company
            ? { clientId, legalName: company.legalName, tradeName: company.tradeName, cnpjRoot: company.cnpjRoot ? maskCnpjRoot(company.cnpjRoot) : '', taxRegime: company.taxRegime }
            : { clientId, taxRegime: 'LUCRO_PRESUMIDO' }
        }
      >
        <Form.Item name="clientId" label="Cliente" rules={[{ required: true, message: 'Escolha o cliente' }]}>
          <Select showSearch optionFilterProp="label" options={clients.map((c) => ({ value: c.id, label: c.name }))} />
        </Form.Item>
        <Form.Item name="legalName" label="Razão social" rules={[{ required: true, min: 2, message: 'Informe a razão social' }]}>
          <Input maxLength={160} autoFocus />
        </Form.Item>
        <Form.Item name="tradeName" label="Nome fantasia / marca">
          <Input maxLength={120} placeholder="Como a equipe chama a empresa no dia a dia" />
        </Form.Item>
        <Form.Item
          name="cnpjRoot"
          label="Raiz do CNPJ"
          extra="Os 8 primeiros caracteres (00.000.000), ou cole o CNPJ completo da matriz. Pode deixar em branco e preencher depois."
          normalize={(v: string) => maskCnpjRoot(v ?? '')}
          rules={[
            {
              validator: (_, v: string) => {
                const n = normalizeCnpj(v ?? '');
                if (!n || n.length === 8 || (n.length === 14 && isValidCnpj(n))) return Promise.resolve();
                return Promise.reject(new Error(n.length === 14 ? 'CNPJ inválido (confira os dígitos)' : 'Informe 8 caracteres ou o CNPJ completo'));
              },
            },
          ]}
        >
          <Input maxLength={18} placeholder="00.000.000" style={{ fontVariantNumeric: 'tabular-nums' }} />
        </Form.Item>
        <Form.Item name="taxRegime" label="Regime tributário" rules={[{ required: true }]}>
          <Radio.Group
            optionType="button"
            options={(Object.keys(TAX_REGIME_LABEL) as TaxRegime[]).map((k) => ({ value: k, label: TAX_REGIME_LABEL[k] }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

function UnitFormModal({
  open,
  companyId,
  unit,
  clients,
  responsibles,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  companyId?: string;
  unit?: TreeUnit;
  clients: ClientTree[];
  responsibles: ResponsibleOption[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (v: UnitInput) => Promise<void>;
}) {
  const [form] = Form.useForm<UnitInput>();
  const selectedCompanyId = Form.useWatch('companyId', form) ?? companyId;
  const companies = clients.flatMap((c) => c.companies.map((co) => ({ ...co, clientName: c.name })));
  const company = companies.find((c) => c.id === selectedCompanyId);

  return (
    <Modal
      open={open}
      title={unit ? 'Editar estabelecimento' : 'Novo estabelecimento'}
      okText="Salvar"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
      width={600}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={(v) => {
          // Só a raiz preenchida (sem o restante) conta como "CNPJ a cadastrar".
          const n = normalizeCnpj(v.cnpj ?? '');
          return onSubmit({ ...v, cnpj: n.length === 14 ? n : null, responsibleId: v.responsibleId ?? null });
        }}
        initialValues={
          unit
            ? {
                companyId,
                code: unit.code,
                name: unit.name,
                cnpj: unit.cnpj ? maskCnpj(unit.cnpj) : company?.cnpjRoot ? maskCnpj(company.cnpjRoot) : '',
                kind: unit.kind,
                responsibleId: unit.responsible?.id,
                address: unit.address,
              }
            : { companyId, kind: 'BRANCH', cnpj: company?.cnpjRoot ? maskCnpj(company.cnpjRoot) : '' }
        }
      >
        <Form.Item name="companyId" label="Empresa" rules={[{ required: true, message: 'Escolha a empresa' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            options={clients.map((c) => ({
              label: c.name,
              title: c.name,
              options: c.companies.map((co) => ({
                value: co.id,
                label: `${co.tradeName ?? co.legalName}${co.cnpjRoot ? ` · ${formatCnpj(co.cnpjRoot)}` : ''}`,
              })),
            }))}
          />
        </Form.Item>
        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              name="code"
              label="Código"
              tooltip="Código curto usado pela equipe (ex.: F006)."
              rules={[{ required: true, message: 'Informe o código' }]}
              normalize={(v: string) => v?.toUpperCase()}
            >
              <Input maxLength={20} placeholder="Ex.: F006" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={16}>
            <Form.Item name="name" label="Nome do estabelecimento" rules={[{ required: true, min: 2, message: 'Informe o nome' }]}>
              <Input maxLength={120} placeholder="Ex.: Loja Shopping Centro" />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col xs={24} sm={14}>
            <Form.Item
              name="cnpj"
              label="CNPJ"
              extra={
                company?.cnpjRoot
                  ? `Precisa começar com a raiz da empresa (${formatCnpj(company.cnpjRoot)}).`
                  : 'Opcional. O primeiro CNPJ informado define a raiz da empresa.'
              }
              normalize={(v: string) => maskCnpj(v ?? '')}
              rules={[
                {
                  validator: (_, v: string) => {
                    const n = normalizeCnpj(v ?? '');
                    // Só a raiz preenchida automaticamente = ainda sem CNPJ.
                    if (!n || (company?.cnpjRoot && n === company.cnpjRoot)) return Promise.resolve();
                    if (n.length < 14) return Promise.reject(new Error('CNPJ incompleto'));
                    if (!isValidCnpj(n)) return Promise.reject(new Error('CNPJ inválido (confira os dígitos)'));
                    if (company?.cnpjRoot && n.slice(0, 8) !== company.cnpjRoot) {
                      return Promise.reject(new Error('Este CNPJ não pertence à empresa escolhida'));
                    }
                    return Promise.resolve();
                  },
                },
              ]}
              getValueFromEvent={(e) => e.target.value}
            >
              <Input maxLength={18} placeholder="00.000.000/0000-00" style={{ fontVariantNumeric: 'tabular-nums' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={10}>
            <Form.Item name="kind" label="Tipo">
              <Radio.Group
                optionType="button"
                options={(Object.keys(UNIT_KIND_LABEL) as UnitKind[]).map((k) => ({ value: k, label: UNIT_KIND_LABEL[k] }))}
              />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item
          name="responsibleId"
          label="Responsável"
          extra="Quem cuida das entregas deste CNPJ. Ganha acesso a ele automaticamente."
        >
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Sem responsável"
            options={responsibles.map((r) => ({ value: r.id, label: `${r.name} · ${roleLabel(r.role)}` }))}
          />
        </Form.Item>
        <Form.Item name="address" label="Endereço">
          <Input.TextArea maxLength={255} autoSize={{ minRows: 1, maxRows: 3 }} placeholder="Opcional" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
