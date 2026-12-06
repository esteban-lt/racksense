import type { Operator } from '@/interfaces/operator';
import type { RfidActivity } from '@/interfaces/rfid-activity';
import { rfidActionLabels } from '@/lib/rfid-activity';
import { channelLabel, serviceStateLabels } from '@/lib/service-state';
import { exportFileName, exportToXlsx, toExcelDate, type ExportColumn } from '@/lib/xlsx-export';

export const rfidActivityColumns = (operatorByUid: Map<string, Operator>): ExportColumn<RfidActivity>[] => [
  { header: 'Fecha y hora', width: 20, value: (row) => toExcelDate(row.timestamp) },
  { header: 'Credencial', width: 18, value: (row) => row.uid },
  { header: 'Operador', width: 24, value: (row) => operatorByUid.get(row.uid)?.name },
  { header: 'Acceso permitido', width: 16, value: (row) => (row.granted ? 'Sí' : 'No') },
  { header: 'Acción', width: 18, value: (row) => rfidActionLabels[row.action] },
  {
    header: 'Cambio de estado',
    width: 34,
    value: (row) => row.change && `${serviceStateLabels[row.change.from]} → ${serviceStateLabels[row.change.to]}`,
  },
  { header: 'Canal', width: 14, value: (row) => channelLabel(row.channel) },
  { header: 'Motivo', width: 40, value: (row) => row.reason },
];

export const exportRfidActivityAction = (rows: RfidActivity[], operatorByUid: Map<string, Operator>, rackName: string) =>
  exportToXlsx(rows, rfidActivityColumns(operatorByUid), 'Actividad RFID', exportFileName(`actividad-rfid-rack-${rackName}`));
