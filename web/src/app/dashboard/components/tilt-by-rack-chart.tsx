import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartCard } from '@/app/racks/[id]/components/chart-card';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import type { RackSummary } from '@/interfaces/rack-summary';

const chartConfig = {
  tilt: { label: 'Inclinación' },
  ok: { label: 'Normal', color: 'var(--color-green-500)' },
  warning: { label: 'Advertencia', color: 'var(--color-orange-500)' },
  alarm: { label: 'Alarma', color: 'var(--color-red-500)' },
} satisfies ChartConfig;

export const TiltByRackChart = ({ summaries }: { summaries: RackSummary[] }) => {
  const data = summaries.flatMap(({ rack, status, latest }) => (latest ? [{ name: rack.name, tilt: latest.tilt, status }] : []));
  const thresholds = summaries.find(({ thresholds }) => thresholds)?.thresholds;
  const sharedThresholds = summaries.every(
    (summary) => !summary.thresholds || (summary.thresholds.tiltWarnDeg === thresholds?.tiltWarnDeg && summary.thresholds.tiltAlarmDeg === thresholds.tiltAlarmDeg),
  );

  return (
    <ChartCard title="Inclinación actual por rack" isEmpty={!data.length} isLoading={false} emptyText="Ningún rack está enviando lecturas.">
      <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
        <BarChart data={data} layout="vertical">
          <CartesianGrid horizontal={false} />
          <XAxis type="number" unit="°" />
          <YAxis type="category" dataKey="name" width={60} />
          {thresholds && sharedThresholds && (
            <>
              <ReferenceLine x={thresholds.tiltWarnDeg} stroke="var(--color-warning)" strokeDasharray="4 4" ifOverflow="extendDomain" />
              <ReferenceLine x={thresholds.tiltAlarmDeg} stroke="var(--color-alarm)" strokeDasharray="4 4" ifOverflow="extendDomain" />
            </>
          )}
          <ChartTooltip content={<ChartTooltipContent hideIndicator />} />
          <Bar dataKey="tilt" radius={4}>
            {data.map(({ name, status }) => (
              <Cell key={name} fill={`var(--color-${status})`} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}
