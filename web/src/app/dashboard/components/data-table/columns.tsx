import { createColumnHelper } from '@tanstack/react-table';
import { type DataTableFeatures } from '@/components/data-table/data-table-features';
import { RelativeTime } from '@/components/relative-time';
import { Badge } from '@/components/ui/badge';
import type { RackSummary } from '@/interfaces/rack-summary';
import { badgeVariants, statusLabels } from '@/lib/rack-status';
import { serviceStateBadgeVariants, serviceStateLabels } from '@/lib/service-state';

const columnHelper = createColumnHelper<DataTableFeatures, RackSummary>();

export const columns = columnHelper.columns([
  columnHelper.accessor((row) => row.rack.name, {
    id: 'name',
    header: 'Rack',
    cell: (info) => <span className="font-bold">{info.getValue()}</span>,
  }),
  columnHelper.accessor((row) => row.rack.location, {
    id: 'location',
    header: 'Ubicación',
  }),
  columnHelper.accessor('status', {
    header: 'Estado',
    cell: (info) => <Badge variant={badgeVariants[info.getValue()]}>{statusLabels[info.getValue()]}</Badge>,
  }),
  columnHelper.accessor((row) => row.service?.state, {
    id: 'service',
    header: 'Servicio',
    cell: (info) => {
      const state = info.getValue();
      return state ? <Badge variant={serviceStateBadgeVariants[state]}>{serviceStateLabels[state]}</Badge> : '—';
    },
  }),
  columnHelper.display({
    id: 'tilt',
    header: 'Inclinación',
    cell: ({ row }) => (row.original.latest ? `${row.original.latest.tilt.toFixed(1)}°` : '—'),
  }),
  columnHelper.display({
    id: 'vibration',
    header: 'Vibración',
    cell: ({ row }) => (row.original.latest ? `${row.original.latest.vibrationRms.toFixed(2)} g` : '—'),
  }),
  columnHelper.display({
    id: 'ambient',
    header: 'Ambiente',
    cell: ({ row }) => {
      const { temperature, humidity } = row.original.latest ?? {};
      return temperature === undefined ? '—' : `${temperature.toFixed(1)} °C · ${humidity?.toFixed(0) ?? '—'} %`;
    },
  }),
  columnHelper.display({
    id: 'updated',
    header: 'Actualizado',
    cell: ({ row }) => (row.original.latest ? <RelativeTime timestamp={row.original.latest.timestamp} /> : '—'),
  }),
]);
