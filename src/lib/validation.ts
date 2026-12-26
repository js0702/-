import type { DispatchFormInput, SanitizedDispatchPayload } from '../types';

// Synced verbatim with firebase-blueprint.json and firestore.rules
export const FIELD_LIMITS = {
  ownerId: { min: 1, max: 128 },
  date: { exact: 10 },
  company: { min: 1, max: 80 },
  siteAddress: { min: 1, max: 160 },
  vehicleNumber: { min: 1, max: 30 },
  driverName: { min: 1, max: 40 },
  phone: { min: 1, max: 30 },
  bankAccount: { min: 0, max: 60 },
  amount: { min: 0, max: 1_000_000_000 },
  notes: { min: 0, max: 300 },
} as const;

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export type ValidationErrors = Partial<Record<keyof DispatchFormInput, string>>;

export function parseAmountValue(raw: string): number {
  const cleaned = raw.replace(/[^\d-]/g, '');
  if (!cleaned) return NaN;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : NaN;
}

export function formatAmountInput(raw: string): string {
  const digitsOnly = raw.replace(/\D/g, '');
  if (!digitsOnly) return '';
  const num = Number(digitsOnly);
  if (!Number.isFinite(num)) return '';
  const clamped = Math.min(num, FIELD_LIMITS.amount.max);
  return clamped.toLocaleString('ko-KR');
}

export function formatKRW(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('ko-KR');
}

export function formatPhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.startsWith('02')) {
    if (digits.length <= 5) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    if (digits.length <= 9) {
      return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
    }
    return `${digits.slice(0, 2)}-${digits.slice(2, 6)}-${digits.slice(6, 10)}`;
  }
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  if (digits.length <= 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
}

