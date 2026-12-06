import { Card, CardAction, CardContent, CardHeader } from '@/components/ui/card';
import { Item, ItemActions, ItemContent, ItemGroup } from '@/components/ui/item';
import { LineSkeleton } from '@/components/skeletons/line-skeleton';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, range } from '@/lib/utils';

const SummaryCardSkeleton = () => {
  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <LineSkeleton className="h-5.5 w-full" barClassName="h-4 w-3/5" />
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
        <LineSkeleton className="h-5.5" barClassName="h-4 w-16" />
        <LineSkeleton className="h-5" barClassName="h-3.5 w-24" />
        <CardAction>
          <Skeleton className="h-5 w-16 rounded-full" />
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-2">
        <LineSkeleton className="h-7" barClassName="h-6 w-36" />
        <div className="grid gap-1">
          <Skeleton className="h-2 rounded-full" />
          <LineSkeleton className="h-4" barClassName="h-3 w-36" />
        </div>
        <Skeleton className="h-10" />
        <div>
          {['w-32', 'w-3/4', 'w-2/3', 'w-28'].map((width) => (
            <LineSkeleton key={width} className="h-4" barClassName={cn('h-3', width)} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

const ListCardHeaderSkeleton = ({ wrapDescription = false }: { wrapDescription?: boolean }) => {
  return (
    <CardHeader>
      <LineSkeleton className="h-5.5" barClassName="h-4 w-36" />
      <div>
        <LineSkeleton className="h-5" barClassName="h-3.5 w-full" />
        {wrapDescription && <LineSkeleton className="hidden h-5 xl:flex" barClassName="h-3.5 w-1/2" />}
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
                <LineSkeleton className="h-4.75" barClassName="h-4 w-48" />
                <LineSkeleton className="h-5.25" barClassName="h-3.5 w-64 max-w-full" />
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
                <LineSkeleton className="h-4.75" barClassName="h-4 w-28" />
                <LineSkeleton className="h-4.5" barClassName="h-3 w-40" />
              </ItemContent>
              <ItemActions>
                <Skeleton className="h-5 w-18 rounded-full" />
                <LineSkeleton className="h-4.5" barClassName="h-3 w-20" />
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
        <LineSkeleton className="h-5.5" barClassName="h-4 w-56" />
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
