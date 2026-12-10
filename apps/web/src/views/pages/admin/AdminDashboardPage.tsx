import {
  ApartmentOutlined,
  FileDoneOutlined,
  LoginOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Alert, Card, Col, List, Row, Skeleton, Statistic, Tag, Typography } from 'antd';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAdminSummary } from '../../../controllers/useAdminControllers';
import { useAuthController } from '../../../controllers/useAuthController';
import { ACTION_LABEL, fmtDateTime, RESOURCE_LABEL } from '../../../models/labels';
import { PageHeader, QueryError } from '../../components/common';
import { EmailAlertsCard } from '../../components/EmailAlertsCard';

export function AdminDashboardPage() {
  const { can } = useAuthController();
  const q = useAdminSummary();
  const s = q.data;

  return (
    <>
      <PageHeader title="Visão geral" subtitle="Resumo dos cadastros e acessos" />
      {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
      {s && s.users.withoutUnits > 0 && can('users.view') && (
        <Alert
          type="warning"
          showIcon
          icon={<WarningOutlined />}
          message={`${s.users.withoutUnits} usuário(s) ativo(s) sem estabelecimento vinculado — não verão nenhuma entrega.`}
          action={<Link to="/admin/usuarios">Revisar</Link>}
          style={{ marginBottom: 16 }}
        />
      )}
      <Row gutter={[16, 16]}>
        <Tile
          loading={q.isLoading}
          to={can('users.view') ? '/admin/usuarios' : undefined}
          icon={<TeamOutlined />}
          title="Usuários ativos"
          value={s?.users.active}
          note={s ? `${s.users.inactive} inativo(s)` : undefined}
        />
        <Tile
          loading={q.isLoading}
          to={can('units.view') ? '/admin/clientes' : undefined}
          icon={<ApartmentOutlined />}
          title="CNPJs ativos"
          value={s?.units.active}
          note={s ? `${s.units.inactive} inativo(s)` : undefined}
        />
        <Tile
          loading={q.isLoading}
          to={can('roles.view') ? '/admin/perfis' : undefined}
          icon={<SafetyCertificateOutlined />}
          title="Perfis de acesso"
          value={s?.roles}
        />
        <Tile
          loading={q.isLoading}
          to={can('obligations.manage') ? '/admin/obrigacoes' : undefined}
          icon={<FileDoneOutlined />}
          title="Tipos de obrigação ativos"
          value={s?.obligationTypes}
        />
      </Row>

      {s?.access && (
        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col xs={24} lg={8}>
            <Card title="Acessos (7 dias)" style={{ height: '100%' }}>
              <Statistic title="Logins" value={s.access.logins7d} prefix={<LoginOutlined />} />
              <Statistic
                title="Tentativas recusadas"
                value={s.access.failed7d}
                valueStyle={s.access.failed7d > 0 ? { color: '#cf1322' } : undefined}
                style={{ marginTop: 16 }}
              />
            </Card>
          </Col>
          <Col xs={24} lg={16}>
            <Card title="Atividade administrativa recente" extra={<Link to="/admin/auditoria">Ver auditoria</Link>}>
              <List
                dataSource={s.recentActivity}
                locale={{ emptyText: 'Nenhuma alteração registrada ainda' }}
                renderItem={(a) => (
                  <List.Item>
                    <List.Item.Meta
                      title={
                        <span>
                          <Tag>{ACTION_LABEL[a.action] ?? a.action}</Tag>
                          {RESOURCE_LABEL[a.resourceType] ?? a.resourceType}
                        </span>
                      }
                      description={`${a.user?.name ?? 'Sistema'} · ${fmtDateTime(a.createdAt)}`}
                    />
                  </List.Item>
                )}
              />
            </Card>
          </Col>
        </Row>
      )}

      {can('settings.manage') && (
        <div style={{ marginTop: 16 }}>
          <EmailAlertsCard />
        </div>
      )}
    </>
  );
}

function Tile({
  loading,
  to,
  icon,
  title,
  value,
  note,
}: {
  loading: boolean;
  to?: string;
  icon: ReactNode;
  title: string;
  value?: number;
  note?: string;
}) {
  const card = (
    <Card hoverable={!!to} style={{ height: '100%' }}>
      {loading ? (
        <Skeleton active paragraph={{ rows: 1 }} />
      ) : (
        <>
          <Statistic title={title} value={value ?? 0} prefix={icon} />
          {note && <Typography.Text type="secondary">{note}</Typography.Text>}
        </>
      )}
    </Card>
  );
  return (
    <Col xs={24} sm={12} xl={6}>
      {to ? <Link to={to}>{card}</Link> : card}
    </Col>
  );
}
