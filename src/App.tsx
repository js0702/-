import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Building2,
  CalendarDays,
  Cloud,
  CloudOff,
  Download,
  List,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { DispatchModal } from './components/DispatchModal';
import { DispatchTable } from './components/DispatchTable';
import { DriverAccountModal, type DriverAccountTarget } from './components/DriverAccountModal';
import { DriveSyncModal } from './components/DriveSyncModal';
import { ByCompanyView, ByDateView, ByVehicleView } from './components/GroupedViews';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShareLinkButton } from './components/ShareLinkButton';
import {
  createDispatchesBatch,
  deleteDispatch,
  fetchUserDispatches,
  MAX_QUERY_LIMIT,
  seedSampleDispatches,
  sortDispatchesDefault,
  updateDispatch,
} from './lib/dispatchesService';
import { exportDispatchesToExcel } from './lib/excelExport';
import {
  auth,
  clearDriveAccessToken,
  getDriveAccessToken,
  signInWithGoogleDrive,
  signOutAccount,
} from './lib/firebase';
import {
  DriveAuthExpiredError,
  findDispatchDriveFile,
  readDispatchDriveFile,
  readOfflineRecordsCache,
  saveRecordsToDrive,
  writeOfflineRecordsCache,
} from './lib/googleDrive';
import {
  formatKRW,
  formatNumber,
  getMonthRange,
  getTodayDateString,
  shiftDateString,
} from './lib/validation';
import type {
  CompanyGroupSummary,
  DateGroupSummary,
  DispatchRecord,
  QuickPeriod,
  SanitizedDispatchPayload,
  SortDirection,
  SortField,
  VehicleGroupSummary,
  ViewMode,
} from './types';

interface NavItem {
  id: ViewMode;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof List;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'all', label: '배차 대장', shortLabel: '배차', description: '전체 배차 내역 조회 및 관리', icon: List },
  { id: 'by-date', label: '날짜별 조회', shortLabel: '날짜별', description: '일자별 배차 건수 및 금액 집계', icon: CalendarDays },
  { id: 'by-company', label: '업체별 조회', shortLabel: '업체별', description: '거래 업체별 정산 현황 및 상세', icon: Building2 },
  { id: 'by-vehicle', label: '차량·기사별', shortLabel: '차량별', description: '차량 및 운전기사별 운행 내역', icon: Truck },
];

const PERIOD_OPTIONS: { id: QuickPeriod; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'today', label: '오늘' },
  { id: '7d', label: '최근 7일' },
  { id: 'this-month', label: '이번 달' },
  { id: 'last-month', label: '지난 달' },
];

function buildDateGroups(records: DispatchRecord[]): DateGroupSummary[] {
  const map = new Map<string, DispatchRecord[]>();
  for (const r of records) {
    const arr = map.get(r.date) ?? [];
    arr.push(r);
    map.set(r.date, arr);
  }
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => {
      const companies = [...new Set(list.map((r) => r.company))].sort();
      const vehicles = [...new Set(list.map((r) => r.vehicleNumber))].sort();
      const totalAmount = list.reduce((sum, r) => sum + r.amount, 0);
      return {
        date,
        count: list.length,
        totalAmount,
        companies,
        vehicles,
        records: list,
      };
    });
}

