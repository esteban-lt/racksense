import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ChartCard } from '@/app/racks/[id]/components/chart-card';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { ALARM_DAYS, useAlarmsByDay } from '../hooks/use-alarms-by-day';
import { buildAlarmsByDay } from '../utils';

const colors = [1, 3, 5, 2, 4].map((index) => `var(--chart-${index})`);

const dayLabel = (ts: number) => format(ts, 'EEE d', { locale: es });

export const AlarmsByDayChart = () => {
  const { data = [], isLoading } = useAlarmsByDay();
  const { rows, types } = buildAlarmsByDay(data, ALARM_DAYS);
  const chartConfig: ChartConfig = Object.fromEntries(
    types.map((type, index) => [`type${index}`, { label: type, color: colors[index % colors.length] }]),
  );

  return (
    <ChartCard title={`Alarmas de los últimos ${ALARM_DAYS} días`} isEmpty={!data.length} isLoading={isLoading} emptyText="Sin alarmas en estos días.">
      <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
        <BarChart data={rows}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickFormatter={dayLabel} />
          <YAxis allowDecimals={false} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(_, [item]) => item && dayLabel(item.payload.day)} />} />
          <ChartLegend content={<ChartLegendContent />} />
          {types.map((type, index) => (
            <Bar key={type} dataKey={`type${index}`} stackId="alarms" fill={`var(--color-type${index})`} />
          ))}
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}
