import { useEffect, useState } from 'react';
import { Check, Copy, Landmark, Pencil, X } from 'lucide-react';
import type { DispatchRecord } from '../types';

import { splitBankAccount } from '../lib/validation';

export interface DriverAccountTarget {
  driverName: string;
  vehicleNumber: string;
  phone: string;
  bankAccount: string;
  record?: DispatchRecord;
}

interface DriverAccountModalProps {
  target: DriverAccountTarget | null;
  onClose: () => void;
  onEditRecord?: (record: DispatchRecord) => void;
  onToast?: (message: string) => void;
}

async function copyAccountText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy copy
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function DriverAccountModal({
  target,
  onClose,
  onEditRecord,
  onToast,
}: DriverAccountModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!target) return null;

  const hasAccount = target.bankAccount.trim().length > 0;
  const { bankName, accountNumber } = splitBankAccount(target.bankAccount);

  const handleCopy = async () => {
    if (!hasAccount) return;
    const digitsOnly = (accountNumber || target.bankAccount).replace(/\D/g, '');
    const textToCopy = digitsOnly || (accountNumber || target.bankAccount).replace(/-/g, '').trim();
    const ok = await copyAccountText(textToCopy);
    if (ok) {
      setCopied(true);
      onToast?.(`${target.driverName}님 계좌번호(숫자만)를 복사했습니다.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="driver-account-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            <Landmark className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <h2 id="driver-account-title" className="text-base font-semibold text-slate-900 truncate">
              기사 정보 및 계좌번호
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Ordered consistently: 이름, 차량번호, 연락처 */}
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">이름</dt>
              <dd className="font-semibold text-slate-900 text-right">{target.driverName}</dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">차량번호</dt>
              <dd className="font-mono text-slate-800 tabular-nums text-right">
                {target.vehicleNumber}
              </dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500 shrink-0">연락처</dt>
              <dd className="text-right">
                {target.phone ? (
                  <a
                    href={`tel:${target.phone.replace(/\D/g, '')}`}
                    className="font-mono text-slate-800 tabular-nums underline decoration-slate-300 underline-offset-2 hover:text-amber-800"
                  >
                    {target.phone}
                  </a>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </dd>
            </div>
          </dl>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            {hasAccount ? (
              <>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">은행명</span>
                  <span className="font-semibold text-slate-900">{bankName || '—'}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 mb-0.5">계좌번호</p>
                    <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums break-all">
                      {accountNumber || target.bankAccount}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        복사됨
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        복사
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1">은행명 · 계좌번호</p>
                <p className="text-sm text-slate-400">등록된 계좌번호가 없습니다.</p>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          {target.record && onEditRecord && (
            <button
              type="button"
              onClick={() => {
                const rec = target.record!;
                onClose();
                onEditRecord(rec);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              {hasAccount ? '정보 수정' : '계좌번호 입력'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}
