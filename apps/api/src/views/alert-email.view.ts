import { countKinds, type AlertItem, type Digest } from '../models/alert-rules';

/** View: transforma o resumo de alertas em e-mail (assunto, HTML e texto puro), com a marca Denise Rocha. */

const INK = '#141012';
const ACCENT = '#9c5a52';
const ACCENT_LIGHT = '#d9a69c';
const RED = '#b42318';
const AMBER = '#b54708';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** AAAA-MM-DD → DD/MM/AAAA */
const br = (iso: string) => iso.split('-').reverse().join('/');

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function situation(i: AlertItem): string {
  if (i.kind === 'overdue') return `Atrasada há ${plural(-i.days, 'dia', 'dias')}`;
  if (i.kind === 'today') return 'Vence hoje';
  return i.days === 1 ? 'Vence amanhã' : `Vence em ${i.days} dias`;
}

const color = (i: AlertItem) => (i.kind === 'overdue' ? RED : i.kind === 'today' ? AMBER : ACCENT);

function headline(items: AlertItem[]): string {
  const c = countKinds(items);
  const parts = [
    c.overdue && plural(c.overdue, 'atrasada', 'atrasadas'),
    c.today && `${c.today} vence${c.today === 1 ? '' : 'm'} hoje`,
    c.soon && `${c.soon} vence${c.soon === 1 ? '' : 'm'} nos próximos dias`,
  ].filter(Boolean);
  return parts.join(' · ');
}

export const AlertEmailView = {
  render(d: Digest, today: string, appUrl: string) {
    const first = d.recipient.name.split(' ')[0];
    const team = d.audience === 'coordination';
    const subject = `${team ? 'Em Dia · Resumo da equipe' : 'Em Dia · Suas demandas'}: ${headline(d.items)}`;
    const intro = team
      ? `Este é o resumo de hoje (${br(today)}) das demandas dos estabelecimentos que você acompanha.`
      : `Estas são as suas demandas que precisam de atenção hoje (${br(today)}).`;
    const link = `${appUrl.replace(/\/$/, '')}/${team ? 'painel' : ''}`;

    const rows = d.items
      .map(
        (i) => `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #eee;">
            <div style="font-weight:600;color:${INK};">${esc(i.obligation)} · ${esc(i.competence)}</div>
            <div style="color:#555;font-size:13px;">${esc(i.unitName)}${team ? ` · ${esc(i.assigneeName ?? 'Sem responsável')}` : ''}</div>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #eee;white-space:nowrap;color:#333;">${br(i.dueDate)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #eee;white-space:nowrap;font-weight:600;color:${color(i)};">${situation(i)}</td>
        </tr>`,
      )
      .join('');

    const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#faf6f5;font-family:'Segoe UI',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf6f5;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#fff;border-radius:12px;overflow:hidden;">
        <tr><td style="background:#fdf0ed;border-bottom:3px solid #9c5a52;padding:20px 24px;">
          <div style="font-family:Georgia,'Times New Roman',serif;letter-spacing:2px;font-size:20px;color:#9c5a52;">DENISE ROCHA</div>
          <div style="color:#7a5a5f;font-size:13px;margin-top:2px;">Em Dia · Controle de obrigações fiscais e contábeis</div>
        </td></tr>
        <tr><td style="padding:24px;">
          <p style="margin:0 0 8px;font-size:16px;color:${INK};">Olá, ${esc(first)}!</p>
          <p style="margin:0 0 16px;color:#444;">${intro}</p>
          <p style="margin:0 0 16px;font-weight:600;color:${INK};">${esc(headline(d.items))}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:14px;">
            <tr style="background:#f6eeec;color:${INK};text-align:left;">
              <th style="padding:8px 12px;">Demanda</th><th style="padding:8px 12px;">Prazo</th><th style="padding:8px 12px;">Situação</th>
            </tr>${rows}
          </table>
          <p style="margin:24px 0 0;">
            <a href="${esc(link)}" style="display:inline-block;background:${ACCENT};color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">Abrir o Em Dia</a>
          </p>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#f6eeec;color:#777;font-size:12px;">
          Aviso automático enviado uma vez por dia. Demandas concluídas deixam de aparecer.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

    const text = [
      `Olá, ${first}!`,
      intro,
      '',
      headline(d.items),
      '',
      ...d.items.map(
        (i) =>
          `- ${i.obligation} ${i.competence} · ${i.unitName}${team ? ` · ${i.assigneeName ?? 'Sem responsável'}` : ''} · prazo ${br(i.dueDate)} · ${situation(i)}`,
      ),
      '',
      `Abrir o Em Dia: ${link}`,
      '',
      'Denise Rocha · Em Dia',
    ].join('\n');

    return { subject, html, text };
  },
};
