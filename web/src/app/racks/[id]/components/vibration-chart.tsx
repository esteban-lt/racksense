import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import type { HistoryRange, TelemetryPoint } from '../../interfaces/rack-history';
import { formatTick, tooltipTime } from '../utils';
import { ChartCard } from './chart-card';

interface Props {
  data: TelemetryPoint[];
  range: HistoryRange;
  isLoading: boolean;
}

const chartConfig = {
  vibrationRms: { label: 'Vibración', color: 'var(--chart-1)' },
} satisfies ChartConfig;

export const VibrationChart = ({ data, range, isLoading }: Props) => {
  return (
    <ChartCard title="Vibración (g, RMS)" isEmpty={!data.length} isLoading={isLoading}>
      <ChartContainer config={chartConfig} className="aspect-auto h-64">
        <LineChart data={data}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="timestamp" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(timestamp) => formatTick(timestamp, range)} />
          <YAxis />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={tooltipTime} />} />
          <Line dataKey="vibrationRms" stroke="var(--color-vibrationRms)" dot={false} />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
}
