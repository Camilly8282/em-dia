import type { DeliveryHistory } from '@prisma/client';
import type { DeliveryWithRelations } from '../models/deliveries.model';
import type { PanelDelivery } from '../models/panel.model';
import { daysUntil } from '../models/delivery-rules';
import { isOverdue, toDateKey, todayInManaus } from '../models/delivery-status.model';

/** Presenter de entrega: datas em AAAA-MM-DD e atraso calculado no backend (fonte da verdade). */
export const DeliveryView = {
  render(d: DeliveryWithRelations, today: string = todayInManaus()) {
    const overdue = isOverdue(d, today);
    return {
      id: d.id,
      unit: d.unit,
      obligationType: d.obligationType,
      assignee: d.assignee,
      createdById: d.createdById,
      competence: { month: d.competenceMonth, year: d.competenceYear },
      dueDate: toDateKey(d.dueDate),
      forecastDate: d.forecastDate ? toDateKey(d.forecastDate) : null,
      status: d.status,
      overdue,
      /** Dias até o prazo (negativo = dias de atraso). Nulo quando concluída. */
      daysToDue: d.status === 'COMPLETED' ? null : daysUntil(d.dueDate, today),
      completedAt: d.completedAt?.toISOString() ?? null,
      notes: d.notes,
      updatedAt: d.updatedAt.toISOString(),
      /** Quem fez a última alteração (status, previsão, observação ou responsável). */
      lastUpdate: d.history[0] ? { by: d.history[0].changedBy, at: d.history[0].createdAt.toISOString() } : null,
    };
  },

  history(h: DeliveryHistory & { changedBy: { id: string; name: string } }) {
    return {
      id: h.id,
      field: h.fieldName,
      from: h.oldValue,
      to: h.newValue,
      changedBy: h.changedBy,
      createdAt: h.createdAt.toISOString(),
    };
  },
};

/** Entrega no painel da coordenação: inclui cliente, CNPJ e tipo do estabelecimento. */
export const PanelDeliveryView = {
  render(d: PanelDelivery, today: string = todayInManaus()) {
    return {
      ...DeliveryView.render(d, today),
      unit: { id: d.unit.id, code: d.unit.code, name: d.unit.name, cnpj: d.unit.cnpj, kind: d.unit.kind },
      client: d.unit.company?.client ?? null,
    };
  },
};
