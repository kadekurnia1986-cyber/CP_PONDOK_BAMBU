import { useMemo, useState } from 'react';
import { AlertCircle, CarFront, CheckCheck, CheckCircle2, RotateCcw, Save, ShieldAlert } from 'lucide-react';
import {
  CHECKLIST_CATEGORIES,
  DAILY_CHECKLIST_TEMPLATE,
  FUEL_LEVELS,
  SHIFTS,
  type ChecklistItem,
  type ChecklistItemStatus,
  type FuelLevel,
  type InspectionShift,
  type OverallStatus,
  type Vehicle,
} from '../types/inspection';
import type { InspectionSubmitInput } from '../services/fleetService';

interface InspectionFormViewProps {
  vehicles: Vehicle[];
  initialVehicleId?: string;
  defaultInspectorName: string;
  onSubmit: (input: InspectionSubmitInput) => Promise<void>;
  onNavigateVehicles: () => void;
}

function createInitialChecklist(): ChecklistItem[] {
  return DAILY_CHECKLIST_TEMPLATE.map((t) => ({
    id: t.id,
    category: t.category,
    label: t.label,
    status: 'baik',
    note: '',
  }));
}

export function InspectionFormView({
  vehicles,
  initialVehicleId,
  defaultInspectorName,
  onSubmit,
  onNavigateVehicles,
}: InspectionFormViewProps) {
  const defaultVehicle =
    vehicles.find((v) => v.id === initialVehicleId) || vehicles[0] || null;

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(defaultVehicle?.id || '');
  const [inspectionDate, setInspectionDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [shift, setShift] = useState<InspectionShift>('Pagi');
  const [inspectorName, setInspectorName] = useState<string>(defaultInspectorName);
  const [odometer, setOdometer] = useState<string>(
    defaultVehicle ? String(defaultVehicle.currentOdometer) : '0',
  );
  const [fuelLevel, setFuelLevel] = useState<FuelLevel>('3/4');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(createInitialChecklist);
  const [manualOverall, setManualOverall] = useState<OverallStatus | null>(null);
  const [notes, setNotes] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0] || null,
    [vehicles, selectedVehicleId],
  );

  const handleVehicleChange = (newId: string) => {
    setSelectedVehicleId(newId);
    const v = vehicles.find((item) => item.id === newId);
    if (v) {
      setOdometer(String(v.currentOdometer));
    }
  };

  const counts = useMemo(() => {
    let baik = 0;
    let perluCek = 0;
    let rusak = 0;
    for (const item of checklist) {
      if (item.status === 'baik') baik += 1;
      else if (item.status === 'perlu_cek') perluCek += 1;
      else rusak += 1;
    }
    return { baik, perluCek, rusak };
  }, [checklist]);

  const suggestedOverall: OverallStatus =
    counts.rusak > 0 ? 'tidak_layak' : counts.perluCek > 0 ? 'catatan' : 'layak';

  const activeOverall = manualOverall ?? suggestedOverall;

  const updateItemStatus = (id: string, status: ChecklistItemStatus) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item)),
    );
  };

  const updateItemNote = (id: string, note: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, note } : item)),
    );
  };

  const markCategoryAllGood = (category: string) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.category === category ? { ...item, status: 'baik', note: '' } : item,
      ),
    );
  };

  const handleResetChecklist = () => {
    setChecklist(createInitialChecklist());
    setManualOverall(null);
    setNotes('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedVehicle) {
      setErrorMsg('Pilih kendaraan terlebih dahulu.');
      return;
    }
    if (!inspectorName.trim() || inspectorName.trim().length < 2) {
      setErrorMsg('Nama pemeriksa minimal 2 karakter.');
      return;
    }
    const parsedOdo = Number(odometer);
    if (!Number.isFinite(parsedOdo) || parsedOdo < 0) {
      setErrorMsg('Angka odometer harus valid (minimal 0 km).');
      return;
    }

    setIsSaving(true);
    try {
      await onSubmit({
        vehicle: selectedVehicle,
        inspectionDate,
        shift,
        inspectorName: inspectorName.trim(),
        odometer: parsedOdo,
        fuelLevel,
        overallStatus: activeOverall,
        notes: notes.trim(),
        checklist,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan laporan. Coba lagi.',
      );
      setIsSaving(false);
    }
  };

  if (vehicles.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto">
        <CarFront className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Daftarkan Mobil Terlebih Dahulu
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Anda belum memiliki kendaraan di daftar armada. Tambahkan minimal 1 mobil sebelum membuat laporan pengecekan harian.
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
    <form onSubmit={handleFormSubmit} className="space-y-6 max-w-5xl">
      {/* Header Metadata Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Informasi Kendaraan & Petugas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lengkapi data awal sebelum memulai pengecekan fisik mobil
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetChecklist}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Form</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label htmlFor="vehicleSelect" className="block text-xs font-medium text-slate-700 mb-1.5">
              Pilih Kendaraan
            </label>
            <select
              id="vehicleSelect"
              value={selectedVehicle?.id || ''}
              onChange={(e) => handleVehicleChange(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-700"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plateNumber} — {v.brandModel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="inspectionDate" className="block text-xs font-medium text-slate-700 mb-1.5">
              Tanggal Pengecekan
            </label>
            <input
              id="inspectionDate"
              type="date"
              value={inspectionDate}
              onChange={(e) => setInspectionDate(e.target.value)}
              required
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Shift Operasional
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg h-10">
              {SHIFTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setShift(s)}
                  className={`text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    shift === s
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="inspectorName" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Pengemudi / Pemeriksa
            </label>
            <input
              id="inspectorName"
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              maxLength={80}
              required
              placeholder="Contoh: Budi Santoso"
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label htmlFor="odometerInput" className="block text-xs font-medium text-slate-700 mb-1.5">
              Odometer Saat Ini (km)
            </label>
            <input
              id="odometerInput"
              type="number"
              min={0}
              max={5000000}
              value={odometer}
              onChange={(e) => setOdometer(e.target.value)}
              required
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
            />
          </div>

          <div>
            <label htmlFor="fuelSelect" className="block text-xs font-medium text-slate-700 mb-1.5">
              Indikator BBM
            </label>
            <select
              id="fuelSelect"
              value={fuelLevel}
              onChange={(e) => setFuelLevel(e.target.value as FuelLevel)}
              className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-700"
            >
              {FUEL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div className="flex items-center gap-2 text-emerald-700 font-medium tabular-nums">
            <CheckCircle2 className="w-4 h-4" />
            <span>Baik: {counts.baik}</span>
          </div>
          <div className="flex items-center gap-2 text-amber-700 font-medium tabular-nums">
            <AlertCircle className="w-4 h-4" />
            <span>Perlu Cek: {counts.perluCek}</span>
          </div>
          <div className="flex items-center gap-2 text-red-700 font-medium tabular-nums">
            <ShieldAlert className="w-4 h-4" />
            <span>Rusak: {counts.rusak}</span>
          </div>
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          Total {checklist.length} komponen diperiksa
        </div>
      </div>

      {/* Checklist Sections */}
      <div className="space-y-5">
        {CHECKLIST_CATEGORIES.map((category, catIdx) => {
          const items = checklist.filter((i) => i.category === category);
          return (
            <div key={category} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  0{catIdx + 1}. {category}
                </h3>
                <button
                  type="button"
                  onClick={() => markCategoryAllGood(category)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Tandai Semua Baik</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {items.map((item) => (
                  <div key={item.id} className="px-6 py-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-sm text-slate-800">{item.label}</span>

                      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => updateItemStatus(item.id, 'baik')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            item.status === 'baik'
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Baik
                        </button>
                        <button
                          type="button"
                          onClick={() => updateItemStatus(item.id, 'perlu_cek')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            item.status === 'perlu_cek'
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Perlu Cek
                        </button>
                        <button
                          type="button"
                          onClick={() => updateItemStatus(item.id, 'rusak')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                            item.status === 'rusak'
                              ? 'bg-red-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Rusak
                        </button>
                      </div>
                    </div>

                    {item.status !== 'baik' && (
                      <div className="mt-2.5">
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updateItemNote(item.id, e.target.value)}
                          maxLength={300}
                          placeholder="Tuliskan detail temuan atau kerusakan pada komponen ini..."
                          className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 focus:bg-white"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Final Verdict & Notes */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Kesimpulan Kelayakan Jalan
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                value: 'layak' as OverallStatus,
                label: 'Layak Jalan',
                desc: 'Kendaraan aman beroperasi normal.',
                activeClass: 'border-emerald-600 bg-emerald-50/70 text-emerald-900',
              },
              {
                value: 'catatan' as OverallStatus,
                label: 'Layak dengan Catatan',
                desc: 'Boleh beroperasi, perlu tindak lanjut ringan.',
                activeClass: 'border-amber-600 bg-amber-50/70 text-amber-900',
              },
              {
                value: 'tidak_layak' as OverallStatus,
                label: 'Tidak Layak Jalan',
                desc: 'Harus ditahan untuk perbaikan bengkel.',
                activeClass: 'border-red-600 bg-red-50/70 text-red-900',
              },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setManualOverall(opt.value)}
                className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  activeOverall === opt.value
                    ? opt.activeClass
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="text-sm font-semibold">{opt.label}</div>
                <div className="text-xs opacity-80 mt-0.5">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="generalNotes" className="block text-xs font-medium text-slate-700 mb-1.5">
            Catatan Tambahan & Rekomendasi (Opsional)
          </label>
          <textarea
            id="generalNotes"
            rows={3}
            maxLength={1000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Tambahkan ringkasan kondisi mobil, estimasi servis berkala, atau kebutuhan perlengkapan..."
            className="w-full p-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-blue-700"
          />
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Menyimpan Laporan...' : 'Simpan Laporan Inspeksi'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
