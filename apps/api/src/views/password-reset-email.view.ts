/** View: e-mail com o link para criar uma nova senha (marca Denise Rocha). */

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const PasswordResetEmailView = {
  render(name: string, link: string, minutes: number) {
    const first = name.split(' ')[0];
    const subject = 'Em Dia · Criar uma nova senha';
    const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#faf6f5;font-family:'Segoe UI',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf6f5;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;overflow:hidden;">
        <tr><td style="background:#fdf0ed;border-bottom:3px solid #9c5a52;padding:20px 24px;">
          <div style="font-family:Georgia,'Times New Roman',serif;letter-spacing:2px;font-size:20px;color:#9c5a52;">DENISE ROCHA</div>
          <div style="color:#7a5a5f;font-size:13px;margin-top:2px;">Em Dia · Controle de obrigações fiscais e contábeis</div>
        </td></tr>
        <tr><td style="padding:24px;color:#333;font-size:15px;line-height:1.5;">
          <p style="margin:0 0 12px;">Olá, ${esc(first)}!</p>
          <p style="margin:0 0 20px;">Recebemos um pedido para criar uma nova senha no Em Dia. Clique no botão abaixo para escolher a nova senha:</p>
          <p style="margin:0 0 20px;">
            <a href="${esc(link)}" style="display:inline-block;background:#9c5a52;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">Criar nova senha</a>
          </p>
          <p style="margin:0 0 8px;color:#666;font-size:13px;">O link vale por ${minutes} minutos e pode ser usado uma única vez.</p>
          <p style="margin:0;color:#666;font-size:13px;">Se você não pediu, ignore este e-mail: a sua senha continua a mesma.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
    const text = [
      `Olá, ${first}!`,
      '',
      'Recebemos um pedido para criar uma nova senha no Em Dia. Abra o link abaixo para escolher a nova senha:',
      link,
      '',
      `O link vale por ${minutes} minutos e pode ser usado uma única vez.`,
      'Se você não pediu, ignore este e-mail: a sua senha continua a mesma.',
    ].join('\n');
    return { subject, html, text };
  },
};
