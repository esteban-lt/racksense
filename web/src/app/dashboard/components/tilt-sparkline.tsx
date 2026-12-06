import { Line, LineChart, YAxis } from 'recharts';
import { ChartContainer, type ChartConfig } from '@/components/ui/chart';
import { useTiltSparkline } from '../hooks/use-tilt-sparkline';

const chartConfig = {
  tilt: { label: 'Inclinación', color: 'var(--chart-2)' },
} satisfies ChartConfig;

export const TiltSparkline = ({ nodeId }: { nodeId: string }) => {
  const { data = [] } = useTiltSparkline(nodeId);
  if (data.length < 2) return null;

  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-10 w-full">
      <LineChart data={data}>
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Line dataKey="tilt" stroke="var(--color-tilt)" dot={false} isAnimationActive={false} />
      </LineChart>
    </ChartContainer>
  );
}
