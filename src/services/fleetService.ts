import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DAILY_CHECKLIST_TEMPLATE,
  type ChecklistItem,
  type DailyCheckStatus,
  type DailyFuelLevel,
  type DailyLog,
  type FollowUpStatus,
  type FuelLevel,
  type FuelLog,
  type InspectionReport,
  type InspectionShift,
  type OperationalStatus,
  type OverallStatus,
  type Vehicle,
  type VehicleType,
  type WashCleanlinessStatus,
  type WashLog,
  type WashType,
} from '../types/inspection';

const clampInt = (val: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(Number.isFinite(val) ? val : min)));

const clampNum = (val: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(val) ? val : min));

const cleanStr = (val: string, maxLen: number) => val.trim().slice(0, maxLen);

function toTimestampMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (ts && typeof ts === 'object' && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: cleanStr(user.displayName || 'Operator Armada', 80) || 'Operator Armada',
        department: 'Operasional Armada',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeVehicles(
  uid: string,
  onData: (vehicles: Vehicle[]) => void,
  onError: (error: Error) => void,
) {
  const path = 'vehicles';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: Vehicle[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          plateNumber: String(data.plateNumber ?? ''),
          brandModel: String(data.brandModel ?? ''),
          year: Number(data.year ?? 2022),
          color: String(data.color ?? ''),
          vehicleType: (data.vehicleType as VehicleType) ?? 'MPV',
          assignedDriver: data.assignedDriver ? String(data.assignedDriver) : undefined,
          currentOdometer: Number(data.currentOdometer ?? 0),
          operationalStatus: (data.operationalStatus as OperationalStatus) ?? 'ready',
          lastInspectionDate: data.lastInspectionDate ? String(data.lastInspectionDate) : undefined,
          lastInspectorName: data.lastInspectorName ? String(data.lastInspectorName) : undefined,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      rows.sort((a, b) => toTimestampMillis(a.createdAt) - toTimestampMillis(b.createdAt));
      onData(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeDailyLogs(
  uid: string,
  onData: (logs: DailyLog[]) => void,
  onError: (error: Error) => void,
) {
  const path = 'daily_logs';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: DailyLog[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          vehicleId: String(data.vehicleId ?? ''),
          logDate: String(data.logDate ?? ''),
          unitName: String(data.unitName ?? ''),
          driverName: String(data.driverName ?? ''),
          startWarmup: Boolean(data.startWarmup),
          airRadiator: (data.airRadiator as DailyCheckStatus) ?? 'baik',
          airAki: (data.airAki as DailyCheckStatus) ?? 'baik',
          tekananBan: (data.tekananBan as DailyCheckStatus) ?? 'baik',
          minyakRem: (data.minyakRem as DailyCheckStatus) ?? 'baik',
          bbm: (data.bbm as DailyFuelLevel) ?? 'Penuh',
          closeCleanParked: Boolean(data.closeCleanParked),
          notes: String(data.notes ?? ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      rows.sort((a, b) => b.logDate.localeCompare(a.logDate));
      onData(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeFuelLogs(
  uid: string,
  onData: (logs: FuelLog[]) => void,
  onError: (error: Error) => void,
) {
  const path = 'fuel_logs';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: FuelLog[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          vehicleId: String(data.vehicleId ?? ''),
          plateNumber: String(data.plateNumber ?? ''),
          unitName: String(data.unitName ?? ''),
          driverName: String(data.driverName ?? ''),
          fillDate: String(data.fillDate ?? ''),
          keterangan: String(data.keterangan ?? ''),
          amountRp: Number(data.amountRp ?? 0),
          liters: Number(data.liters ?? 0),
          odometer: Number(data.odometer ?? 0),
          photoUrl:
            typeof data.photoUrl === 'string' && data.photoUrl.trim()
              ? data.photoUrl.trim()
              : undefined,
          latitude:
            typeof data.latitude === 'number' && Number.isFinite(data.latitude)
              ? data.latitude
              : undefined,
          longitude:
            typeof data.longitude === 'number' && Number.isFinite(data.longitude)
              ? data.longitude
              : undefined,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      rows.sort((a, b) => {
        const dateCmp = b.fillDate.localeCompare(a.fillDate);
        if (dateCmp !== 0) return dateCmp;
        return toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt);
      });
      onData(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeWashLogs(
  uid: string,
  onData: (logs: WashLog[]) => void,
  onError: (error: Error) => void,
) {
  const path = 'wash_logs';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: WashLog[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          vehicleId: String(data.vehicleId ?? ''),
          plateNumber: String(data.plateNumber ?? ''),
          unitName: String(data.unitName ?? ''),
          driverName: String(data.driverName ?? ''),
          washDate: String(data.washDate ?? ''),
          washType: (data.washType as WashType) ?? 'Cuci Body & Bak',
          locationName: String(data.locationName ?? ''),
          costRp: Number(data.costRp ?? 0),
          cleanlinessStatus:
            (data.cleanlinessStatus as WashCleanlinessStatus) ?? 'bersih_maksimal',
          notes: String(data.notes ?? ''),
          photoUrl:
            typeof data.photoUrl === 'string' && data.photoUrl.trim()
              ? data.photoUrl.trim()
              : undefined,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      rows.sort((a, b) => {
        const dateCmp = b.washDate.localeCompare(a.washDate);
        if (dateCmp !== 0) return dateCmp;
        return toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt);
      });
      onData(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeInspections(
  uid: string,
  onData: (reports: InspectionReport[]) => void,
  onError: (error: Error) => void,
) {
  const path = 'inspections';
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: InspectionReport[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          vehicleId: String(data.vehicleId ?? ''),
          plateNumber: String(data.plateNumber ?? ''),
          vehicleName: String(data.vehicleName ?? ''),
          inspectionDate: String(data.inspectionDate ?? ''),
          shift: (data.shift as InspectionShift) ?? 'Pagi',
          inspectorName: String(data.inspectorName ?? ''),
          odometer: Number(data.odometer ?? 0),
          fuelLevel: (data.fuelLevel as FuelLevel) ?? 'Penuh',
          overallStatus: (data.overallStatus as OverallStatus) ?? 'layak',
          followUpStatus: (data.followUpStatus as FollowUpStatus) ?? 'not_needed',
          followUpNote: String(data.followUpNote ?? ''),
          notes: String(data.notes ?? ''),
          issueCount: Number(data.issueCount ?? 0),
          passedCount: Number(data.passedCount ?? 0),
          totalItems: Number(data.totalItems ?? 0),
          checklist: Array.isArray(data.checklist) ? (data.checklist as ChecklistItem[]) : [],
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      });
      rows.sort((a, b) => {
        const dateCmp = b.inspectionDate.localeCompare(a.inspectionDate);
        if (dateCmp !== 0) return dateCmp;
        return toTimestampMillis(b.createdAt) - toTimestampMillis(a.createdAt);
      });
      onData(rows);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export interface VehicleInput {
  plateNumber: string;
  brandModel: string;
  year: number;
  color: string;
  vehicleType: VehicleType;
  assignedDriver?: string;
  currentOdometer: number;
  operationalStatus: OperationalStatus;
}

export async function createVehicle(uid: string, input: VehicleInput): Promise<string> {
  const ref = doc(collection(db, 'vehicles'));
  const path = `vehicles/${ref.id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      plateNumber: cleanStr(input.plateNumber.toUpperCase(), 20),
      brandModel: cleanStr(input.brandModel, 80),
      year: clampInt(input.year, 1980, 2035),
      color: cleanStr(input.color, 30),
      vehicleType: input.vehicleType,
      currentOdometer: clampNum(input.currentOdometer, 0, 5000000),
      operationalStatus: input.operationalStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.assignedDriver !== undefined) {
      payload.assignedDriver = cleanStr(input.assignedDriver, 80);
    }
    await setDoc(ref, payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateVehicle(vehicleId: string, input: VehicleInput): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    const payload: Record<string, unknown> = {
      plateNumber: cleanStr(input.plateNumber.toUpperCase(), 20),
      brandModel: cleanStr(input.brandModel, 80),
      year: clampInt(input.year, 1980, 2035),
      color: cleanStr(input.color, 30),
      vehicleType: input.vehicleType,
      assignedDriver: cleanStr(input.assignedDriver || '', 80),
      currentOdometer: clampNum(input.currentOdometer, 0, 5000000),
      operationalStatus: input.operationalStatus,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, 'vehicles', vehicleId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
  const path = `vehicles/${vehicleId}`;
  try {
    await deleteDoc(doc(db, 'vehicles', vehicleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface DailyLogDraftRow {
  vehicleId: string;
  unitName: string;
  driverName: string;
  startWarmup: boolean;
  airRadiator: DailyCheckStatus;
  airAki: DailyCheckStatus;
  tekananBan: DailyCheckStatus;
  minyakRem: DailyCheckStatus;
  bbm: DailyFuelLevel;
  closeCleanParked: boolean;
  notes: string;
}

export async function saveDailyLogsBatch(
  uid: string,
  logDate: string,
  rows: DailyLogDraftRow[],
  existingLogsByVehicleId: Record<string, DailyLog>,
): Promise<void> {
  const safeDate = cleanStr(logDate, 20);
  try {
    const batch = writeBatch(db);
    for (const row of rows) {
      const safeVehicleId = row.vehicleId.replace(/[^a-zA-Z0-9_-]/g, '');
      const docId = `${safeVehicleId}_${safeDate}`.slice(0, 128);
      const ref = doc(db, 'daily_logs', docId);
      const existing = existingLogsByVehicleId[row.vehicleId];

      const commonFields = {
        unitName: cleanStr(row.unitName || 'UNIT', 80) || 'UNIT',
        driverName: cleanStr(row.driverName || '-', 80) || '-',
        startWarmup: Boolean(row.startWarmup),
        airRadiator: row.airRadiator,
        airAki: row.airAki,
        tekananBan: row.tekananBan,
        minyakRem: row.minyakRem,
        bbm: row.bbm,
        closeCleanParked: Boolean(row.closeCleanParked),
        notes: cleanStr(row.notes || '', 300),
        updatedAt: serverTimestamp(),
      };

      if (existing) {
        batch.update(ref, commonFields);
      } else {
        batch.set(ref, {
          ownerId: uid,
          vehicleId: row.vehicleId,
          logDate: safeDate,
          ...commonFields,
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `daily_logs/${safeDate}`);
  }
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      image.src = objectUrl;
    });

    const maxDim = 1400;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDim || height > maxDim) {
      const scale = maxDim / Math.max(width, height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function uploadProofPhoto(
  file: File,
  endpoint: '/api/fuel-proofs' | '/api/wash-proofs',
  fallbackError: string,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu sebelum mengunggah foto.');
  }
  const token = await user.getIdToken();
  const dataUrl = await compressImageToDataUrl(file);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ dataUrl }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    photoUrl?: string;
    error?: string;
  };
  if (!response.ok || !payload.photoUrl) {
    throw new Error(payload.error || fallbackError);
  }
  return payload.photoUrl;
}

async function deleteProofPhoto(photoUrl: string): Promise<void> {
  const trimmed = photoUrl.trim();
  if (!trimmed.startsWith('/api/fuel-proofs/') && !trimmed.startsWith('/api/wash-proofs/')) {
    return;
  }
  const user = auth.currentUser;
  if (!user) return;
  try {
    const token = await user.getIdToken();
    await fetch(trimmed, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    // Best-effort cleanup only
  }
}

export async function uploadFuelProofPhoto(file: File): Promise<string> {
  return uploadProofPhoto(file, '/api/fuel-proofs', 'Gagal mengunggah foto bukti BBM.');
}

export async function deleteFuelProofPhoto(photoUrl: string): Promise<void> {
  return deleteProofPhoto(photoUrl);
}

export async function uploadWashProofPhoto(file: File): Promise<string> {
  return uploadProofPhoto(file, '/api/wash-proofs', 'Gagal mengunggah foto bukti cuci mobil.');
}

export async function deleteWashProofPhoto(photoUrl: string): Promise<void> {
  return deleteProofPhoto(photoUrl);
}

export interface FuelLogInput {
  vehicle: Vehicle;
  driverName: string;
  fillDate: string;
  keterangan: string;
  amountRp: number;
  liters: number;
  odometer: number;
  photoUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export async function createFuelLog(uid: string, input: FuelLogInput): Promise<string> {
  const ref = doc(collection(db, 'fuel_logs'));
  const path = `fuel_logs/${ref.id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      vehicleId: input.vehicle.id,
      plateNumber: cleanStr(input.vehicle.plateNumber || 'UNIT', 20) || 'UNIT',
      unitName: cleanStr(input.vehicle.brandModel || 'UNIT', 80) || 'UNIT',
      driverName: cleanStr(input.driverName || '-', 80) || '-',
      fillDate: cleanStr(input.fillDate, 20),
      keterangan: cleanStr(input.keterangan || '-', 300) || '-',
      amountRp: clampNum(input.amountRp, 0, 100000000),
      liters: clampNum(input.liters, 0.1, 5000),
      odometer: clampNum(input.odometer, 0, 5000000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.photoUrl === 'string' && input.photoUrl.trim()) {
      payload.photoUrl = cleanStr(input.photoUrl, 300);
    }
    if (
      typeof input.latitude === 'number' &&
      Number.isFinite(input.latitude) &&
      typeof input.longitude === 'number' &&
      Number.isFinite(input.longitude)
    ) {
      payload.latitude = clampNum(Number(input.latitude.toFixed(6)), -90, 90);
      payload.longitude = clampNum(Number(input.longitude.toFixed(6)), -180, 180);
    }
    await setDoc(ref, payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFuelLog(fuelLogId: string, input: FuelLogInput): Promise<void> {
  const path = `fuel_logs/${fuelLogId}`;
  try {
    const hasCoords =
      typeof input.latitude === 'number' &&
      Number.isFinite(input.latitude) &&
      typeof input.longitude === 'number' &&
      Number.isFinite(input.longitude);

    await updateDoc(doc(db, 'fuel_logs', fuelLogId), {
      plateNumber: cleanStr(input.vehicle.plateNumber || 'UNIT', 20) || 'UNIT',
      unitName: cleanStr(input.vehicle.brandModel || 'UNIT', 80) || 'UNIT',
      driverName: cleanStr(input.driverName || '-', 80) || '-',
      fillDate: cleanStr(input.fillDate, 20),
      keterangan: cleanStr(input.keterangan || '-', 300) || '-',
      amountRp: clampNum(input.amountRp, 0, 100000000),
      liters: clampNum(input.liters, 0.1, 5000),
      odometer: clampNum(input.odometer, 0, 5000000),
      photoUrl: typeof input.photoUrl === 'string' && input.photoUrl.trim() ? cleanStr(input.photoUrl, 300) : '',
      latitude: hasCoords ? clampNum(Number(input.latitude!.toFixed(6)), -90, 90) : null,
      longitude: hasCoords ? clampNum(Number(input.longitude!.toFixed(6)), -180, 180) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFuelLog(fuelLogId: string, photoUrl?: string): Promise<void> {
  const path = `fuel_logs/${fuelLogId}`;
  try {
    await deleteDoc(doc(db, 'fuel_logs', fuelLogId));
    if (photoUrl) {
      await deleteFuelProofPhoto(photoUrl);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface WashLogInput {
  vehicle: Vehicle;
  driverName: string;
  washDate: string;
  washType: WashType;
  locationName: string;
  costRp: number;
  cleanlinessStatus: WashCleanlinessStatus;
  notes: string;
  photoUrl?: string | null;
}

export async function createWashLog(uid: string, input: WashLogInput): Promise<string> {
  const ref = doc(collection(db, 'wash_logs'));
  const path = `wash_logs/${ref.id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      vehicleId: input.vehicle.id,
      plateNumber: cleanStr(input.vehicle.plateNumber || 'UNIT', 20) || 'UNIT',
      unitName: cleanStr(input.vehicle.brandModel || 'UNIT', 80) || 'UNIT',
      driverName: cleanStr(input.driverName || '-', 80) || '-',
      washDate: cleanStr(input.washDate, 20),
      washType: input.washType,
      locationName: cleanStr(input.locationName || '-', 200) || '-',
      costRp: clampNum(input.costRp, 0, 50000000),
      cleanlinessStatus: input.cleanlinessStatus,
      notes: cleanStr(input.notes || '', 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.photoUrl === 'string' && input.photoUrl.trim()) {
      payload.photoUrl = cleanStr(input.photoUrl, 300);
    }
    await setDoc(ref, payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWashLog(washLogId: string, input: WashLogInput): Promise<void> {
  const path = `wash_logs/${washLogId}`;
  try {
    await updateDoc(doc(db, 'wash_logs', washLogId), {
      plateNumber: cleanStr(input.vehicle.plateNumber || 'UNIT', 20) || 'UNIT',
      unitName: cleanStr(input.vehicle.brandModel || 'UNIT', 80) || 'UNIT',
      driverName: cleanStr(input.driverName || '-', 80) || '-',
      washDate: cleanStr(input.washDate, 20),
      washType: input.washType,
      locationName: cleanStr(input.locationName || '-', 200) || '-',
      costRp: clampNum(input.costRp, 0, 50000000),
      cleanlinessStatus: input.cleanlinessStatus,
      notes: cleanStr(input.notes || '', 300),
      photoUrl:
        typeof input.photoUrl === 'string' && input.photoUrl.trim()
          ? cleanStr(input.photoUrl, 300)
          : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWashLog(washLogId: string, photoUrl?: string): Promise<void> {
  const path = `wash_logs/${washLogId}`;
  try {
    await deleteDoc(doc(db, 'wash_logs', washLogId));
    if (photoUrl) {
      await deleteWashProofPhoto(photoUrl);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface InspectionSubmitInput {
  vehicle: Vehicle;
  inspectionDate: string;
  shift: InspectionShift;
  inspectorName: string;
  odometer: number;
  fuelLevel: FuelLevel;
  overallStatus: OverallStatus;
  notes: string;
  checklist: ChecklistItem[];
}

export async function submitInspectionReport(
  uid: string,
  input: InspectionSubmitInput,
): Promise<string> {
  const inspectionRef = doc(collection(db, 'inspections'));
  const vehicleRef = doc(db, 'vehicles', input.vehicle.id);
  const path = `inspections/${inspectionRef.id}`;

  const sanitizedChecklist: ChecklistItem[] = input.checklist.slice(0, 30).map((item) => ({
    id: cleanStr(item.id, 60),
    category: cleanStr(item.category, 60),
    label: cleanStr(item.label, 120),
    status: item.status,
    note: cleanStr(item.note || '', 300),
  }));

  const issueCount = clampInt(
    sanitizedChecklist.filter((i) => i.status !== 'baik').length,
    0,
    30,
  );
  const passedCount = clampInt(
    sanitizedChecklist.filter((i) => i.status === 'baik').length,
    0,
    30,
  );
  const totalItems = clampInt(sanitizedChecklist.length, 1, 30);

  const followUpStatus: FollowUpStatus =
    input.overallStatus === 'layak' && issueCount === 0 ? 'not_needed' : 'open';

  const nextOperationalStatus: OperationalStatus =
    input.overallStatus === 'tidak_layak'
      ? 'maintenance'
      : input.overallStatus === 'catatan'
        ? 'attention'
        : 'ready';

  const odometerSafe = clampNum(input.odometer, 0, 5000000);
  const nextVehicleOdometer = Math.max(input.vehicle.currentOdometer, odometerSafe);

  try {
    const batch = writeBatch(db);
    batch.set(inspectionRef, {
      ownerId: uid,
      vehicleId: input.vehicle.id,
      plateNumber: cleanStr(input.vehicle.plateNumber, 20),
      vehicleName: cleanStr(input.vehicle.brandModel, 80),
      inspectionDate: cleanStr(input.inspectionDate, 20),
      shift: input.shift,
      inspectorName: cleanStr(input.inspectorName, 80),
      odometer: odometerSafe,
      fuelLevel: input.fuelLevel,
      overallStatus: input.overallStatus,
      followUpStatus,
      followUpNote: '',
      notes: cleanStr(input.notes, 1000),
      issueCount,
      passedCount,
      totalItems,
      checklist: sanitizedChecklist,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(vehicleRef, {
      currentOdometer: nextVehicleOdometer,
      operationalStatus: nextOperationalStatus,
      lastInspectionDate: cleanStr(input.inspectionDate, 30),
      lastInspectorName: cleanStr(input.inspectorName, 80),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return inspectionRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateInspectionFollowUp(
  inspectionId: string,
  followUpStatus: FollowUpStatus,
  followUpNote: string,
): Promise<void> {
  const path = `inspections/${inspectionId}`;
  try {
    await updateDoc(doc(db, 'inspections', inspectionId), {
      followUpStatus,
      followUpNote: cleanStr(followUpNote, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInspection(inspectionId: string): Promise<void> {
  const path = `inspections/${inspectionId}`;
  try {
    await deleteDoc(doc(db, 'inspections', inspectionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function buildChecklistWithIssues(
  issues: Record<string, { status: 'perlu_cek' | 'rusak'; note: string }>,
): ChecklistItem[] {
  return DAILY_CHECKLIST_TEMPLATE.map((item) => {
    const override = issues[item.id];
    return {
      id: item.id,
      category: item.category,
      label: item.label,
      status: override ? override.status : 'baik',
      note: override ? override.note : '',
    };
  });
}

export async function seedSampleFleetData(uid: string): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const prefix = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'user';

  const pdfFleet = [
    {
      id: `unit_${prefix}_cdd_long`,
      plateNumber: 'CDD LONG',
      brandModel: 'CDD LONG',
      assignedDriver: 'BANG AL - BAYU',
      year: 2022,
      color: 'Kuning / Putih',
      vehicleType: 'Truck' as VehicleType,
      currentOdometer: 64200,
      operationalStatus: 'ready' as OperationalStatus,
    },
    {
      id: `unit_${prefix}_cde_long`,
      plateNumber: 'CDE LONG',
      brandModel: 'CDE LONG (CANTER)',
      assignedDriver: 'RIAN',
      year: 2023,
      color: 'Kuning',
      vehicleType: 'Truck' as VehicleType,
      currentOdometer: 48950,
      operationalStatus: 'ready' as OperationalStatus,
    },
    {
      id: `unit_${prefix}_cde_canter`,
      plateNumber: 'CDE CANTER',
      brandModel: 'CDE (CANTER)',
      assignedDriver: 'ADIT - REYNALDY',
      year: 2022,
      color: 'Kuning',
      vehicleType: 'Truck' as VehicleType,
      currentOdometer: 57300,
      operationalStatus: 'attention' as OperationalStatus,
    },
    {
      id: `unit_${prefix}_granmax_pfg`,
      plateNumber: 'GRANMAX PFG',
      brandModel: 'GRANMAX (PFG)',
      assignedDriver: 'JANGE/ANGGA',
      year: 2023,
      color: 'Putih',
      vehicleType: 'Van' as VehicleType,
      currentOdometer: 39410,
      operationalStatus: 'ready' as OperationalStatus,
    },
    {
      id: `unit_${prefix}_granmax_byq`,
      plateNumber: 'GRANMAX BYQ',
      brandModel: 'GRANMAX (BYQ)',
      assignedDriver: 'RENDI',
      year: 2023,
      color: 'Silver',
      vehicleType: 'Van' as VehicleType,
      currentOdometer: 34820,
      operationalStatus: 'ready' as OperationalStatus,
    },
    {
      id: `unit_${prefix}_carry_racing`,
      plateNumber: 'CARRY RACING',
      brandModel: 'CARRY RACING',
      assignedDriver: 'RIFKY',
      year: 2024,
      color: 'Hitam',
      vehicleType: 'Pickup' as VehicleType,
      currentOdometer: 21540,
      operationalStatus: 'ready' as OperationalStatus,
    },
  ];

  try {
    const batch = writeBatch(db);
    for (const v of pdfFleet) {
      batch.set(doc(db, 'vehicles', v.id), {
        ownerId: uid,
        plateNumber: v.plateNumber,
        brandModel: v.brandModel,
        assignedDriver: v.assignedDriver,
        year: v.year,
        color: v.color,
        vehicleType: v.vehicleType,
        currentOdometer: v.currentOdometer,
        operationalStatus: v.operationalStatus,
        lastInspectionDate: today,
        lastInspectorName: v.assignedDriver,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const logDocId = `${v.id}_${today}`;
      const isCanterIssue = v.plateNumber === 'CDE CANTER';
      batch.set(doc(db, 'daily_logs', logDocId), {
        ownerId: uid,
        vehicleId: v.id,
        logDate: today,
        unitName: v.brandModel,
        driverName: v.assignedDriver,
        startWarmup: true,
        airRadiator: 'baik',
        airAki: 'baik',
        tekananBan: isCanterIssue ? 'kurang' : 'baik',
        minyakRem: 'baik',
        bbm: isCanterIssue ? '1/2' : '3/4',
        closeCleanParked: false,
        notes: isCanterIssue ? 'Tambah angin ban belakang sebelum jalan' : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const clReady = buildChecklistWithIssues({});
    batch.set(doc(db, 'inspections', `seed_${prefix}_rep_cdd`), {
      ownerId: uid,
      vehicleId: pdfFleet[0].id,
      plateNumber: pdfFleet[0].plateNumber,
      vehicleName: pdfFleet[0].brandModel,
      inspectionDate: today,
      shift: 'Pagi',
      inspectorName: pdfFleet[0].assignedDriver,
      odometer: pdfFleet[0].currentOdometer,
      fuelLevel: '3/4',
      overallStatus: 'layak',
      followUpStatus: 'not_needed',
      followUpNote: '',
      notes: 'Pemanasan mesin pagi selesai, siap kirim.',
      issueCount: 0,
      passedCount: clReady.length,
      totalItems: clReady.length,
      checklist: clReady,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'vehicles/seed');
  }
}
