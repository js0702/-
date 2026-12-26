import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { DispatchRecord, SanitizedDispatchPayload } from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildSampleDispatches } from './sampleData';
import { ID_PATTERN } from './validation';

const DISPATCHES_COLLECTION = 'dispatches';
export const MAX_QUERY_LIMIT = 500;

function timestampToMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    return (value.toMillis as () => number)();
  }
  return Date.now();
}

function mapDocToDispatch(id: string, data: Record<string, unknown>): DispatchRecord {
  return {
    id,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : '',
    date: typeof data.date === 'string' ? data.date : '',
    company: typeof data.company === 'string' ? data.company : '',
    siteAddress: typeof data.siteAddress === 'string' ? data.siteAddress : '',
    vehicleNumber: typeof data.vehicleNumber === 'string' ? data.vehicleNumber : '',
    driverName: typeof data.driverName === 'string' ? data.driverName : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    bankAccount: typeof data.bankAccount === 'string' ? data.bankAccount : '',
    amount: typeof data.amount === 'number' && Number.isFinite(data.amount) ? Math.round(data.amount) : 0,
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

export function sortDispatchesDefault(items: DispatchRecord[]): DispatchRecord[] {
  return [...items].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAtMs - a.createdAtMs;
  });
}

function generateSafeId(): string {
  const randomRef = doc(collection(db, DISPATCHES_COLLECTION));
  return ID_PATTERN.test(randomRef.id) ? randomRef.id : `disp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function fetchUserDispatches(uid: string): Promise<{
  records: DispatchRecord[];
  reachedLimit: boolean;
}> {
  try {
    // Single-field where(ownerId == uid) avoids composite index requirements out of the box.
    const q = query(
      collection(db, DISPATCHES_COLLECTION),
      where('ownerId', '==', uid),
      limit(MAX_QUERY_LIMIT),
    );
    const snapshot = await getDocs(q);
    const records = snapshot.docs.map((snap) =>
      mapDocToDispatch(snap.id, snap.data() as Record<string, unknown>),
    );
    return {
      records: sortDispatchesDefault(records),
      reachedLimit: snapshot.size >= MAX_QUERY_LIMIT,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, DISPATCHES_COLLECTION);
  }
}

export async function createDispatch(
  uid: string,
  payload: SanitizedDispatchPayload,
): Promise<DispatchRecord> {
  const newId = generateSafeId();
  const docPath = `${DISPATCHES_COLLECTION}/${newId}`;
  try {
    await setDoc(doc(db, DISPATCHES_COLLECTION, newId), {
      ownerId: uid,
      date: payload.date,
      company: payload.company,
      siteAddress: payload.siteAddress,
      vehicleNumber: payload.vehicleNumber,
      driverName: payload.driverName,
      phone: payload.phone,
      bankAccount: payload.bankAccount,
      amount: Math.round(payload.amount),
      notes: payload.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: newId,
      ownerId: uid,
      ...payload,
      amount: Math.round(payload.amount),
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function createDispatchesBatch(
  uid: string,
  payloads: SanitizedDispatchPayload[],
): Promise<DispatchRecord[]> {
  if (payloads.length === 0) return [];
  if (payloads.length === 1) {
    const single = await createDispatch(uid, payloads[0]);
    return [single];
  }

  try {
    const CHUNK_SIZE = 400;
    const now = Date.now();
    const created: DispatchRecord[] = [];

    for (let offset = 0; offset < payloads.length; offset += CHUNK_SIZE) {
      const chunk = payloads.slice(offset, offset + CHUNK_SIZE);
      const batch = writeBatch(db);

      chunk.forEach((payload, index) => {
        const id = generateSafeId();
        const globalIndex = offset + index;
        batch.set(doc(db, DISPATCHES_COLLECTION, id), {
          ownerId: uid,
          date: payload.date,
          company: payload.company,
          siteAddress: payload.siteAddress,
          vehicleNumber: payload.vehicleNumber,
          driverName: payload.driverName,
          phone: payload.phone,
          bankAccount: payload.bankAccount,
          amount: Math.round(payload.amount),
          notes: payload.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        created.push({
          id,
          ownerId: uid,
          ...payload,
          amount: Math.round(payload.amount),
          createdAtMs: now - globalIndex,
          updatedAtMs: now - globalIndex,
        });
      });

      await batch.commit();
    }

    return sortDispatchesDefault(created);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DISPATCHES_COLLECTION);
  }
}

export async function updateDispatch(
  existing: DispatchRecord,
  payload: SanitizedDispatchPayload,
): Promise<DispatchRecord> {
  const docPath = `${DISPATCHES_COLLECTION}/${existing.id}`;
  try {
    await updateDoc(doc(db, DISPATCHES_COLLECTION, existing.id), {
      date: payload.date,
      company: payload.company,
      siteAddress: payload.siteAddress,
      vehicleNumber: payload.vehicleNumber,
      driverName: payload.driverName,
      phone: payload.phone,
      bankAccount: payload.bankAccount,
      amount: Math.round(payload.amount),
      notes: payload.notes,
      updatedAt: serverTimestamp(),
    });
    return {
      ...existing,
      ...payload,
      amount: Math.round(payload.amount),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteDispatch(id: string): Promise<void> {
  const docPath = `${DISPATCHES_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, DISPATCHES_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function seedSampleDispatches(uid: string): Promise<DispatchRecord[]> {
  try {
    const samples = buildSampleDispatches();
    const batch = writeBatch(db);
    const now = Date.now();
    const created: DispatchRecord[] = [];

    samples.forEach((payload, index) => {
      const id = generateSafeId();
      batch.set(doc(db, DISPATCHES_COLLECTION, id), {
        ownerId: uid,
        date: payload.date,
        company: payload.company,
        siteAddress: payload.siteAddress,
        vehicleNumber: payload.vehicleNumber,
        driverName: payload.driverName,
        phone: payload.phone,
        bankAccount: payload.bankAccount,
        amount: Math.round(payload.amount),
        notes: payload.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      created.push({
        id,
        ownerId: uid,
        ...payload,
        createdAtMs: now - index * 1000,
        updatedAtMs: now - index * 1000,
      });
    });

    await batch.commit();
    return sortDispatchesDefault(created);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, DISPATCHES_COLLECTION);
  }
}
