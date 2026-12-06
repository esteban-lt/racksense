import type { Row } from 'write-excel-file/browser';

type CellValue = string | number | boolean | Date | null | undefined;

export interface ExportColumn<T> {
  header: string;
  width: number;
  value: (row: T) => CellValue;
}

const DATE_FORMAT = 'dd/mm/yyyy hh:mm:ss';

// Excel has no time zones and the library writes dates as UTC, so the local time is shifted to keep it
export const toExcelDate = (timestamp: number) => new Date(timestamp - new Date(timestamp).getTimezoneOffset() * 60_000);

export const buildSheetData = <T>(rows: T[], columns: ExportColumn<T>[]): Row[] => [
  columns.map(({ header }) => ({ value: header, fontWeight: 'bold' as const })),
  ...rows.map((row) =>
    columns.map((column) => {
      const value = column.value(row);
      if (value instanceof Date) return { value, format: DATE_FORMAT };
      return value === undefined || value === null || value === '' ? null : { value };
    }),
  ),
];

// e.g. "alarmas-2026-12-06.xlsx", with the local date
export const exportFileName = (name: string, now = new Date()) => {
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  const slug = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${slug}-${day}.xlsx`;
};

// The library is loaded only when exporting, so it stays out of the main bundle
export const exportToXlsx = async <T>(rows: T[], columns: ExportColumn<T>[], sheet: string, fileName: string) => {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  await writeExcelFile(buildSheetData(rows, columns), {
    sheet,
    columns: columns.map(({ width }) => ({ width })),
    stickyRowsCount: 1,
  }).toFile(fileName);
};