export function validateDispatchInput(input: DispatchFormInput): {
  valid: boolean;
  errors: ValidationErrors;
  payload: SanitizedDispatchPayload | null;
} {
  const errors: ValidationErrors = {};

  const date = input.date.trim();
  const company = input.company.trim();
  const siteAddress = input.siteAddress.trim();
  const vehicleNumber = input.vehicleNumber.trim();
  const driverName = input.driverName.trim();
  const phone = input.phone.trim();
  const bankAccount = input.bankAccount.trim();
  const notes = input.notes.trim();
  const amount = parseAmountValue(input.amount);

  if (!date || !DATE_PATTERN.test(date)) {
    errors.date = '날짜를 YYYY-MM-DD 형식으로 선택해 주세요.';
  }
  if (company.length < FIELD_LIMITS.company.min) {
    errors.company = '업체명을 입력해 주세요.';
  } else if (company.length > FIELD_LIMITS.company.max) {
    errors.company = `업체명은 ${FIELD_LIMITS.company.max}자 이내로 입력해 주세요.`;
  }

  if (siteAddress.length < FIELD_LIMITS.siteAddress.min) {
    errors.siteAddress = '주소(현장명)를 입력해 주세요.';
  } else if (siteAddress.length > FIELD_LIMITS.siteAddress.max) {
    errors.siteAddress = `주소(현장명)는 ${FIELD_LIMITS.siteAddress.max}자 이내로 입력해 주세요.`;
  }

  if (vehicleNumber.length < FIELD_LIMITS.vehicleNumber.min) {
    errors.vehicleNumber = '차량번호를 입력해 주세요.';
  } else if (vehicleNumber.length > FIELD_LIMITS.vehicleNumber.max) {
    errors.vehicleNumber = `차량번호는 ${FIELD_LIMITS.vehicleNumber.max}자 이내로 입력해 주세요.`;
  }

  if (driverName.length < FIELD_LIMITS.driverName.min) {
    errors.driverName = '기사 이름을 입력해 주세요.';
  } else if (driverName.length > FIELD_LIMITS.driverName.max) {
    errors.driverName = `이름은 ${FIELD_LIMITS.driverName.max}자 이내로 입력해 주세요.`;
  }

  if (phone.length < FIELD_LIMITS.phone.min) {
    errors.phone = '연락처를 입력해 주세요.';
  } else if (phone.length > FIELD_LIMITS.phone.max) {
    errors.phone = `연락처는 ${FIELD_LIMITS.phone.max}자 이내로 입력해 주세요.`;
  }

  if (bankAccount.length > FIELD_LIMITS.bankAccount.max) {
    errors.bankAccount = `계좌번호는 ${FIELD_LIMITS.bankAccount.max}자 이내로 입력해 주세요.`;
  }

  if (!Number.isFinite(amount) || !Number.isInteger(amount)) {
    errors.amount = '금액을 숫자로 입력해 주세요.';
  } else if (amount < FIELD_LIMITS.amount.min) {
    errors.amount = '금액은 0원 이상이어야 합니다.';
  } else if (amount > FIELD_LIMITS.amount.max) {
    errors.amount = '금액은 10억원 이하로 입력해 주세요.';
  }

  if (notes.length > FIELD_LIMITS.notes.max) {
    errors.notes = `비고는 ${FIELD_LIMITS.notes.max}자 이내로 입력해 주세요.`;
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    payload: valid
      ? {
          date,
          company: company.slice(0, FIELD_LIMITS.company.max),
          siteAddress: siteAddress.slice(0, FIELD_LIMITS.siteAddress.max),
          vehicleNumber: vehicleNumber.slice(0, FIELD_LIMITS.vehicleNumber.max),
          driverName: driverName.slice(0, FIELD_LIMITS.driverName.max),
          phone: phone.slice(0, FIELD_LIMITS.phone.max),
          bankAccount: bankAccount.slice(0, FIELD_LIMITS.bankAccount.max),
          amount,
          notes: notes.slice(0, FIELD_LIMITS.notes.max),
        }
      : null,
  };
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateString(dateStr: string, offsetDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + offsetDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function getMonthRange(offsetMonths = 0): { from: string; to: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0);
  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  return { from: fmt(start), to: fmt(end) };
}

export function getKoreanWeekday(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return ['일', '월', '화', '수', '목', '금', '토'][dt.getDay()] ?? '';
}

export function formatShortDate(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return dateStr;
  const weekday = getKoreanWeekday(dateStr);
  return `${dateStr} (${weekday})`;
}

export function formatMonthDay(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return dateStr;
  const [, month, day] = dateStr.split('-');
  const weekday = getKoreanWeekday(dateStr);
  return `${month}-${day} (${weekday})`;
}

export function splitBankAccount(raw: string): { bankName: string; accountNumber: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { bankName: '', accountNumber: '' };
  const spaceIdx = trimmed.indexOf(' ');
  if (spaceIdx === -1) {
    if (/^[\d-]+$/.test(trimmed)) {
      return { bankName: '', accountNumber: trimmed };
    }
    return { bankName: trimmed, accountNumber: '' };
  }
  const first = trimmed.slice(0, spaceIdx).trim();
  const rest = trimmed.slice(spaceIdx + 1).trim();
  if (/^[\d-]+$/.test(first)) {
    return { bankName: '', accountNumber: trimmed };
  }
  return { bankName: first, accountNumber: rest };
}

export function joinBankAccount(bankName: string, accountNumber: string): string {
  const bank = bankName.trim();
  const num = accountNumber.trim();
  if (bank && num) return `${bank} ${num}`;
  return bank || num;
}

export function parseFullDateParts(dateStr: string): { year: number; month: string; day: string } {
  if (DATE_PATTERN.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    return { year: Number(y), month: m, day: d };
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: String(now.getMonth() + 1).padStart(2, '0'),
    day: String(now.getDate()).padStart(2, '0'),
  };
}

export function isValidCalendarDate(year: number, monthNum: number, dayNum: number): boolean {
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return false;
  if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) return false;
  if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 31) return false;
  const dt = new Date(year, monthNum - 1, dayNum);
  return dt.getFullYear() === year && dt.getMonth() === monthNum - 1 && dt.getDate() === dayNum;
}

