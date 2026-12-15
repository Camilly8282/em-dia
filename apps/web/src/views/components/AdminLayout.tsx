import {
  ApartmentOutlined,
  ArrowLeftOutlined,
  AuditOutlined,
  DashboardOutlined,
  FileDoneOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Avatar, Button, Drawer, Dropdown, Grid, Layout, Menu, Typography, theme } from 'antd';
import type { MenuProps } from 'antd';
import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';
import { roleLabel } from '../../models/labels';
import { BrandLogo } from '../brand';

import { ThemeToggle } from '../theme-mode';

const { Header, Sider, Content } = Layout;

const ITEMS: { key: string; label: string; icon: React.ReactNode; perms: string[] }[] = [
  { key: '/admin', label: 'Visão geral', icon: <DashboardOutlined />, perms: ['users.view', 'roles.view', 'units.view', 'obligations.manage', 'audit.view'] },
  { key: '/admin/usuarios', label: 'Usuários', icon: <TeamOutlined />, perms: ['users.view'] },
  { key: '/admin/perfis', label: 'Perfis e permissões', icon: <SafetyCertificateOutlined />, perms: ['roles.view'] },
  { key: '/admin/clientes', label: 'Clientes e CNPJs', icon: <ApartmentOutlined />, perms: ['units.view'] },
  { key: '/admin/obrigacoes', label: 'Tipos de obrigação', icon: <FileDoneOutlined />, perms: ['obligations.manage'] },
  { key: '/admin/auditoria', label: 'Auditoria', icon: <AuditOutlined />, perms: ['audit.view'] },
];

/** Layout próprio da área administrativa (menu lateral separado do app). */
export function AdminLayout() {
  const { user, can, canAny, logout } = useAuthController();
  /** Onde ficam as entregas de cada pessoa: Painel (coordenação) ou Minhas entregas. */
  const home = can('deliveries.view_all') ? '/painel' : '/';
  const homeLabel = can('deliveries.view_all') ? 'Voltar ao Painel de entregas' : 'Voltar às Minhas entregas';
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { token } = theme.useToken();
  const isMobile = !screens.lg;

  const items: MenuProps['items'] = ITEMS.filter((i) => canAny(i.perms)).map((i) => ({
    key: i.key,
    icon: i.icon,
    label: <Link to={i.key}>{i.label}</Link>,
  }));
  const selected = ITEMS.map((i) => i.key)
    .filter((k) => pathname === k || pathname.startsWith(`${k}/`))
    .sort((a, b) => b.length - a.length)[0];

  const menu = (
    <Menu
      mode="inline"
      selectedKeys={selected ? [selected] : []}
      items={items}
      onClick={() => setDrawerOpen(false)}
      style={{ borderInlineEnd: 0 }}
    />
  );

  const brand = (
    <Link to="/admin" style={{ display: 'block', padding: '16px 20px' }} aria-label="Em Dia — Administração">
      <BrandLogo size={34} subtitle="Em Dia · Administração" />
    </Link>
  );

  const onLogout = async () => {
    await logout.mutateAsync().catch(() => undefined);
    navigate('/login', { replace: true });
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!isMobile && (
        <Sider width={240} theme="light" style={{ borderInlineEnd: `1px solid ${token.colorBorderSecondary}` }}>
          {brand}
          <BackToApp to={home} label={homeLabel} onClick={() => setDrawerOpen(false)} />
          {menu}
        </Sider>
      )}
      <Drawer
        open={isMobile && drawerOpen}
        onClose={() => setDrawerOpen(false)}
        placement="left"
        width={260}
        styles={{ body: { padding: 0 } }}
        title={null}
        closable={false}
      >
        {brand}
        <BackToApp to={home} label={homeLabel} onClick={() => setDrawerOpen(false)} />
        {menu}
      </Drawer>
      <Layout>
        <Header
          style={{
            background: token.colorBgContainer,
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          {isMobile && (
            <Button type="text" icon={<MenuOutlined />} aria-label="Abrir menu" onClick={() => setDrawerOpen(true)} />
          )}
          {isMobile && (
            <Link to={home} aria-label={homeLabel}>
              <Button icon={<ArrowLeftOutlined />}>Entregas</Button>
            </Link>
          )}
          <div style={{ flex: 1 }} />
          <ThemeToggle style={{ color: token.colorText }} />
          <Dropdown
            trigger={['click']}
            menu={{
              items: [
                { key: 'app', icon: <ArrowLeftOutlined />, label: <Link to={home}>{homeLabel}</Link> },
                { key: 'password', icon: <KeyOutlined />, label: <Link to="/alterar-senha">Alterar senha</Link> },
                { type: 'divider' },
                { key: 'logout', icon: <LogoutOutlined />, label: 'Sair', onClick: onLogout },
              ],
            }}
          >
            <Button type="text" style={{ height: 'auto', padding: '4px 8px' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Avatar size="small" icon={<UserOutlined />} />
                <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <span style={{ display: 'block' }}>{user?.name}</span>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {user && roleLabel(user.role.name)}
                  </Typography.Text>
                </span>
              </span>
            </Button>
          </Dropdown>
        </Header>
        <Content style={{ padding: isMobile ? 16 : 24, maxWidth: 1280, width: '100%', margin: '0 auto' }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}

/** Atalho fixo no topo do menu lateral para voltar às entregas (onde cada pessoa conclui as atividades). */
function BackToApp({ to, label, onClick }: { to: string; label: string; onClick: () => void }) {
  return (
    <div style={{ padding: '0 12px 8px' }}>
      <Link to={to} onClick={onClick}>
        <Button type="primary" block icon={<ArrowLeftOutlined />}>
          {label}
        </Button>
      </Link>
    </div>
  );
}
