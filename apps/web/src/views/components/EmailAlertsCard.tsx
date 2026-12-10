import { MailOutlined, SendOutlined } from '@ant-design/icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Card, Popconfirm, Space, Table, Tag, Typography } from 'antd';
import { AlertsApi, type AlertRun } from '../../models/api';
import { QueryError } from './common';

const br = (iso: string) => iso.split('-').reverse().join('/');

/** Quadro da Administração: quem recebe o alerta de hoje e envio manual. */
export function EmailAlertsCard() {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['alerts', 'preview'], queryFn: AlertsApi.preview });
  const send = useMutation({
    mutationFn: AlertsApi.send,
    onSuccess: (r: AlertRun) => {
      if (r.status === 'not_configured') message.warning('O e-mail de envio ainda não foi configurado.');
      else if (r.failed.length) message.warning(`Enviados: ${r.sent}. Falharam: ${r.failed.join(', ')}`);
      else message.success(r.sent ? `Alerta enviado para ${r.sent} pessoa(s).` : 'Nenhuma demanda precisava de alerta hoje.');
      qc.invalidateQueries({ queryKey: ['alerts'] });
      qc.invalidateQueries({ queryKey: ['admin', 'summary'] });
    },
    onError: (e: Error) => message.error(e.message),
  });
  const r = q.data;

  return (
    <Card
      title={
        <Space>
          <MailOutlined />
          Alertas por e-mail
        </Space>
      }
      extra={
        <Popconfirm
          title="Enviar o alerta de hoje agora?"
          description="Cada pessoa da lista recebe o e-mail na hora."
          okText="Enviar"
          cancelText="Cancelar"
          onConfirm={() => send.mutate()}
          disabled={!r?.configured || !r.recipients.length}
        >
          <Button icon={<SendOutlined />} loading={send.isPending} disabled={!r?.configured || !r.recipients.length}>
            Enviar agora
          </Button>
        </Popconfirm>
      }
    >
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        Todo dia às 8h (horário de Manaus) o sistema avisa por e-mail as demandas atrasadas, que vencem hoje ou nos
        próximos 7 dias. Cada responsável recebe as suas; a coordenação recebe o resumo da equipe.
      </Typography.Paragraph>
      {q.isError && <QueryError error={q.error} onRetry={() => q.refetch()} />}
      {r && !r.configured && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="E-mail de envio ainda não configurado"
          description="Os alertas começam a sair assim que o e-mail remetente for configurado na Vercel (SMTP)."
        />
      )}
      <Table
        size="small"
        rowKey="email"
        loading={q.isLoading}
        pagination={false}
        dataSource={r?.recipients ?? []}
        locale={{ emptyText: 'Nenhuma demanda precisa de alerta hoje' }}
        title={r ? () => <Typography.Text strong>Quem recebe hoje ({br(r.today)})</Typography.Text> : undefined}
        columns={[
          {
            title: 'Pessoa',
            render: (_, x) => (
              <span>
                {x.name}
                <br />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {x.email}
                </Typography.Text>
              </span>
            ),
          },
          {
            title: 'Tipo',
            dataIndex: 'audience',
            render: (a: string) => (a === 'coordination' ? <Tag color="purple">Resumo da equipe</Tag> : <Tag>Responsável</Tag>),
          },
          { title: 'Atrasadas', dataIndex: 'overdue', align: 'right', render: (n: number) => (n ? <Typography.Text type="danger" strong>{n}</Typography.Text> : 0) },
          { title: 'Vencem hoje', dataIndex: 'today', align: 'right' },
          { title: 'Próximos 7 dias', dataIndex: 'soon', align: 'right' },
        ]}
      />
    </Card>
  );
}
