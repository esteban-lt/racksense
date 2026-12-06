import { createColumnHelper } from '@tanstack/react-table';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import type { Alarm } from '@/interfaces/alarm';
import { formatDate } from '@/lib/utils';
import { isActive, isUnacknowledged, severityLabels, severityVariants } from '../../utils';
import { AcknowledgeButton } from '../acknowledge-button';
import { DeleteAlarmButton } from '../delete-alarm-button';
import { type DataTableFeatures } from '@/components/data-table/data-table-features';

const columnHelper = createColumnHelper<DataTableFeatures, Alarm>();

export const columns = columnHelper.columns([
  columnHelper.accessor('createdAt', {
    header: 'Fecha y hora',
    cell: (info) => formatDate(info.getValue()),
  }),
  columnHelper.accessor('rackName', {
    id: 'rackName',
    header: 'Rack',
    cell: ({ row }) => {
      const { rackId, rackName } = row.original;
      return rackId
        ? <Link to={`/racks/${rackId}`} className="font-bold hover:underline">{rackName}</Link>
        : <span className="font-bold">{rackName ?? '—'}</span>;
    },
  }),
  columnHelper.accessor('type', {
    header: 'Tipo',
  }),
  columnHelper.accessor('severity', {
    header: 'Severidad',
    cell: (info) => (
      <Badge variant={severityVariants[info.getValue()]}>
        {severityLabels[info.getValue()]}
      </Badge>
    ),
  }),
  columnHelper.accessor('status', {
    header: 'Estado',
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <Badge variant="outline">{isActive(row.original) ? 'Activa' : 'Limpiada'}</Badge>
        {isUnacknowledged(row.original) && <Badge variant="warning">Sin reconocer</Badge>}
      </div>
    ),
  }),
  columnHelper.display({
    id: 'actions',
    header: 'Acción',
    cell: ({ row }) => (
      <div className="flex items-center gap-1">
        {isUnacknowledged(row.original) && <AcknowledgeButton alarmId={row.original.id} />}
        <DeleteAlarmButton alarmId={row.original.id} />
      </div>
    ),
  }),
]);

export const selectColumn = columnHelper.display({
  id: 'select',
  header: ({ table }) => (
    <input
      type="checkbox"
      className="accent-primary"
      aria-label="Seleccionar todas"
      checked={table.getIsAllPageRowsSelected()}
      ref={(input) => {
        if (input) input.indeterminate = table.getIsSomePageRowsSelected();
      }}
      onChange={table.getToggleAllPageRowsSelectedHandler()}
    />
  ),
  cell: ({ row }) => (
    <input
      type="checkbox"
      className="accent-primary"
      aria-label="Seleccionar alarma"
      checked={row.getIsSelected()}
      onChange={row.getToggleSelectedHandler()}
    />
  ),
});

export const columnsWithoutRack = columns.filter((column) => column.id !== 'rackName');
