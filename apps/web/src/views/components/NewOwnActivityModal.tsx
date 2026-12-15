import { DatePicker, Form, Input, Modal, Select } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useEffect } from 'react';
import type { Competence, ObligationType } from '../../models/types';

interface FormValues {
  unitId: string;
  obligationTypeId: string;
  competence: Dayjs;
  dueDate: Dayjs | null;
  notes?: string;
}

export interface NewOwnActivity {
  unitId: string;
  obligationTypeId: string;
  month: number;
  year: number;
  dueDate: string | null;
  notes: string | null;
}

/** Prazo sugerido pela regra da obrigação (dia fixo N meses depois da competência). */
function ruleDueDate(t: ObligationType | undefined, c: Dayjs | undefined) {
  if (!t?.dueDay || !c) return null;
  const base = c.startOf('month').add(t.dueMonthOffset, 'month');
  return base.date(Math.min(t.dueDay, base.daysInMonth()));
}

/** A colaboradora lança uma atividade própria; ela fica como responsável. */
export function NewOwnActivityModal({
  open,
  units,
  obligations,
  defaultCompetence,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  units: { id: string; code: string; name: string }[];
  obligations: ObligationType[];
  defaultCompetence: Competence | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (v: NewOwnActivity) => Promise<void>;
}) {
  const [form] = Form.useForm<FormValues>();
  const typeId = Form.useWatch('obligationTypeId', form);
  const comp = Form.useWatch('competence', form);
  const type = obligations.find((o) => o.id === typeId);

  useEffect(() => {
    const due = ruleDueDate(type, comp);
    if (due) form.setFieldValue('dueDate', due);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeId, comp?.valueOf()]);

  const initial = defaultCompetence
    ? dayjs(`${defaultCompetence.year}-${String(defaultCompetence.month).padStart(2, '0')}-01`)
    : dayjs().startOf('month');

  return (
    <Modal
      open={open}
      title="Nova atividade"
      okText="Criar atividade"
      cancelText="Cancelar"
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={saving}
      destroyOnHidden
    >
      <Form<FormValues>
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={{ competence: initial }}
        onFinish={(v) =>
          onSubmit({
            unitId: v.unitId,
            obligationTypeId: v.obligationTypeId,
            month: v.competence.month() + 1,
            year: v.competence.year(),
            dueDate: v.dueDate ? v.dueDate.format('YYYY-MM-DD') : null,
            notes: v.notes?.trim() || null,
          })
        }
      >
        <Form.Item name="unitId" label="Estabelecimento" rules={[{ required: true, message: 'Escolha o estabelecimento' }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Escolha"
            options={units.map((u) => ({ value: u.id, label: `${u.code} · ${u.name}` }))}
            notFoundContent="Você ainda não tem estabelecimentos vinculados. Peça à administração."
          />
        </Form.Item>
        <Form.Item name="obligationTypeId" label="Obrigação" rules={[{ required: true, message: 'Escolha a obrigação' }]}>
          <Select showSearch optionFilterProp="label" placeholder="Escolha" options={obligations.map((o) => ({ value: o.id, label: o.name }))} />
        </Form.Item>
        <Form.Item name="competence" label="Competência" rules={[{ required: true, message: 'Informe a competência' }]}>
          <DatePicker picker="month" format="MM/YYYY" allowClear={false} style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item
          name="dueDate"
          label="Prazo"
          extra={type ? (type.dueDay ? 'Sugerido pela regra da obrigação; pode ajustar.' : 'Esta obrigação não tem regra: informe a data.') : undefined}
          rules={[{ required: !!type && !type.dueDay, message: 'Informe o prazo' }]}
        >
          <DatePicker format="DD/MM/YYYY" placeholder="DD/MM/AAAA" style={{ width: '100%' }} />
        </Form.Item>
        <Form.Item name="notes" label="Observação">
          <Input.TextArea rows={2} maxLength={1000} placeholder="Opcional" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
