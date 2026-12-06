import { describe, expect, it } from 'vitest';
import { buildSheetData, exportFileName, toExcelDate, type ExportColumn } from '@/lib/xlsx-export';

interface Item {
  name: string;
  count?: number;
  at: Date;
}

const columns: ExportColumn<Item>[] = [
  { header: 'Nombre', width: 10, value: (item) => item.name },
  { header: 'Cantidad', width: 10, value: (item) => item.count },
  { header: 'Fecha', width: 10, value: (item) => item.at },
];

describe('buildSheetData', () => {
  it('puts a bold header row and one row per item, with dates formatted and empty cells as null', () => {
    const at = new Date(0);
    const [header, row] = buildSheetData([{ name: 'A', at }], columns);

    expect(header).toEqual([
      { value: 'Nombre', fontWeight: 'bold' },
      { value: 'Cantidad', fontWeight: 'bold' },
      { value: 'Fecha', fontWeight: 'bold' },
    ]);
    expect(row).toEqual([{ value: 'A' }, null, { value: at, format: 'dd/mm/yyyy hh:mm:ss' }]);
  });

  it('keeps falsy values that are real data', () => {
    const [, row] = buildSheetData([{ name: 'B', count: 0, at: new Date(0) }], columns);
    expect(row[1]).toEqual({ value: 0 });
  });
});

describe('toExcelDate', () => {
  it('shows the local time in Excel, which reads the date as UTC', () => {
    const ts = new Date(2026, 11, 6, 14, 30).getTime();
    const date = toExcelDate(ts);
    expect([date.getUTCHours(), date.getUTCMinutes()]).toEqual([14, 30]);
  });
});

describe('exportFileName', () => {
  it('builds a file name without accents or spaces, with the local date', () => {
    expect(exportFileName('Actividad RFID rack D-01 Bodega Norte', new Date(2026, 11, 6))).toBe(
      'actividad-rfid-rack-d-01-bodega-norte-2026-12-06.xlsx',
    );
    expect(exportFileName('Inclinación', new Date(2026, 0, 2))).toBe('inclinacion-2026-01-02.xlsx');
  });
});
