import { Card, Empty, Flex, Typography } from 'antd';
import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useChartColors } from '../theme-mode';

/**
 * Gráficos do Em Dia (Recharts), no padrão do guia de visualização:
 * marcas finas com cantos de 4px, 2px de respiro entre segmentos, grade discreta,
 * legenda sempre presente com valores e tooltip em todas as marcas.
 */

export interface Slice {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface SeriesDef {
  key: string;
  label: string;
  color: string;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Card de gráfico com título, subtítulo e ação opcional. */
export function ChartCard({
  title,
  subtitle,
  extra,
  children,
  minHeight,
}: {
  title: string;
  subtitle?: string;
  extra?: ReactNode;
  children: ReactNode;
  minHeight?: number;
}) {
  return (
    <Card className="em-chart-card" style={{ height: '100%' }} styles={{ body: { padding: '18px 20px 16px', minHeight } }}>
      <Flex justify="space-between" align="flex-start" gap={8} style={{ marginBottom: 12 }}>
        <div>
          <Typography.Text strong style={{ fontSize: 15, color: 'var(--em-ink)' }}>
            {title}
          </Typography.Text>
          {subtitle && (
            <div style={{ fontSize: 12.5, color: 'var(--em-text-3)', marginTop: 2 }}>{subtitle}</div>
          )}
        </div>
        {extra}
      </Flex>
      {children}
    </Card>
  );
}

/** Legenda com bolinha + rótulo + valor (a identidade nunca depende só da cor). */
export function ChartLegend({
  items,
  onSelect,
}: {
  items: { key: string; label: string; color: string; value?: number | string }[];
  onSelect?: (key: string) => void;
}) {
  return (
    <Flex wrap gap="6px 16px" role="list">
      {items.map((i) => {
        const content = (
          <>
            <span aria-hidden style={{ width: 10, height: 10, borderRadius: 3, background: i.color, flex: 'none' }} />
            <span style={{ color: 'var(--em-text-2)' }}>{i.label}</span>
            {i.value !== undefined && <strong style={{ color: 'var(--em-ink)', fontVariantNumeric: 'tabular-nums' }}>{i.value}</strong>}
          </>
        );
        return onSelect ? (
          <button
            key={i.key}
            type="button"
            role="listitem"
            className="link-reset em-legend-item"
            onClick={() => onSelect(i.key)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
          >
            {content}
          </button>
        ) : (
          <span key={i.key} role="listitem" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
            {content}
          </span>
        );
      })}
    </Flex>
  );
}

function TooltipBox({ title, rows }: { title?: string; rows: { label: string; value: string | number; color?: string }[] }) {
  const c = useChartColors();
  return (
    <div
      style={{
        background: c.tooltipBg,
        border: `1px solid ${c.grid}`,
        borderRadius: 10,
        padding: '8px 12px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
        fontSize: 13,
        minWidth: 160,
      }}
    >
      {title && <div style={{ fontWeight: 600, marginBottom: 4, color: c.strong }}>{title}</div>}
      {rows.map((r) => (
        <Flex key={r.label} justify="space-between" gap={16} align="center">
          <Flex align="center" gap={6}>
            {r.color && <span style={{ width: 8, height: 8, borderRadius: 2, background: r.color }} />}
            <span style={{ color: c.text }}>{r.label}</span>
          </Flex>
          <strong style={{ color: c.strong, fontVariantNumeric: 'tabular-nums' }}>{r.value}</strong>
        </Flex>
      ))}
    </div>
  );
}

/** Rosca com o número principal no centro. Para partes de um todo (até 4–5 fatias). */
export function DonutChart({
  data,
  centerValue,
  centerLabel,
  height = 220,
  onSelect,
}: {
  data: Slice[];
  centerValue: ReactNode;
  centerLabel: string;
  height?: number;
  onSelect?: (key: string) => void;
}) {
  const c = useChartColors();
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = data.filter((d) => d.value > 0);
  return (
    <div>
      <div
        style={{ position: 'relative', height }}
        role="img"
        aria-label={`${centerLabel}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={total ? shown : [{ key: 'empty', label: 'Sem dados', value: 1, color: c.grid }]}
              dataKey="value"
              nameKey="label"
              innerRadius="68%"
              outerRadius="96%"
              paddingAngle={shown.length > 1 ? 2 : 0}
              cornerRadius={4}
              stroke={c.surface}
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              isAnimationActive
              animationDuration={700}
              onClick={(_: unknown, i: number) => {
                const d = total ? shown[i] : undefined;
                if (d) onSelect?.(d.key);
              }}
              style={{ cursor: onSelect ? 'pointer' : undefined, outline: 'none' }}
            >
              {(total ? shown : [{ key: 'empty', color: c.grid }]).map((d) => (
                <Cell key={d.key} fill={d.color} />
              ))}
            </Pie>
            {total > 0 && (
              <Tooltip
                content={({ active, payload }) =>
                  active && payload?.[0] ? (
                    <TooltipBox
                      rows={[
                        {
                          label: String(payload[0].name),
                          value: `${payload[0].value} (${Math.round((Number(payload[0].value) / total) * 100)}%)`,
                          color: (payload[0].payload as Slice).color,
                        },
                      ]}
                    />
                  ) : null
                }
              />
            )}
          </PieChart>
        </ResponsiveContainer>
        <div
          aria-hidden
          style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none', textAlign: 'center' }}
        >
          <div>
            <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1, color: c.strong }}>{centerValue}</div>
            <div style={{ fontSize: 12.5, color: c.text, marginTop: 4 }}>{centerLabel}</div>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <ChartLegend items={data.map((d) => ({ key: d.key, label: d.label, color: d.color, value: d.value }))} onSelect={onSelect} />
      </div>
    </div>
  );
}

/**
 * Barras empilhadas (horizontais para nomes longos, verticais para datas).
 * Cada linha de `data` tem `name` + um número por série.
 */
export function StackedBars<T extends { name: string } & Record<string, string | number>>({
  data,
  series,
  layout = 'horizontal',
  height,
  emptyText = 'Sem dados no período',
  onSelect,
  valueSuffix,
}: {
  data: T[];
  series: SeriesDef[];
  layout?: 'horizontal' | 'vertical';
  height?: number;
  emptyText?: string;
  onSelect?: (row: T) => void;
  valueSuffix?: (row: T) => string;
}) {
  const c = useChartColors();
  if (!data.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />;
  const horizontal = layout === 'horizontal';
  const h = height ?? (horizontal ? Math.max(140, data.length * 38 + 40) : 260);
  const last = series[series.length - 1].key;
  const tick = { fill: c.text, fontSize: 12 };

  return (
    <div>
      <div style={{ height: h }} role="img" aria-label={data.map((d) => `${d.name}: ${series.map((s) => `${s.label} ${d[s.key]}`).join(', ')}`).join('; ')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={{ top: 4, right: horizontal ? 36 : 8, bottom: 0, left: 0 }}
            barCategoryGap={horizontal ? 10 : '22%'}
          >
            <CartesianGrid stroke={c.grid} vertical={horizontal} horizontal={!horizontal} />
            {horizontal ? (
              <>
                <XAxis type="number" allowDecimals={false} tick={tick} axisLine={{ stroke: c.axis }} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={tick}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 17)}…` : v)}
                />
              </>
            ) : (
              <>
                <XAxis dataKey="name" tick={tick} axisLine={{ stroke: c.axis }} tickLine={false} interval={0} />
                <YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false} width={32} />
              </>
            )}
            <Tooltip
              cursor={{ fill: c.grid, opacity: 0.5 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as T;
                const total = series.reduce((s, x) => s + Number(row[x.key] ?? 0), 0);
                return (
                  <TooltipBox
                    title={String(label)}
                    rows={[
                      ...series.map((s) => ({ label: s.label, value: Number(row[s.key] ?? 0), color: s.color })),
                      { label: 'Total', value: total },
                    ]}
                  />
                );
              }}
            />
            {series.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                stackId="a"
                fill={s.color}
                stroke={c.surface}
                strokeWidth={1}
                maxBarSize={horizontal ? 22 : 40}
                radius={s.key === last ? (horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0}
                isAnimationActive
                animationDuration={700}
                onClick={(d: { payload?: T }) => d?.payload && onSelect?.(d.payload)}
                style={{ cursor: onSelect ? 'pointer' : undefined }}
              >
                {s.key === last && valueSuffix && (
                  <LabelList
                    dataKey={s.key}
                    content={(p: { x?: number | string; y?: number | string; width?: number | string; height?: number | string; index?: number }) => {
                      const row = p.index !== undefined ? data[p.index] : undefined;
                      if (!row) return null;
                      const x = Number(p.x ?? 0), y = Number(p.y ?? 0), w = Number(p.width ?? 0), hh = Number(p.height ?? 0);
                      return (
                        <text
                          x={horizontal ? x + w + 6 : x + w / 2}
                          y={horizontal ? y + hh / 2 : y - 6}
                          fill={c.text}
                          fontSize={12}
                          textAnchor={horizontal ? 'start' : 'middle'}
                          dominantBaseline={horizontal ? 'central' : 'auto'}
                        >
                          {valueSuffix(row)}
                        </text>
                      );
                    }}
                  />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div style={{ marginTop: 10 }}>
        <ChartLegend items={series.map((s) => ({ key: s.key, label: s.label, color: s.color }))} />
      </div>
    </div>
  );
}

/** Mini anel de progresso (SVG) para os cartões de indicador. */
export function ProgressRing({ pct, size = 92, color, label }: { pct: number; size?: number; color: string; label?: string }) {
  const c = useChartColors();
  const r = (size - 12) / 2;
  const len = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label ?? `${pct}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c.grid} strokeWidth={10} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={10}
        strokeLinecap="round"
        strokeDasharray={`${(Math.min(100, Math.max(0, pct)) / 100) * len} ${len}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dasharray .8s ease' }}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.24} fontWeight={800} fill={c.strong}>
        {pct}%
      </text>
    </svg>
  );
}

export { plural };
