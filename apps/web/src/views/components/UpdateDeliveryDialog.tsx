import { Alert, App, DatePicker, Descriptions, Divider, Empty, Form, Input, Modal, Radio, Skeleton, Timeline, Typography } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useDeliveryActions, useDeliveryHistory } from '../../controllers/useDeliveriesController';
import { competenceLabel, fmtDateKey, historyValue, HISTORY_FIELD_LABEL, STATUS_LABEL } from '../../models/labels';
import type { Delivery, DeliveryStatus, DeliveryUpdate } from '../../models/types';
import { StatusBadge } from './deliveries';

interface FormValues {
  status: DeliveryStatus;
  forecastDate: Dayjs | null;
  notes: string;
}

/** Detalhe da entrega: atualização de status, previsão e observação + histórico de alterações. */
export function UpdateDeliveryDialog({
  delivery,
  canEdit,
  showAssignee,
  onClose,
  onUpdated,
}: {
  delivery: Delivery | null;
  canEdit: boolean;
  showAssignee: boolean;
  onClose: () => void;
  onUpdated: (d: Delivery) => void;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const update = useDeliveryActions();
  const history = useDeliveryHistory(delivery?.id ?? null);

  const onSubmit = async (v: FormValues) => {
    if (!delivery) return;
    // Envia só o que mudou; sem mudança, nem chama a API.
    const forecastDate = v.forecastDate ? v.forecastDate.format('YYYY-MM-DD') : null;
    const notes = v.notes?.trim() || null;
    const changes: DeliveryUpdate = {};
    if (v.status !== delivery.status) changes.status = v.status;
    if (forecastDate !== delivery.forecastDate) changes.forecastDate = forecastDate;
    if (notes !== (delivery.notes ?? null)) changes.notes = notes;
    if (!Object.keys(changes).length) {
      message.info('Nenhuma alteração para salvar');
      return;
    }
    try {
      const updated = await update.mutateAsync({ id: delivery.id, ...changes });
      onUpdated(updated);
      message.success('Entrega atualizada');
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  return (
    <Modal
      open={!!delivery}
      title={delivery ? `${delivery.obligationType.name} — ${delivery.unit.code}` : ''}
      onCancel={onClose}
      okText="Salvar"
      cancelText={canEdit ? 'Cancelar' : 'Fechar'}
      onOk={() => form.submit()}
      okButtonProps={{ loading: update.isPending, style: canEdit ? undefined : { display: 'none' } }}
      destroyOnHidden
      width={600}
    >
      {delivery && (
        <>
          <Descriptions
            size="small"
            column={{ xs: 1, sm: 2 }}
            style={{ marginBottom: 16 }}
            items={[
              { key: 'unit', label: 'Filial', children: `${delivery.unit.code} · ${delivery.unit.name}` },
              { key: 'comp', label: 'Competência', children: competenceLabel(delivery.competence) },
              { key: 'due', label: 'Prazo', children: fmtDateKey(delivery.dueDate) },
              { key: 'status', label: 'Situação', children: <StatusBadge status={delivery.status} overdue={delivery.overdue} /> },
              ...(showAssignee || !canEdit
                ? [{ key: 'assignee', label: 'Responsável', children: delivery.assignee?.name ?? 'sem responsável' }]
                : []),
              ...(delivery.completedAt
                ? [{ key: 'done', label: 'Concluída em', children: dayjs(delivery.completedAt).format('DD/MM/YYYY HH:mm') }]
                : []),
            ]}
          />

          {!canEdit && (
            <Alert
              type="info"
              showIcon
              message="Somente leitura"
              description="Seu perfil não permite alterar esta entrega."
              style={{ marginBottom: 16 }}
            />
          )}

          <Form<FormValues>
            key={delivery.id + delivery.updatedAt}
            form={form}
            layout="vertical"
            disabled={!canEdit}
            onFinish={onSubmit}
            initialValues={{
              status: delivery.status,
              forecastDate: delivery.forecastDate ? dayjs(delivery.forecastDate) : null,
              notes: delivery.notes ?? '',
            }}
          >
            <Form.Item name="status" label="Status">
              <Radio.Group
                optionType="button"
                buttonStyle="solid"
                options={(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const).map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
              />
            </Form.Item>
            <Form.Item
              name="forecastDate"
              label="Previsão de conclusão"
              extra="Opcional. Quando pretende concluir — ajuda a coordenação a acompanhar."
            >
              <DatePicker format="DD/MM/YYYY" placeholder="DD/MM/AAAA" style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="notes" label="Observação">
              <Input.TextArea rows={3} maxLength={1000} showCount placeholder="Ex.: aguardando nota da filial" />
            </Form.Item>
          </Form>

          <Divider orientation="left" plain style={{ marginTop: 8 }}>
            Histórico de alterações
          </Divider>
          {history.isLoading ? (
            <Skeleton active paragraph={{ rows: 2 }} />
          ) : history.isError ? (
            <Alert type="error" showIcon message="Não foi possível carregar o histórico" />
          ) : !history.data?.length ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma alteração registrada" />
          ) : (
            <div style={{ maxHeight: 220, overflowY: 'auto', paddingTop: 8 }}>
              <Timeline
                items={history.data.map((h) => ({
                  key: h.id,
                  children: (
                    <>
                      <Typography.Text>
                        {h.field === 'created' ? (
                          <strong>{HISTORY_FIELD_LABEL.created}</strong>
                        ) : (
                          <>
                            <strong>{HISTORY_FIELD_LABEL[h.field] ?? h.field}</strong>: {historyValue(h.field, h.from)} →{' '}
                            {historyValue(h.field, h.to)}
                          </>
                        )}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                        {h.changedBy.name} · {dayjs(h.createdAt).format('DD/MM/YYYY HH:mm')}
                      </Typography.Text>
                    </>
                  ),
                }))}
              />
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
