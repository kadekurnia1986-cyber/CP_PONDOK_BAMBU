export type VehicleType = 'MPV' | 'SUV' | 'Sedan' | 'Pickup' | 'Van' | 'Minibus' | 'Truck';
export type OperationalStatus = 'ready' | 'attention' | 'maintenance';
export type InspectionShift = 'Pagi' | 'Siang' | 'Malam';
export type FuelLevel = 'Penuh' | '3/4' | '1/2' | '1/4' | 'Cadangan';
export type DailyFuelLevel = 'Penuh' | '3/4' | '1/2' | '1/4' | 'Habis';
export type DailyCheckStatus = 'baik' | 'kurang' | 'masalah';
export type ChecklistItemStatus = 'baik' | 'perlu_cek' | 'rusak';
export type OverallStatus = 'layak' | 'catatan' | 'tidak_layak';
export type FollowUpStatus = 'open' | 'resolved' | 'not_needed';

export interface ChecklistItem {
  id: string;
  category: string;
  label: string;
  status: ChecklistItemStatus;
  note: string;
}

export interface Vehicle {
  id: string;
  ownerId: string;
  plateNumber: string;
  brandModel: string;
  year: number;
  color: string;
  vehicleType: VehicleType;
  assignedDriver?: string;
  currentOdometer: number;
  operationalStatus: OperationalStatus;
  lastInspectionDate?: string;
  lastInspectorName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyLog {
  id: string;
  ownerId: string;
  vehicleId: string;
  logDate: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FuelLog {
  id: string;
  ownerId: string;
  vehicleId: string;
  plateNumber: string;
  unitName: string;
  driverName: string;
  fillDate: string;
  keterangan: string;
  amountRp: number;
  liters: number;
  odometer: number;
  photoUrl?: string;
  latitude?: number;
  longitude?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WashType =
  | 'Cuci Body & Bak'
  | 'Cuci Lengkap + Kolong'
  | 'Cuci Kabin & Interior'
  | 'Bilas Cepat';

export type WashCleanlinessStatus = 'bersih_maksimal' | 'cukup_bersih' | 'perlu_ulang';

export interface WashLog {
  id: string;
  ownerId: string;
  vehicleId: string;
  plateNumber: string;
  unitName: string;
  driverName: string;
  washDate: string;
  washType: WashType;
  locationName: string;
  costRp: number;
  cleanlinessStatus: WashCleanlinessStatus;
  notes: string;
  photoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InspectionReport {
  id: string;
  ownerId: string;
  vehicleId: string;
  plateNumber: string;
  vehicleName: string;
  inspectionDate: string;
  shift: InspectionShift;
  inspectorName: string;
  odometer: number;
  fuelLevel: FuelLevel;
  overallStatus: OverallStatus;
  followUpStatus: FollowUpStatus;
  followUpNote: string;
  notes: string;
  issueCount: number;
  passedCount: number;
  totalItems: number;
  checklist: ChecklistItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChecklistTemplateItem {
  id: string;
  category: string;
  label: string;
}

export const CHECKLIST_CATEGORIES = [
  'Eksterior & Ban',
  'Lampu & Kelistrikan',
  'Mesin & Cairan',
  'Rem & Kemudi',
  'Kabin & Keselamatan',
] as const;

export const DAILY_CHECKLIST_TEMPLATE: ChecklistTemplateItem[] = [
  { id: 'ext_body', category: 'Eksterior & Ban', label: 'Kondisi bodi, bumper & pintu' },
  { id: 'ext_front_tires', category: 'Eksterior & Ban', label: 'Tekanan & ketebalan ban depan' },
  { id: 'ext_rear_tires', category: 'Eksterior & Ban', label: 'Tekanan & ketebalan ban belakang' },
  { id: 'ext_glass_wiper', category: 'Eksterior & Ban', label: 'Kaca depan & karet wiper' },
  { id: 'ext_mirrors', category: 'Eksterior & Ban', label: 'Kaca spion kiri, kanan & tengah' },
  { id: 'elec_headlight', category: 'Lampu & Kelistrikan', label: 'Lampu utama (dekat & jauh)' },
  { id: 'elec_brake_turn', category: 'Lampu & Kelistrikan', label: 'Lampu rem, sein & mundur' },
  { id: 'elec_horn', category: 'Lampu & Kelistrikan', label: 'Klakson berfungsi normal' },
  { id: 'elec_dash', category: 'Lampu & Kelistrikan', label: 'Indikator panel instrumen / dashboard' },
  { id: 'elec_battery', category: 'Lampu & Kelistrikan', label: 'Kondisi aki & terminal kelistrikan' },
  { id: 'eng_oil', category: 'Mesin & Cairan', label: 'Level & kondisi oli mesin' },
  { id: 'eng_coolant', category: 'Mesin & Cairan', label: 'Air radiator & tabung cadangan coolant' },
  { id: 'eng_brake_fluid', category: 'Mesin & Cairan', label: 'Level minyak rem' },
  { id: 'eng_washer', category: 'Mesin & Cairan', label: 'Air pembersih kaca (washer fluid)' },
  { id: 'eng_leaks', category: 'Mesin & Cairan', label: 'Bebas rembesan oli atau cairan bawah mesin' },
  { id: 'brk_main', category: 'Rem & Kemudi', label: 'Respons & pakem rem utama' },
  { id: 'brk_handbrake', category: 'Rem & Kemudi', label: 'Rem tangan / rem parkir' },
  { id: 'brk_steering', category: 'Rem & Kemudi', label: 'Kemudi & power steering stabil' },
  { id: 'brk_suspension', category: 'Rem & Kemudi', label: 'Suspensi & suara kaki-kaki normal' },
  { id: 'cab_ac', category: 'Kabin & Keselamatan', label: 'Pendingin kabin (AC) & sirkulasi udara' },
  { id: 'cab_seatbelt', category: 'Kabin & Keselamatan', label: 'Sabuk pengaman pengemudi & penumpang' },
  { id: 'cab_spare_tire', category: 'Kabin & Keselamatan', label: 'Ban serep, dongkrak & kunci roda' },
  { id: 'cab_safety_kit', category: 'Kabin & Keselamatan', label: 'Kotak P3K, segitiga pengaman & APAR' },
  { id: 'cab_docs', category: 'Kabin & Keselamatan', label: 'Kelengkapan STNK, KIR & kartu tol/BBM' },
];

export const VEHICLE_TYPES: VehicleType[] = ['Truck', 'Pickup', 'Van', 'MPV', 'SUV', 'Sedan', 'Minibus'];
export const SHIFTS: InspectionShift[] = ['Pagi', 'Siang', 'Malam'];
export const FUEL_LEVELS: FuelLevel[] = ['Penuh', '3/4', '1/2', '1/4', 'Cadangan'];
export const DAILY_FUEL_LEVELS: DailyFuelLevel[] = ['Penuh', '3/4', '1/2', '1/4', 'Habis'];
export const WASH_TYPES: WashType[] = [
  'Cuci Body & Bak',
  'Cuci Lengkap + Kolong',
  'Cuci Kabin & Interior',
  'Bilas Cepat',
];
