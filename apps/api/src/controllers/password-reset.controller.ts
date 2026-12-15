import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PasswordResetModel } from '../models/password-reset.model';
import { ClientIp, Public } from './auth.guard';
import { ZodPipe } from './zod.pipe';

const ForgotBody = z.object({ email: z.email('E-mail inválido').transform((e) => e.toLowerCase().trim()) });
const ResetBody = z.object({
  token: z.string().min(20, 'Link inválido').max(2000),
  newPassword: z.string().min(1, 'Informe a nova senha').max(200),
});

/** "Esqueci minha senha" (rotas públicas: a pessoa ainda não está logada). */
@ApiTags('auth')
@Public()
@Controller('auth')
export class PasswordResetController {
  constructor(private readonly reset: PasswordResetModel) {}

  @Post('forgot-password')
  @HttpCode(200)
  forgot(@Body(new ZodPipe(ForgotBody)) body: z.infer<typeof ForgotBody>, @ClientIp() ip: string | null) {
    return this.reset.request(body.email, ip);
  }

  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body(new ZodPipe(ResetBody)) body: z.infer<typeof ResetBody>, @ClientIp() ip: string | null) {
    return this.reset.reset(body.token, body.newPassword, ip);
  }
}
