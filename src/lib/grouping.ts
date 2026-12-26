import type { DispatchRecord, SortDirection, SortField } from '../types';

export interface GroupedDispatchItem {
  key: string;
  date: string;
  company: string;
  siteAddress: string;
  amount: number;
  totalAmount: number;
  count: number;
  records: DispatchRecord[];
}

export function buildDispatchGroupKey(record: Pick<DispatchRecord, 'date' | 'company' | 'siteAddress' | 'amount'>): string {
  return `${record.date}__${record.company.trim()}__${record.siteAddress.trim()}__${record.amount}`;
}

/**
 * Groups dispatch records that share identical (날짜, 업체명, 주소(현장명), 금액)
 * into a single visual row while preserving all individual vehicle records inside.
 */
export function groupDispatches(records: DispatchRecord[]): GroupedDispatchItem[] {
  const map = new Map<string, GroupedDispatchItem>();

  for (const record of records) {
    const key = buildDispatchGroupKey(record);
    const existing = map.get(key);
    if (existing) {
      existing.records.push(record);
      existing.count += 1;
      existing.totalAmount += record.amount;
    } else {
      map.set(key, {
        key,
        date: record.date,
        company: record.company,
        siteAddress: record.siteAddress,
        amount: record.amount,
        totalAmount: record.amount,
        count: 1,
        records: [record],
      });
    }
  }

  return [...map.values()];
}

export function sortGroupedDispatches(
  groups: GroupedDispatchItem[],
  sortField: SortField,
  sortDirection: SortDirection,
): GroupedDispatchItem[] {
  const dir = sortDirection === 'asc' ? 1 : -1;
  return [...groups].sort((a, b) => {
    if (sortField === 'amount') {
      return (a.amount - b.amount) * dir || (a.count - b.count) * dir;
    }
    const av =
      sortField === 'vehicleNumber'
        ? a.records[0]?.vehicleNumber ?? ''
        : sortField === 'driverName'
          ? a.records[0]?.driverName ?? ''
          : a[sortField];
    const bv =
      sortField === 'vehicleNumber'
        ? b.records[0]?.vehicleNumber ?? ''
        : sortField === 'driverName'
          ? b.records[0]?.driverName ?? ''
          : b[sortField];
    const cmp = av.localeCompare(bv, 'ko');
    if (cmp !== 0) return cmp * dir;
    return b.date.localeCompare(a.date);
  });
}
