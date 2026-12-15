import {
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FieldTimeOutlined,
  FileTextOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Col, Flex, Row } from 'antd';
import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import type { PanelFilters } from '../../controllers/usePanelController';
import type { PanelSummary } from '../../models/types';
import { HEX } from '../brand';
import { useChartColors } from '../theme-mode';
import { ChartCard, DonutChart, plural, ProgressRing, StackedBars } from './charts';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Cartão de indicador com ícone colorido; clicável leva à tabela já filtrada. */
function Kpi({
  icon,
  color,
  title,
  value,
  hint,
  onClick,
  alert,
}: {
  icon: ReactNode;
  color: string;
  title: string;
  value: number;
  hint: string;
  onClick: () => void;
  alert?: boolean;
}) {
  return (
    <button
      type="button"
      className={`em-kpi${alert ? ' em-kpi-alert' : ''}`}
      onClick={onClick}
      style={{ ['--kpi' as string]: color }}
      aria-label={`${title}: ${value}. ${hint}. Ver na tabela`}
    >
      <span className="em-kpi-icon" aria-hidden>
        {icon}
      </span>
      <span className="em-kpi-body">
        <span className="em-kpi-title">{title}</span>
        <span className="em-kpi-value">{value}</span>
        <span className="em-kpi-hint">{hint}</span>
      </span>
    </button>
  );
}

/**
 * Topo do Painel da coordenação: destaque do mês, indicadores e gráficos.
 * Tudo vem do /dashboard/summary (mesmos números da tabela) e cada gráfico filtra a tabela ao clicar.
 */
