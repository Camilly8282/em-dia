import { Button, Result, Spin } from 'antd';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuthController } from '../../controllers/useAuthController';

/**
 * Controle visual de acesso. A autorização real é feita pela API em todas as rotas.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuthController();
  const location = useLocation();
  if (loading) return <FullPageSpin />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // Senha temporária: só a tela de troca fica liberada (a API aplica a mesma regra).
  if (user.mustChangePassword && location.pathname !== '/alterar-senha') {
    return <Navigate to="/alterar-senha" replace />;
  }
  return <>{children}</>;
}

export function RequirePermission({ any, children }: { any: string[]; children: ReactNode }) {
  const { canAny } = useAuthController();
  if (!canAny(any)) {
    return (
      <Result
        status="403"
        title="Acesso restrito"
        subTitle="Seu perfil não tem permissão para acessar esta área."
        extra={
          <Link to="/">
            <Button type="primary">Voltar ao início</Button>
          </Link>
        }
      />
    );
  }
  return <>{children}</>;
}

/** Exibe o conteúdo só se o usuário tiver a permissão. */
export function Can({ perm, children }: { perm: string; children: ReactNode }) {
  const { can } = useAuthController();
  return can(perm) ? <>{children}</> : null;
}

export function FullPageSpin() {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
      <Spin size="large" />
    </div>
  );
}
