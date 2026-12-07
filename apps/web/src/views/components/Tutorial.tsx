import { Button, Modal, Steps, Typography } from 'antd';
import { useState } from 'react';
import { BRAND } from '../brand';

const STEPS: { title: string; text: string; who?: 'coord' }[] = [
  {
    title: 'Boas-vindas ao Em Dia',
    text: 'O Em Dia organiza as obrigações fiscais e contábeis de cada CNPJ: o que vence, quem faz e em que pé está. Este tutorial leva um minuto.',
  },
  {
    title: 'Painel do mês',
    who: 'coord',
    text: 'No Painel você vê o mês de vencimento inteiro: quanto já foi concluído, o que vence nos próximos 7 dias e o que está atrasado. Clique em qualquer cartão para ver as entregas na tabela.',
  },
  {
    title: 'Minhas entregas',
    text: 'Cada pessoa vê as entregas atribuídas a ela, agrupadas por prazo e obrigação. As atrasadas aparecem primeiro, com aviso.',
  },
  {
    title: 'Atualize o andamento',
    text: 'Clique numa entrega para mudar o status (não iniciado, em andamento, concluído), informar a previsão de conclusão e deixar uma observação. Tudo fica no histórico.',
  },
  {
    title: 'Obrigações e prazos',
    who: 'coord',
    text: 'Cada obrigação tem uma regra de prazo (ex.: dia 10 do mês seguinte). O calendário do painel mostra fins de semana e feriados de Manaus.',
  },
  {
    title: 'Empresas e CNPJs',
    who: 'coord',
    text: 'Em Empresas ficam os clientes, as empresas (raiz do CNPJ) e os estabelecimentos, cada um com seu responsável. Use "Gerar entregas do mês" no Painel para criar as entregas da competência.',
  },
  {
    title: 'Aviso no WhatsApp',
    who: 'coord',
    text: 'Em "Aviso no WhatsApp" o sistema monta o resumo do dia (prazos de hoje, próximos e atrasos) pronto para copiar ou enviar ao grupo da equipe.',
  },
];

const KEY = 'emdia.tutorial.visto';

/** Mostra o tutorial no primeiro acesso de cada pessoa (neste navegador). */
export function useTutorial(userId: string | undefined) {
  const seen = typeof localStorage !== 'undefined' && userId ? localStorage.getItem(`${KEY}.${userId}`) : '1';
  const [open, setOpen] = useState(!seen);
  return {
    open,
    show: () => setOpen(true),
    close: () => {
      if (userId) localStorage.setItem(`${KEY}.${userId}`, '1');
      setOpen(false);
    },
  };
}

export function TutorialModal({ open, onClose, coordination }: { open: boolean; onClose: () => void; coordination: boolean }) {
  const steps = STEPS.filter((s) => coordination || s.who !== 'coord');
  const [i, setI] = useState(0);
  const step = steps[Math.min(i, steps.length - 1)];
  const last = i >= steps.length - 1;
  const close = () => {
    setI(0);
    onClose();
  };
  return (
    <Modal
      open={open}
      onCancel={close}
      title="Como usar o Em Dia"
      width={620}
      footer={[
        <Button key="skip" type="text" onClick={close}>
          Pular
        </Button>,
        i > 0 && (
          <Button key="back" onClick={() => setI(i - 1)}>
            Voltar
          </Button>
        ),
        <Button key="next" type="primary" onClick={() => (last ? close() : setI(i + 1))}>
          {last ? 'Começar' : 'Próximo'}
        </Button>,
      ]}
    >
      <Steps size="small" current={i} items={steps.map(() => ({ title: '' }))} style={{ margin: '8px 0 20px' }} />
      <Typography.Text type="secondary">
        Passo {i + 1} de {steps.length}
      </Typography.Text>
      <Typography.Title level={4} style={{ marginTop: 4, color: BRAND.navy }}>
        {step.title}
      </Typography.Title>
      <Typography.Paragraph style={{ fontSize: 15, minHeight: 72 }}>{step.text}</Typography.Paragraph>
    </Modal>
  );
}
