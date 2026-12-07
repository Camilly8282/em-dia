import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthModel, AuthUser, SESSION_COOKIE } from '../models/auth.model';
import type { PermissionKey } from '../models/permissions.catalog';

const PUBLIC_KEY = 'isPublic';
const ALL_KEY = 'permissions:all';
const ANY_KEY = 'permissions:any';

/** Rota sem autenticação (login, health). */
export const Public = () => SetMetadata(PUBLIC_KEY, true);
/** Exige TODAS as permissões listadas. */
export const RequirePermissions = (...keys: PermissionKey[]) => SetMetadata(ALL_KEY, keys);
/** Exige AO MENOS UMA das permissões listadas. */
export const RequireAnyPermission = (...keys: PermissionKey[]) => SetMetadata(ANY_KEY, keys);
/** Rota liberada mesmo com senha temporária pendente de troca (me, logout, alterar senha). */
const TEMP_PASSWORD_KEY = 'allowTemporaryPassword';
export const AllowWithTemporaryPassword = () => SetMetadata(TEMP_PASSWORD_KEY, true);

export type AuthedRequest = Request & { user?: AuthUser };

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthedRequest>().user!,
);

export const ClientIp = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<Request>().ip ?? null,
);

/**
 * Guard global: toda rota é protegida por padrão.
 * A autorização real fica aqui no backend; o frontend apenas esconde o que o usuário não pode usar.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthModel,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets)) return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = req.cookies?.[SESSION_COOKIE];
    const user = token ? await this.auth.fromToken(token) : null;
    if (!user) throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    req.user = user;

    if (user.mustChangePassword && !this.reflector.getAllAndOverride<boolean>(TEMP_PASSWORD_KEY, targets)) {
      throw new ForbiddenException({
        message: 'Troque a senha temporária para continuar.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      });
    }

    const all = this.reflector.getAllAndOverride<PermissionKey[]>(ALL_KEY, targets) ?? [];
    const any = this.reflector.getAllAndOverride<PermissionKey[]>(ANY_KEY, targets) ?? [];
    const has = (k: string) => user.permissions.includes(k);
    if (!all.every(has) || (any.length > 0 && !any.some(has))) {
      throw new ForbiddenException('Você não tem permissão para esta ação.');
    }
    return true;
  }
}
