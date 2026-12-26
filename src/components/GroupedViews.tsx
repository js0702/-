import { useState } from 'react';
import { ChevronDown, ChevronRight, Download } from 'lucide-react';
import type {
  CompanyGroupSummary,
  DateGroupSummary,
  DispatchRecord,
  VehicleGroupSummary,
} from '../types';
import { groupDispatches } from '../lib/grouping';
import { formatKRW, formatMonthDay } from '../lib/validation';
import type { DriverAccountTarget } from './DriverAccountModal';

interface CommonGroupProps {
  onEdit: (record: DispatchRecord) => void;
  onDuplicate: (record: DispatchRecord) => void;
  onDelete: (record: DispatchRecord) => void;
  onViewAccount: (target: DriverAccountTarget) => void;
  onExportSubset: (records: DispatchRecord[], label: string) => void;
}

function InlineDetailList({
  records,
  onEdit,
  onDuplicate,
  onDelete,
  onViewAccount,
}: {
  records: DispatchRecord[];
  onEdit: (record: DispatchRecord) => void;
  onDuplicate: (record: DispatchRecord) => void;
  onDelete: (record: DispatchRecord) => void;
  onViewAccount: (target: DriverAccountTarget) => void;
}) {
  const groups = groupDispatches(records);

  return (
    <div className="border-t border-slate-200 bg-slate-50/70 overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="text-left text-slate-500 border-b border-slate-200/80">
            <th className="py-2 px-4 font-medium whitespace-nowrap">날짜</th>
            <th className="py-2 px-4 font-medium whitespace-nowrap">업체명</th>
            <th className="py-2 px-4 font-medium min-w-[180px]">주소(현장명)</th>
            <th className="py-2 px-4 font-medium text-right whitespace-nowrap">금액</th>
            <th className="py-2 px-4 font-medium whitespace-nowrap">이름</th>
            <th className="py-2 px-4 font-medium whitespace-nowrap">차량번호</th>
            <th className="py-2 px-4 font-medium min-w-[120px]">비고</th>
            <th className="py-2 px-4 font-medium text-right whitespace-nowrap">관리</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200/80">
          {groups.map((group) => {
            return (
              <tr key={group.key} className="hover:bg-white transition-colors align-top">
                <td
                  className="py-2.5 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap"
                  title={group.date}
                >
                  {formatMonthDay(group.date)}
                </td>
                <td className="py-2.5 px-4 text-slate-900 font-medium whitespace-nowrap">
                  {group.company}
                </td>
                <td className="py-2.5 px-4 text-slate-700 max-w-[260px]">
                  <div className="truncate" title={group.siteAddress}>
                    {group.siteAddress}
                  </div>
                </td>
                <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatKRW(group.amount)}
                </td>
                <td className="py-2 px-4 text-slate-800 whitespace-nowrap">
                  <div className="space-y-1">
                    {group.records.map((r) => (
                      <div key={r.id} className="h-6 flex items-center">
                        <button
                          type="button"
                          onClick={() =>
                            onViewAccount({
                              driverName: r.driverName,
                              vehicleNumber: r.vehicleNumber,
                              phone: r.phone,
                              bankAccount: r.bankAccount,
                              record: r,
                            })
                          }
                          title="클릭하여 연락처·계좌번호 보기"
                          className="font-medium text-slate-900 hover:text-amber-800 underline decoration-slate-300 hover:decoration-amber-600 underline-offset-2 text-left transition-colors"
                        >
                          {r.driverName}
                        </button>
                      </div>
                    ))}
                  </div>
                </td>
                <td className="py-2 px-4 font-mono text-slate-700 tabular-nums whitespace-nowrap">
                  <div className="space-y-1">
                    {group.records.map((r) => (
                      <div key={r.id} className="h-6 flex items-center">
                        {r.vehicleNumber}
                      </div>
                    ))}
                  </div>
                </td>
                <td className="py-2 px-4 text-slate-500 max-w-[180px]">
                  <div className="space-y-1">
                    {group.records.map((r) => (
                      <div key={r.id} className="h-6 flex items-center">
                        <span className="truncate" title={r.notes}>
                          {r.notes || '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </td>
                <td className="py-2 px-4 text-right whitespace-nowrap">
                  <div className="space-y-1">
                    {group.records.map((r) => (
                      <div key={r.id} className="h-6 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onEdit(r)}
                          className="text-slate-600 hover:text-slate-900 font-medium"
                        >
                          수정
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicate(r)}
                          className="text-slate-600 hover:text-slate-900 font-medium"
                        >
                          복사
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(r)}
                          className="text-red-600 hover:text-red-800 font-medium"
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ByDateView({
  groups,
  onEdit,
  onDuplicate,
  onDelete,
  onViewAccount,
  onExportSubset,
}: CommonGroupProps & { groups: DateGroupSummary[] }) {
  const [expanded, setExpanded] = useState<string | null>(groups[0]?.date ?? null);
  const maxTotal = Math.max(1, ...groups.map((g) => g.totalAmount));
  const grandTotal = groups.reduce((acc, g) => acc + g.totalAmount, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
      <div className="px-5 py-3.5 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>날짜별 집계 · {groups.length}일</span>
        <span className="font-mono tabular-nums text-slate-900">합계 {formatKRW(grandTotal)}</span>
      </div>

      {groups.map((group) => {
        const isOpen = expanded === group.date;
        const barWidth = Math.max(3, Math.round((group.totalAmount / maxTotal) * 100));
        return (
          <div key={group.date}>
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 transition-colors">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : group.date)}
                className="flex items-center gap-3 text-left flex-1 min-w-0"
              >
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span
                      className="font-mono text-sm font-semibold text-slate-900 tabular-nums"
                      title={group.date}
                    >
                      {formatMonthDay(group.date)}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {group.count}건 · 차량 {group.vehicles.length}대
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {group.companies.join(', ')}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-4 sm:w-[360px] shrink-0 pl-7 sm:pl-0">
                <div className="hidden sm:block flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-600 rounded-full"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap min-w-[100px] text-right">
                  {formatKRW(group.totalAmount)}
                </span>
                <button
                  type="button"
                  onClick={() => onExportSubset(group.records, group.date)}
                  title={`${group.date} 엑셀 다운로드`}
                  aria-label={`${group.date} 엑셀 다운로드`}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  엑셀
                </button>
              </div>
            </div>

            {isOpen && (
              <InlineDetailList
                records={group.records}
                onEdit={onEdit}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onViewAccount={onViewAccount}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ByCompanyView({
  groups,
  onEdit,
  onDuplicate,
  onDelete,
  onViewAccount,
  onExportSubset,
}: CommonGroupProps & { groups: CompanyGroupSummary[] }) {
  const [expanded, setExpanded] = useState<string | null>(groups[0]?.company ?? null);
  const grandTotal = groups.reduce((acc, g) => acc + g.totalAmount, 0);
  const maxTotal = Math.max(1, ...groups.map((g) => g.totalAmount));

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
      <div className="px-5 py-3.5 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>업체별 정산 집계 · {groups.length}개 업체</span>
        <span className="font-mono tabular-nums text-slate-900">합계 {formatKRW(grandTotal)}</span>
      </div>

      {groups.map((group) => {
        const isOpen = expanded === group.company;
        const share = grandTotal > 0 ? Math.round((group.totalAmount / grandTotal) * 1000) / 10 : 0;
        const barWidth = Math.max(3, Math.round((group.totalAmount / maxTotal) * 100));
        return (
          <div key={group.company}>
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 transition-colors">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : group.company)}
                className="flex items-center gap-3 text-left flex-1 min-w-0"
              >
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span className="text-sm font-semibold text-slate-900">{group.company}</span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {group.count}건 · 평균 {formatKRW(group.averageAmount)} · 비중 {share}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                    최근 {formatMonthDay(group.latestDate)} · 차량 {group.vehicles.length}대 · {group.sites.join(', ')}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-4 sm:w-[360px] shrink-0 pl-7 sm:pl-0">
                <div className="hidden sm:block flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-800 rounded-full"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap min-w-[100px] text-right">
                  {formatKRW(group.totalAmount)}
                </span>
                <button
                  type="button"
                  onClick={() => onExportSubset(group.records, group.company)}
                  title={`${group.company} 정산 엑셀 다운로드`}
                  aria-label={`${group.company} 엑셀 다운로드`}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  엑셀
                </button>
              </div>
            </div>

            {isOpen && (
              <InlineDetailList
                records={group.records}
                onEdit={onEdit}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onViewAccount={onViewAccount}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ByVehicleView({
  groups,
  onEdit,
  onDuplicate,
  onDelete,
  onViewAccount,
  onExportSubset,
}: CommonGroupProps & { groups: VehicleGroupSummary[] }) {
  const [expanded, setExpanded] = useState<string | null>(groups[0]?.key ?? null);
  const grandTotal = groups.reduce((acc, g) => acc + g.totalAmount, 0);
  const maxTotal = Math.max(1, ...groups.map((g) => g.totalAmount));

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
      <div className="px-5 py-3.5 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-600">
        <span>차량·기사별 집계 · {groups.length}대</span>
        <span className="font-mono tabular-nums text-slate-900">합계 {formatKRW(grandTotal)}</span>
      </div>

      {groups.map((group) => {
        const isOpen = expanded === group.key;
        const barWidth = Math.max(3, Math.round((group.totalAmount / maxTotal) * 100));
        return (
          <div key={group.key}>
            <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-slate-50/70 transition-colors">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : group.key)}
                className="flex items-center gap-3 text-left flex-1 min-w-0"
              >
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewAccount({
                          driverName: group.driverName,
                          vehicleNumber: group.vehicleNumber,
                          phone: group.phone,
                          bankAccount: group.bankAccount,
                          record: group.records[0],
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          onViewAccount({
                            driverName: group.driverName,
                            vehicleNumber: group.vehicleNumber,
                            phone: group.phone,
                            bankAccount: group.bankAccount,
                            record: group.records[0],
                          });
                        }
                      }}
                      title="클릭하여 계좌번호 보기"
                      className="text-sm font-semibold text-slate-900 hover:text-amber-800 underline decoration-slate-300 hover:decoration-amber-600 underline-offset-2 transition-colors"
                    >
                      {group.driverName}
                    </span>
                    <span className="font-mono text-sm text-slate-700 tabular-nums">
                      {group.vehicleNumber}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                    {group.count}건 · 최근 {formatMonthDay(group.latestDate)} · {group.companies.join(', ')}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-4 sm:w-[360px] shrink-0 pl-7 sm:pl-0">
                <div className="hidden sm:block flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-700 rounded-full"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <span className="font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap min-w-[100px] text-right">
                  {formatKRW(group.totalAmount)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onExportSubset(group.records, `${group.driverName}_${group.vehicleNumber}`)
                  }
                  title={`${group.driverName} ${group.vehicleNumber} 엑셀 다운로드`}
                  aria-label={`${group.driverName} ${group.vehicleNumber} 엑셀 다운로드`}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  엑셀
                </button>
              </div>
            </div>

            {isOpen && (
              <InlineDetailList
                records={group.records}
                onEdit={onEdit}
                onDuplicate={onDuplicate}
                onDelete={onDelete}
                onViewAccount={onViewAccount}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
