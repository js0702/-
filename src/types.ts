export type ViewMode = 'all' | 'by-date' | 'by-company' | 'by-vehicle';

export interface DispatchRecord {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  company: string;
  siteAddress: string;
  vehicleNumber: string;
  driverName: string;
  phone: string;
  bankAccount: string;
  amount: number; // integer KRW
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DispatchFormInput {
  date: string;
  company: string;
  siteAddress: string;
  vehicleNumber: string;
  driverName: string;
  phone: string;
  bankAccount: string;
  amount: string; // raw input string for form UX
  notes: string;
}

export interface SanitizedDispatchPayload {
  date: string;
  company: string;
  siteAddress: string;
  vehicleNumber: string;
  driverName: string;
  phone: string;
  bankAccount: string;
  amount: number;
  notes: string;
}

export interface DateGroupSummary {
  date: string;
  count: number;
  totalAmount: number;
  companies: string[];
  vehicles: string[];
  records: DispatchRecord[];
}

export interface CompanyGroupSummary {
  company: string;
  count: number;
  totalAmount: number;
  averageAmount: number;
  vehicles: string[];
  sites: string[];
  latestDate: string;
  records: DispatchRecord[];
}

export interface VehicleGroupSummary {
  key: string;
  vehicleNumber: string;
  driverName: string;
  phone: string;
  bankAccount: string;
  count: number;
  totalAmount: number;
  companies: string[];
  latestDate: string;
  records: DispatchRecord[];
}

export type SortField = 'date' | 'company' | 'siteAddress' | 'vehicleNumber' | 'driverName' | 'amount';
export type SortDirection = 'asc' | 'desc';

export type QuickPeriod = 'all' | 'today' | '7d' | 'this-month' | 'last-month' | 'custom';
