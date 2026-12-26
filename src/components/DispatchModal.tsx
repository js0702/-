import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { DispatchRecord, SanitizedDispatchPayload } from '../types';
import {
  buildFullDateString,
  FIELD_LIMITS,
  formatAmountInput,
  formatPhoneNumber,
  formatShortDate,
  getTodayDateString,
  parseFullDateParts,
  splitBankAccount,
  validateMultiDispatchInput,
  type VehicleEntryError,
  type VehicleEntryInput,
} from '../lib/validation';

const BANK_NAME_SUGGESTIONS = [
  '국민',
  '신한',
  '우리',
  '하나',
  '농협',
  '기업',
  '카카오뱅크',
  '토스뱅크',
  '케이뱅크',
  '새마을금고',
  '신협',
  '우체국',
  '수협',
  '부산',
  '대구',
  '광주',
  '전북',
  '경남',
  '제주',
];

interface DispatchModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'duplicate';
  initialRecord: DispatchRecord | null;
  allRecords: DispatchRecord[];
  onClose: () => void;
  onSubmit: (payloads: SanitizedDispatchPayload[], keepOpen: boolean) => Promise<void>;
}

interface CommonFormState {
  year: number;
  month: string;
  day: string;
  company: string;
  siteAddress: string;
  amount: string;
  notes: string;
}

type CommonErrors = Partial<Record<'date' | 'company' | 'siteAddress' | 'amount' | 'notes', string>>;

function makeEmptyVehicleRow(seed: number): VehicleEntryInput {
  return {
    id: `row_${Date.now()}_${seed}_${Math.random().toString(36).slice(2, 6)}`,
    vehicleNumber: '',
    driverName: '',
    phone: '',
    bankName: '',
    accountNumber: '',
  };
}

function buildInitialState(
  mode: 'create' | 'edit' | 'duplicate',
  record: DispatchRecord | null,
): { common: CommonFormState; vehicles: VehicleEntryInput[] } {
  const todayParts = parseFullDateParts(getTodayDateString());
  if (!record || mode === 'create') {
    return {
      common: {
        year: todayParts.year,
        month: todayParts.month,
        day: todayParts.day,
        company: '',
        siteAddress: '',
        amount: '',
        notes: '',
      },
      vehicles: [makeEmptyVehicleRow(0)],
    };
  }

  const targetParts =
    mode === 'duplicate' ? todayParts : parseFullDateParts(record.date);

  const bankParts = splitBankAccount(record.bankAccount || '');
  return {
    common: {
      year: targetParts.year,
      month: targetParts.month,
      day: targetParts.day,
      company: record.company,
      siteAddress: record.siteAddress,
      amount: formatAmountInput(String(record.amount)),
      notes: record.notes,
    },
    vehicles: [
      {
        id: 'row_initial',
        vehicleNumber: record.vehicleNumber,
        driverName: record.driverName,
        phone: record.phone,
        bankName: bankParts.bankName,
        accountNumber: bankParts.accountNumber,
      },
    ],
  };
}

