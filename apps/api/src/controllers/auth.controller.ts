import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { z } from 'zod';
import { AuditModel } from '../models/audit.model';
import { AuthModel, AuthUser, SESSION_COOKIE, SESSION_HOURS } from '../models/auth.model';
import { AuthView } from '../views/auth.view';
import { ClientIp, CurrentUser, Public } from './auth.guard';
import { ZodPipe } from './zod.pipe';

const LoginBody = z.object({
  email: z.email('E-mail inválido').transform((e) => e.toLowerCase()),
  password: z.string().min(1, 'Informe a senha').max(200),
});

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
    res.cookie(SESSION_COOKIE, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: SESSION_HOURS * 60 * 60 * 1000,
      path: '/',
    });
    await this.audit.log({ userId: result.user.id, action: 'LOGIN', resourceType: 'AUTH', ip });
    return AuthView.me(result.user);
  }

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

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return AuthView.me(user);
  }
}
