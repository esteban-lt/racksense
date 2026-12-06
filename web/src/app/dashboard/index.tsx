import { useState } from 'react';
import { useNavigate } from 'react-router';
import { LayoutGridIcon, ListIcon } from 'lucide-react';
import { DataTable } from '@/components/data-table/data-table';
import { PageHeader } from '@/components/page-header';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Filters, type StatusFilter } from '../racks/components/filters';
import { useLiveRacks } from '../racks/hooks/use-live-racks';
import { filterRacks, sortRacks, type RackSort } from '../racks/utils';
import { AlarmsByDayChart } from './components/alarms-by-day-chart';
import { AttentionCard } from './components/attention-card';
import { RackGrid } from './components/rack-grid';
import { RecentActivityCard } from './components/recent-activity-card';
import { RecentAlarmsCard } from './components/recent-alarms-card';
import { DashboardSkeleton } from './components/skeletons/dashboard-skeleton';
import { Stats } from './components/stats';
import { Summary } from './components/summary';
import { TiltByRackChart } from './components/tilt-by-rack-chart';
import { columns } from './components/data-table/columns';
import { useDashboard } from './hooks/use-dashboard';

const sortItems: { value: RackSort; label: string }[] = [
  { value: 'critical', label: 'Estado más crítico' },
  { value: 'tilt', label: 'Mayor inclinación' },
  { value: 'name', label: 'Nombre' },
];

const Index = () => {
  const { data: summaries = [], isLoading, isError } = useDashboard();
  useLiveRacks(['dashboard'], summaries.flatMap(({ rack }) => rack.nodeId ?? []));
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<RackSort>('critical');
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const navigate = useNavigate();
  const visible = sortRacks(filterRacks(summaries, search, status), sort);

  return (
    <>
      <PageHeader title="Dashboard" description="Estado en tiempo real de todos los racks." />
      {isLoading && <DashboardSkeleton />}
      {isError && <p>No se pudo cargar el dashboard.</p>}
      {!isLoading && !isError && (
        <>
          <Summary summaries={summaries} status={status} onStatusChange={setStatus} />
          <Stats summaries={summaries} />

          <Filters
            summaries={summaries}
            search={search}
            onSearchChange={setSearch}
            status={status}
            onStatusChange={setStatus}
          >
            <Select items={sortItems} value={sort} onValueChange={(value) => setSort(value as RackSort)}>
              <SelectTrigger aria-label="Ordenar racks">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sortItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ToggleGroup variant="outline" value={[view]} onValueChange={([value]) => value && setView(value as typeof view)}>
              <ToggleGroupItem value="grid" aria-label="Ver como tarjetas"><LayoutGridIcon /></ToggleGroupItem>
              <ToggleGroupItem value="table" aria-label="Ver como tabla"><ListIcon /></ToggleGroupItem>
            </ToggleGroup>
          </Filters>

          {view === 'grid'
            ? <RackGrid summaries={visible} />
            : <DataTable columns={columns} data={visible} onRowClick={({ rack }) => navigate(`/racks/${rack.id}`)} />}

          <div className="grid gap-4 xl:grid-cols-3">
            <AttentionCard summaries={summaries} />
            <RecentActivityCard summaries={summaries} />
          </div>
        </>
      )}

      {!isLoading && !isError && (
        <div className="grid gap-4 xl:grid-cols-2">
          <TiltByRackChart summaries={summaries} />
          <AlarmsByDayChart />
        </div>
      )}

      <RecentAlarmsCard />
    </>
  );
}

export default Index;
