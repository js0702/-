import { useState } from 'react';
import { Cloud, CloudOff, Download, RefreshCw, Upload, X } from 'lucide-react';
import { DRIVE_FILE_NAME } from '../lib/googleDrive';

interface DriveSyncModalProps {
  open: boolean;
  connected: boolean;
  syncing: boolean;
  lastSyncedAt: string | null;
  recordCount: number;
  driveError: string | null;
  onClose: () => void;
  onReconnect: () => Promise<void>;
  onUploadBackup: () => Promise<void>;
  onDownloadRestore: () => Promise<void>;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return '아직 동기화되지 않음';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DriveSyncModal({
  open,
  connected,
  syncing,
  lastSyncedAt,
  recordCount,
  driveError,
  onClose,
  onReconnect,
  onUploadBackup,
  onDownloadRestore,
}: DriveSyncModalProps) {
  const [confirmAction, setConfirmAction] = useState<'upload' | 'download' | null>(null);

  if (!open) return null;

  const handleConfirm = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'upload') {
      await onUploadBackup();
    } else if (action === 'download') {
      await onDownloadRestore();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drive-sync-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !syncing) {
          setConfirmAction(null);
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            {connected ? (
              <Cloud className="w-5 h-5 text-slate-900" aria-hidden="true" />
            ) : (
              <CloudOff className="w-5 h-5 text-amber-700" aria-hidden="true" />
            )}
            <h2 id="drive-sync-title" className="text-base font-semibold text-slate-900">
              Google Drive 동기화
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmAction(null);
              onClose();
            }}
            disabled={syncing}
            aria-label="닫기"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <dl className="bg-slate-50 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">연결 상태</dt>
              <dd className={`font-semibold ${connected ? 'text-slate-900' : 'text-amber-800'}`}>
                {connected ? '연결됨' : '재연결 필요'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">저장 파일</dt>
              <dd className="font-mono text-slate-800 truncate">{DRIVE_FILE_NAME}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">현재 배차 수</dt>
              <dd className="font-mono text-slate-900 tabular-nums">{recordCount}건</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">최근 동기화</dt>
              <dd className="text-slate-700 tabular-nums">{formatSyncTime(lastSyncedAt)}</dd>
            </div>
          </dl>

          {driveError && (
            <p className="text-xs text-red-700 leading-relaxed" role="alert">
              {driveError}
            </p>
          )}

          {confirmAction ? (
            <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 space-y-3">
              <p className="text-xs text-amber-950 leading-relaxed font-medium">
                {confirmAction === 'upload'
                  ? `Google Drive의 "${DRIVE_FILE_NAME}" 파일을 현재 ${recordCount}건의 배차 내역으로 덮어씁니다. 계속하시겠습니까?`
                  : `Google Drive의 "${DRIVE_FILE_NAME}" 파일 내용으로 현재 화면의 배차 내역을 불러와 교체합니다. 계속하시겠습니까?`}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  disabled={syncing}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirm()}
                  disabled={syncing}
                  className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60"
                >
                  {confirmAction === 'upload' ? '덮어쓰기 저장' : '불러오기 확인'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {!connected && (
                <button
                  type="button"
                  onClick={() => void onReconnect()}
                  disabled={syncing}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                  Google Drive 연결하기
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmAction('upload')}
                disabled={!connected || syncing}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                <Upload className="w-4 h-4" />
                지금 Drive에 저장 (백업)
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('download')}
                disabled={!connected || syncing}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                <Download className="w-4 h-4" />
                Drive에서 최신 내역 불러오기
              </button>

              {connected && (
                <button
                  type="button"
                  onClick={() => void onReconnect()}
                  disabled={syncing}
                  className="w-full min-h-[36px] text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
                >
                  Google 계정 다시 연결
                </button>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            배차를 추가·수정·삭제할 때마다 본인 Google Drive의 <span className="font-mono">{DRIVE_FILE_NAME}</span> 파일에 자동 반영되어 핸드폰과 PC에서 함께 사용할 수 있습니다.
          </p>
        </div>
      </div>
    </div>
  );
}