export function PanelDashboard({ s, onFocus }: { s: PanelSummary; onFocus: (f: PanelFilters) => void }) {
  const c = useChartColors();
  const t = s.totals;
  const pct = t.total ? Math.round((t.completed / t.total) * 100) : 0;

  // Partição sem sobreposição: atrasada tem prioridade sobre "em andamento" e "pendente".
  const notStartedOverdue = Math.max(0, t.overdue - s.inProgressOverdue);
  const donut = [
    { key: 'COMPLETED', label: 'Concluídas', value: t.completed, color: c.completed },
    { key: 'IN_PROGRESS', label: 'Em andamento', value: Math.max(0, t.inProgress - s.inProgressOverdue), color: c.inProgress },
    { key: 'NOT_STARTED', label: 'Pendentes no prazo', value: Math.max(0, t.notStarted - notStartedOverdue), color: c.pending },
    { key: 'OVERDUE', label: 'Atrasadas', value: t.overdue, color: c.overdue },
  ];

  const series = [
    { key: 'completed', label: 'Concluídas', color: c.completed },
    { key: 'open', label: 'Em aberto no prazo', color: c.pending },
    { key: 'overdue', label: 'Atrasadas', color: c.overdue },
  ];

  // Prazos do mês agrupados por dia de vencimento.
  const byDay = new Map<string, { name: string; date: string; completed: number; open: number; overdue: number }>();
  for (const d of s.deadlines) {
    const row = byDay.get(d.dueDate) ?? { name: dayjs(d.dueDate).format('DD/MM'), date: d.dueDate, completed: 0, open: 0, overdue: 0 };
    row.completed += d.completed;
    row.overdue += d.overdue;
    row.open += Math.max(0, d.total - d.completed - d.overdue);
    byDay.set(d.dueDate, row);
  }
  const days = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));

  const breakdown = (list: PanelSummary['byAssignee'], max: number) =>
    [...list]
      .sort((a, b) => b.total - a.total)
      .slice(0, max)
      .map((x) => ({
        name: x.name,
        id: x.id ?? 'none',
        total: x.total,
        completed: x.completed,
        open: Math.max(0, x.total - x.completed - x.overdue),
        overdue: x.overdue,
      }));
  const people = breakdown(s.byAssignee, 10);
  const clients = breakdown(s.byClient, 8);

  const monthName = MONTHS[s.period.month - 1];

  return (
    <>
      {/* Destaque do mês */}
      <div className="em-hero">
        <Flex align="center" gap={28} wrap>
          <ProgressRing pct={pct} size={124} color={HEX.accentLight} label={`${pct}% concluído`} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="em-hero-eyebrow">Concluído em {monthName}</div>
            <div className="em-hero-title">
              {t.completed} de {plural(t.total, 'entrega', 'entregas')}
            </div>
            <div className="em-hero-sub">
              {s.todayDeadlines.length
                ? `Hoje vence: ${s.todayDeadlines.map((d) => `${d.name} (${plural(d.pending, 'pendente', 'pendentes')})`).join(', ')}.`
                : 'Nenhum prazo vence hoje.'}{' '}
              {s.nextDeadline && s.nextDeadline.dueDate !== s.today
                ? `Próximo: ${s.nextDeadline.name} em ${dayjs(s.nextDeadline.dueDate).format('DD/MM')}.`
                : ''}
            </div>
          </div>
          <div className="em-hero-chips">
            <span className="em-chip">
              <FileTextOutlined aria-hidden /> {plural(s.obligationsCount, 'obrigação', 'obrigações')}
            </span>
            <span className="em-chip">
              <CalendarOutlined aria-hidden /> {plural(s.unitsCount, 'CNPJ', 'CNPJs')}
            </span>
            {t.unassigned > 0 && <span className="em-chip em-chip-warn">{plural(t.unassigned, 'sem responsável', 'sem responsável')}</span>}
          </div>
        </Flex>
      </div>

      {/* Indicadores */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} xl={6}>
          <Kpi
            icon={<CheckCircleOutlined />}
            color={c.completed}
            title="Concluídas"
            value={t.completed}
            hint={`${pct}% das entregas do mês`}
            onClick={() => onFocus({ status: 'COMPLETED' })}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Kpi
            icon={<ClockCircleOutlined />}
            color={c.inProgress}
            title="Em andamento"
            value={t.inProgress}
            hint={s.inProgressOverdue ? `${s.inProgressOverdue} já ${s.inProgressOverdue === 1 ? 'atrasada' : 'atrasadas'}` : 'nenhuma atrasada'}
            onClick={() => onFocus({ status: 'IN_PROGRESS' })}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Kpi
            icon={<FieldTimeOutlined />}
            color={c.accent}
            title="Vencem em 7 dias"
            value={t.dueSoon}
            hint={s.dueSoonByObligation.map((o) => `${o.name} ${o.count}`).join(' · ') || 'nada vence nesta semana'}
            onClick={() => onFocus({ status: 'DUE_SOON' })}
          />
        </Col>
        <Col xs={24} sm={12} xl={6}>
          <Kpi
            alert={t.overdue > 0}
            icon={<WarningOutlined />}
            color={c.overdue}
            title="Atrasadas"
            value={t.overdue}
            hint={s.overdueByAssignee.map((o) => `${o.name} ${o.count}`).join(' · ') || 'nenhuma entrega atrasada'}
            onClick={() => onFocus({ status: 'OVERDUE' })}
          />
        </Col>
      </Row>

      {/* Gráficos */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={9}>
          <ChartCard title="Situação das entregas" subtitle="Clique numa parte para ver na tabela">
            <DonutChart
              data={donut}
              centerValue={t.total}
              centerLabel={t.total === 1 ? 'entrega no mês' : 'entregas no mês'}
              onSelect={(k) => onFocus({ status: k as PanelFilters['status'] })}
            />
          </ChartCard>
        </Col>
        <Col xs={24} lg={15}>
          <ChartCard title="Prazos do mês" subtitle="Entregas por dia de vencimento">
            <StackedBars data={days} series={series} layout="vertical" height={246} emptyText="Nenhum prazo neste mês" />
          </ChartCard>
        </Col>
        <Col xs={24} xl={12}>
          <ChartCard title="Por colaboradora" subtitle="Clique numa barra para ver as entregas dela">
            <StackedBars
              data={people}
              series={series}
              onSelect={(r) => onFocus({ assigneeId: r.id })}
              valueSuffix={(r) => `${r.total ? Math.round((r.completed / r.total) * 100) : 0}%`}
            />
          </ChartCard>
        </Col>
        <Col xs={24} xl={12}>
          <ChartCard title="Por cliente" subtitle={s.byClient.length > 8 ? 'Os 8 clientes com mais entregas' : 'Clique numa barra para filtrar'}>
            <StackedBars
              data={clients}
              series={series}
              onSelect={(r) => r.id !== 'none' && onFocus({ clientId: r.id })}
              valueSuffix={(r) => `${r.total ? Math.round((r.completed / r.total) * 100) : 0}%`}
            />
          </ChartCard>
        </Col>
      </Row>
    </>
  );
}
