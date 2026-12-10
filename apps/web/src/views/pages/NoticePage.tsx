import { CopyOutlined, ReloadOutlined, WhatsAppOutlined } from '@ant-design/icons';
import { App, Button, Card, Col, Input, Row, Skeleton, Space, Switch, Typography } from 'antd';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import { PanelApi } from '../../models/api';
import type { DailyNotice } from '../../models/types';
import { BRAND } from '../brand';
import { QueryError } from '../components/common';
import { ddmm, weekdayShort } from '../components/panel';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Monta o texto do aviso do dia (formatação do WhatsApp: *negrito*). */
export function buildNotice(n: DailyNotice, opts: { listOverdue: boolean }) {
  const lines: string[] = [];
  lines.push(`*${BRAND.product} · ${BRAND.company}*`);
  lines.push(`Aviso de ${dayjs(n.today).format('dddd, DD/MM')}`);
  lines.push('');
  if (n.todayDeadlines.length) {
    lines.push('📌 *Vence hoje*');
    for (const d of n.todayDeadlines) lines.push(`• ${d.name}: ${plural(d.total - d.completed, 'pendente', 'pendentes')}`);
  } else {
    lines.push('📌 Hoje não tem prazo vencendo.');
  }
  if (n.upcoming.length) {
    lines.push('');
    lines.push('🗓️ *Próximos 7 dias*');
    for (const d of n.upcoming) lines.push(`• ${ddmm(d.dueDate)} (${weekdayShort(d.dueDate)}) ${d.name}: ${plural(d.total - d.completed, 'pendente', 'pendentes')}`);
  }
  lines.push('');
  if (n.overdue.length) {
    lines.push(`⚠️ *Atrasadas: ${n.overdue.length}* (${n.overdueByAssignee.map((a) => `${a.name} ${a.count}`).join(' · ')})`);
    if (opts.listOverdue) {
      for (const o of n.overdue.slice(0, 15)) {
        lines.push(`• ${o.unit} — ${o.obligation}, prazo ${ddmm(o.dueDate)}${o.assignee ? ` (${o.assignee})` : ''}`);
      }
      if (n.overdue.length > 15) lines.push(`• … e mais ${n.overdue.length - 15}`);
    }
  } else {
    lines.push('✅ Nenhuma entrega atrasada.');
  }
  lines.push('');
  lines.push('Atualize o andamento no Em Dia. 🙏');
  return lines.join('\n');
}

/** Aviso no WhatsApp: resumo do dia pronto para copiar ou abrir no WhatsApp (o envio é feito por você). */
export function NoticePage() {
  const { message } = App.useApp();
  const q = useQuery({ queryKey: ['panel', 'notice'], queryFn: PanelApi.notice });
  const [listOverdue, setListOverdue] = useState(true);
  const [edited, setEdited] = useState<string | null>(null);
  const text = useMemo(() => (q.data ? buildNotice(q.data, { listOverdue }) : ''), [q.data, listOverdue]);
  const value = edited ?? text;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      message.success('Aviso copiado. É só colar no grupo.');
    } catch {
      message.error('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  };

  return (
    <>
      <Typography.Title level={2} style={{ margin: 0, fontWeight: 700 }}>
        Aviso no WhatsApp
      </Typography.Title>
      <Typography.Paragraph type="secondary" style={{ fontSize: 15 }}>
        Resumo do dia para mandar no grupo da equipe: prazos de hoje, dos próximos 7 dias e as entregas atrasadas.
      </Typography.Paragraph>

      {q.isError ? (
        <QueryError error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={14}>
            <Card>
              <Space style={{ marginBottom: 12 }} wrap>
                <Switch checked={listOverdue} onChange={(v) => (setListOverdue(v), setEdited(null))} /> Listar as atrasadas uma a uma
                {edited !== null && (
                  <Button size="small" icon={<ReloadOutlined />} onClick={() => setEdited(null)}>
                    Desfazer minhas edições
                  </Button>
                )}
              </Space>
              <Input.TextArea
                aria-label="Texto do aviso"
                value={value}
                onChange={(e) => setEdited(e.target.value)}
                autoSize={{ minRows: 12, maxRows: 28 }}
                style={{ fontFamily: 'inherit', fontSize: 14 }}
              />
              <Space style={{ marginTop: 12 }} wrap>
                <Button type="primary" icon={<CopyOutlined />} onClick={copy}>
                  Copiar aviso
                </Button>
                <Button
                  icon={<WhatsAppOutlined />}
                  href={`https://wa.me/?text=${encodeURIComponent(value)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir no WhatsApp
                </Button>
              </Space>
            </Card>
          </Col>
          <Col xs={24} lg={10}>
            <Card title="Como funciona">
              <Typography.Paragraph>
                O texto é montado com os dados do Em Dia de hoje ({dayjs(q.data.today).format('DD/MM/YYYY')}) e você pode
                ajustar antes de enviar.
              </Typography.Paragraph>
              <Typography.Paragraph>
                <strong>Abrir no WhatsApp</strong> abre o WhatsApp (Web ou app) com a mensagem pronta para você escolher o
                grupo e enviar. Nada é enviado automaticamente.
              </Typography.Paragraph>
              <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
                Envio automático diário (ex.: às 8h) exige a API oficial do WhatsApp Business e fica para uma próxima etapa.
              </Typography.Paragraph>
            </Card>
          </Col>
        </Row>
      )}
    </>
  );
}
