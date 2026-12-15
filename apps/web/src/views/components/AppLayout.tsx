import {
  AppstoreOutlined,
  ApartmentOutlined,
  CheckSquareOutlined,
  BarChartOutlined,
  FileDoneOutlined,
  KeyOutlined,
  LogoutOutlined,
  MessageOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Avatar, Button, Dropdown, Grid, Layout, Menu, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';
import { roleLabel } from '../../models/labels';
import { BRAND, BrandLogo, BrandMark } from '../brand';
import { TutorialModal, useTutorial } from './Tutorial';
import { ThemeToggle } from '../theme-mode';

const { Header, Content } = Layout;

/**
 * Layout do dia a dia, no formato do modelo: cabeçalho com a marca e abas
 * Painel · Minhas entregas · Obrigações e prazos · Empresas · Aviso no WhatsApp (conforme o perfil).
 * A área administrativa continua com layout próprio (/admin), como pede o plano.
 */
export function AppLayout() {
  const { user, can, hasAdminArea, logout } = useAuthController();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const coordination = can('deliveries.view_all');
  const tutorial = useTutorial(user?.id);

  const tabs: { key: string; label: string; icon: React.ReactNode; show: boolean }[] = [
    { key: '/painel', label: 'Painel', icon: <AppstoreOutlined />, show: coordination },
    { key: '/', label: 'Minhas entregas', icon: <CheckSquareOutlined />, show: true },
    { key: '/obrigacoes', label: 'Obrigações e prazos', icon: <FileDoneOutlined />, show: coordination || can('obligations.manage') },
    { key: '/empresas', label: 'Empresas', icon: <ApartmentOutlined />, show: can('units.view') },
    { key: '/relatorios', label: 'Relatórios', icon: <BarChartOutlined />, show: can('reports.view') || can('deliveries.update') },
    { key: '/aviso', label: 'Aviso no WhatsApp', icon: <MessageOutlined />, show: coordination },
    { key: '/admin', label: 'Administração', icon: <SettingOutlined />, show: hasAdminArea },
  ];
  const items: MenuProps['items'] = tabs
    .filter((t) => t.show)
    .map((t) => ({ key: t.key, icon: t.icon, label: <Link to={t.key}>{t.label}</Link> }));
  const selected = tabs.find((t) => t.key !== '/' && pathname.startsWith(t.key))?.key ?? '/';

  const onLogout = async () => {
    await logout.mutateAsync().catch(() => undefined);
    navigate('/login', { replace: true });
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          padding: isMobile ? '0 12px' : '0 32px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          height: 60,
          lineHeight: '60px',
          borderBottom: '1px solid var(--em-header-border)',
        }}
      >
        <Link to={coordination ? '/painel' : '/'} aria-label="Em Dia — Denise Rocha, início" style={{ display: 'flex', flex: 1, minWidth: 0 }}>
          {isMobile ? <BrandMark size={34} /> : <BrandLogo size={36} inverted />}
        </Link>
        <ThemeToggle />
        <Button
          ghost
          icon={<QuestionCircleOutlined />}
          onClick={tutorial.show}
          style={{ borderColor: 'var(--em-header-btn-border)', color: 'var(--em-header-text)' }}
        >
          {!isMobile && 'Ver tutorial'}
        </Button>
        <Dropdown
          trigger={['click']}
          menu={{
            items: [
              { key: 'password', icon: <KeyOutlined />, label: <Link to="/alterar-senha">Alterar senha</Link> },
              { type: 'divider' },
              { key: 'logout', icon: <LogoutOutlined />, label: 'Sair', onClick: onLogout },
            ],
          }}
        >
          <Button type="text" style={{ height: 'auto', padding: '4px 8px', color: 'var(--em-header-text)' }} aria-label="Menu do usuário">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar size="small" style={{ background: BRAND.accent }} icon={!user?.name ? <UserOutlined /> : undefined}>
                {user?.name?.[0]?.toUpperCase()}
              </Avatar>
              {!isMobile && (
                <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <span style={{ display: 'block' }}>{user?.name}</span>
                  <Typography.Text style={{ fontSize: 12, color: 'var(--em-header-text-2)' }}>
                    {user && roleLabel(user.role.name)}
                  </Typography.Text>
                </span>
              )}
            </span>
          </Button>
        </Dropdown>
      </Header>

      <nav
        aria-label="Seções"
        style={{ background: 'var(--em-card)', borderBottom: '1px solid var(--em-border)', position: 'sticky', top: 0, zIndex: 15, padding: isMobile ? 0 : '0 20px' }}
      >
        <Menu mode="horizontal" selectedKeys={[selected]} items={items} style={{ borderBottom: 0, maxWidth: 1240, margin: '0 auto', fontWeight: 500 }} />
      </nav>

      <Content style={{ padding: isMobile ? '16px 12px' : '28px 32px', maxWidth: 1240, width: '100%', margin: '0 auto' }}>
        <Outlet />
      </Content>

      <TutorialModal open={tutorial.open} onClose={tutorial.close} coordination={coordination} />
    </Layout>
  );
}
