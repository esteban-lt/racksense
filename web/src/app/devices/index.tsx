import { useState } from 'react';
import { DevicesHeader } from './components/devices-header';
import { Filters } from './components/filters';
import { columns } from './components/data-table/columns';
import { DataTable } from '@/components/data-table/data-table';
import { DevicesSkeleton } from './components/skeletons/devices-skeleton';
import { devicesQueryKey, useDevices } from './hooks/use-devices';
import { useLiveNodes } from './hooks/use-live-nodes';
import { filterNodes, type ActiveNodeFilter } from './utils';

const Index = () => {
  const { data: summaries = [], isLoading, isError } = useDevices();
  useLiveNodes(devicesQueryKey(), summaries.map(({ node }) => node.id));
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActiveNodeFilter>('all');

  return (
    <>
      <DevicesHeader />
      {isLoading && <DevicesSkeleton />}
      {isError && <p>No se pudieron cargar los dispositivos.</p>}
      {!isLoading && !isError && (
        <>
          <Filters
            summaries={summaries}
            search={search}
            onSearchChange={setSearch}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
          />

          <DataTable columns={columns} data={filterNodes(summaries, search, activeFilter)} />
        </>
      )}
    </>
  );
}

export default Index;
