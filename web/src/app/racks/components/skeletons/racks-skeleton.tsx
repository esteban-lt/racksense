import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn, range } from '@/lib/utils';

// One entry per status filter button: Todos, Normal, Advertencia, Alarma, Sin conexión
const filterWidths = ['w-20', 'w-22', 'w-31', 'w-23', 'w-32'];

// Rack, Ubicación, UID del tag RFID, Nodo asignado, Estado, Acción
const headerWidths = ['w-8', 'w-17', 'w-27', 'w-25', 'w-12', 'w-12'];

const FiltersSkeleton = () => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Skeleton className="h-8 w-full sm:w-64" />
      <div className="flex flex-wrap items-center gap-2">
        {filterWidths.map((width) => (
          <Skeleton key={width} className={cn('h-8', width)} />
        ))}
      </div>
    </div>
  );
}

const TableSkeleton = () => {
  return (
    <div className="overflow-hidden rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {headerWidths.map((width) => (
              <TableHead key={width}>
                <Skeleton className={cn('h-3.5', width)} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {range(5).map((row) => (
            <TableRow key={row}>
              <TableCell>
                <Skeleton className="h-3.5 w-8" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-3.5 w-14" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-3 w-27" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-3.5 w-24" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-5 w-15 rounded-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-8 w-15 rounded-lg" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export const RacksSkeleton = () => {
  return (
    <>
      <FiltersSkeleton />
      <TableSkeleton />
    </>
  );
}
