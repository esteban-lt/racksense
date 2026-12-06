import { OperatorsHeader } from './components/operators-header';
import { DataTable } from '@/components/data-table/data-table';
import { Button } from '@/components/ui/button';
import { MAX_OPERATORS } from '@/lib/operators';
import { useRacks } from '@/app/racks/hooks/use-racks';
import { columns } from './components/data-table/columns';
import { OperatorFormDialog } from './components/operator-form-dialog';
import { RackTagConflicts } from './components/rack-tag-conflicts';
import { OperatorsSkeleton } from './components/skeletons/operators-skeleton';
import { SyncStatus } from './components/sync-status';
import { useOperators } from './hooks/use-operators';

const Index = () => {
  const { data, isLoading, isError } = useOperators();
  const { data: racks = [] } = useRacks();
  const isFull = (data?.operators.length ?? 0) >= MAX_OPERATORS;

  return (
    <>
      <OperatorsHeader>
        <OperatorFormDialog trigger={<Button disabled={!data || isFull}>Agregar operador</Button>} />
      </OperatorsHeader>
      {isLoading && <OperatorsSkeleton />}
      {isError && <p>No se pudieron cargar los operadores.</p>}
      {data && (
        <>
          <RackTagConflicts operators={data.operators} racks={racks} />
          <SyncStatus data={data} />
          <DataTable columns={columns} data={data.operators} getRowId={({ uid }) => uid} />
          <p className="text-sm text-muted-foreground">
            {data.operators.length} de {MAX_OPERATORS} operadores · se envían a {data.nodes.length}{' '}
            {data.nodes.length === 1 ? 'nodo' : 'nodos'}.
          </p>
        </>
      )}
    </>
  );
}

export default Index;
