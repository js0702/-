import { useEffect } from 'react';
import { Trash2 } from 'lucide-react';
import type { DispatchRecord } from '../types';
import { formatKRW } from '../lib/validation';

interface ConfirmDeleteModalProps {
  record: DispatchRecord | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  record,
  deleting,
  onCancel,
  onConfirm,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, deleting, onCancel]);

  if (!record) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 pt-6 pb-4">
          <div className="flex items-center gap-2.5 text-slate-900 mb-3">
            <Trash2 className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
            <h2 id="delete-modal-title" className="text-base font-semibold">
              배차 내역 삭제
            </h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            아래 배차 내역을 삭제하면 복구할 수 없습니다. 삭제하시겠습니까?
          </p>
          <div className="bg-slate-50 rounded-lg px-4 py-3 text-sm space-y-1">
            <div className="flex items-center justify-between gap-4">
              <span className="font-medium text-slate-900 truncate">{record.company}</span>
              <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                {record.date}
              </span>
            </div>
            <p className="text-xs text-slate-600 truncate">{record.siteAddress}</p>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-600 pt-1">
              <span>
                {record.driverName} · {record.vehicleNumber}
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatKRW(record.amount)}
              </span>
            </div>
          </div>
        </div>
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            취소
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={deleting}
            className="min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {deleting ? '삭제 중...' : '삭제'}
          </button>
        </div>
      </div>
    </div>
  );
}
