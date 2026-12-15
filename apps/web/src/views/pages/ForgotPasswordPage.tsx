import { ArrowLeftOutlined, MailOutlined } from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Card, Form, Input, Result, Typography } from 'antd';
import { Link } from 'react-router-dom';
import { AuthApi } from '../../models/api';
import { authBackground, BrandHero } from '../brand';
import { ThemeToggle } from '../theme-mode';

/** "Esqueci minha senha": pede o link por e-mail. A resposta é sempre a mesma (não revela se o e-mail existe). */
export function ForgotPasswordPage() {
  const send = useMutation({ mutationFn: (email: string) => AuthApi.forgotPassword(email) });

  return (
    <main style={authBackground}>
      <ThemeToggle style={{ position: 'fixed', top: 16, right: 16 }} />
      <BrandHero width={220} />
      <Card style={{ width: '100%', maxWidth: 420, boxShadow: '0 12px 40px rgba(0,0,0,0.25)' }}>
        {send.isSuccess ? (
          <Result
            status="success"
            icon={<MailOutlined />}
            title="Confira o seu e-mail"
            subTitle={
              send.data.configured
                ? 'Se o e-mail estiver cadastrado, você vai receber em alguns minutos um link para criar a nova senha. Veja também a caixa de spam.'
                : 'O envio de e-mails ainda não foi configurado no sistema. Peça à administração para redefinir o seu acesso.'
            }
            extra={
              <Link to="/login">
                <Button icon={<ArrowLeftOutlined />}>Voltar para o login</Button>
              </Link>
            }
          />
        ) : (
          <>
            <Typography.Title level={3} style={{ marginBottom: 4 }}>
              Esqueci minha senha
            </Typography.Title>
            <Typography.Paragraph type="secondary">
              Informe o e-mail do seu acesso. Vamos enviar um link para você criar uma nova senha.
            </Typography.Paragraph>
            {send.isError && <Alert type="error" showIcon message={send.error.message} style={{ marginBottom: 16 }} />}
            <Form layout="vertical" requiredMark={false} disabled={send.isPending} onFinish={(v: { email: string }) => send.mutate(v.email)}>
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
              <Button type="primary" htmlType="submit" block loading={send.isPending}>
                Enviar link
              </Button>
            </Form>
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <Link to="/login">Voltar para o login</Link>
            </div>
          </>
        )}
      </Card>
    </main>
  );
}
