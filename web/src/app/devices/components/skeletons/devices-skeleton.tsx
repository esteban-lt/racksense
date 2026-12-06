import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn, range } from '@/lib/utils';
import { LineSkeleton } from '@/components/skeletons/line-skeleton';

// One entry per filter button: Todos, En línea, Sin conexión, Sin asignar
const filterWidths = ['w-20.5', 'w-23.5', 'w-32.5', 'w-29.5'];

// Nodo, MAC, Firmware, IP, Señal WiFi, Último dato, Rack asignado
const headerWidths = ['w-9', 'w-8', 'w-16', 'w-3', 'w-17.5', 'w-19', 'w-24.5'];

// Text bars of a row, in the same column order (the MAC is monospaced, so its glyphs are shorter)
const cellBars = ['h-3.5 w-24', 'h-3 w-33', 'h-3.5 w-6.5', 'h-3.5 w-22.5', 'h-3.5 w-14.5', 'h-3.5 w-23', 'h-3.5 w-7.5'];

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
              {cellBars.map((bar) => (
                <TableCell key={bar}>
                  <LineSkeleton className="h-5" barClassName={bar} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export const DevicesSkeleton = () => {
  return (
    <>
      <FiltersSkeleton />
      <TableSkeleton />
    </>
  );
}
