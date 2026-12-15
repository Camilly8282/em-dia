import { CheckCircleFilled, CloseCircleOutlined, LockOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Flex, Form, Input, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';
import { passwordRules } from '../../models/password';
import { authBackground, BrandHero } from '../brand';
import { ThemeToggle } from '../theme-mode';

interface Values {
  currentPassword: string;
  newPassword: string;
  confirm: string;
}

/**
 * Alterar a própria senha. Também é a tela obrigatória para quem entrou com senha temporária:
 * enquanto a troca não é feita, o sistema não libera as outras telas.
 */
export function ChangePasswordPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const { user, mustChangePassword, changePassword, logout, hasAdminArea } = useAuthController();
  const [form] = Form.useForm<Values>();
  const newPassword = Form.useWatch('newPassword', form) ?? '';
  const rules = passwordRules(newPassword, user?.email);
  const home = hasAdminArea ? '/admin' : '/';

  const onFinish = async (v: Values) => {
    try {
      await changePassword.mutateAsync({ currentPassword: v.currentPassword, newPassword: v.newPassword });
      message.success('Senha alterada. Outras sessões abertas foram encerradas.');
      navigate(home, { replace: true });
    } catch {
      // erro exibido no Alert abaixo
    }
  };

  const onLogout = async () => {
    await logout.mutateAsync().catch(() => undefined);
    navigate('/login', { replace: true });
  };

  return (
    <main style={authBackground}>
      <ThemeToggle style={{ position: 'fixed', top: 16, right: 16 }} />
      <BrandHero width={220} />
      <Card style={{ width: '100%', maxWidth: 440, boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
        <Typography.Title level={3} style={{ marginBottom: 4 }}>
          Alterar senha
        </Typography.Title>
        <Typography.Paragraph type="secondary">{user?.email}</Typography.Paragraph>

        {mustChangePassword && (
          <Alert
            type="warning"
            showIcon
            message="Você entrou com uma senha temporária"
            description="Crie uma senha pessoal para continuar usando o sistema."
            style={{ marginBottom: 16 }}
          />
        )}
        {changePassword.isError && (
          <Alert type="error" showIcon message={changePassword.error.message} style={{ marginBottom: 16 }} />
        )}

        <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false} disabled={changePassword.isPending}>
          <Form.Item
            name="currentPassword"
            label={mustChangePassword ? 'Senha temporária' : 'Senha atual'}
            rules={[{ required: true, message: 'Informe a senha atual' }]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" autoFocus />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="Nova senha"
            rules={[
              { required: true, message: 'Informe a nova senha' },
              {
                validator: (_, value: string = '') =>
                  passwordRules(value, user?.email).every((r) => r.ok)
                    ? Promise.resolve()
                    : Promise.reject(new Error('A senha não atende aos requisitos abaixo')),
              },
              ({ getFieldValue }) => ({
                validator: (_, value) =>
                  value && value === getFieldValue('currentPassword')
                    ? Promise.reject(new Error('A nova senha precisa ser diferente da atual'))
                    : Promise.resolve(),
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>

          <ul aria-label="Requisitos da senha" style={{ listStyle: 'none', padding: 0, margin: '-8px 0 16px' }}>
            {rules.map((r) => (
              <li key={r.label} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {r.ok ? (
                  <CheckCircleFilled style={{ color: '#389e0d' }} aria-hidden />
                ) : (
                  <CloseCircleOutlined style={{ color: '#8c8c8c' }} aria-hidden />
                )}
                <Typography.Text type={r.ok ? 'success' : 'secondary'}>
                  {r.label}
                  <span className="sr-only">{r.ok ? ' (atendido)' : ' (pendente)'}</span>
                </Typography.Text>
              </li>
            ))}
          </ul>

          <Form.Item
            name="confirm"
            label="Confirme a nova senha"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Repita a nova senha' },
              ({ getFieldValue }) => ({
                validator: (_, value) =>
                  !value || value === getFieldValue('newPassword')
                    ? Promise.resolve()
                    : Promise.reject(new Error('As senhas não conferem')),
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
          </Form.Item>

          <Button type="primary" htmlType="submit" block loading={changePassword.isPending}>
            Salvar nova senha
          </Button>
        </Form>

        <Flex justify="center" style={{ marginTop: 12 }}>
          {mustChangePassword ? (
            <Button type="link" onClick={onLogout}>
              Sair
            </Button>
          ) : (
            <Button type="link" onClick={() => navigate(-1)}>
              Voltar
            </Button>
          )}
        </Flex>
      </Card>
    </main>
  );
}
