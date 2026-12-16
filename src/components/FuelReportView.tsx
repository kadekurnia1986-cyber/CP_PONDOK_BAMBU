import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CarFront,
  Download,
  ExternalLink,
  Fuel,
  ImageIcon,
  LocateFixed,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { FuelLog, Vehicle } from '../types/inspection';
import {
  deleteFuelProofPhoto,
  uploadFuelProofPhoto,
  type FuelLogInput,
} from '../services/fleetService';
import { FuelLocationMap } from './FuelLocationMap';

interface FuelReportViewProps {
  vehicles: Vehicle[];
  fuelLogs: FuelLog[];
  isLoading: boolean;
  onCreateFuelLog: (input: FuelLogInput) => Promise<void>;
  onUpdateFuelLog: (fuelLogId: string, input: FuelLogInput) => Promise<void>;
  onDeleteFuelLog: (fuelLogId: string, photoUrl?: string) => Promise<void>;
  onNavigateVehicles: () => void;
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function parseCoord(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function FuelReportView({
  vehicles,
  fuelLogs,
  isLoading,
  onCreateFuelLog,
  onUpdateFuelLog,
  onDeleteFuelLog,
  onNavigateVehicles,
}: FuelReportViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formVehicleId, setFormVehicleId] = useState<string>('');
  const [formDriver, setFormDriver] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(today);
  const [formKeterangan, setFormKeterangan] = useState<string>('');
  const [formRp, setFormRp] = useState<string>('');
  const [formLiters, setFormLiters] = useState<string>('');
  const [formOdometer, setFormOdometer] = useState<string>('0');
  const [formPhotoUrl, setFormPhotoUrl] = useState<string>('');
  const [originalPhotoUrl, setOriginalPhotoUrl] = useState<string>('');
  const [pendingUploadedUrl, setPendingUploadedUrl] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [formLat, setFormLat] = useState<string>('');
  const [formLng, setFormLng] = useState<string>('');
  const [isLocatingGps, setIsLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewLog, setPreviewLog] = useState<FuelLog | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fuelLogs.filter((item) => {
      if (vehicleFilter !== 'all' && item.vehicleId !== vehicleFilter) return false;
      if (dateFilter && item.fillDate !== dateFilter) return false;
      if (q) {
        const hay = `${item.unitName} ${item.plateNumber} ${item.driverName} ${item.keterangan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [fuelLogs, searchQuery, vehicleFilter, dateFilter]);

  const totals = useMemo(() => {
    let totalRp = 0;
    let totalLiters = 0;
    for (const row of filtered) {
      totalRp += row.amountRp;
      totalLiters += row.liters;
    }
    return {
      totalRp,
      totalLiters,
      count: filtered.length,
      avgPerLiter: totalLiters > 0 ? totalRp / totalLiters : 0,
    };
  }, [filtered]);

  const parsedFormLat = parseCoord(formLat);
  const parsedFormLng = parseCoord(formLng);

  const openAddModal = () => {
    const first = vehicles[0];
    setEditingId(null);
    setFormVehicleId(first?.id || '');
    setFormDriver(first?.assignedDriver || '');
    setFormDate(today);
    setFormKeterangan('');
    setFormRp('');
    setFormLiters('');
    setFormOdometer(first ? String(first.currentOdometer) : '0');
    setFormPhotoUrl('');
    setOriginalPhotoUrl('');
    setPendingUploadedUrl(null);
    setFormLat('');
    setFormLng('');
    setGpsError(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (row: FuelLog) => {
    setEditingId(row.id);
    setFormVehicleId(row.vehicleId);
    setFormDriver(row.driverName);
    setFormDate(row.fillDate);
    setFormKeterangan(row.keterangan);
    setFormRp(String(row.amountRp));
    setFormLiters(String(row.liters));
    setFormOdometer(String(row.odometer));
    setFormPhotoUrl(row.photoUrl || '');
    setOriginalPhotoUrl(row.photoUrl || '');
    setPendingUploadedUrl(null);
    setFormLat(typeof row.latitude === 'number' ? row.latitude.toFixed(6) : '');
    setFormLng(typeof row.longitude === 'number' ? row.longitude.toFixed(6) : '');
    setGpsError(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (pendingUploadedUrl) {
      void deleteFuelProofPhoto(pendingUploadedUrl);
      setPendingUploadedUrl(null);
    }
    setModalOpen(false);
  };

  const handleVehicleChange = (newVehicleId: string) => {
    setFormVehicleId(newVehicleId);
    const v = vehicles.find((item) => item.id === newVehicleId);
    if (v) {
      if (!editingId) {
        setFormDriver(v.assignedDriver || '');
      }
      setFormOdometer(String(v.currentOdometer));
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar (JPG, PNG, atau WebP) untuk bukti isi BBM.');
      return;
    }

    setErrorMsg(null);
    setIsUploadingPhoto(true);
    try {
      const uploadedUrl = await uploadFuelProofPhoto(file);
      if (pendingUploadedUrl && pendingUploadedUrl !== uploadedUrl) {
        void deleteFuelProofPhoto(pendingUploadedUrl);
      }
      setPendingUploadedUrl(uploadedUrl);
      setFormPhotoUrl(uploadedUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto bukti BBM.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemoveFormPhoto = () => {
    if (pendingUploadedUrl) {
      void deleteFuelProofPhoto(pendingUploadedUrl);
      setPendingUploadedUrl(null);
    }
    setFormPhotoUrl('');
  };

  const handleCaptureGps = () => {
    setGpsError(null);
    if (!('geolocation' in navigator)) {
      setGpsError('Perangkat atau browser ini tidak mendukung GPS.');
      return;
    }

    setIsLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormLat(position.coords.latitude.toFixed(6));
        setFormLng(position.coords.longitude.toFixed(6));
        setIsLocatingGps(false);
      },
      (geoErr) => {
        setIsLocatingGps(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsError('Izin akses lokasi ditolak. Aktifkan izin lokasi atau pilih titik di peta.');
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setGpsError('Waktu pengambilan sinyal GPS habis. Silakan coba lagi atau pilih titik di peta.');
        } else {
          setGpsError('Lokasi GPS tidak tersedia saat ini. Pilih titik langsung di peta.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const selectedVehicle = vehicles.find((v) => v.id === formVehicleId) || vehicles[0];
    if (!selectedVehicle) {
      setErrorMsg('Pilih kendaraan terlebih dahulu.');
      return;
    }
    if (!formKeterangan.trim()) {
      setErrorMsg('Keterangan pengisian BBM wajib diisi.');
      return;
    }
    const rpVal = Number(formRp);
    const literVal = Number(formLiters);
    const odoVal = Number(formOdometer);

    if (!Number.isFinite(rpVal) || rpVal < 0) {
      setErrorMsg('Nominal Rp harus angka valid minimal 0.');
      return;
    }
    if (!Number.isFinite(literVal) || literVal <= 0) {
      setErrorMsg('Jumlah Liter harus lebih dari 0.');
      return;
    }

    const latRaw = formLat.trim();
    const lngRaw = formLng.trim();
    let finalLat: number | null = null;
    let finalLng: number | null = null;

    if (latRaw || lngRaw) {
      const latNum = Number(latRaw);
      const lngNum = Number(lngRaw);
      if (
        !latRaw ||
        !lngRaw ||
        !Number.isFinite(latNum) ||
        !Number.isFinite(lngNum) ||
        latNum < -90 ||
        latNum > 90 ||
        lngNum < -180 ||
        lngNum > 180
      ) {
        setErrorMsg(
          'Koordinat Latitude (-90 s.d. 90) dan Longitude (-180 s.d. 180) harus diisi keduanya secara valid.',
        );
        return;
      }
      finalLat = Number(latNum.toFixed(6));
      finalLng = Number(lngNum.toFixed(6));
    }

    setIsSaving(true);
    try {
      const payload: FuelLogInput = {
        vehicle: selectedVehicle,
        driverName: formDriver.trim() || selectedVehicle.assignedDriver || '-',
        fillDate: formDate,
        keterangan: formKeterangan.trim(),
        amountRp: rpVal,
        liters: literVal,
        odometer: Number.isFinite(odoVal) && odoVal >= 0 ? odoVal : 0,
        photoUrl: formPhotoUrl.trim() || null,
        latitude: finalLat,
        longitude: finalLng,
      };
      if (editingId) {
        await onUpdateFuelLog(editingId, payload);
        if (originalPhotoUrl && originalPhotoUrl !== formPhotoUrl) {
          void deleteFuelProofPhoto(originalPhotoUrl);
        }
      } else {
        await onCreateFuelLog(payload);
      }
      setPendingUploadedUrl(null);
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan laporan isi BBM.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Tanggal',
      'Unit',
      'Driver',
      'Keterangan',
      'Latitude',
      'Longitude',
      'Foto Bukti BBM',
      'Odometer (km)',
      'Liter',
      'Rp',
    ];
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filtered.map((r) =>
        [
          r.fillDate,
          r.unitName,
          r.driverName,
          r.keterangan,
          typeof r.latitude === 'number' ? r.latitude.toFixed(6) : '',
          typeof r.longitude === 'number' ? r.longitude.toFixed(6) : '',
          r.photoUrl ? `${origin}${r.photoUrl}` : '',
          r.odometer,
          r.liters,
          r.amountRp,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-isi-bbm-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (vehicles.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
        <CarFront className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Daftarkan Unit Mobil Terlebih Dahulu
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Tambahkan daftar mobil operasional atau muat 6 unit mobil dari halaman Data Harian sebelum mencatat laporan isi BBM.
        </p>
        <button
          type="button"
          onClick={onNavigateVehicles}
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
        >
          <CarFront className="w-4 h-4" />
          <span>Buka Daftar Mobil</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Print Header */}
      <div className="hidden print:block pb-4 border-b-2 border-slate-900">
        <h1 className="font-display text-xl font-bold text-slate-900">
          CP PONDOK BAMBU — LAPORAN ISI BBM
        </h1>
        <p className="text-xs font-mono text-slate-700 mt-1">
          Total: {formatRupiah(totals.totalRp)} · {totals.totalLiters.toLocaleString('id-ID', { maximumFractionDigits: 2 })} Liter ({totals.count} pengisian)
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-indigo-800">Total Biaya BBM</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-indigo-950 tabular-nums">
            {formatRupiah(totals.totalRp)}
          </p>
          <p className="mt-1 text-xs text-indigo-700/80">Sesuai filter aktif</p>
        </div>

        <div className="bg-sky-50/80 border border-sky-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-sky-800">Total Volume (Liter)</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-sky-800 tabular-nums">
            {totals.totalLiters.toLocaleString('id-ID', { maximumFractionDigits: 2 })} L
          </p>
          <p className="mt-1 text-xs text-sky-700/80">Akumulasi pengisian</p>
        </div>

        <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-emerald-800">Rata-rata Harga / Liter</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-900 tabular-nums">
            {totals.avgPerLiter > 0 ? formatRupiah(totals.avgPerLiter) : 'Rp 0'}
          </p>
          <p className="mt-1 text-xs text-emerald-700/80">Perbandingan Rp / Liter</p>
        </div>

        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-amber-800">Total Transaksi</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-900 tabular-nums">
            {totals.count}
          </p>
          <p className="mt-1 text-xs text-amber-700/80">Catatan isi BBM</p>
        </div>
      </div>

      {/* Filter & Actions Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari keterangan, unit, driver..."
              className="w-full h-9 pl-9 pr-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>

          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            aria-label="Filter unit mobil"
            className="h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">Semua Unit Mobil</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.brandModel}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter tanggal isi BBM"
            className="h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-700 focus:outline-none focus:border-blue-700"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="text-xs text-slate-500 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
            >
              Reset Tanggal
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh CSV</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 h-9 px-4 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Isi BBM</span>
          </button>
        </div>
      </div>

      {/* Fuel Logs Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:border-slate-400">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Fuel className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800">
              {fuelLogs.length === 0
                ? 'Belum ada catatan isi BBM'
                : 'Tidak ada data isi BBM yang cocok dengan filter'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              {fuelLogs.length === 0
                ? 'Catat setiap pengisian BBM lengkap dengan keterangan, foto bukti, titik lokasi Long/Lat, nominal Rp, dan liter.'
                : 'Ubah kata kunci pencarian atau pilih tanggal lain.'}
            </p>
            {fuelLogs.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Isi BBM Pertama</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Unit & Driver</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4">Bukti Foto</th>
                  <th className="py-3 px-4">Lokasi (Long/Lat)</th>
                  <th className="py-3 px-4 text-right">Odometer</th>
                  <th className="py-3 px-4 text-right">Liter</th>
                  <th className="py-3 px-4 text-right">Rp</th>
                  <th className="py-3 px-4 text-right print:hidden">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((row) => {
                  const hasCoords =
                    typeof row.latitude === 'number' && typeof row.longitude === 'number';
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-900 tabular-nums whitespace-nowrap">
                        {row.fillDate}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">{row.unitName}</div>
                        <div className="text-slate-500 mt-0.5">{row.driverName}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-800 min-w-[180px] max-w-sm">
                        {row.keterangan}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.photoUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewLog(row)}
                            title="Lihat foto bukti & lokasi"
                            className="group relative inline-flex items-center gap-2 cursor-pointer"
                          >
                            <img
                              src={row.photoUrl}
                              alt={`Bukti BBM ${row.unitName}`}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 group-hover:border-blue-700 transition-colors"
                            />
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {hasCoords ? (
                          <button
                            type="button"
                            onClick={() => setPreviewLog(row)}
                            className="inline-flex items-center gap-1.5 text-left font-mono text-[11px] text-blue-700 hover:text-blue-900 hover:underline tabular-nums cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {row.latitude!.toFixed(5)}, {row.longitude!.toFixed(5)}
                            </span>
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {row.odometer.toLocaleString('id-ID')} km
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {row.liters.toLocaleString('id-ID', { maximumFractionDigits: 2 })} L
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(row.amountRp)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            aria-label={`Ubah catatan BBM ${row.unitName}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId !== row.id ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(row.id)}
                              aria-label={`Hapus catatan BBM ${row.unitName}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-2 py-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteFuelLog(row.id, row.photoUrl);
                                  setConfirmDeleteId(null);
                                }}
                                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-slate-600 ml-1 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
                  <td colSpan={6} className="py-3 px-4 text-right">
                    Total Keseluruhan ({totals.count} pengisian)
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {totals.totalLiters.toLocaleString('id-ID', { maximumFractionDigits: 2 })} L
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(totals.totalRp)}
                  </td>
                  <td className="py-3 px-4 print:hidden" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Fuel Log Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Laporan Isi BBM' : 'Catat Isi BBM Baru'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup formulir BBM"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Isi BBM
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Mobil
                  </label>
                  <select
                    value={formVehicleId}
                    onChange={(e) => handleVehicleChange(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-blue-700"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.brandModel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Driver
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={formDriver}
                    onChange={(e) => setFormDriver(e.target.value)}
                    placeholder="Nama driver"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Odometer (km)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000000}
                    value={formOdometer}
                    onChange={(e) => setFormOdometer(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  required
                  maxLength={300}
                  value={formKeterangan}
                  onChange={(e) => setFormKeterangan(e.target.value)}
                  placeholder="Contoh: Isi Dexlite SPBU Pondok Bambu / Rute Pengiriman"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100000000}
                    required
                    value={formRp}
                    onChange={(e) => setFormRp(e.target.value)}
                    placeholder="250000"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jumlah (Liter)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0.1}
                    max={5000}
                    required
                    value={formLiters}
                    onChange={(e) => setFormLiters(e.target.value)}
                    placeholder="25.5"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              {/* Foto Bukti Isi BBM */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="block text-xs font-semibold text-slate-800">
                    Foto Bukti Isi BBM (Struk / Dispenser SPBU)
                  </label>
                  {formPhotoUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveFormPhoto}
                      className="text-xs text-red-700 hover:underline cursor-pointer"
                    >
                      Hapus Foto
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  capture="environment"
                  onChange={handlePhotoSelect}
                  className="hidden"
                />

                {formPhotoUrl ? (
                  <div className="flex items-center gap-4 p-3 border border-slate-200 rounded-lg bg-slate-50">
                    <img
                      src={formPhotoUrl}
                      alt="Pratinjau foto bukti BBM"
                      className="w-20 h-20 rounded-lg object-cover border border-slate-300 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900">Foto bukti siap disimpan</p>
                      <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                        {formPhotoUrl}
                      </p>
                      <button
                        type="button"
                        disabled={isUploadingPhoto}
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>{isUploadingPhoto ? 'Mengunggah...' : 'Ganti Foto'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isUploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-5 px-4 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100/70 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Camera className="w-5 h-5 text-blue-700" />
                    <span className="text-xs font-semibold text-slate-800">
                      {isUploadingPhoto
                        ? 'Mengunggah foto bukti BBM...'
                        : 'Ambil Foto Kamera / Pilih Gambar Bukti BBM'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Format JPG, PNG, atau WebP (otomatis diperkecil agar cepat diunggah)
                    </span>
                  </button>
                )}
              </div>

              {/* Long/Lat Titik Lokasi */}
              <div className="pt-2 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-800">
                      Titik Lokasi Long/Lat Pengisian BBM
                    </label>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Ambil posisi GPS otomatis, isi angka koordinat, atau klik pada peta untuk menandai titik lokasi.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCaptureGps}
                    disabled={isLocatingGps}
                    className="inline-flex items-center gap-1.5 h-8 px-3 bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold rounded-lg hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    <span>{isLocatingGps ? 'Mencari GPS...' : 'Ambil Lokasi GPS'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Latitude (Garis Lintang)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={-90}
                      max={90}
                      value={formLat}
                      onChange={(e) => setFormLat(e.target.value)}
                      placeholder="-6.235500"
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-mono tabular-nums focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Longitude (Garis Bujur)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={-180}
                      max={180}
                      value={formLng}
                      onChange={(e) => setFormLng(e.target.value)}
                      placeholder="106.900500"
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg text-xs font-mono tabular-nums focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>

                {gpsError && (
                  <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900">
                    {gpsError}
                  </div>
                )}

                <FuelLocationMap
                  latitude={parsedFormLat}
                  longitude={parsedFormLng}
                  interactive={true}
                  heightClassName="h-52"
                  onSelectLocation={(lat, lng) => {
                    setFormLat(lat.toFixed(6));
                    setFormLng(lng.toFixed(6));
                    setGpsError(null);
                  }}
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploadingPhoto}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Laporan BBM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Proof Photo & Location Lightbox Modal */}
      {previewLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                  Bukti & Titik Lokasi Isi BBM — {previewLog.unitName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {previewLog.fillDate} · {previewLog.driverName} · {previewLog.liters.toLocaleString('id-ID', { maximumFractionDigits: 2 })} L · {formatRupiah(previewLog.amountRp)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLog(null)}
                aria-label="Tutup pratinjau bukti"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                <span className="font-semibold text-slate-900">Keterangan: </span>
                {previewLog.keterangan}
              </div>

              {previewLog.photoUrl ? (
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2">
                    <ImageIcon className="w-4 h-4 text-blue-700" />
                    <span>Foto Bukti Pengisian BBM</span>
                  </div>
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
                    <img
                      src={previewLog.photoUrl}
                      alt={`Bukti isi BBM ${previewLog.unitName}`}
                      className="w-full max-h-80 object-contain mx-auto"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-4 border border-dashed border-slate-300 rounded-lg text-center text-xs text-slate-500">
                  Belum ada foto bukti BBM pada catatan ini.
                </div>
              )}

              {typeof previewLog.latitude === 'number' && typeof previewLog.longitude === 'number' ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <MapPin className="w-4 h-4 text-blue-700" />
                      <span>
                        Titik Lokasi:{' '}
                        <span className="font-mono tabular-nums text-slate-900">
                          {previewLog.latitude.toFixed(6)}, {previewLog.longitude.toFixed(6)}
                        </span>
                      </span>
                    </div>
                    <a
                      href={`https://www.google.com/maps?q=${previewLog.latitude},${previewLog.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                    >
                      <span>Buka di Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <FuelLocationMap
                    latitude={previewLog.latitude}
                    longitude={previewLog.longitude}
                    interactive={false}
                    heightClassName="h-64"
                  />
                </div>
              ) : (
                <div className="p-4 border border-dashed border-slate-300 rounded-lg text-center text-xs text-slate-500">
                  Koordinat Long/Lat belum dicatat pada laporan ini.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
