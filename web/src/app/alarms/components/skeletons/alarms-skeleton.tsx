import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { LineSkeleton } from '@/components/skeletons/line-skeleton';

// One entry per filter: severidad, rack, estado, rango de fechas
const filterWidths = ['w-47', 'w-36.5', 'w-40.5', 'w-38.5'];

// Fecha y hora, Rack, Tipo, Severidad, Estado, Acción (the checkbox column goes first)
const headerWidths = ['w-21.5', 'w-8', 'w-7.5', 'w-17', 'w-11.5', 'w-11.5'];

// Text bars of each row (fecha y hora, rack, tipo) and its severity badge, varied like real
// data ("Inclinación" / "Impacto detectado", "Crítica" / "Advertencia") so the columns size alike
const rows = [
  { textBars: ['w-23', 'w-8', 'w-18'], severity: 'w-14' },
  { textBars: ['w-23', 'w-8', 'w-18'], severity: 'w-22' },
  { textBars: ['w-23', 'w-8', 'w-31'], severity: 'w-14' },
  { textBars: ['w-23', 'w-8', 'w-18'], severity: 'w-22' },
  { textBars: ['w-23', 'w-8', 'w-18'], severity: 'w-14' },
];

const FiltersSkeleton = () => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {filterWidths.map((width) => (
        <Skeleton key={width} className={cn('h-8', width)} />
      ))}
    </div>
  );
}

const TableSkeleton = () => {
  return (
    <div className="overflow-hidden rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <Skeleton className="size-3.25 rounded-xs" />
            </TableHead>
            {headerWidths.map((width) => (
              <TableHead key={width}>
                <Skeleton className={cn('h-3.5', width)} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ textBars, severity }, row) => (
            <TableRow key={row}>
              <TableCell>
                <Skeleton className="size-3.25 rounded-xs" />
              </TableCell>
              {textBars.map((width, cell) => (
                <TableCell key={cell}>
                  <LineSkeleton className="h-5" barClassName={cn('h-3.5', width)} />
                </TableCell>
              ))}
              <TableCell>
                <Skeleton className={cn('h-5 rounded-full', severity)} />
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-17.5 rounded-full" />
                  <Skeleton className="h-5 w-24.5 rounded-full" />
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <Skeleton className="h-8 w-23.5" />
                  <Skeleton className="size-8" />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const PaginationSkeleton = () => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <LineSkeleton className="h-5" barClassName="h-3.5 w-26" />
        <Skeleton className="h-8 w-14" />
      </div>
      <div className="flex items-center gap-0.5">
        <Skeleton className="h-8 w-8.25 sm:w-23.5" />
        <LineSkeleton className="h-5 px-4" barClassName="h-3.5 w-22" />
        <Skeleton className="h-8 w-8.25 sm:w-25.5" />
      </div>
    </div>
  );
}

export const AlarmsSkeleton = () => {
  return (
    <>
      <FiltersSkeleton />
      <TableSkeleton />
      <PaginationSkeleton />
    </>
  );
}
