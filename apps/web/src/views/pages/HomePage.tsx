import { Button, Result, Space } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';

/** Provisório: "Minhas entregas" será a próxima etapa. */
export function HomePage() {
  const { user, hasAdminArea, logout } = useAuthController();
  const navigate = useNavigate();
  return (
    <Result
      status="info"
      title={`Olá, ${user?.name ?? ''}`}
      subTitle="A tela Minhas entregas está em desenvolvimento."
      extra={
        <Space wrap>
          {hasAdminArea && (
            <Link to="/admin">
              <Button type="primary">Área administrativa</Button>
            </Link>
          )}
          <Link to="/alterar-senha">
            <Button>Alterar senha</Button>
          </Link>
          <Button
            onClick={async () => {
              await logout.mutateAsync().catch(() => undefined);
              navigate('/login', { replace: true });
            }}
          >
            Sair
          </Button>
        </Space>
      }
    />
  );
}
