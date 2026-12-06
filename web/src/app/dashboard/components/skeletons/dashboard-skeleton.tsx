import { Card, CardAction, CardContent, CardHeader } from '@/components/ui/card';
import { Item, ItemActions, ItemContent, ItemGroup } from '@/components/ui/item';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, range } from '@/lib/utils';

// A skeleton bar centered in a box as tall as the line of text it stands in for
const Line = ({ className, bar }: { className: string; bar: string }) => {
  return (
    <div className={cn('flex items-center', className)}>
      <Skeleton className={bar} />
    </div>
  );
}

const SummaryCardSkeleton = () => {
  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <Line className="h-5.5 w-full" bar="h-4 w-3/5" />
        <Skeleton className="h-7 w-8 shrink-0" />
      </CardHeader>
    </Card>
  );
}

const SummarySkeleton = () => {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {range(4).map((index) => (
        <SummaryCardSkeleton key={index} />
      ))}
    </div>
  );
}

const FiltersSkeleton = () => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Skeleton className="h-8 w-full sm:w-64" />
      <div className="flex flex-wrap items-center gap-2">
        {['w-20', 'w-22', 'w-31', 'w-23', 'w-32'].map((width) => (
          <Skeleton key={width} className={cn('h-8', width)} />
        ))}
        <Skeleton className="h-8 w-41" />
        <Skeleton className="h-8 w-21" />
      </div>
    </div>
  );
}

const RackCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        <Line className="h-5.5" bar="h-4 w-16" />
        <Line className="h-5" bar="h-3.5 w-24" />
        <CardAction>
          <Skeleton className="h-5 w-16 rounded-full" />
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-2">
        <Line className="h-7" bar="h-6 w-36" />
        <div className="grid gap-1">
          <Skeleton className="h-2 rounded-full" />
          <Line className="h-4" bar="h-3 w-36" />
        </div>
        <Skeleton className="h-10" />
        <div>
          {['w-32', 'w-3/4', 'w-2/3', 'w-28'].map((width) => (
            <Line key={width} className="h-4" bar={cn('h-3', width)} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const ListCardHeaderSkeleton = ({ wrapDescription = false }: { wrapDescription?: boolean }) => {
  return (
    <CardHeader>
      <Line className="h-5.5" bar="h-4 w-36" />
      <div>
        <Line className="h-5" bar="h-3.5 w-full" />
        {wrapDescription && <Line className="hidden h-5 xl:flex" bar="h-3.5 w-1/2" />}
      </div>
    </CardHeader>
  );
}

const AttentionCardSkeleton = () => {
  return (
    <Card className="xl:col-span-2">
      <ListCardHeaderSkeleton />
      <CardContent>
        <ItemGroup>
          {range(5).map((index) => (
            <Item key={index} variant="outline" size="sm">
              <ItemContent>
                <Line className="h-4.75" bar="h-4 w-48" />
                <Line className="h-5.25" bar="h-3.5 w-64 max-w-full" />
              </ItemContent>
              <ItemActions>
                <Skeleton className="h-5 w-18 rounded-full" />
                <Skeleton className="size-4" />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}

const RecentActivityCardSkeleton = () => {
  return (
    <Card>
      <ListCardHeaderSkeleton wrapDescription />
      <CardContent>
        <ItemGroup>
          {range(5).map((index) => (
            <Item key={index} size="xs">
              <ItemContent>
                <Line className="h-4.75" bar="h-4 w-28" />
                <Line className="h-4.5" bar="h-3 w-40" />
              </ItemContent>
              <ItemActions>
                <Skeleton className="h-5 w-18 rounded-full" />
                <Line className="h-4.5" bar="h-3 w-20" />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}

const ChartCardSkeleton = () => {
  return (
    <Card>
      <CardHeader>
        <Line className="h-5.5" bar="h-4 w-56" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-64" />
      </CardContent>
    </Card>
  );
}

export const DashboardSkeleton = () => {
  return (
    <>
      <SummarySkeleton />
      <SummarySkeleton />

      <FiltersSkeleton />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {range(5).map((index) => (
          <RackCardSkeleton key={index} />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <AttentionCardSkeleton />
        <RecentActivityCardSkeleton />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
      </div>
    </>
  );
}
