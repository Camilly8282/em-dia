import { Alert, Button, Flex, Modal, Tag, Typography } from 'antd';
import type { ReactNode } from 'react';

export function PageHeader({ title, subtitle, extra }: { title: string; subtitle?: string; extra?: ReactNode }) {
  return (
    <Flex justify="space-between" align="flex-start" gap={16} wrap style={{ marginBottom: 16 }}>
      <div>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        {subtitle && <Typography.Text type="secondary">{subtitle}</Typography.Text>}
      </div>
      {extra}
    </Flex>
  );
}

/** Situação com texto + cor (não depende só da cor). */
export function ActiveTag({ active }: { active: boolean }) {
  return active ? <Tag color="green">Ativo</Tag> : <Tag color="default">Inativo</Tag>;
}

export function QueryError({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <Alert
      type="error"
      showIcon
      message="Não foi possível carregar os dados"
      description={error.message}
      action={onRetry && <Button onClick={onRetry}>Tentar de novo</Button>}
      style={{ marginBottom: 16 }}
    />
  );
}

/** Exibe a senha temporária uma única vez para o administrador repassar ao usuário. */
export function TemporaryPasswordModal({
  data,
  onClose,
}: {
  data: { name: string; email: string; password: string } | null;
  onClose: () => void;
}) {
  return (
    <Modal
      open={!!data}
      title="Acesso gerado"
      onCancel={onClose}
      footer={
        <Button type="primary" onClick={onClose}>
          Já copiei
        </Button>
      }
      maskClosable={false}
      destroyOnHidden
    >
      {data && (
        <>
          <Typography.Paragraph>
            Repasse a senha temporária para <strong>{data.name}</strong> ({data.email}) por um canal seguro.
          </Typography.Paragraph>
          <Typography.Paragraph>
            <Typography.Text code copyable={{ text: data.password, tooltips: ['Copiar', 'Copiado'] }} style={{ fontSize: 18 }}>
              {data.password}
            </Typography.Text>
          </Typography.Paragraph>
          <Alert
            type="warning"
            showIcon
            message="Esta senha não será exibida novamente. Se for perdida, gere um novo acesso."
          />
        </>
      )}
    </Modal>
  );
}