export function buildFullDateString(year: number, monthRaw: string, dayRaw: string): string | null {
  const mDigits = monthRaw.replace(/\D/g, '');
  const dDigits = dayRaw.replace(/\D/g, '');
  if (!mDigits || !dDigits) return null;
  const monthNum = Number(mDigits);
  const dayNum = Number(dDigits);
  if (!isValidCalendarDate(year, monthNum, dayNum)) return null;
  return `${year}-${String(monthNum).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
}

export interface VehicleEntryInput {
  id: string;
  vehicleNumber: string;
  driverName: string;
  phone: string;
  bankName: string;
  accountNumber: string;
}

export interface VehicleEntryError {
  vehicleNumber?: string;
  driverName?: string;
  phone?: string;
  bankAccount?: string;
}

export function validateMultiDispatchInput(params: {
  year: number;
  month: string;
  day: string;
  company: string;
  siteAddress: string;
  amount: string;
  notes: string;
  vehicles: VehicleEntryInput[];
}): {
  valid: boolean;
  commonErrors: Partial<Record<'date' | 'company' | 'siteAddress' | 'amount' | 'notes', string>>;
  vehicleErrors: Record<string, VehicleEntryError>;
  payloads: SanitizedDispatchPayload[];
} {
  const commonErrors: Partial<Record<'date' | 'company' | 'siteAddress' | 'amount' | 'notes', string>> = {};
  const vehicleErrors: Record<string, VehicleEntryError> = {};

  const fullDate = buildFullDateString(params.year, params.month, params.day);
  if (!fullDate) {
    commonErrors.date = '올바른 월(1~12)과 일(1~31)을 입력해 주세요.';
  }

  const company = params.company.trim();
  if (company.length < FIELD_LIMITS.company.min) {
    commonErrors.company = '업체명을 입력해 주세요.';
  } else if (company.length > FIELD_LIMITS.company.max) {
    commonErrors.company = `업체명은 ${FIELD_LIMITS.company.max}자 이내로 입력해 주세요.`;
  }

  const siteAddress = params.siteAddress.trim();
  if (siteAddress.length < FIELD_LIMITS.siteAddress.min) {
    commonErrors.siteAddress = '주소(현장명)를 입력해 주세요.';
  } else if (siteAddress.length > FIELD_LIMITS.siteAddress.max) {
    commonErrors.siteAddress = `주소(현장명)는 ${FIELD_LIMITS.siteAddress.max}자 이내로 입력해 주세요.`;
  }

  const amount = parseAmountValue(params.amount);
  if (!Number.isFinite(amount) || !Number.isInteger(amount)) {
    commonErrors.amount = '금액을 숫자로 입력해 주세요.';
  } else if (amount < FIELD_LIMITS.amount.min) {
    commonErrors.amount = '금액은 0원 이상이어야 합니다.';
  } else if (amount > FIELD_LIMITS.amount.max) {
    commonErrors.amount = '금액은 10억원 이하로 입력해 주세요.';
  }

  const notes = params.notes.trim();
  if (notes.length > FIELD_LIMITS.notes.max) {
    commonErrors.notes = `비고는 ${FIELD_LIMITS.notes.max}자 이내로 입력해 주세요.`;
  }

  const sanitizedVehicles: { vehicleNumber: string; driverName: string; phone: string; bankAccount: string }[] = [];

  for (const row of params.vehicles) {
    const vNum = row.vehicleNumber.trim();
    const dName = row.driverName.trim();
    const phone = row.phone.trim();
    const bankAccount = joinBankAccount(row.bankName, row.accountNumber);
    const rowErr: VehicleEntryError = {};

    if (vNum.length < FIELD_LIMITS.vehicleNumber.min) {
      rowErr.vehicleNumber = '차량번호를 입력해 주세요.';
    } else if (vNum.length > FIELD_LIMITS.vehicleNumber.max) {
      rowErr.vehicleNumber = `${FIELD_LIMITS.vehicleNumber.max}자 이내`;
    }

    if (dName.length < FIELD_LIMITS.driverName.min) {
      rowErr.driverName = '이름을 입력해 주세요.';
    } else if (dName.length > FIELD_LIMITS.driverName.max) {
      rowErr.driverName = `${FIELD_LIMITS.driverName.max}자 이내`;
    }

    if (phone.length < FIELD_LIMITS.phone.min) {
      rowErr.phone = '연락처를 입력해 주세요.';
    } else if (phone.length > FIELD_LIMITS.phone.max) {
      rowErr.phone = `${FIELD_LIMITS.phone.max}자 이내`;
    }

    if (bankAccount.length > FIELD_LIMITS.bankAccount.max) {
      rowErr.bankAccount = `${FIELD_LIMITS.bankAccount.max}자 이내`;
    }

    if (Object.keys(rowErr).length > 0) {
      vehicleErrors[row.id] = rowErr;
    } else {
      sanitizedVehicles.push({
        vehicleNumber: vNum.slice(0, FIELD_LIMITS.vehicleNumber.max),
        driverName: dName.slice(0, FIELD_LIMITS.driverName.max),
        phone: phone.slice(0, FIELD_LIMITS.phone.max),
        bankAccount: bankAccount.slice(0, FIELD_LIMITS.bankAccount.max),
      });
    }
  }

  const valid =
    Object.keys(commonErrors).length === 0 &&
    Object.keys(vehicleErrors).length === 0 &&
    sanitizedVehicles.length > 0 &&
    fullDate !== null;

  const payloads: SanitizedDispatchPayload[] = valid
    ? sanitizedVehicles.map((v) => ({
        date: fullDate,
        company: company.slice(0, FIELD_LIMITS.company.max),
        siteAddress: siteAddress.slice(0, FIELD_LIMITS.siteAddress.max),
        vehicleNumber: v.vehicleNumber,
        driverName: v.driverName,
        phone: v.phone,
        bankAccount: v.bankAccount,
        amount,
        notes: notes.slice(0, FIELD_LIMITS.notes.max),
      }))
    : [];

  return { valid, commonErrors, vehicleErrors, payloads };
}

