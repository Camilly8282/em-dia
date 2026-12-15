import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';
import { authBackground, BRAND, BrandHero } from '../brand';
import { ThemeToggle } from '../theme-mode';

/** Tela inicial: a coordenação cai no Painel; quem só tem as próprias entregas, em Minhas entregas. */
const homeFor = (permissions: string[]) => (permissions.includes('deliveries.view_all') ? '/painel' : '/');

export function LoginPage() {
  const { user, login } = useAuthController();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  if (user) {
    const to = user.mustChangePassword ? '/alterar-senha' : (from ?? homeFor(user.permissions));
    return <Navigate to={to} replace />;
  }

  const onFinish = async (v: { email: string; password: string }) => {
    const me = await login.mutateAsync(v).catch(() => null);
    if (!me) return;
    if (me.mustChangePassword) return navigate('/alterar-senha', { replace: true });
    navigate(from ?? homeFor(me.permissions), { replace: true });
  };

  return (
    <main style={authBackground}>
      <ThemeToggle style={{ position: 'fixed', top: 16, right: 16 }} />
      <BrandHero />
      <Card style={{ width: '100%', maxWidth: 400, boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
        <Typography.Title level={3} style={{ marginBottom: 4 }}>
          Entrar no {BRAND.product}
        </Typography.Title>
        <Typography.Paragraph type="secondary">{BRAND.tagline}</Typography.Paragraph>
        {login.isError && (
          <Alert type="error" showIcon message={login.error.message} style={{ marginBottom: 16 }} />
        )}
        <Form layout="vertical" onFinish={onFinish} requiredMark={false} disabled={login.isPending}>
          <Form.Item
            name="email"
            label="E-mail"
            rules={[
              { required: true, message: 'Informe o e-mail' },
              { type: 'email', message: 'E-mail inválido' },
            ]}
          >
            <Input prefix={<MailOutlined />} autoComplete="username" autoFocus />
          </Form.Item>
          <Form.Item name="password" label="Senha" rules={[{ required: true, message: 'Informe a senha' }]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" />
          </Form.Item>
          <div style={{ textAlign: 'right', margin: '-12px 0 16px' }}>
            <Link to="/esqueci-senha">Esqueci minha senha</Link>
          </div>
          <Button type="primary" htmlType="submit" block loading={login.isPending}>
            Entrar
          </Button>
        </Form>
      </Card>
    </main>
  );
}
