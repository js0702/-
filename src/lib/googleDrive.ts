import type { DispatchRecord } from '../types';
import { sortDispatchesDefault } from './dispatchesService';

export const DRIVE_FILE_NAME = '덤프배차노트_데이터.json';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3/files';

export interface DriveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
}

export interface DriveBackupPayload {
  app: string;
  version: number;
  updatedAt: string;
  records: DispatchRecord[];
}

export class DriveAuthExpiredError extends Error {
  constructor(message = 'Google Drive 연결이 만료되었습니다. 다시 연결해 주세요.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
  }
}

function sanitizeLoadedRecords(raw: unknown): DispatchRecord[] {
  if (!Array.isArray(raw)) return [];
  const list: DispatchRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || typeof obj.date !== 'string') continue;
    list.push({
      id: obj.id,
      ownerId: typeof obj.ownerId === 'string' ? obj.ownerId : '',
      date: obj.date,
      company: typeof obj.company === 'string' ? obj.company : '',
      siteAddress: typeof obj.siteAddress === 'string' ? obj.siteAddress : '',
      vehicleNumber: typeof obj.vehicleNumber === 'string' ? obj.vehicleNumber : '',
      driverName: typeof obj.driverName === 'string' ? obj.driverName : '',
      phone: typeof obj.phone === 'string' ? obj.phone : '',
      bankAccount: typeof obj.bankAccount === 'string' ? obj.bankAccount : '',
      amount: typeof obj.amount === 'number' && Number.isFinite(obj.amount) ? Math.round(obj.amount) : 0,
      notes: typeof obj.notes === 'string' ? obj.notes : '',
      createdAtMs: typeof obj.createdAtMs === 'number' ? obj.createdAtMs : Date.now(),
      updatedAtMs: typeof obj.updatedAtMs === 'number' ? obj.updatedAtMs : Date.now(),
    });
  }
  return sortDispatchesDefault(list);
}

async function checkDriveResponse(res: Response, actionLabel: string): Promise<Response> {
  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${actionLabel} 실패 (${res.status}): ${text || res.statusText}`);
  }
  return res;
}

export async function findDispatchDriveFile(accessToken: string): Promise<DriveFileMeta | null> {
  const query = `name = '${DRIVE_FILE_NAME}' and mimeType = 'application/json' and trashed = false`;
  const url = `${DRIVE_API_BASE}?q=${encodeURIComponent(query)}&fields=${encodeURIComponent(
    'files(id, name, modifiedTime)',
  )}&orderBy=modifiedTime desc&pageSize=1`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await checkDriveResponse(res, 'Google Drive 파일 조회');
  const data = (await res.json()) as { files?: DriveFileMeta[] };
  return data.files && data.files.length > 0 ? data.files[0] : null;
}

export async function readDispatchDriveFile(
  accessToken: string,
  fileId: string,
): Promise<{ records: DispatchRecord[]; updatedAt: string | null }> {
  const url = `${DRIVE_API_BASE}/${encodeURIComponent(fileId)}?alt=media`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await checkDriveResponse(res, 'Google Drive 파일 읽기');
  const json = (await res.json()) as Partial<DriveBackupPayload> | DispatchRecord[];

  if (Array.isArray(json)) {
    return { records: sanitizeLoadedRecords(json), updatedAt: null };
  }
  return {
    records: sanitizeLoadedRecords(json.records),
    updatedAt: typeof json.updatedAt === 'string' ? json.updatedAt : null,
  };
}

export async function createDispatchDriveFile(
  accessToken: string,
  records: DispatchRecord[],
): Promise<DriveFileMeta> {
  const payload: DriveBackupPayload = {
    app: '덤프배차노트',
    version: 1,
    updatedAt: new Date().toISOString(),
    records,
  };

  const boundary = 'dump_dispatch_boundary_' + Date.now().toString(36);
  const metadata = {
    name: DRIVE_FILE_NAME,
    mimeType: 'application/json',
    description: '덤프배차노트 핸드폰·PC 동기화 데이터 파일',
  };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`;

  const url = `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=${encodeURIComponent(
    'id, name, modifiedTime',
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  await checkDriveResponse(res, 'Google Drive 파일 생성');
  return (await res.json()) as DriveFileMeta;
}

export async function updateDispatchDriveFile(
  accessToken: string,
  fileId: string,
  records: DispatchRecord[],
): Promise<DriveFileMeta> {
  const payload: DriveBackupPayload = {
    app: '덤프배차노트',
    version: 1,
    updatedAt: new Date().toISOString(),
    records,
  };

  const url = `${DRIVE_UPLOAD_BASE}/${encodeURIComponent(fileId)}?uploadType=media&fields=${encodeURIComponent(
    'id, name, modifiedTime',
  )}`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(payload, null, 2),
  });
  await checkDriveResponse(res, 'Google Drive 파일 저장');
  return (await res.json()) as DriveFileMeta;
}

export async function saveRecordsToDrive(
  accessToken: string,
  records: DispatchRecord[],
  knownFileId?: string | null,
): Promise<DriveFileMeta> {
  if (knownFileId) {
    try {
      return await updateDispatchDriveFile(accessToken, knownFileId, records);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) throw err;
      // File may have been moved/deleted externally; fall back to searching/recreating
    }
  }
  const existing = await findDispatchDriveFile(accessToken);
  if (existing) {
    return updateDispatchDriveFile(accessToken, existing.id, records);
  }
  return createDispatchDriveFile(accessToken, records);
}

// Offline read cache for dispatch data only (NEVER stores OAuth access tokens)
const CACHE_KEY_PREFIX = 'dump_dispatch_records_cache_';

export function writeOfflineRecordsCache(uid: string, records: DispatchRecord[]): void {
  try {
    localStorage.setItem(`${CACHE_KEY_PREFIX}${uid}`, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function readOfflineRecordsCache(uid: string): DispatchRecord[] {
  try {
    const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${uid}`);
    if (!raw) return [];
    return sanitizeLoadedRecords(JSON.parse(raw));
  } catch {
    return [];
  }
}
