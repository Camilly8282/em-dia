import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { AuditModel } from '../models/audit.model';
import { AuthModel, AuthUser, SESSION_COOKIE, SESSION_HOURS } from '../models/auth.model';
import { AuthView } from '../views/auth.view';
import { AllowWithTemporaryPassword, ClientIp, CurrentUser, Public } from './auth.guard';
import { ZodPipe } from './zod.pipe';

const LoginBody = z.object({
  email: z.email('E-mail inválido').transform((e) => e.toLowerCase()),
  password: z.string().min(1, 'Informe a senha').max(200),
});

const ChangePasswordBody = z.object({
  currentPassword: z.string().min(1, 'Informe a senha atual').max(200),
  newPassword: z.string().min(1, 'Informe a nova senha').max(200),
});

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_HOURS * 60 * 60 * 1000,
    path: '/',
  });
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthModel,
    private readonly audit: AuditModel,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(LoginBody)) body: z.infer<typeof LoginBody>,
    @ClientIp() ip: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(body.email, body.password, ip ?? 'unknown');
    if (!result.ok) {
      await this.audit.log({
        userId: result.userId,
        action: 'LOGIN_FAILED',
        resourceType: 'AUTH',
        details: { email: body.email },
        ip,
      });
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    setSessionCookie(res, result.token);
    await this.audit.log({ userId: result.user.id, action: 'LOGIN', resourceType: 'AUTH', ip });
    return AuthView.me(result.user);
  }

  @AllowWithTemporaryPassword()
  @Post('logout')
  @HttpCode(204)
  async logout(
    @CurrentUser() user: AuthUser,
    @ClientIp() ip: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    await this.audit.log({ userId: user.id, action: 'LOGOUT', resourceType: 'AUTH', ip });
  }

  @AllowWithTemporaryPassword()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return AuthView.me(user);
  }

  /** Troca a própria senha. As demais sessões abertas são encerradas; esta recebe um cookie novo. */
  @AllowWithTemporaryPassword()
  @Post('change-password')
  @HttpCode(200)
  async changePassword(
    @Body(new ZodPipe(ChangePasswordBody)) body: z.infer<typeof ChangePasswordBody>,
    @CurrentUser() me: AuthUser,
    @ClientIp() ip: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, user } = await this.auth.changePassword(me.id, body.currentPassword, body.newPassword);
    setSessionCookie(res, token);
    await this.audit.log({
      userId: me.id,
      action: 'PASSWORD_CHANGE',
      resourceType: 'USER',
      resourceId: me.id,
      details: { name: me.name, wasTemporary: me.mustChangePassword },
      ip,
    });
    return AuthView.me(user);
  }
}
