import * as XLSX from 'xlsx';
import type {
  CompanyGroupSummary,
  DateGroupSummary,
  DispatchRecord,
  VehicleGroupSummary,
  ViewMode,
} from '../types';
import { getTodayDateString } from './validation';

function applyCurrencyFormat(sheet: XLSX.WorkSheet, colIndex: number, startRow: number, endRow: number) {
  for (let r = startRow; r <= endRow; r++) {
    const cellRef = XLSX.utils.encode_cell({ c: colIndex, r });
    if (sheet[cellRef] && typeof sheet[cellRef].v === 'number') {
      sheet[cellRef].z = '#,##0';
    }
  }
}

function buildDetailSheet(records: DispatchRecord[]): XLSX.WorkSheet {
  const rows: (string | number)[][] = [
    ['날짜', '업체명', '주소(현장명)', '이름', '차량번호', '연락처', '금액', '비고'],
  ];

  let totalAmount = 0;
  for (const r of records) {
    totalAmount += r.amount;
    rows.push([
      r.date,
      r.company,
      r.siteAddress,
      r.driverName,
      r.vehicleNumber,
      r.phone,
      r.amount,
      r.notes,
    ]);
  }

  // Summary total row
  rows.push(['합계', `총 ${records.length}건`, '', '', '', '', totalAmount, '']);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 13 }, // 날짜
    { wch: 18 }, // 업체명
    { wch: 36 }, // 주소(현장명)
    { wch: 11 }, // 이름
    { wch: 17 }, // 차량번호
    { wch: 16 }, // 연락처
    { wch: 15 }, // 금액
    { wch: 32 }, // 비고
  ];
  applyCurrencyFormat(sheet, 6, 1, rows.length - 1);
  return sheet;
}

function buildDateSummarySheet(groups: DateGroupSummary[]): XLSX.WorkSheet {
  const rows: (string | number)[][] = [
    ['날짜', '배차 건수', '합계 금액', '투입 차량 수', '거래 업체'],
  ];
  let totalCount = 0;
  let totalAmount = 0;

  for (const g of groups) {
    totalCount += g.count;
    totalAmount += g.totalAmount;
    rows.push([
      g.date,
      g.count,
      g.totalAmount,
      g.vehicles.length,
      g.companies.join(', '),
    ]);
  }

  rows.push(['합계', totalCount, totalAmount, '', '']);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 13 },
    { wch: 11 },
    { wch: 16 },
    { wch: 13 },
    { wch: 38 },
  ];
  applyCurrencyFormat(sheet, 1, 1, rows.length - 1);
  applyCurrencyFormat(sheet, 2, 1, rows.length - 1);
  return sheet;
}

function buildCompanySummarySheet(groups: CompanyGroupSummary[]): XLSX.WorkSheet {
  const rows: (string | number)[][] = [
    ['업체명', '배차 건수', '합계 금액', '평균 단가', '투입 차량 수', '최근 배차일', '주요 현장'],
  ];
  let totalCount = 0;
  let totalAmount = 0;

  for (const g of groups) {
    totalCount += g.count;
    totalAmount += g.totalAmount;
    rows.push([
      g.company,
      g.count,
      g.totalAmount,
      g.averageAmount,
      g.vehicles.length,
      g.latestDate,
      g.sites.join(', '),
    ]);
  }

  rows.push([
    '합계',
    totalCount,
    totalAmount,
    totalCount > 0 ? Math.round(totalAmount / totalCount) : 0,
    '',
    '',
    '',
  ]);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 20 },
    { wch: 11 },
    { wch: 16 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 40 },
  ];
  applyCurrencyFormat(sheet, 1, 1, rows.length - 1);
  applyCurrencyFormat(sheet, 2, 1, rows.length - 1);
  applyCurrencyFormat(sheet, 3, 1, rows.length - 1);
  return sheet;
}

function buildVehicleSummarySheet(groups: VehicleGroupSummary[]): XLSX.WorkSheet {
  const rows: (string | number)[][] = [
    ['이름', '차량번호', '연락처', '배차 건수', '합계 금액', '최근 배차일', '운행 업체'],
  ];
  let totalCount = 0;
  let totalAmount = 0;

  for (const g of groups) {
    totalCount += g.count;
    totalAmount += g.totalAmount;
    rows.push([
      g.driverName,
      g.vehicleNumber,
      g.phone,
      g.count,
      g.totalAmount,
      g.latestDate,
      g.companies.join(', '),
    ]);
  }

  rows.push(['합계', '', '', totalCount, totalAmount, '', '']);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 11 },
    { wch: 17 },
    { wch: 16 },
    { wch: 11 },
    { wch: 16 },
    { wch: 13 },
    { wch: 34 },
  ];
  applyCurrencyFormat(sheet, 3, 1, rows.length - 1);
  applyCurrencyFormat(sheet, 4, 1, rows.length - 1);
  return sheet;
}

function sanitizeFileSegment(text: string): string {
  return text.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40);
}

export interface ExportExcelOptions {
  records: DispatchRecord[];
  viewMode: ViewMode;
  dateGroups: DateGroupSummary[];
  companyGroups: CompanyGroupSummary[];
  vehicleGroups: VehicleGroupSummary[];
  label?: string;
}

export function exportDispatchesToExcel(options: ExportExcelOptions): string {
  const { records, viewMode, dateGroups, companyGroups, vehicleGroups, label } = options;
  const wb = XLSX.utils.book_new();

  if (viewMode === 'by-date') {
    XLSX.utils.book_append_sheet(wb, buildDateSummarySheet(dateGroups), '날짜별 집계');
    XLSX.utils.book_append_sheet(wb, buildDetailSheet(records), '배차 상세');
  } else if (viewMode === 'by-company') {
    XLSX.utils.book_append_sheet(wb, buildCompanySummarySheet(companyGroups), '업체별 정산');
    XLSX.utils.book_append_sheet(wb, buildDetailSheet(records), '배차 상세');
  } else if (viewMode === 'by-vehicle') {
    XLSX.utils.book_append_sheet(wb, buildVehicleSummarySheet(vehicleGroups), '차량별 정산');
    XLSX.utils.book_append_sheet(wb, buildDetailSheet(records), '배차 상세');
  } else {
    XLSX.utils.book_append_sheet(wb, buildDetailSheet(records), '배차 내역');
    if (companyGroups.length > 0) {
      XLSX.utils.book_append_sheet(wb, buildCompanySummarySheet(companyGroups), '업체별 집계');
    }
    if (dateGroups.length > 0) {
      XLSX.utils.book_append_sheet(wb, buildDateSummarySheet(dateGroups), '날짜별 집계');
    }
  }

  const viewPrefix =
    viewMode === 'by-date'
      ? '날짜별'
      : viewMode === 'by-company'
        ? '업체별'
        : viewMode === 'by-vehicle'
          ? '차량별'
          : '전체';

  const suffix = label ? `_${sanitizeFileSegment(label)}` : `_${getTodayDateString()}`;
  const filename = `덤프배차_${viewPrefix}${suffix}.xlsx`;

  XLSX.writeFile(wb, filename);
  return filename;
}
