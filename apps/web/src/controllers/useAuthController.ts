import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthApi } from '../models/api';
import { ApiError } from '../models/http';

export const ADMIN_AREA_PERMISSIONS = ['users.view', 'roles.view', 'units.view', 'obligations.manage', 'audit.view'];

/** Controller de sessão: usuário logado, login/logout e checagem de permissão para a View. */
export function useAuthController() {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ['me'],
    queryFn: AuthApi.me,
    retry: (count, err) => !(err instanceof ApiError && err.status === 401) && count < 2,
    staleTime: 5 * 60 * 1000,
  });

  const login = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => AuthApi.login(email, password),
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(['me'], user);
    },
  });

  const logout = useMutation({
    mutationFn: AuthApi.logout,
    onSettled: () => {
      qc.clear();
      qc.setQueryData(['me'], null);
    },
  });

  const changePassword = useMutation({
    mutationFn: ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) =>
      AuthApi.changePassword(currentPassword, newPassword),
    onSuccess: (user) => qc.setQueryData(['me'], user),
  });

  const user = me.data ?? null;
  const can = (perm: string) => !!user?.permissions.includes(perm);
  const canAny = (perms: string[]) => perms.some(can);

  return {
    user,
    loading: me.isLoading,
    unauthenticated: !user && (me.isError || me.data === null),
    can,
    canAny,
    hasAdminArea: canAny(ADMIN_AREA_PERMISSIONS),
    mustChangePassword: !!user?.mustChangePassword,
    login,
    logout,
    changePassword,
  };
}
