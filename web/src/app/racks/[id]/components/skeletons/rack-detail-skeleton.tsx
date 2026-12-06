import { Card, CardAction, CardContent, CardHeader } from '@/components/ui/card';
import { Field, FieldGroup } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn, range } from '@/lib/utils';
import { LineSkeleton } from '@/components/skeletons/line-skeleton';

const HeaderSkeleton = () => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <Skeleton className="size-8 rounded-lg" />
        <LineSkeleton className="h-7" barClassName="h-5 w-48" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-15 rounded-full" />
        <LineSkeleton className="h-5" barClassName="h-3.5 w-51" />
      </div>
    </div>
  );
}

const Rack3DCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        <LineSkeleton className="h-5.5" barClassName="h-4 w-32" />
        <LineSkeleton className="h-5" barClassName="h-3.5 w-30" />
        <CardAction className="flex gap-2">
          <Skeleton className="h-7 w-28.5 rounded-lg" />
          <Skeleton className="h-7 w-24.5 rounded-lg" />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <Skeleton className="min-h-72 flex-1" />
        <div className="grid grid-cols-3 gap-2">
          {range(3).map((index) => (
            <div key={index} className="rounded-lg border p-3">
              <LineSkeleton className="h-5" barClassName="h-3.5 w-4" />
              <LineSkeleton className="h-7" barClassName="h-5 w-14" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const CurrentStateCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        <LineSkeleton className="h-5.5" barClassName="h-4 w-26" />
        <LineSkeleton className="h-5" barClassName="h-3.5 w-44" />
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex h-10 items-center gap-2">
          <Skeleton className="h-8 w-18" />
          <Skeleton className="h-3.5 w-26" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          {['w-29', 'w-29', 'w-27'].map((width, index) => (
            <div key={index}>
              <LineSkeleton className="h-5" barClassName={cn('h-3.5', width)} />
              <LineSkeleton className="h-7" barClassName="h-5 w-12" />
            </div>
          ))}
          <div>
            {/* "Último impacto · <fecha>" wraps to a second line while the card shares the row and is narrow */}
            <LineSkeleton className="h-5" barClassName="h-3.5 w-full max-w-52" />
            <LineSkeleton className="hidden h-5 lg:flex 2xl:hidden" barClassName="h-3.5 w-16" />
            <LineSkeleton className="h-7" barClassName="h-5 w-14" />
          </div>
        </div>
        <div>
          <LineSkeleton className="h-5" barClassName="h-3.5 w-51" />
          <LineSkeleton className="h-5" barClassName="h-3.5 w-62" />
        </div>
      </CardContent>
    </Card>
  );
}

const ServiceStateCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        {/* The title wraps to two lines next to the badge in the narrow two-column layout */}
        <div className="flex h-5.5 items-center gap-2 md:h-11 lg:h-5.5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-5 w-18 rounded-full" />
        </div>
        <div>
          <LineSkeleton className="h-5" barClassName="h-3.5 w-full" />
          <LineSkeleton className="h-5 2xl:hidden" barClassName="h-3.5 w-1/4" />
          <LineSkeleton className="hidden h-5 md:flex lg:hidden" barClassName="h-3.5 w-1/2" />
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-32 rounded-lg" />
        <Skeleton className="h-8 w-24.5 rounded-lg" />
      </CardContent>
    </Card>
  );
}

const NodeControlCardSkeleton = ({ className }: { className?: string }) => {
  return (
    <Card className={className}>
      <CardHeader>
        <LineSkeleton className="h-5.5" barClassName="h-4 w-32" />
        <div>
          <LineSkeleton className="h-5" barClassName="h-3.5 w-full max-w-71" />
          <LineSkeleton className="hidden h-5 md:flex lg:hidden" barClassName="h-3.5 w-1/4" />
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2">
          <LineSkeleton className="h-5" barClassName="h-3.5 w-28" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-36 rounded-lg" />
            <Skeleton className="h-8 w-32 rounded-lg" />
          </div>
        </div>
        <div className="grid gap-2">
          <LineSkeleton className="h-5" barClassName="h-3.5 w-44" />
          <Skeleton className="h-8 w-27 rounded-lg" />
        </div>
      </CardContent>
    </Card>
  );
}

// The alarm description wraps to a second line in the narrow two-column layout
const thresholdFields = [
  { label: 'w-25', description: 'max-w-23', wraps: false },
  { label: 'w-17', description: 'max-w-76', wraps: true },
  { label: 'w-19', description: 'max-w-27', wraps: false },
];

const ThresholdsCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        <LineSkeleton className="h-5.5" barClassName="h-4 w-43" />
      </CardHeader>
      <CardContent>
        <FieldGroup>
          {thresholdFields.map(({ label, description, wraps }) => (
            <Field key={label}>
              <LineSkeleton className="h-4.75" barClassName={cn('h-3.5', label)} />
              <Skeleton className="h-8 rounded-lg" />
              <div>
                <LineSkeleton className="h-5.25" barClassName={cn('h-3.5 w-full', description)} />
                {wraps && <LineSkeleton className="hidden h-5.25 md:flex lg:hidden" barClassName="h-3.5 w-1/3" />}
              </div>
            </Field>
          ))}
          <Skeleton className="h-8 rounded-lg" />
        </FieldGroup>
      </CardContent>
    </Card>
  );
}

const RangeSkeleton = () => {
  return (
    <div className="flex w-fit gap-2">
      {['w-9', 'w-9.5', 'w-12', 'w-9.5'].map((width, index) => (
        <Skeleton key={index} className={cn('h-8 rounded-lg', width)} />
      ))}
    </div>
  );
}

const ChartCardSkeleton = ({ title, chart }: { title: string; chart: string }) => {
  return (
    <Card>
      <CardHeader>
        <LineSkeleton className="h-5.5" barClassName={cn('h-4', title)} />
      </CardHeader>
      <CardContent>
        <Skeleton className={chart} />
      </CardContent>
    </Card>
  );
}

const TableSkeleton = ({ headers, cells }: { headers: string[]; cells: string[][] }) => {
  return (
    <div className="overflow-hidden rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((width, index) => (
              <TableHead key={index}>
                <Skeleton className={cn('h-3.5', width)} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {range(5).map((row) => (
            <TableRow key={row}>
              {cells.map((bars, column) => (
                <TableCell key={column}>
                  <div className="inline-flex items-center gap-1 align-middle">
                    {bars.map((bar, index) => (
                      <Skeleton key={index} className={bar} />
                    ))}
                  </div>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const AlarmsCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        <LineSkeleton className="h-5.5" barClassName="h-4 w-35" />
      </CardHeader>
      <CardContent>
        <TableSkeleton
          // Fecha y hora, Tipo, Severidad, Estado, Acción
          headers={['w-21.5', 'w-7.5', 'w-17', 'w-11.5', 'w-11.5']}
          cells={[
            ['h-3.5 w-23'],
            ['h-3.5 w-18'],
            ['h-5 w-14 rounded-full'],
            ['h-5 w-14 rounded-full', 'ml-1 h-5 w-24 rounded-full'],
            ['h-8 w-23.5 rounded-lg', 'size-8 rounded-lg'],
          ]}
        />
      </CardContent>
    </Card>
  );
}

const RfidActivityCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        <LineSkeleton className="h-5.5" barClassName="h-4 w-full max-w-67" />
        <div>
          <LineSkeleton className="h-5" barClassName="h-3.5 w-full max-w-90" />
          <LineSkeleton className="hidden h-5 md:flex lg:hidden" barClassName="h-3.5 w-1/4" />
        </div>
        <CardAction>
          <Skeleton className="h-8 w-37.5 rounded-lg" />
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-3">
        <TableSkeleton
          // Timestamp, Credencial, Acceso permitido, Acción, Cambio de estado, Canal, Motivo, Acciones
          headers={['w-19', 'w-18', 'w-29.5', 'w-11.5', 'w-30', 'w-9.5', 'w-11.5', 'w-15.5']}
          cells={[
            ['h-3.5 w-23'],
            ['h-3 w-23'],
            ['h-5 w-8 rounded-full'],
            ['h-3.5 w-14'],
            ['h-3.5 w-24'],
            ['h-3.5 w-14'],
            ['h-3.5 w-20'],
            [],
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-3.5 w-26" />
            <Skeleton className="h-8 w-14 rounded-lg" />
          </div>
          <div className="flex items-center gap-0.5">
            <Skeleton className="h-8 w-23.5 rounded-lg" />
            <LineSkeleton className="h-5 px-4" barClassName="h-3.5 w-22" />
            <Skeleton className="h-8 w-25.5 rounded-lg" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export const RackDetailSkeleton = () => {
  return (
    <>
      <HeaderSkeleton />

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Rack3DCardSkeleton />
        <CurrentStateCardSkeleton />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <ServiceStateCardSkeleton />
          <NodeControlCardSkeleton className="flex-1" />
        </div>
        <ThresholdsCardSkeleton />
      </div>

      <RangeSkeleton />

      <ChartCardSkeleton title="w-38" chart="h-72" />

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCardSkeleton title="w-36" chart="h-64" />
        <ChartCardSkeleton title="w-24" chart="h-64" />
      </div>

      <AlarmsCardSkeleton />

      <RfidActivityCardSkeleton />
    </>
  );
}
