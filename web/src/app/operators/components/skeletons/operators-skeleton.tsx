import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn, range } from '@/lib/utils';
import { LineSkeleton } from '@/components/skeletons/line-skeleton';

// Nombre, Credencial, Fecha de alta, Acción
const headerWidths = ['w-13.5', 'w-18', 'w-22.5', 'w-11.5'];

// Text bars of the name, credential and date columns (the credential is monospaced, so its glyphs are shorter)
const cellBars = ['h-3.5 w-20', 'h-3 w-27', 'h-3.5 w-23.5'];

// Editar and Quitar buttons
const actionWidths = ['w-15', 'w-15.5'];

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
              <TableCell>
                <div className="flex gap-2">
                  {actionWidths.map((width) => (
                    <Skeleton key={width} className={cn('h-8', width)} />
                  ))}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export const OperatorsSkeleton = () => {
  return (
    <>
      <TableSkeleton />
      <LineSkeleton className="h-5" barClassName="h-3.5 w-66.5" />
    </>
  );
}