function buildCompanyGroups(records: DispatchRecord[]): CompanyGroupSummary[] {
  const map = new Map<string, DispatchRecord[]>();
  for (const r of records) {
    const arr = map.get(r.company) ?? [];
    arr.push(r);
    map.set(r.company, arr);
  }
  return [...map.entries()]
    .map(([company, list]) => {
      const totalAmount = list.reduce((sum, r) => sum + r.amount, 0);
      const vehicles = [...new Set(list.map((r) => r.vehicleNumber))].sort();
      const sites = [...new Set(list.map((r) => r.siteAddress))];
      const latestDate = list.reduce((max, r) => (r.date > max ? r.date : max), '');
      return {
        company,
        count: list.length,
        totalAmount,
        averageAmount: list.length > 0 ? Math.round(totalAmount / list.length) : 0,
        vehicles,
        sites,
        latestDate,
        records: sortDispatchesDefault(list),
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);
}

function buildVehicleGroups(records: DispatchRecord[]): VehicleGroupSummary[] {
  const map = new Map<string, DispatchRecord[]>();
  for (const r of records) {
    const key = `${r.vehicleNumber}__${r.driverName}`;
    const arr = map.get(key) ?? [];
    arr.push(r);
    map.set(key, arr);
  }
  return [...map.entries()]
    .map(([key, list]) => {
      const sorted = sortDispatchesDefault(list);
      const latest = sorted[0];
      const latestWithAccount = sorted.find((item) => item.bankAccount.trim().length > 0);
      const totalAmount = list.reduce((sum, r) => sum + r.amount, 0);
      const companies = [...new Set(list.map((r) => r.company))].sort();
      return {
        key,
        vehicleNumber: latest.vehicleNumber,
        driverName: latest.driverName,
        phone: latest.phone,
        bankAccount: latestWithAccount?.bankAccount ?? '',
        count: list.length,
        totalAmount,
        companies,
        latestDate: latest.date,
        records: sorted,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [records, setRecords] = useState<DispatchRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reachedLimit, setReachedLimit] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filters
  const [quickPeriod, setQuickPeriod] = useState<QuickPeriod>('all');
  const [selectedYear, setSelectedYear] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedCompany, setSelectedCompany] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | 'duplicate'>('create');
  const [activeRecord, setActiveRecord] = useState<DispatchRecord | null>(null);
  const [accountTarget, setAccountTarget] = useState<DriverAccountTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DispatchRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Google Drive sync state
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveSyncing, setDriveSyncing] = useState(false);
  const [driveLastSyncedAt, setDriveLastSyncedAt] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const driveFileIdRef = useRef<string | null>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleDriveExpired = useCallback(() => {
    clearDriveAccessToken();
    setDriveConnected(false);
    setDriveError('Google Drive 연결이 만료되었습니다. 다시 연결해 주세요.');
  }, []);

  const syncListToDrive = useCallback(
    async (nextRecords: DispatchRecord[], silent = false) => {
      const token = getDriveAccessToken();
      if (!token) return;
      setDriveSyncing(true);
      setDriveError(null);
      try {
        const meta = await saveRecordsToDrive(token, nextRecords, driveFileIdRef.current);
        driveFileIdRef.current = meta.id;
        setDriveLastSyncedAt(meta.modifiedTime || new Date().toISOString());
        setDriveConnected(true);
        if (!silent) showToast('Google Drive에 저장했습니다.');
      } catch (err) {
        if (err instanceof DriveAuthExpiredError) {
          handleDriveExpired();
          if (!silent) showToast('Google Drive 연결이 만료되어 다시 연결이 필요합니다.');
        } else {
          setDriveError('Google Drive 저장 중 오류가 발생했습니다.');
        }
      } finally {
        setDriveSyncing(false);
      }
    },
    [handleDriveExpired, showToast],
  );

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      setDriveConnected(Boolean(currentUser && getDriveAccessToken()));
      if (!currentUser) {
        clearDriveAccessToken();
        driveFileIdRef.current = null;
        setRecords([]);
        setLoadError(null);
        setReachedLimit(false);
        setDriveLastSyncedAt(null);
        setDriveError(null);
      }
    });
    return unsubscribe;
  }, []);

  const loadDispatches = useCallback(
    async (uid: string) => {
      setLoadingData(true);
      setLoadError(null);

      // Show cached offline records immediately on mobile while syncing
      const cached = readOfflineRecordsCache(uid);
      if (cached.length > 0) {
        setRecords((prev) => (prev.length === 0 ? cached : prev));
      }

      const token = getDriveAccessToken();
      if (token) {
        try {
          setDriveSyncing(true);
          const meta = await findDispatchDriveFile(token);
          if (meta) {
            driveFileIdRef.current = meta.id;
            const remote = await readDispatchDriveFile(token, meta.id);
            setRecords(remote.records);
            writeOfflineRecordsCache(uid, remote.records);
            setDriveLastSyncedAt(meta.modifiedTime || remote.updatedAt || new Date().toISOString());
            setDriveConnected(true);
            setDriveError(null);
            setLoadingData(false);
            setDriveSyncing(false);
            return;
          }
          // Drive file doesn't exist yet: check Firestore for existing records to migrate into Drive
          const existing = await fetchUserDispatches(uid);
          setRecords(existing.records);
          setReachedLimit(existing.reachedLimit);
          writeOfflineRecordsCache(uid, existing.records);
          if (existing.records.length > 0) {
            const createdMeta = await saveRecordsToDrive(token, existing.records, null);
            driveFileIdRef.current = createdMeta.id;
            setDriveLastSyncedAt(createdMeta.modifiedTime || new Date().toISOString());
          }
          setDriveConnected(true);
          setDriveError(null);
          setLoadingData(false);
          setDriveSyncing(false);
          return;
        } catch (err) {
          setDriveSyncing(false);
          if (err instanceof DriveAuthExpiredError) {
            handleDriveExpired();
          } else {
            setDriveError('Google Drive 동기화에 실패해 저장된 내역을 불러옵니다.');
          }
        }
      }

      // Fallback: Firestore persistence (or offline cache if network is unavailable)
      try {
        const result = await fetchUserDispatches(uid);
        setRecords(result.records);
        setReachedLimit(result.reachedLimit);
        writeOfflineRecordsCache(uid, result.records);
      } catch (err) {
        if (cached.length === 0) {
          const message = err instanceof Error ? err.message : '데이터를 불러오지 못했습니다.';
          if (message.toLowerCase().includes('quota exceeded')) {
            setLoadError('오늘의 무료 데이터베이스 읽기 한도를 초과했습니다. Google Drive를 연결해 사용해 주세요.');
          } else {
            setLoadError('배차 내역을 불러오는 중 오류가 발생했습니다. 네트워크 상태를 확인해 주세요.');
          }
        }
      } finally {
        setLoadingData(false);
      }
    },
    [handleDriveExpired],
  );

  const currentUid = user?.uid;
  useEffect(() => {
    if (!authReady || !currentUid) return;
    void loadDispatches(currentUid);
  }, [authReady, currentUid, loadDispatches]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const { accessToken } = await signInWithGoogleDrive();
      setDriveConnected(Boolean(accessToken));
      if (!accessToken) {
        setDriveError('Google Drive 권한이 확인되지 않았습니다. 다시 연결해 주세요.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError(null);
      } else if (msg.includes('popup-blocked')) {
        setAuthError('브라우저에서 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.');
      } else {
        setAuthError('Google 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleReconnectDrive = async () => {
    setDriveSyncing(true);
    setDriveError(null);
    try {
      const { user: signedInUser, accessToken } = await signInWithGoogleDrive();
      if (!accessToken) {
        setDriveConnected(false);
        setDriveError('Google Drive 권한을 허용해 주세요.');
        return;
      }
      setDriveConnected(true);
      await loadDispatches(signedInUser.uid);
      showToast('Google Drive를 다시 연결했습니다.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setDriveError('Google Drive 연결에 실패했습니다. 팝업 허용 후 다시 시도해 주세요.');
      }
    } finally {
      setDriveSyncing(false);
    }
  };

  const handleManualDriveUpload = async () => {
    await syncListToDrive(records, false);
  };

  const handleManualDriveDownload = async () => {
    if (!user) return;
    const token = getDriveAccessToken();
    if (!token) {
      handleDriveExpired();
      return;
    }
    setDriveSyncing(true);
    setDriveError(null);
    try {
      const meta = await findDispatchDriveFile(token);
      if (!meta) {
        showToast('Google Drive에 저장된 파일이 아직 없습니다.');
        return;
      }
      driveFileIdRef.current = meta.id;
      const remote = await readDispatchDriveFile(token, meta.id);
      setRecords(remote.records);
      writeOfflineRecordsCache(user.uid, remote.records);
      setDriveLastSyncedAt(meta.modifiedTime || remote.updatedAt || new Date().toISOString());
      showToast(`Google Drive에서 ${remote.records.length}건을 불러왔습니다.`);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        handleDriveExpired();
      } else {
        setDriveError('Google Drive 파일을 불러오지 못했습니다.');
      }
    } finally {
      setDriveSyncing(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
  };

  const handleQuickPeriodChange = (period: QuickPeriod) => {
    setQuickPeriod(period);
    setSelectedYear('');
    const today = getTodayDateString();
    if (period === 'all') {
      setDateFrom('');
      setDateTo('');
    } else if (period === 'today') {
      setDateFrom(today);
      setDateTo(today);
    } else if (period === '7d') {
      setDateFrom(shiftDateString(today, -6));
      setDateTo(today);
    } else if (period === 'this-month') {
      const range = getMonthRange(0);
      setDateFrom(range.from);
      setDateTo(range.to);
    } else if (period === 'last-month') {
      const range = getMonthRange(-1);
      setDateFrom(range.from);
      setDateTo(range.to);
    }
  };

  const handleYearChange = (year: string) => {
    setSelectedYear(year);
    if (year) {
      setQuickPeriod('custom');
      setDateFrom('');
      setDateTo('');
    } else if (!dateFrom && !dateTo) {
      setQuickPeriod('all');
    }
  };

  const handleClearFilters = () => {
    setQuickPeriod('all');
    setSelectedYear('');
    setDateFrom('');
    setDateTo('');
    setSelectedCompany('');
    setSearchQuery('');
  };

  const availableYears = useMemo(() => {
    const years = new Set<string>();
    years.add(String(new Date().getFullYear()));
    for (const r of records) {
      if (r.date.length >= 4) years.add(r.date.slice(0, 4));
    }
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [records]);

  const allCompanies = useMemo(
    () => [...new Set(records.map((r) => r.company))].sort((a, b) => a.localeCompare(b, 'ko')),
    [records],
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = records.filter((r) => {
      if (selectedYear && !r.date.startsWith(`${selectedYear}-`)) return false;
      if (dateFrom && r.date < dateFrom) return false;
      if (dateTo && r.date > dateTo) return false;
      if (selectedCompany && r.company !== selectedCompany) return false;
      if (q) {
        const haystack = [
          r.date,
          r.company,
          r.siteAddress,
          r.vehicleNumber,
          r.driverName,
          r.phone,
          r.bankAccount,
          r.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const dir = sortDirection === 'asc' ? 1 : -1;
      if (sortField === 'amount') {
        return (a.amount - b.amount) * dir;
      }
      const av = a[sortField];
      const bv = b[sortField];
      const cmp = av.localeCompare(bv, 'ko');
      if (cmp !== 0) return cmp * dir;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [records, dateFrom, dateTo, selectedCompany, searchQuery, sortField, sortDirection]);

  const dateGroups = useMemo(() => buildDateGroups(filteredRecords), [filteredRecords]);
  const companyGroups = useMemo(() => buildCompanyGroups(filteredRecords), [filteredRecords]);
  const vehicleGroups = useMemo(() => buildVehicleGroups(filteredRecords), [filteredRecords]);

  const kpis = useMemo(() => {
    const totalAmount = filteredRecords.reduce((sum, r) => sum + r.amount, 0);
    const companyCount = new Set(filteredRecords.map((r) => r.company)).size;
    const vehicleCount = new Set(filteredRecords.map((r) => r.vehicleNumber)).size;
    return {
      count: filteredRecords.length,
      totalAmount,
      companyCount,
      vehicleCount,
    };
  }, [filteredRecords]);

  const hasActiveFilters = Boolean(selectedYear || dateFrom || dateTo || selectedCompany || searchQuery.trim());

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'date' || field === 'amount' ? 'desc' : 'asc');
    }
  };

  const openCreateModal = () => {
    setModalMode('create');
    setActiveRecord(null);
    setModalOpen(true);
  };

  const openEditModal = (record: DispatchRecord) => {
    setModalMode('edit');
    setActiveRecord(record);
    setModalOpen(true);
  };

  const openDuplicateModal = (record: DispatchRecord) => {
    setModalMode('duplicate');
    setActiveRecord(record);
    setModalOpen(true);
  };

  const handleSaveDispatch = async (payloads: SanitizedDispatchPayload[], keepOpen: boolean) => {
    if (!user || payloads.length === 0) return;
    if (modalMode === 'edit' && activeRecord) {
      const updated = await updateDispatch(activeRecord, payloads[0]);
      const nextList = sortDispatchesDefault(
        records.map((item) => (item.id === updated.id ? updated : item)),
      );
      setRecords(nextList);
      writeOfflineRecordsCache(user.uid, nextList);
      void syncListToDrive(nextList, true);
      setModalOpen(false);
      setActiveRecord(null);
      showToast('배차 내역을 수정했습니다.');
    } else {
      const createdList = await createDispatchesBatch(user.uid, payloads);
      const nextList = sortDispatchesDefault([...createdList, ...records]);
      setRecords(nextList);
      writeOfflineRecordsCache(user.uid, nextList);
      void syncListToDrive(nextList, true);
      if (!keepOpen) {
        setModalOpen(false);
        setActiveRecord(null);
      }
      const countText = createdList.length > 1 ? ` ${createdList.length}건` : '';
      showToast(
        modalMode === 'duplicate'
          ? `복사한 배차 내역${countText}을 등록했습니다.`
          : `새 배차 내역${countText}을 등록했습니다.`,
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !user) return;
    setDeleting(true);
    try {
      await deleteDispatch(deleteTarget.id);
      const nextList = records.filter((item) => item.id !== deleteTarget.id);
      setRecords(nextList);
      writeOfflineRecordsCache(user.uid, nextList);
      void syncListToDrive(nextList, true);
      setDeleteTarget(null);
      showToast('배차 내역을 삭제했습니다.');
    } catch {
      showToast('삭제에 실패했습니다. 다시 시도해 주세요.');
    } finally {
      setDeleting(false);
    }
  };

  const handleSeedSamples = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      const created = await seedSampleDispatches(user.uid);
      const nextList = sortDispatchesDefault([...created, ...records]);
      setRecords(nextList);
      writeOfflineRecordsCache(user.uid, nextList);
      void syncListToDrive(nextList, true);
      showToast('샘플 배차 내역 6건을 추가했습니다.');
    } catch {
      showToast('샘플 데이터 추가에 실패했습니다.');
    } finally {
      setSeeding(false);
    }
  };

  const handleExportCurrent = () => {
    if (filteredRecords.length === 0) {
      showToast('내보낼 배차 내역이 없습니다.');
      return;
    }
    const labelParts: string[] = [];
    if (selectedYear) labelParts.push(`${selectedYear}년`);
    if (selectedCompany) labelParts.push(selectedCompany);
    if (dateFrom && dateTo) labelParts.push(`${dateFrom}_${dateTo}`);
    else if (dateFrom) labelParts.push(`${dateFrom}이후`);
    else if (dateTo) labelParts.push(`${dateTo}이전`);

    const filename = exportDispatchesToExcel({
      records: filteredRecords,
      viewMode,
      dateGroups,
      companyGroups,
      vehicleGroups,
      label: labelParts.length > 0 ? labelParts.join('_') : undefined,
    });
    showToast(`${filename} 파일을 다운로드했습니다.`);
  };

  const handleExportSubset = (subset: DispatchRecord[], label: string) => {
    if (subset.length === 0) return;
    const filename = exportDispatchesToExcel({
      records: subset,
      viewMode: 'all',
      dateGroups: buildDateGroups(subset),
      companyGroups: buildCompanyGroups(subset),
      vehicleGroups: buildVehicleGroups(subset),
      label,
    });
    showToast(`${filename} 파일을 다운로드했습니다.`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f4f6f8] flex items-center justify-center">
        <div className="text-sm text-slate-500">불러오는 중...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} signingIn={signingIn} error={authError} />;
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === viewMode) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="h-full flex flex-col bg-white border-r border-slate-200">
      <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200 shrink-0">
        <Truck className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
        <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          덤프배차노트
        </span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="조회 메뉴">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setViewMode(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full min-h-[42px] flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setDriveModalOpen(true);
          }}
          className={`w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
            driveConnected
              ? 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
              : 'text-amber-900 bg-amber-50 border-amber-200 hover:bg-amber-100'
          }`}
        >
          {driveConnected ? (
            <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <CloudOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{driveConnected ? 'Google Drive 동기화' : 'Drive 연결 필요'}</span>
        </button>

        <PWAInstallButton />
        <ShareLinkButton onToast={showToast} />

        <div className="min-w-0 pt-1">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {user.displayName || '사용자'}
          </p>
          <p className="text-xs text-slate-500 truncate">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          로그아웃
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="메뉴"
        >
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[260px] max-w-[82vw] h-full">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Compact Top Header */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white border-b border-slate-200 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="메뉴 열기"
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate whitespace-nowrap">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ShareLinkButton compact onToast={showToast} />
            <button
              type="button"
              onClick={() => setDriveModalOpen(true)}
              title={driveConnected ? 'Google Drive 동기화' : 'Google Drive 연결 필요'}
              aria-label="Google Drive 동기화"
              className={`min-h-[38px] lg:min-h-[40px] w-9 lg:w-auto lg:px-3 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                driveConnected
                  ? 'text-slate-700 bg-white border-slate-300 hover:bg-slate-50'
                  : 'text-amber-900 bg-amber-50 border-amber-200 hover:bg-amber-100'
              }`}
            >
              {driveConnected ? (
                <Cloud className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">
                {driveSyncing ? '동기화 중...' : driveConnected ? 'Drive 연결됨' : 'Drive 연결'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleExportCurrent}
              disabled={filteredRecords.length === 0}
              title="엑셀 다운로드"
              aria-label="엑셀 다운로드"
              className="min-h-[38px] lg:min-h-[40px] w-9 sm:w-auto sm:px-4 inline-flex items-center justify-center gap-1.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">엑셀 다운로드</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[38px] lg:min-h-[40px] inline-flex items-center gap-1 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>배차 등록</span>
            </button>
          </div>
        </header>

        <OfflineBanner />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-8 space-y-5">
          {/* KPI Summary Strip (Full-Width, Single-Elevation) */}
          <section
            aria-label="현재 조회 요약"
            className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x-0 lg:divide-x divide-slate-200"
          >
            <div className="px-5 py-4 border-r border-slate-200 lg:border-r-0">
              <p className="text-xs text-slate-500 mb-1">배차 건수</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {formatNumber(kpis.count)}
                <span className="text-sm font-sans font-medium text-slate-500 ml-1">건</span>
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-slate-500 mb-1">총 금액</p>
              <p className="text-xl sm:text-2xl font-bold text-amber-800 font-mono tabular-nums truncate">
                {formatKRW(kpis.totalAmount)}
              </p>
            </div>
            <div className="px-5 py-4 border-r border-slate-200 lg:border-r-0">
              <p className="text-xs text-slate-500 mb-1">거래 업체</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {formatNumber(kpis.companyCount)}
                <span className="text-sm font-sans font-medium text-slate-500 ml-1">곳</span>
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs text-slate-500 mb-1">운행 차량</p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {formatNumber(kpis.vehicleCount)}
                <span className="text-sm font-sans font-medium text-slate-500 ml-1">대</span>
              </p>
            </div>
          </section>

          {/* Filter & Search Toolbar */}
          <section
            aria-label="조회 필터"
            className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Interactive Quick Period Segmented Control */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                {PERIOD_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleQuickPeriodChange(option.id)}
                    className={`min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      quickPeriod === option.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    필터 초기화
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void loadDispatches(user.uid)}
                  disabled={loadingData}
                  title="새로고침"
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} aria-hidden="true" />
                  새로고침
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              {/* Year Selector */}
              <div className="lg:col-span-2">
                <select
                  aria-label="년도 선택"
                  value={selectedYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:border-slate-900"
                >
                  <option value="">전체 연도</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}년
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Range */}
              <div className="lg:col-span-4 flex items-center gap-2">
                <input
                  type="date"
                  aria-label="시작 날짜"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setSelectedYear('');
                    setQuickPeriod('custom');
                  }}
                  className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:border-slate-900"
                />
                <span className="text-slate-400 text-xs shrink-0">~</span>
                <input
                  type="date"
                  aria-label="종료 날짜"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setSelectedYear('');
                    setQuickPeriod('custom');
                  }}
                  className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:border-slate-900"
                />
              </div>

              {/* Company Filter */}
              <div className="lg:col-span-2">
                <select
                  aria-label="업체명 필터"
                  value={selectedCompany}
                  onChange={(e) => setSelectedCompany(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-slate-900"
                >
                  <option value="">전체 업체 ({allCompanies.length})</option>
                  {allCompanies.map((company) => (
                    <option key={company} value={company}>
                      {company}
                    </option>
                  ))}
                </select>
              </div>

              {/* Search Input */}
              <div className="sm:col-span-2 lg:col-span-4 relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="현장명, 기사 이름, 차량번호, 연락처, 비고 검색"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </section>

          {loadError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-800 flex items-center justify-between gap-4"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadDispatches(user.uid)}
                className="text-xs font-semibold underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                다시 시도
              </button>
            </div>
          )}

          {reachedLimit && (
            <p className="text-xs text-slate-600 px-1">
              최근 {MAX_QUERY_LIMIT}건까지 표시되고 있습니다. 정확한 정산이 필요한 경우 날짜 범위를 좁혀 조회해 주세요.
            </p>
          )}

          {/* Active Data View */}
          {loadingData && records.length === 0 ? (
            <DispatchTable
              records={[]}
              sortField={sortField}
              sortDirection={sortDirection}
              onSort={handleSort}
              onEdit={openEditModal}
              onDuplicate={openDuplicateModal}
              onDelete={setDeleteTarget}
              onViewAccount={(rec) =>
                setAccountTarget({
                  driverName: rec.driverName,
                  vehicleNumber: rec.vehicleNumber,
                  phone: rec.phone,
                  bankAccount: rec.bankAccount,
                  record: rec,
                })
              }
              loading
            />
          ) : records.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center">
              <Truck className="w-10 h-10 text-slate-300 mx-auto mb-4" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900 mb-2">
                아직 등록된 배차 내역이 없습니다
              </h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-6">
                첫 배차 내역을 직접 등록하거나, 예시 데이터 6건을 불러와 날짜별·업체별 조회 및 엑셀 다운로드를 바로 체험해 보세요.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  첫 배차 등록
                </button>
                <button
                  type="button"
                  onClick={() => void handleSeedSamples()}
                  disabled={seeding}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {seeding ? '불러오는 중...' : '샘플 데이터 6건 불러오기'}
                </button>
              </div>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
              <Search className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900 mb-1.5">
                조건에 맞는 배차 내역이 없습니다
              </h2>
              <p className="text-sm text-slate-500 mb-5">
                선택한 기간이나 업체, 검색어를 변경해 보세요.
              </p>
              <button
                type="button"
                onClick={handleClearFilters}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                필터 초기화
              </button>
            </div>
          ) : viewMode === 'by-date' ? (
            <ByDateView
              groups={dateGroups}
              onEdit={openEditModal}
              onDuplicate={openDuplicateModal}
              onDelete={setDeleteTarget}
              onViewAccount={setAccountTarget}
              onExportSubset={handleExportSubset}
            />
          ) : viewMode === 'by-company' ? (
            <ByCompanyView
              groups={companyGroups}
              onEdit={openEditModal}
              onDuplicate={openDuplicateModal}
              onDelete={setDeleteTarget}
              onViewAccount={setAccountTarget}
              onExportSubset={handleExportSubset}
            />
          ) : viewMode === 'by-vehicle' ? (
            <ByVehicleView
              groups={vehicleGroups}
              onEdit={openEditModal}
              onDuplicate={openDuplicateModal}
              onDelete={setDeleteTarget}
              onViewAccount={setAccountTarget}
              onExportSubset={handleExportSubset}
            />
          ) : (
            <DispatchTable
              records={filteredRecords}
              sortField={sortField}
              sortDirection={sortDirection}
              onSort={handleSort}
              onEdit={openEditModal}
              onDuplicate={openDuplicateModal}
              onDelete={setDeleteTarget}
              onViewAccount={(rec) =>
                setAccountTarget({
                  driverName: rec.driverName,
                  vehicleNumber: rec.vehicleNumber,
                  phone: rec.phone,
                  bankAccount: rec.bankAccount,
                  record: rec,
                })
              }
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 pb-[env(safe-area-inset-bottom)]"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewMode(item.id)}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                active ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`w-4.5 h-4.5 ${active ? 'text-amber-700' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Google Drive Sync Modal */}
      <DriveSyncModal
        open={driveModalOpen}
        connected={driveConnected}
        syncing={driveSyncing}
        lastSyncedAt={driveLastSyncedAt}
        recordCount={records.length}
        driveError={driveError}
        onClose={() => setDriveModalOpen(false)}
        onReconnect={handleReconnectDrive}
        onUploadBackup={handleManualDriveUpload}
        onDownloadRestore={handleManualDriveDownload}
      />

      {/* Create / Edit / Duplicate Modal */}
      <DispatchModal
        open={modalOpen}
        mode={modalMode}
        initialRecord={activeRecord}
        allRecords={records}
        onClose={() => {
          setModalOpen(false);
          setActiveRecord(null);
        }}
        onSubmit={handleSaveDispatch}
      />

      {/* Driver Bank Account Popup Modal */}
      <DriverAccountModal
        target={accountTarget}
        onClose={() => setAccountTarget(null)}
        onEditRecord={openEditModal}
        onToast={showToast}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        record={deleteTarget}
        deleting={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 bg-slate-900 text-white text-sm font-medium px-4 py-3 rounded-lg shadow-lg max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
