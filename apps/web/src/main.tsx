import '@ant-design/v5-patch-for-react-19';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App as AntApp } from 'antd';
// Versão ESM do locale: a de `antd/locale` é CommonJS e chega sem tradução via Vite.
import ptBR from 'antd/es/locale/pt_BR';
import dayjs from 'dayjs';
import 'dayjs/locale/pt-br';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { ThemeModeProvider } from './views/theme-mode';
import { ApiError, PASSWORD_CHANGE_EVENT, UNAUTHORIZED_EVENT } from './models/http';
import { AdminLayout } from './views/components/AdminLayout';
import { AppLayout } from './views/components/AppLayout';
import { RequireAuth, RequirePermission } from './views/components/guards';
import { AdminDashboardPage } from './views/pages/admin/AdminDashboardPage';
import { AuditPage } from './views/pages/admin/AuditPage';
import { ObligationTypesPage } from './views/pages/admin/ObligationTypesPage';
import { RolesPage } from './views/pages/admin/RolesPage';
import { ClientsPage } from './views/pages/admin/ClientsPage';
import { UsersPage } from './views/pages/admin/UsersPage';
import { ChangePasswordPage } from './views/pages/ChangePasswordPage';
import { LoginPage } from './views/pages/LoginPage';
import { ForgotPasswordPage } from './views/pages/ForgotPasswordPage';
import { ResetPasswordPage } from './views/pages/ResetPasswordPage';
import { MyDeliveriesPage } from './views/pages/MyDeliveriesPage';
import { NoticePage } from './views/pages/NoticePage';
import { PanelPage } from './views/pages/PanelPage';
import { ReportsPage } from './views/pages/ReportsPage';

dayjs.locale('pt-br');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

const ADMIN_AREA = ['users.view', 'roles.view', 'units.view', 'obligations.manage', 'audit.view'];

/** Sessão expirada em qualquer chamada → limpa o cache e volta para o login. */
function SessionWatcher() {
  const navigate = useNavigate();
  useEffect(() => {
    const onUnauthorized = () => {
      queryClient.setQueryData(['me'], null);
      if (window.location.pathname !== '/login') navigate('/login', { replace: true });
    };
    // A API exigiu troca de senha (ex.: administrador redefiniu o acesso): recarrega o usuário e vai para a troca.
    const onPasswordChange = () => {
      queryClient.invalidateQueries({ queryKey: ['me'] });
      navigate('/alterar-senha', { replace: true });
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    window.addEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
      window.removeEventListener(PASSWORD_CHANGE_EVENT, onPasswordChange);
    };
  }, [navigate]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeModeProvider locale={ptBR}>
      <AntApp>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <SessionWatcher />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
              <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
              <Route
                path="/alterar-senha"
                element={
                  <RequireAuth>
                    <ChangePasswordPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/"
                element={
                  <RequireAuth>
                    <AppLayout />
                  </RequireAuth>
                }
              >
                <Route index element={<MyDeliveriesPage />} />
                <Route
                  path="painel"
                  element={
                    <RequirePermission any={['deliveries.view_all']}>
                      <PanelPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="obrigacoes"
                  element={
                    <RequirePermission any={['deliveries.view_all', 'obligations.manage']}>
                      <ObligationTypesPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="empresas"
                  element={
                    <RequirePermission any={['units.view']}>
                      <ClientsPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="aviso"
                  element={
                    <RequirePermission any={['deliveries.view_all']}>
                      <NoticePage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="relatorios"
                  element={
                    <RequirePermission any={['reports.view', 'deliveries.update']}>
                      <ReportsPage />
                    </RequirePermission>
                  }
                />
              </Route>
              <Route
                path="/admin"
                element={
                  <RequireAuth>
                    <RequirePermission any={ADMIN_AREA}>
                      <AdminLayout />
                    </RequirePermission>
                  </RequireAuth>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route
                  path="usuarios"
                  element={
                    <RequirePermission any={['users.view']}>
                      <UsersPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="perfis"
                  element={
                    <RequirePermission any={['roles.view']}>
                      <RolesPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="clientes"
                  element={
                    <RequirePermission any={['units.view']}>
                      <ClientsPage />
                    </RequirePermission>
                  }
                />
                <Route path="filiais" element={<Navigate to="/admin/clientes" replace />} />
                <Route
                  path="obrigacoes"
                  element={
                    <RequirePermission any={['obligations.manage']}>
                      <ObligationTypesPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="auditoria"
                  element={
                    <RequirePermission any={['audit.view']}>
                      <AuditPage />
                    </RequirePermission>
                  }
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </QueryClientProvider>
      </AntApp>
    </ThemeModeProvider>
  </StrictMode>,
);
