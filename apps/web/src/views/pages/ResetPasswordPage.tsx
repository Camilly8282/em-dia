import { CheckCircleFilled, CloseCircleOutlined, LockOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { Alert, App, Button, Card, Flex, Form, Input, Result, Typography } from 'antd';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthApi } from '../../models/api';
import { passwordRules } from '../../models/password';
import { authBackground, BrandHero } from '../brand';
import { ThemeToggle } from '../theme-mode';

interface Values {
  newPassword: string;
  confirm: string;
}

/** Cria a nova senha a partir do link recebido por e-mail (vale 30 minutos e uma única vez). */
export function ResetPasswordPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [form] = Form.useForm<Values>();
  const newPassword = Form.useWatch('newPassword', form) ?? '';
  const rules = passwordRules(newPassword);
  const reset = useMutation({ mutationFn: (v: Values) => AuthApi.resetPassword(token, v.newPassword) });

  const onFinish = async (v: Values) => {
    try {
      await reset.mutateAsync(v);
      message.success('Senha criada! Entre com a nova senha.');
      navigate('/login', { replace: true });
    } catch {
      // erro exibido no Alert
    }
  };

  return (
    <main style={authBackground}>
      <ThemeToggle style={{ position: 'fixed', top: 16, right: 16 }} />
      <BrandHero width={220} />
      <Card style={{ width: '100%', maxWidth: 440, boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
        {!token ? (
          <Result
            status="warning"
            title="Link incompleto"
            subTitle="Abra o link exatamente como veio no e-mail, ou peça um novo."
            extra={
              <Link to="/esqueci-senha">
                <Button type="primary">Pedir um novo link</Button>
              </Link>
            }
          />
        ) : (
          <>
            <Typography.Title level={3} style={{ marginBottom: 4 }}>
              Criar nova senha
            </Typography.Title>
            <Typography.Paragraph type="secondary">Escolha uma senha que só você saiba.</Typography.Paragraph>
            {reset.isError && (
              <Alert
                type="error"
                showIcon
                message={reset.error.message}
                action={
                  <Link to="/esqueci-senha">
                    <Button size="small">Novo link</Button>
                  </Link>
                }
                style={{ marginBottom: 16 }}
              />
            )}
            <Form form={form} layout="vertical" requiredMark={false} disabled={reset.isPending} onFinish={onFinish}>
              <Form.Item name="newPassword" label="Nova senha" rules={[{ required: true, message: 'Informe a nova senha' }]}>
                <Input.Password prefix={<LockOutlined />} autoComplete="new-password" autoFocus />
              </Form.Item>
              <Flex vertical gap={4} style={{ margin: '-8px 0 16px' }} aria-live="polite">
                {rules.map((r) => (
                  <Typography.Text key={r.label} type={r.ok ? undefined : 'secondary'} style={{ fontSize: 13 }}>
                    {r.ok ? (
                      <CheckCircleFilled style={{ color: '#389e0d' }} aria-hidden />
                    ) : (
                      <CloseCircleOutlined style={{ color: 'var(--em-text-3)' }} aria-hidden />
                    )}{' '}
                    {r.label}
                  </Typography.Text>
                ))}
              </Flex>
              <Form.Item
                name="confirm"
                label="Repita a nova senha"
                dependencies={['newPassword']}
                rules={[
                  { required: true, message: 'Repita a senha' },
                  ({ getFieldValue }) => ({
                    validator: (_, v) =>
                      !v || v === getFieldValue('newPassword') ? Promise.resolve() : Promise.reject(new Error('As senhas não conferem')),
                  }),
                ]}
              >
                <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={reset.isPending} disabled={!rules.every((r) => r.ok)}>
                Salvar nova senha
              </Button>
            </Form>
          </>
        )}
      </Card>
    </main>
  );
}
