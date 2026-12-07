import type { AuthUser } from '../models/auth.model';

export const AuthView = {
  me(u: AuthUser) {
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      role: { id: u.roleId, name: u.roleName },
      permissions: u.permissions,
      unitIds: u.unitIds,
      mustChangePassword: u.mustChangePassword,
    };
  },
};
