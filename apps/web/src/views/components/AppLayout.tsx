import { CheckSquareOutlined, KeyOutlined, LogoutOutlined, SettingOutlined, UserOutlined } from '@ant-design/icons';
import { Avatar, Button, Dropdown, Grid, Layout, Menu, Typography, theme } from 'antd';
import type { MenuProps } from 'antd';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';
import { roleLabel } from '../../models/labels';

const { Header, Content } = Layout;

/** Layout do app (menu superior). A área administrativa tem layout próprio. */
export function AppLayout() {
  const { user, hasAdminArea, logout } = useAuthController();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const { token } = theme.useToken();
  const isMobile = !screens.md;

  const items: MenuProps['items'] = [
    { key: '/', icon: <CheckSquareOutlined />, label: <Link to="/">Minhas entregas</Link> },
    ...(hasAdminArea
      ? [{ key: '/admin', icon: <SettingOutlined />, label: <Link to="/admin">Administração</Link> }]
      : []),
  ];

  const onLogout = async () => {
    await logout.mutateAsync().catch(() => undefined);
    navigate('/login', { replace: true });
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          background: token.colorBgContainer,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          padding: isMobile ? '0 8px' : '0 24px',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          position: 'sticky',
          top: 0,
          zIndex: 10,
        }}
      >
        <Link to="/" style={{ color: token.colorText, whiteSpace: 'nowrap' }}>
          <Typography.Text strong style={{ fontSize: 18 }}>
            Em Dia
          </Typography.Text>
        </Link>
        <Menu
          mode="horizontal"
          selectedKeys={[pathname.startsWith('/admin') ? '/admin' : '/']}
          items={items}
          style={{ flex: 1, minWidth: 0, borderBottom: 0 }}
        />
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
          <Button type="text" style={{ height: 'auto', padding: '4px 8px' }} aria-label="Menu do usuário">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar size="small" icon={<UserOutlined />} />
              {!isMobile && (
                <span style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <span style={{ display: 'block' }}>{user?.name}</span>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {user && roleLabel(user.role.name)}
                  </Typography.Text>
                </span>
              )}
            </span>
          </Button>
        </Dropdown>
      </Header>
      <Content style={{ padding: isMobile ? 12 : 24, maxWidth: 1280, width: '100%', margin: '0 auto' }}>
        <Outlet />
      </Content>
    </Layout>
  );
}
