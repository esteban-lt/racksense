import { useState } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { ArrowRightIcon, DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { OperatorFormDialog } from '@/app/operators/components/operator-form-dialog';
import { useOperators } from '@/app/operators/hooks/use-operators';
import { DataTable } from '@/components/data-table/data-table';
import { TablePagination } from '@/components/data-table/table-pagination';
import { type DataTableFeatures } from '@/components/data-table/data-table-features';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Operator } from '@/interfaces/operator';
import type { RfidActivity } from '@/interfaces/rfid-activity';
import { rfidActionLabels } from '@/lib/rfid-activity';
import { channelLabel, serviceStateLabels } from '@/lib/service-state';
import { formatDate } from '@/lib/utils';
import { exportRfidActivityAction } from '../../actions/export-rfid-activity-action';
import { RFID_ACTIVITY_DAYS } from '../../actions/get-rfid-activity-action';
import { useRfidActivity } from '../../hooks/use-rfid-activity';

interface Props {
  nodeId: string;
  rackName: string;
}

const columnHelper = createColumnHelper<DataTableFeatures, RfidActivity>();

const buildColumns = (operatorByUid: Map<string, Operator>) =>
  columnHelper.columns([
    columnHelper.accessor('ts', {
      header: 'Timestamp',
      cell: (info) => <span className="whitespace-nowrap">{formatDate(info.getValue())}</span>,
    }),
    columnHelper.accessor('uid', {
      header: 'Credencial',
      cell: ({ row }) => {
        const operator = operatorByUid.get(row.original.uid);
        return (
          <div className="flex flex-col items-start gap-1">
            {operator?.name && <span className="font-bold">{operator.name}</span>}
            <span className="font-mono text-xs text-muted-foreground">{row.original.uid || '—'}</span>
          </div>
        );
      },
    }),
    columnHelper.accessor('granted', {
      header: 'Acceso permitido',
      cell: (info) => <Badge variant={info.getValue() ? 'normal' : 'danger'}>{info.getValue() ? 'Sí' : 'No'}</Badge>,
    }),
    columnHelper.accessor('action', {
      header: 'Acción',
      cell: (info) => rfidActionLabels[info.getValue()],
    }),
    columnHelper.accessor('change', {
      header: 'Cambio de estado',
      cell: (info) => {
        const change = info.getValue();
        if (!change) return '—';
        return (
          <span className="flex items-center gap-1 whitespace-nowrap">
            {serviceStateLabels[change.from]}
            <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-label="a" />
            {serviceStateLabels[change.to]}
          </span>
        );
      },
    }),
    columnHelper.accessor('channel', {
      header: 'Canal',
      cell: (info) => channelLabel(info.getValue()) || '—',
    }),
    columnHelper.accessor('reason', {
      header: 'Motivo',
      cell: (info) => info.getValue() || '—',
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Acciones',
      cell: ({ row }) => {
        const { uid, granted } = row.original;
        if (granted || !uid || operatorByUid.has(uid)) return null;
        return <OperatorFormDialog defaultUid={uid} trigger={<Button variant="outline">Registrar operador</Button>} />;
      },
    }),
  ]);

export const RfidActivityCard = ({ nodeId, rackName }: Props) => {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [isExporting, setIsExporting] = useState(false);
  const { data: activity = [], isLoading, isError } = useRfidActivity(nodeId);
  const { data: operatorsData } = useOperators();
  const operatorByUid = new Map((operatorsData?.operators ?? []).map((operator) => [operator.uid, operator]));
  const totalPages = Math.ceil(activity.length / pageSize);
  const currentPage = Math.min(page, Math.max(totalPages - 1, 0));
  const rows = activity.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setPage(0);
  };

  const exportActivity = async () => {
    setIsExporting(true);
    try {
      await exportRfidActivityAction(activity, operatorByUid, rackName);
    } catch {
      toast.error('No se pudo exportar la actividad.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Accesos RFID y cambios de estado</CardTitle>
        <CardDescription>Credenciales leídas por el nodo en los últimos {RFID_ACTIVITY_DAYS} días.</CardDescription>
        <CardAction>
          <Button variant="outline" disabled={!activity.length || isExporting} onClick={exportActivity}>
            <DownloadIcon data-icon="inline-start" />
            {isExporting ? 'Exportando...' : 'Exportar a Excel'}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {isError ? (
          <p className="text-sm text-destructive">No se pudo cargar la actividad RFID.</p>
        ) : (
          <>
            <DataTable columns={buildColumns(operatorByUid)} data={isLoading ? [] : rows} />
            <TablePagination
              page={currentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={handlePageSizeChange}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
