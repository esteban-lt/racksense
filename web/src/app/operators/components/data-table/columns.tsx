import { createColumnHelper } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { type DataTableFeatures } from '@/components/data-table/data-table-features';
import type { Operator } from '@/interfaces/operator';
import { formatDate } from '@/lib/utils';
import { OperatorFormDialog } from '../operator-form-dialog';
import { RemoveOperatorDialog } from '../remove-operator-dialog';

const columnHelper = createColumnHelper<DataTableFeatures, Operator>();

export const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: 'Nombre',
    cell: (info) => info.getValue() ? <span className="font-bold">{info.getValue()}</span> : <span className="text-muted-foreground">Sin nombre</span>,
  }),
  columnHelper.accessor('uid', {
    header: 'Credencial',
    cell: (info) => <span className="font-mono">{info.getValue()}</span>,
  }),
  columnHelper.accessor('addedAt', {
    header: 'Fecha de alta',
    cell: (info) => (info.getValue() ? formatDate(info.getValue()) : '—'),
  }),
  columnHelper.display({
    id: 'actions',
    header: 'Acción',
    cell: ({ row }) => (
      <div className="flex gap-2">
        <OperatorFormDialog operator={row.original} trigger={<Button variant="outline">Editar</Button>} />
        <RemoveOperatorDialog operator={row.original} />
      </div>
    ),
  }),
]);
