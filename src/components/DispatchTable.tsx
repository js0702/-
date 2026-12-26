import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Copy,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { DispatchRecord, SortDirection, SortField } from '../types';
import { groupDispatches, sortGroupedDispatches } from '../lib/grouping';
import { formatKRW, formatMonthDay } from '../lib/validation';

const COLLAPSED_PREVIEW_LIMIT = 5;

interface DispatchTableProps {
  records: DispatchRecord[];
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onEdit: (record: DispatchRecord) => void;
  onDuplicate: (record: DispatchRecord) => void;
  onDelete: (record: DispatchRecord) => void;
  onViewAccount: (record: DispatchRecord) => void;
  loading?: boolean;
}

function SortIcon({
  field,
  activeField,
  direction,
}: {
  field: SortField;
  activeField: SortField;
  direction: SortDirection;
}) {
  if (field !== activeField) {
    return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
  ) : (
    <ArrowDown className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
  );
}

export function DispatchTable({
  records,
  sortField,
  sortDirection,
  onSort,
  onEdit,
  onDuplicate,
  onDelete,
  onViewAccount,
  loading = false,
}: DispatchTableProps) {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  const groups = useMemo(() => {
    const grouped = groupDispatches(records);
    return sortGroupedDispatches(grouped, sortField, sortDirection);
  }, [records, sortField, sortDirection]);

  const totalAmount = records.reduce((acc, r) => acc + r.amount, 0);

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center gap-4 animate-pulse">
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-4 flex-1 bg-slate-100 rounded" />
              <div className="h-4 w-28 bg-slate-100 rounded hidden sm:block" />
              <div className="h-4 w-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Desktop High-Density Table (Rows sharing 날짜·업체명·주소(현장명)·금액 grouped into one row) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
              <th className="py-3 px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onSort('date')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  날짜
                  <SortIcon field="date" activeField={sortField} direction={sortDirection} />
                </button>
              </th>
              <th className="py-3 px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onSort('company')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  업체명
                  <SortIcon field="company" activeField={sortField} direction={sortDirection} />
                </button>
              </th>
              <th className="py-3 px-4 min-w-[200px]">
                <button
                  type="button"
                  onClick={() => onSort('siteAddress')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  주소(현장명)
                  <SortIcon field="siteAddress" activeField={sortField} direction={sortDirection} />
                </button>
              </th>
              <th className="py-3 px-4 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onSort('amount')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 ml-auto whitespace-nowrap"
                >
                  금액
                  <SortIcon field="amount" activeField={sortField} direction={sortDirection} />
                </button>
              </th>
              <th className="py-3 px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onSort('driverName')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  이름
                  <SortIcon field="driverName" activeField={sortField} direction={sortDirection} />
                </button>
              </th>
              <th className="py-3 px-4 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onSort('vehicleNumber')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 whitespace-nowrap"
                >
                  차량번호
                  <SortIcon field="vehicleNumber" activeField={sortField} direction={sortDirection} />
                </button>
              </th>
              <th className="py-3 px-4 min-w-[140px]">비고</th>
              <th className="py-3 px-3 text-right whitespace-nowrap w-[108px]">관리</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {groups.map((group) => {
              const isExpanded = expandedKeys.has(group.key);
              const needsToggle = group.count > COLLAPSED_PREVIEW_LIMIT;
              const visibleRecords =
                needsToggle && !isExpanded
                  ? group.records.slice(0, COLLAPSED_PREVIEW_LIMIT)
                  : group.records;
              const hiddenCount = group.count - visibleRecords.length;

              return (
                <tr
                  key={group.key}
                  className="hover:bg-slate-50/75 transition-colors align-top"
                >
                  {/* Merged Shared Columns */}
                  <td
                    className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap"
                    title={group.date}
                  >
                    {formatMonthDay(group.date)}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {group.company}
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-[280px]">
                    <div className="truncate" title={group.siteAddress}>
                      {group.siteAddress}
                    </div>
                  </td>

                  {/* Merged Amount Column (Unit amount only, next to 주소(현장명)) */}
                  <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {formatKRW(group.amount)}
                  </td>

                  {/* Driver Name Lines */}
                  <td className="py-2.5 px-4 text-slate-800 whitespace-nowrap">
                    <div className="space-y-1">
                      {visibleRecords.map((r) => (
                        <div key={r.id} className="h-7 flex items-center">
                          <button
                            type="button"
                            onClick={() => onViewAccount(r)}
                            title="클릭하여 연락처·계좌번호 보기"
                            className="font-medium text-slate-900 hover:text-amber-800 underline decoration-slate-300 hover:decoration-amber-600 underline-offset-2 text-left transition-colors"
                          >
                            {r.driverName}
                          </button>
                        </div>
                      ))}
                      {needsToggle && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(group.key)}
                          className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-medium text-amber-800 hover:text-amber-900"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" />
                              접기
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              외 {hiddenCount}대 더 보기
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </td>

                  {/* Vehicle Number Lines */}
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                    <div className="space-y-1">
                      {visibleRecords.map((r) => (
                        <div key={r.id} className="h-7 flex items-center">
                          {r.vehicleNumber}
                        </div>
                      ))}
                    </div>
                  </td>

                  {/* Notes Lines */}
                  <td className="py-2.5 px-4 text-xs text-slate-500 max-w-[200px]">
                    <div className="space-y-1">
                      {visibleRecords.map((r) => (
                        <div key={r.id} className="h-7 flex items-center">
                          <span className="truncate" title={r.notes}>
                            {r.notes || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </td>

                  {/* Individual Actions per Vehicle */}
                  <td className="py-2.5 px-3 whitespace-nowrap text-right">
                    <div className="space-y-1">
                      {visibleRecords.map((r) => (
                        <div key={r.id} className="h-7 flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => onEdit(r)}
                            title="수정"
                            aria-label={`${r.vehicleNumber} 배차 수정`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(r)}
                            title="복사 등록"
                            aria-label={`${r.vehicleNumber} 배차 복사`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(r)}
                            title="삭제"
                            aria-label={`${r.vehicleNumber} 배차 삭제`}
                            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 border-t border-slate-200">
              <td colSpan={3} className="py-3 px-4 text-xs font-semibold text-slate-600 tabular-nums">
                표시된 내역 합계 · 총 {records.length.toLocaleString('ko-KR')}건
              </td>
              <td className="py-3 px-4 text-right font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {formatKRW(totalAmount)}
              </td>
              <td colSpan={4} />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile Compact Stacked Group Cards */}
      <div className="md:hidden divide-y divide-slate-200">
        {groups.map((group) => {
          const isExpanded = expandedKeys.has(group.key);
          const needsToggle = group.count > COLLAPSED_PREVIEW_LIMIT;
          const visibleRecords =
            needsToggle && !isExpanded
              ? group.records.slice(0, COLLAPSED_PREVIEW_LIMIT)
              : group.records;
          const hiddenCount = group.count - visibleRecords.length;

          return (
            <article key={group.key} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-mono" title={group.date}>
                      {formatMonthDay(group.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 truncate">{group.company}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1 break-words">
                    {group.siteAddress}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums block">
                    {formatKRW(group.amount)}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {visibleRecords.map((r) => (
                  <div key={r.id} className="py-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-700 tabular-nums">
                        <button
                          type="button"
                          onClick={() => onViewAccount(r)}
                          className="font-medium text-slate-900 hover:text-amber-800 underline decoration-slate-300 underline-offset-2"
                        >
                          {r.driverName}
                        </button>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-700">{r.vehicleNumber}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEdit(r)}
                          className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicate(r)}
                          className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                        >
                          복사
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(r)}
                          className="px-2 py-1 text-[11px] font-medium text-red-700 bg-red-50 rounded hover:bg-red-100"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                    {r.notes && (
                      <p className="text-xs text-slate-500 leading-relaxed break-words">{r.notes}</p>
                    )}
                  </div>
                ))}
              </div>

              {needsToggle && (
                <button
                  type="button"
                  onClick={() => toggleExpand(group.key)}
                  className="w-full py-1.5 text-xs font-medium text-amber-800 bg-amber-50/70 rounded-md hover:bg-amber-50"
                >
                  {isExpanded ? '접기' : `외 ${hiddenCount}대 더 보기`}
                </button>
              )}
            </article>
          );
        })}

        <div className="px-4 py-3 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-700 tabular-nums">
          <span>
            합계 · 총 {records.length.toLocaleString('ko-KR')}건
          </span>
          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
            {formatKRW(totalAmount)}
          </span>
        </div>
      </div>
    </div>
  );
}
