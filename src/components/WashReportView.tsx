import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CarFront,
  Download,
  Droplets,
  ImageIcon,
  Pencil,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  WASH_TYPES,
  type Vehicle,
  type WashCleanlinessStatus,
  type WashLog,
  type WashType,
} from '../types/inspection';
import {
  deleteWashProofPhoto,
  uploadWashProofPhoto,
  type WashLogInput,
} from '../services/fleetService';

interface WashReportViewProps {
  vehicles: Vehicle[];
  washLogs: WashLog[];
  isLoading: boolean;
  onCreateWashLog: (input: WashLogInput) => Promise<void>;
  onUpdateWashLog: (washLogId: string, input: WashLogInput) => Promise<void>;
  onDeleteWashLog: (washLogId: string, photoUrl?: string) => Promise<void>;
  onNavigateVehicles: () => void;
}

const CLEANLINESS_OPTIONS: {
  value: WashCleanlinessStatus;
  label: string;
  badgeClass: string;
}[] = [
  {
    value: 'bersih_maksimal',
    label: 'Bersih Maksimal',
    badgeClass: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
  {
    value: 'cukup_bersih',
    label: 'Cukup Bersih',
    badgeClass: 'bg-sky-50 border-sky-200 text-sky-800',
  },
  {
    value: 'perlu_ulang',
    label: 'Perlu Cuci Ulang',
    badgeClass: 'bg-amber-50 border-amber-200 text-amber-800',
  },
];

function getCleanlinessMeta(status: WashCleanlinessStatus) {
  return (
    CLEANLINESS_OPTIONS.find((item) => item.value === status) || CLEANLINESS_OPTIONS[0]
  );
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

export function WashReportView({
  vehicles,
  washLogs,
  isLoading,
  onCreateWashLog,
  onUpdateWashLog,
  onDeleteWashLog,
  onNavigateVehicles,
}: WashReportViewProps) {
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
  const [formWashType, setFormWashType] = useState<WashType>('Cuci Body & Bak');
  const [formLocationName, setFormLocationName] = useState<string>('');
  const [formCostRp, setFormCostRp] = useState<string>('0');
  const [formCleanliness, setFormCleanliness] =
    useState<WashCleanlinessStatus>('bersih_maksimal');
  const [formNotes, setFormNotes] = useState<string>('');
  const [formPhotoUrl, setFormPhotoUrl] = useState<string>('');
  const [originalPhotoUrl, setOriginalPhotoUrl] = useState<string>('');
  const [pendingUploadedUrl, setPendingUploadedUrl] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewLog, setPreviewLog] = useState<WashLog | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return washLogs.filter((item) => {
      if (vehicleFilter !== 'all' && item.vehicleId !== vehicleFilter) return false;
      if (dateFilter && item.washDate !== dateFilter) return false;
      if (q) {
        const hay = `${item.unitName} ${item.plateNumber} ${item.driverName} ${item.washType} ${item.locationName} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [washLogs, searchQuery, vehicleFilter, dateFilter]);

  const summary = useMemo(() => {
    let totalCost = 0;
    let withPhoto = 0;
    let maxClean = 0;
    for (const row of filtered) {
      totalCost += row.costRp;
      if (row.photoUrl) withPhoto += 1;
      if (row.cleanlinessStatus === 'bersih_maksimal') maxClean += 1;
    }
    return {
      totalCost,
      count: filtered.length,
      withPhoto,
      maxClean,
    };
  }, [filtered]);

  const openAddModal = () => {
    const first = vehicles[0];
    setEditingId(null);
    setFormVehicleId(first?.id || '');
    setFormDriver(first?.assignedDriver || '');
    setFormDate(today);
    setFormWashType('Cuci Body & Bak');
    setFormLocationName('');
    setFormCostRp('0');
    setFormCleanliness('bersih_maksimal');
    setFormNotes('');
    setFormPhotoUrl('');
    setOriginalPhotoUrl('');
    setPendingUploadedUrl(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (row: WashLog) => {
    setEditingId(row.id);
    setFormVehicleId(row.vehicleId);
    setFormDriver(row.driverName);
    setFormDate(row.washDate);
    setFormWashType(row.washType);
    setFormLocationName(row.locationName);
    setFormCostRp(String(row.costRp));
    setFormCleanliness(row.cleanlinessStatus);
    setFormNotes(row.notes);
    setFormPhotoUrl(row.photoUrl || '');
    setOriginalPhotoUrl(row.photoUrl || '');
    setPendingUploadedUrl(null);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (pendingUploadedUrl) {
      void deleteWashProofPhoto(pendingUploadedUrl);
      setPendingUploadedUrl(null);
    }
    setModalOpen(false);
  };

  const handleVehicleChange = (newVehicleId: string) => {
    setFormVehicleId(newVehicleId);
    const v = vehicles.find((item) => item.id === newVehicleId);
    if (v && !editingId) {
      setFormDriver(v.assignedDriver || '');
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar (JPG, PNG, atau WebP) untuk bukti cuci mobil.');
      return;
    }

    setErrorMsg(null);
    setIsUploadingPhoto(true);
    try {
      const uploadedUrl = await uploadWashProofPhoto(file);
      if (pendingUploadedUrl && pendingUploadedUrl !== uploadedUrl) {
        void deleteWashProofPhoto(pendingUploadedUrl);
      }
      setPendingUploadedUrl(uploadedUrl);
      setFormPhotoUrl(uploadedUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengunggah foto bukti cuci mobil.',
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemoveFormPhoto = () => {
    if (pendingUploadedUrl) {
      void deleteWashProofPhoto(pendingUploadedUrl);
      setPendingUploadedUrl(null);
    }
    setFormPhotoUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const selectedVehicle = vehicles.find((v) => v.id === formVehicleId) || vehicles[0];
    if (!selectedVehicle) {
      setErrorMsg('Pilih unit mobil terlebih dahulu.');
      return;
    }
    if (!formLocationName.trim()) {
      setErrorMsg('Tempat cuci atau lokasi pencucian wajib diisi.');
      return;
    }
    const costVal = Number(formCostRp);
    if (!Number.isFinite(costVal) || costVal < 0) {
      setErrorMsg('Biaya cuci (Rp) harus angka valid minimal 0.');
      return;
    }

    setIsSaving(true);
    try {
      const payload: WashLogInput = {
        vehicle: selectedVehicle,
        driverName: formDriver.trim() || selectedVehicle.assignedDriver || '-',
        washDate: formDate,
        washType: formWashType,
        locationName: formLocationName.trim(),
        costRp: costVal,
        cleanlinessStatus: formCleanliness,
        notes: formNotes.trim(),
        photoUrl: formPhotoUrl.trim() || null,
      };

      if (editingId) {
        await onUpdateWashLog(editingId, payload);
        if (originalPhotoUrl && originalPhotoUrl !== formPhotoUrl) {
          void deleteWashProofPhoto(originalPhotoUrl);
        }
      } else {
        await onCreateWashLog(payload);
      }
      setPendingUploadedUrl(null);
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan laporan cuci mobil.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Tanggal',
      'Unit',
      'Driver',
      'Jenis Cuci',
      'Tempat Cuci / Lokasi',
      'Hasil Kebersihan',
      'Catatan',
      'Foto Bukti Cuci',
      'Biaya (Rp)',
    ];
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filtered.map((r) =>
        [
          r.washDate,
          r.unitName,
          r.driverName,
          r.washType,
          r.locationName,
          getCleanlinessMeta(r.cleanlinessStatus).label,
          r.notes,
          r.photoUrl ? `${origin}${r.photoUrl}` : '',
          r.costRp,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-cuci-mobil-${today}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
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
          Tambahkan daftar mobil operasional atau muat 6 unit mobil dari halaman Data Harian sebelum mencatat laporan cuci mobil.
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
          CP PONDOK BAMBU — LAPORAN CUCI MOBIL & BUKTI FOTO
        </h1>
        <p className="text-xs font-mono text-slate-700 mt-1">
          Total: {summary.count} pencucian · Biaya {formatRupiah(summary.totalCost)} · {summary.withPhoto} foto bukti
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-cyan-50/80 border border-cyan-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-cyan-800">Total Pencucian</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-cyan-950 tabular-nums">
            {summary.count}
          </p>
          <p className="mt-1 text-xs text-cyan-700/80">Sesuai filter aktif</p>
        </div>

        <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-indigo-800">Total Biaya Cuci</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-indigo-950 tabular-nums">
            {formatRupiah(summary.totalCost)}
          </p>
          <p className="mt-1 text-xs text-indigo-700/80">Akumulasi biaya cuci</p>
        </div>

        <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-emerald-800">Bersih Maksimal</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-900 tabular-nums">
            {summary.maxClean}
          </p>
          <p className="mt-1 text-xs text-emerald-700/80">Unit siap tampil rapi</p>
        </div>

        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-5">
          <p className="text-xs font-semibold text-amber-800">Dilengkapi Bukti Foto</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-900 tabular-nums">
            {summary.withPhoto} / {summary.count}
          </p>
          <p className="mt-1 text-xs text-amber-700/80">Dokumentasi visual armada</p>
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
              placeholder="Cari unit, driver, tempat cuci..."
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
            aria-label="Filter tanggal cuci mobil"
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
            <span>Catat Cuci Mobil</span>
          </button>
        </div>
      </div>

      {/* Wash Logs Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:border-slate-400">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Droplets className="w-10 h-10 text-cyan-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800">
              {washLogs.length === 0
                ? 'Belum ada catatan cuci mobil'
                : 'Tidak ada data cuci mobil yang cocok dengan filter'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              {washLogs.length === 0
                ? 'Catat setiap pencucian armada lengkap dengan jenis cuci, tempat cuci, biaya, status kebersihan, dan foto bukti kondisi mobil.'
                : 'Ubah kata kunci pencarian atau pilih tanggal lain.'}
            </p>
            {washLogs.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Cuci Mobil Pertama</span>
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
                  <th className="py-3 px-4">Jenis Cuci & Lokasi</th>
                  <th className="py-3 px-4">Kebersihan</th>
                  <th className="py-3 px-4">Bukti Foto</th>
                  <th className="py-3 px-4 text-right">Biaya (Rp)</th>
                  <th className="py-3 px-4 text-right print:hidden">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((row) => {
                  const statusMeta = getCleanlinessMeta(row.cleanlinessStatus);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-slate-900 tabular-nums whitespace-nowrap">
                        {row.washDate}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">
                          {row.unitName}
                        </div>
                        <div className="text-slate-500 mt-0.5">{row.driverName}</div>
                      </td>
                      <td className="py-3 px-4 min-w-[200px] max-w-sm">
                        <div className="font-semibold text-slate-900">{row.washType}</div>
                        <div className="text-slate-600 mt-0.5">{row.locationName}</div>
                        {row.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{row.notes}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold ${statusMeta.badgeClass}`}
                        >
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>{statusMeta.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {row.photoUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewLog(row)}
                            title="Lihat foto bukti cuci mobil"
                            className="group relative inline-flex items-center gap-2 cursor-pointer"
                          >
                            <img
                              src={row.photoUrl}
                              alt={`Bukti cuci ${row.unitName}`}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 group-hover:border-blue-700 transition-colors"
                            />
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(row.costRp)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap print:hidden">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(row)}
                            aria-label={`Ubah laporan cuci ${row.unitName}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId !== row.id ? (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(row.id)}
                              aria-label={`Hapus laporan cuci ${row.unitName}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-2 py-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteWashLog(row.id, row.photoUrl);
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
                  <td colSpan={5} className="py-3 px-4 text-right">
                    Total Keseluruhan ({summary.count} pencucian)
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatRupiah(summary.totalCost)}
                  </td>
                  <td className="py-3 px-4 print:hidden" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Wash Log Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Laporan Cuci Mobil' : 'Catat Cuci Mobil Baru'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Tutup formulir cuci mobil"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Cuci Mobil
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
                    Driver / Penanggung Jawab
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
                    Jenis Cuci Mobil
                  </label>
                  <select
                    value={formWashType}
                    onChange={(e) => setFormWashType(e.target.value as WashType)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-blue-700"
                  >
                    {WASH_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tempat Cuci / Lokasi
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={formLocationName}
                    onChange={(e) => setFormLocationName(e.target.value)}
                    placeholder="Contoh: Steam Pondok Bambu / Pool CP"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Biaya Cuci (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50000000}
                    required
                    value={formCostRp}
                    onChange={(e) => setFormCostRp(e.target.value)}
                    placeholder="50000"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Hasil Kebersihan
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {CLEANLINESS_OPTIONS.map((opt) => {
                    const active = formCleanliness === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFormCleanliness(opt.value)}
                        className={`h-10 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Contoh: Kolong bersih, bak sudah dikeringkan, karpet kabin dicuci"
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                />
              </div>

              {/* Foto Bukti Cuci Mobil */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="block text-xs font-semibold text-slate-800">
                    Foto Bukti Cuci Mobil (Kondisi Body / Bak / Kabin)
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
                      alt="Pratinjau foto bukti cuci mobil"
                      className="w-20 h-20 rounded-lg object-cover border border-slate-300 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900">
                        Foto bukti cuci siap disimpan
                      </p>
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
                        ? 'Mengunggah foto bukti cuci mobil...'
                        : 'Ambil Foto Kamera / Pilih Gambar Bukti Cuci'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Format JPG, PNG, atau WebP (otomatis diperkecil agar cepat diunggah)
                    </span>
                  </button>
                )}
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
                  {isSaving ? 'Menyimpan...' : 'Simpan Laporan Cuci'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Proof Photo Lightbox Modal */}
      {previewLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:hidden">
          <div className="bg-white w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                  Bukti Cuci Mobil — {previewLog.unitName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {previewLog.washDate} · {previewLog.driverName} · {previewLog.washType} ·{' '}
                  {formatRupiah(previewLog.costRp)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewLog(null)}
                aria-label="Tutup pratinjau bukti cuci"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div>
                  <span className="text-slate-500 block">Tempat Cuci / Lokasi</span>
                  <span className="font-semibold text-slate-900 mt-0.5 block">
                    {previewLog.locationName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Hasil Kebersihan</span>
                  <span className="font-semibold text-slate-900 mt-0.5 block">
                    {getCleanlinessMeta(previewLog.cleanlinessStatus).label}
                  </span>
                </div>
                {previewLog.notes && (
                  <div className="sm:col-span-2 pt-2 border-t border-slate-200">
                    <span className="text-slate-500 block">Catatan</span>
                    <span className="text-slate-800 mt-0.5 block">{previewLog.notes}</span>
                  </div>
                )}
              </div>

              {previewLog.photoUrl ? (
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2">
                    <ImageIcon className="w-4 h-4 text-blue-700" />
                    <span>Foto Bukti Pencucian Armada</span>
                  </div>
                  <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
                    <img
                      src={previewLog.photoUrl}
                      alt={`Bukti cuci mobil ${previewLog.unitName}`}
                      className="w-full max-h-96 object-contain mx-auto"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-4 border border-dashed border-slate-300 rounded-lg text-center text-xs text-slate-500">
                  Belum ada foto bukti cuci mobil pada catatan ini.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
