import { useState } from 'react';
import { useNavigate } from 'react-router';
import { RacksHeader } from './components/racks-header';
import { Button } from '@/components/ui/button';
import { Filters, type StatusFilter } from './components/filters';
import { columns } from './components/data-table/columns';
import { DataTable } from '@/components/data-table/data-table';
import { RackFormDialog } from './components/rack-form-dialog';
import { RacksSkeleton } from './components/skeletons/racks-skeleton';
import { useLiveRacks } from './hooks/use-live-racks';
import { racksQueryKey, useRacks } from './hooks/use-racks';
import { filterRacks } from './utils';

const Index = () => {
  const navigate = useNavigate();
  const { data: racks = [], isLoading, isError } = useRacks();
  useLiveRacks(racksQueryKey(), racks.flatMap(({ rack }) => rack.nodeId ?? []));
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');

  return (
    <>
      <RacksHeader>
        <RackFormDialog trigger={<Button>Nuevo rack</Button>} />
      </RacksHeader>
      {isLoading && <RacksSkeleton />}
      {isError && <p>No se pudieron cargar los racks.</p>}
      {!isLoading && !isError && (
        <>
          <Filters
            summaries={racks}
            search={search}
            onSearchChange={setSearch}
            status={status}
            onStatusChange={setStatus}
          />
          <DataTable
            columns={columns}
            data={filterRacks(racks, search, status)}
            onRowClick={({ rack }) => navigate(`/racks/${rack.id}`)}
          />
        </>
      )}
    </>
  );
}

export default Index;