export function DispatchModal({
  open,
  mode,
  initialRecord,
  allRecords,
  onClose,
  onSubmit,
}: DispatchModalProps) {
  const initial = buildInitialState(mode, initialRecord);
  const [common, setCommon] = useState<CommonFormState>(initial.common);
  const [vehicles, setVehicles] = useState<VehicleEntryInput[]>(initial.vehicles);
  const [commonErrors, setCommonErrors] = useState<CommonErrors>({});
  const [vehicleErrors, setVehicleErrors] = useState<Record<string, VehicleEntryError>>({});
  const [keepOpen, setKeepOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [autoFilledCompany, setAutoFilledCompany] = useState<string | null>(null);
  const [amountManuallyEdited, setAmountManuallyEdited] = useState(false);
  const companyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const next = buildInitialState(mode, initialRecord);
    setCommon(next.common);
    setVehicles(next.vehicles);
    setCommonErrors({});
    setVehicleErrors({});
    setSubmitError(null);
    setKeepOpen(false);
    setAutoFilledCompany(null);
    setAmountManuallyEdited(mode === 'edit');
    const timer = window.setTimeout(() => companyInputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, mode, initialRecord]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  const suggestions = useMemo(() => {
    const companies = new Set<string>();
    const sites = new Set<string>();
    const vehicleNums = new Set<string>();
    const drivers = new Set<string>();
    const companyMeta = new Map<string, { amount: number; siteAddress: string }>();
    const vehicleMeta = new Map<string, { driverName: string; phone: string; bankAccount: string; amount: number }>();
    const driverMeta = new Map<string, { vehicleNumber: string; phone: string; bankAccount: string }>();

    // allRecords is sorted newest-first, so the first hit per company is its latest amount.
    for (const r of allRecords) {
      if (r.company) {
        companies.add(r.company);
        if (!companyMeta.has(r.company)) {
          companyMeta.set(r.company, {
            amount: r.amount,
            siteAddress: r.siteAddress,
          });
        }
      }
      if (r.siteAddress) sites.add(r.siteAddress);
      if (r.vehicleNumber) {
        vehicleNums.add(r.vehicleNumber);
        const existingV = vehicleMeta.get(r.vehicleNumber);
        if (!existingV) {
          vehicleMeta.set(r.vehicleNumber, {
            driverName: r.driverName,
            phone: r.phone,
            bankAccount: r.bankAccount || '',
            amount: r.amount,
          });
        } else if (!existingV.bankAccount && r.bankAccount) {
          existingV.bankAccount = r.bankAccount;
        }
      }
      if (r.driverName) {
        drivers.add(r.driverName);
        const existingD = driverMeta.get(r.driverName);
        if (!existingD) {
          driverMeta.set(r.driverName, {
            vehicleNumber: r.vehicleNumber,
            phone: r.phone,
            bankAccount: r.bankAccount || '',
          });
        } else if (!existingD.bankAccount && r.bankAccount) {
          existingD.bankAccount = r.bankAccount;
        }
      }
    }

    return {
      companies: [...companies].sort(),
      sites: [...sites].sort(),
      vehicles: [...vehicleNums].sort(),
      drivers: [...drivers].sort(),
      companyMeta,
      vehicleMeta,
      driverMeta,
    };
  }, [allRecords]);

  if (!open) return null;

  const isMultiAllowed = mode !== 'edit';
  const title =
    mode === 'edit' ? '배차 내역 수정' : mode === 'duplicate' ? '배차 내역 복사 등록' : '새 배차 등록';

  const resolvedDatePreview = buildFullDateString(common.year, common.month, common.day);

  const clearCommonError = (key: keyof CommonErrors) => {
    if (commonErrors[key]) {
      setCommonErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const clearVehicleError = (rowId: string, field: keyof VehicleEntryError) => {
    if (vehicleErrors[rowId]?.[field]) {
      setVehicleErrors((prev) => {
        const rowErr = { ...prev[rowId] };
        delete rowErr[field];
        const next = { ...prev };
        if (Object.keys(rowErr).length === 0) {
          delete next[rowId];
        } else {
          next[rowId] = rowErr;
        }
        return next;
      });
    }
  };

  const handleSetToday = () => {
    const today = parseFullDateParts(getTodayDateString());
    setCommon((prev) => ({
      ...prev,
      year: mode === 'edit' ? prev.year : today.year,
      month: today.month,
      day: today.day,
    }));
    clearCommonError('date');
  };

  const handleMonthChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setCommon((prev) => ({ ...prev, month: digits }));
    clearCommonError('date');
  };

  const handleDayChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setCommon((prev) => ({ ...prev, day: digits }));
    clearCommonError('date');
  };

  const handleVehicleFieldChange = (
    rowId: string,
    field: 'vehicleNumber' | 'driverName' | 'phone' | 'bankName' | 'accountNumber',
    rawValue: string,
  ) => {
    setVehicles((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (field === 'vehicleNumber') {
          const matched = suggestions.vehicleMeta.get(rawValue.trim());
          if (matched && !common.amount) {
            setCommon((c) => (c.amount ? c : { ...c, amount: formatAmountInput(String(matched.amount)) }));
          }
          const matchedBank = matched?.bankAccount ? splitBankAccount(matched.bankAccount) : null;
          return {
            ...row,
            vehicleNumber: rawValue,
            driverName: !row.driverName && matched ? matched.driverName : row.driverName,
            phone: !row.phone && matched ? matched.phone : row.phone,
            bankName: !row.bankName && matchedBank ? matchedBank.bankName : row.bankName,
            accountNumber: !row.accountNumber && matchedBank ? matchedBank.accountNumber : row.accountNumber,
          };
        }
        if (field === 'driverName') {
          const matched = suggestions.driverMeta.get(rawValue.trim());
          const matchedBank = matched?.bankAccount ? splitBankAccount(matched.bankAccount) : null;
          return {
            ...row,
            driverName: rawValue,
            vehicleNumber: !row.vehicleNumber && matched ? matched.vehicleNumber : row.vehicleNumber,
            phone: !row.phone && matched ? matched.phone : row.phone,
            bankName: !row.bankName && matchedBank ? matchedBank.bankName : row.bankName,
            accountNumber: !row.accountNumber && matchedBank ? matchedBank.accountNumber : row.accountNumber,
          };
        }
        if (field === 'bankName') {
          return { ...row, bankName: rawValue };
        }
        if (field === 'accountNumber') {
          return { ...row, accountNumber: rawValue };
        }
        return {
          ...row,
          phone: formatPhoneNumber(rawValue),
        };
      }),
    );
    clearVehicleError(rowId, field === 'bankName' || field === 'accountNumber' ? 'bankAccount' : field);
  };

  const handleCompanyChange = (value: string) => {
    const trimmed = value.trim();
    const matched = suggestions.companyMeta.get(trimmed);
    if (matched && (!amountManuallyEdited || !common.amount)) {
      setCommon((prev) => ({
        ...prev,
        company: value,
        amount: formatAmountInput(String(matched.amount)),
      }));
      setAutoFilledCompany(trimmed);
      clearCommonError('amount');
    } else {
      setCommon((prev) => ({ ...prev, company: value }));
      if (!matched && autoFilledCompany) {
        setAutoFilledCompany(null);
      }
    }
    clearCommonError('company');
  };

  const handleAddVehicleRow = () => {
    setVehicles((prev) => [...prev, makeEmptyVehicleRow(prev.length)]);
  };

  const handleRemoveVehicleRow = (rowId: string) => {
    if (vehicles.length <= 1) return;
    setVehicles((prev) => prev.filter((row) => row.id !== rowId));
    setVehicleErrors((prev) => {
      if (!prev[rowId]) return prev;
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const result = validateMultiDispatchInput({
      year: common.year,
      month: common.month,
      day: common.day,
      company: common.company,
      siteAddress: common.siteAddress,
      amount: common.amount,
      notes: common.notes,
      vehicles,
    });

    if (!result.valid || result.payloads.length === 0) {
      setCommonErrors(result.commonErrors);
      setVehicleErrors(result.vehicleErrors);
      return;
    }

    setSaving(true);
    setSubmitError(null);
    try {
      const shouldKeepOpen = mode !== 'edit' && keepOpen;
      await onSubmit(result.payloads, shouldKeepOpen);
      if (shouldKeepOpen) {
        setVehicles([makeEmptyVehicleRow(0)]);
        setCommon((prev) => ({ ...prev, notes: '' }));
        setCommonErrors({});
        setVehicleErrors({});
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.';
      setSubmitError(
        msg.toLowerCase().includes('quota')
          ? '일일 저장 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.'
          : '저장에 실패했습니다. 입력 내용을 확인 후 다시 시도해 주세요.',
      );
    } finally {
      setSaving(false);
    }
  };

  const inputBase =
    'w-full min-h-[42px] px-3 py-2 text-sm text-slate-900 bg-white border rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900';

  const submitLabel = saving
    ? '저장 중...'
    : mode === 'edit'
      ? '수정 저장'
      : vehicles.length > 1
        ? `배차 ${vehicles.length}건 저장`
        : '배차 저장';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispatch-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 shrink-0">
          <h2 id="dispatch-modal-title" className="text-base font-semibold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="닫기"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col flex-1 min-h-0">
          <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1">
            {/* Date (Month/Day only input, year stored automatically) & Company */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-slate-700">
                    날짜 (월/일) <span className="text-red-600">*</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSetToday}
                    className="text-xs font-medium text-amber-800 hover:text-amber-900 underline underline-offset-2"
                  >
                    오늘
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      id="field-month"
                      type="text"
                      inputMode="numeric"
                      aria-label="월"
                      maxLength={2}
                      placeholder="12"
                      value={common.month}
                      onChange={(e) => handleMonthChange(e.target.value)}
                      onBlur={() => {
                        if (common.month.length === 1 && Number(common.month) >= 1) {
                          setCommon((prev) => ({ ...prev, month: prev.month.padStart(2, '0') }));
                        }
                      }}
                      className={`${inputBase} pr-7 text-center font-mono tabular-nums ${
                        commonErrors.date ? 'border-red-500' : 'border-slate-300'
                      }`}
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 pointer-events-none">
                      월
                    </span>
                  </div>
                  <span className="text-slate-400 font-mono text-sm shrink-0">-</span>
                  <div className="relative flex-1">
                    <input
                      id="field-day"
                      type="text"
                      inputMode="numeric"
                      aria-label="일"
                      maxLength={2}
                      placeholder="24"
                      value={common.day}
                      onChange={(e) => handleDayChange(e.target.value)}
                      onBlur={() => {
                        if (common.day.length === 1 && Number(common.day) >= 1) {
                          setCommon((prev) => ({ ...prev, day: prev.day.padStart(2, '0') }));
                        }
                      }}
                      className={`${inputBase} pr-7 text-center font-mono tabular-nums ${
                        commonErrors.date ? 'border-red-500' : 'border-slate-300'
                      }`}
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 pointer-events-none">
                      일
                    </span>
                  </div>
                </div>
                {commonErrors.date ? (
                  <p className="mt-1 text-xs text-red-600">{commonErrors.date}</p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {resolvedDatePreview
                      ? `기록 날짜: ${formatShortDate(resolvedDatePreview)}`
                      : `${common.year}년 기준으로 저장됩니다.`}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="field-company" className="block text-xs font-medium text-slate-700 mb-1.5">
                  업체명 <span className="text-red-600">*</span>
                </label>
                <input
                  ref={companyInputRef}
                  id="field-company"
                  type="text"
                  list="company-suggestions"
                  maxLength={FIELD_LIMITS.company.max}
                  placeholder="예: 한일건설"
                  value={common.company}
                  onChange={(e) => handleCompanyChange(e.target.value)}
                  className={`${inputBase} ${commonErrors.company ? 'border-red-500' : 'border-slate-300'}`}
                />
                <datalist id="company-suggestions">
                  {suggestions.companies.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
                {commonErrors.company && <p className="mt-1 text-xs text-red-600">{commonErrors.company}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="field-site" className="block text-xs font-medium text-slate-700 mb-1.5">
                주소(현장명) <span className="text-red-600">*</span>
              </label>
              <input
                id="field-site"
                type="text"
                list="site-suggestions"
                maxLength={FIELD_LIMITS.siteAddress.max}
                placeholder="예: 경기 평택시 고덕동 142-3 기반토사 반출"
                value={common.siteAddress}
                onChange={(e) => {
                  setCommon((prev) => ({ ...prev, siteAddress: e.target.value }));
                  clearCommonError('siteAddress');
                }}
                className={`${inputBase} ${commonErrors.siteAddress ? 'border-red-500' : 'border-slate-300'}`}
              />
              <datalist id="site-suggestions">
                {suggestions.sites.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              {commonErrors.siteAddress && <p className="mt-1 text-xs text-red-600">{commonErrors.siteAddress}</p>}
            </div>

            {/* Vehicles Section: Unlimited rows of (이름, 차량번호, 연락처) */}
            <div className="space-y-2.5 pt-1 border-t border-slate-100">
              <div className="flex items-center justify-between pt-2">
                <div className="text-xs font-semibold text-slate-800">
                  차량·기사 정보 <span className="text-red-600">*</span>
                  {isMultiAllowed && (
                    <span className="ml-2 font-normal text-slate-500 tabular-nums">
                      총 {vehicles.length}대
                    </span>
                  )}
                </div>
                {isMultiAllowed && (
                  <button
                    type="button"
                    onClick={handleAddVehicleRow}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    차량 추가
                  </button>
                )}
              </div>

              <datalist id="vehicle-suggestions">
                {suggestions.vehicles.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              <datalist id="driver-suggestions">
                {suggestions.drivers.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
              <datalist id="bank-name-suggestions">
                {BANK_NAME_SUGGESTIONS.map((bank) => (
                  <option key={bank} value={bank} />
                ))}
              </datalist>

              <div className="space-y-2.5">
                {vehicles.map((row, index) => {
                  const rowErr = vehicleErrors[row.id];
                  return (
                    <div
                      key={row.id}
                      className="flex items-start gap-2"
                    >
                      {isMultiAllowed && (
                        <span className="w-5 pt-2.5 text-center text-xs font-mono text-slate-400 tabular-nums shrink-0">
                          {index + 1}
                        </span>
                      )}

                      <div className="flex-1 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            {index === 0 && (
                              <label htmlFor={`driver-${row.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                                이름
                              </label>
                            )}
                            <input
                              id={`driver-${row.id}`}
                              type="text"
                              list="driver-suggestions"
                              maxLength={FIELD_LIMITS.driverName.max}
                              placeholder="김철수"
                              value={row.driverName}
                              onChange={(e) => handleVehicleFieldChange(row.id, 'driverName', e.target.value)}
                              className={`${inputBase} ${
                                rowErr?.driverName ? 'border-red-500' : 'border-slate-300'
                              }`}
                            />
                            {rowErr?.driverName && (
                              <p className="mt-1 text-xs text-red-600">{rowErr.driverName}</p>
                            )}
                          </div>

                          <div>
                            {index === 0 && (
                              <label htmlFor={`vehicle-${row.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                                차량번호
                              </label>
                            )}
                            <input
                              id={`vehicle-${row.id}`}
                              type="text"
                              list="vehicle-suggestions"
                              maxLength={FIELD_LIMITS.vehicleNumber.max}
                              placeholder="경기 06자 4821"
                              value={row.vehicleNumber}
                              onChange={(e) => handleVehicleFieldChange(row.id, 'vehicleNumber', e.target.value)}
                              className={`${inputBase} font-mono tabular-nums ${
                                rowErr?.vehicleNumber ? 'border-red-500' : 'border-slate-300'
                              }`}
                            />
                            {rowErr?.vehicleNumber && (
                              <p className="mt-1 text-xs text-red-600">{rowErr.vehicleNumber}</p>
                            )}
                          </div>

                          <div>
                            {index === 0 && (
                              <label htmlFor={`phone-${row.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                                연락처
                              </label>
                            )}
                            <input
                              id={`phone-${row.id}`}
                              type="tel"
                              maxLength={FIELD_LIMITS.phone.max}
                              placeholder="010-0000-0000"
                              value={row.phone}
                              onChange={(e) => handleVehicleFieldChange(row.id, 'phone', e.target.value)}
                              className={`${inputBase} font-mono tabular-nums ${
                                rowErr?.phone ? 'border-red-500' : 'border-slate-300'
                              }`}
                            />
                            {rowErr?.phone && (
                              <p className="mt-1 text-xs text-red-600">{rowErr.phone}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-4">
                            <label htmlFor={`bank-name-${row.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                              은행명 <span className="font-normal text-slate-400">(선택)</span>
                            </label>
                            <input
                              id={`bank-name-${row.id}`}
                              type="text"
                              list="bank-name-suggestions"
                              maxLength={20}
                              placeholder="예: 국민"
                              value={row.bankName}
                              onChange={(e) => handleVehicleFieldChange(row.id, 'bankName', e.target.value)}
                              className={`${inputBase} ${
                                rowErr?.bankAccount ? 'border-red-500' : 'border-slate-300'
                              }`}
                            />
                          </div>

                          <div className="sm:col-span-8">
                            <label htmlFor={`account-num-${row.id}`} className="block text-[11px] font-medium text-slate-500 mb-1">
                              계좌번호 <span className="font-normal text-slate-400">(선택)</span>
                            </label>
                            <input
                              id={`account-num-${row.id}`}
                              type="text"
                              maxLength={39}
                              placeholder="예: 123401-04-567890"
                              value={row.accountNumber}
                              onChange={(e) => handleVehicleFieldChange(row.id, 'accountNumber', e.target.value)}
                              className={`${inputBase} font-mono tabular-nums ${
                                rowErr?.bankAccount ? 'border-red-500' : 'border-slate-300'
                              }`}
                            />
                          </div>
                        </div>
                        {rowErr?.bankAccount && (
                          <p className="text-xs text-red-600">{rowErr.bankAccount}</p>
                        )}
                      </div>

                      {isMultiAllowed && vehicles.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveVehicleRow(row.id)}
                          aria-label={`${index + 1}번 차량 삭제`}
                          title="행 삭제"
                          className={`w-9 h-[42px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 ${
                            index === 0 ? 'mt-[22px]' : ''
                          }`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-slate-500">
                기존 기사 이름이나 차량번호를 선택하면 연락처와 계좌번호가 자동으로 채워지며, 필요한 만큼 차량을 계속 추가할 수 있습니다.
              </p>
            </div>

            {/* Amount & Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 border-t border-slate-100">
              <div className="pt-2">
                <label htmlFor="field-amount" className="block text-xs font-medium text-slate-700 mb-1.5">
                  금액 (1대당, 원) <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="field-amount"
                    type="text"
                    inputMode="numeric"
                    placeholder="550,000"
                    value={common.amount}
                    onChange={(e) => {
                      const nextAmount = formatAmountInput(e.target.value);
                      setCommon((prev) => ({ ...prev, amount: nextAmount }));
                      setAmountManuallyEdited(Boolean(nextAmount));
                      setAutoFilledCompany(null);
                      clearCommonError('amount');
                    }}
                    className={`${inputBase} pr-9 text-right font-mono tabular-nums ${
                      commonErrors.amount ? 'border-red-500' : 'border-slate-300'
                    }`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500 pointer-events-none">
                    원
                  </span>
                </div>
                {commonErrors.amount ? (
                  <p className="mt-1 text-xs text-red-600">{commonErrors.amount}</p>
                ) : autoFilledCompany ? (
                  <p className="mt-1 text-xs text-amber-800">
                    {autoFilledCompany} 최근 배차 금액이 자동으로 입력되었습니다.
                  </p>
                ) : null}
              </div>

              <div className="pt-2">
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="field-notes" className="text-xs font-medium text-slate-700">
                    비고
                  </label>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {common.notes.length}/{FIELD_LIMITS.notes.max}
                  </span>
                </div>
                <input
                  id="field-notes"
                  type="text"
                  maxLength={FIELD_LIMITS.notes.max}
                  placeholder="톤수, 회전 수, 메모 등"
                  value={common.notes}
                  onChange={(e) => {
                    setCommon((prev) => ({ ...prev, notes: e.target.value }));
                    clearCommonError('notes');
                  }}
                  className={`${inputBase} ${commonErrors.notes ? 'border-red-500' : 'border-slate-300'}`}
                />
                {commonErrors.notes && <p className="mt-1 text-xs text-red-600">{commonErrors.notes}</p>}
              </div>
            </div>

            {submitError && (
              <p className="text-sm text-red-700" role="alert">
                {submitError}
              </p>
            )}
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            {isMultiAllowed ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepOpen}
                  onChange={(e) => setKeepOpen(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                저장 후 계속 등록 (날짜·업체·현장 유지)
              </label>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                {submitLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
