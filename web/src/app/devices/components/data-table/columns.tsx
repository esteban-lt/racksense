import { createColumnHelper } from '@tanstack/react-table';
import type { NodeSummary } from '@/interfaces/node-summary';
import { formatDate } from '@/lib/utils';
import { type DataTableFeatures } from '@/components/data-table/data-table-features';

const columnHelper = createColumnHelper<DataTableFeatures, NodeSummary>();

export const columns = columnHelper.columns([
  columnHelper.accessor((row) => row.node.name, {
    id: 'name',
    header: 'Nodo',
    cell: (info) => <span className="font-bold">{info.getValue()}</span>,
  }),
  columnHelper.accessor((row) => row.node.mac, {
    id: 'mac',
    header: 'MAC',
    cell: (info) => <span className="font-mono">{info.getValue() ?? '—'}</span>,
  }),
  columnHelper.accessor((row) => row.node.firmwareVersion, {
    id: 'firmwareVersion',
    header: 'Firmware',
    cell: (info) => info.getValue() ?? '—',
  }),
  columnHelper.accessor((row) => row.node.ip, {
    id: 'ip',
    header: 'IP',
    cell: (info) => info.getValue() ?? '—',
  }),
  columnHelper.accessor((row) => row.latest?.rssi, {
    id: 'rssi',
    header: 'Señal WiFi',
    cell: (info) => (info.getValue() === undefined ? 'sin señal' : `${info.getValue()} dBm`),
  }),
  columnHelper.accessor((row) => row.latest?.timestamp ?? row.node.lastActivityAt, {
    id: 'lastActivityAt',
    header: 'Último dato',
    cell: (info) => (info.getValue() ? formatDate(info.getValue()!) : '—'),
  }),
  columnHelper.accessor((row) => row.node.rackName, {
    id: 'rackName',
    header: 'Rack asignado',
    cell: (info) => info.getValue() ?? <span className="font-bold">Sin asignar</span>,
  }),
]);
