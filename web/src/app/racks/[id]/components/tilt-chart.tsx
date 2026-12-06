import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import type { Thresholds } from '@/interfaces/thresholds';
import type { HistoryRange, TelemetryPoint } from '../../interfaces/rack-history';
import { formatTick, tooltipTime } from '../utils';
import { ChartCard } from './chart-card';

interface Props {
  data: TelemetryPoint[];
  range: HistoryRange;
  thresholds?: Thresholds;
  isLoading: boolean;
}

const chartConfig = {
  tilt: { label: 'Total', color: 'var(--chart-1)' },
  tiltX: { label: 'Frontal', color: 'var(--chart-2)' },
  tiltY: { label: 'Lateral', color: 'var(--chart-3)' },
} satisfies ChartConfig;

export const TiltChart = ({ data, range, thresholds, isLoading }: Props) => {
  return (
    <ChartCard title="Inclinación (grados)" isEmpty={!data.length} isLoading={isLoading}>
      <ChartContainer config={chartConfig} className="aspect-auto h-72">
        <LineChart data={data}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="timestamp" type="number" domain={['dataMin', 'dataMax']} tickFormatter={(timestamp) => formatTick(timestamp, range)} />
          <YAxis unit="°" />
          {thresholds && (
            <>
              <ReferenceLine y={thresholds.tiltWarningDeg} stroke="var(--chart-4)" strokeDasharray="4 4" ifOverflow="extendDomain" label={{ value: 'Advertencia', position: 'insideTopRight' }} />
              <ReferenceLine y={thresholds.tiltAlarmDeg} stroke="var(--destructive)" strokeDasharray="4 4" ifOverflow="extendDomain" label={{ value: 'Alarma', position: 'insideBottomRight' }} />
            </>
          )}
          <ChartTooltip content={<ChartTooltipContent labelFormatter={tooltipTime} />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Line dataKey="tilt" stroke="var(--color-tilt)" dot={false} />
          <Line dataKey="tiltX" stroke="var(--color-tiltX)" dot={false} />
          <Line dataKey="tiltY" stroke="var(--color-tiltY)" dot={false} />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
}
