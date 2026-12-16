import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CarFront,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  Printer,
  Save,
  ShieldAlert,
} from 'lucide-react';
import {
  DAILY_FUEL_LEVELS,
  type DailyCheckStatus,
  type DailyFuelLevel,
  type DailyLog,
  type Vehicle,
} from '../types/inspection';
import type { DailyLogDraftRow } from '../services/fleetService';

interface DailySheetViewProps {
  vehicles: Vehicle[];
  dailyLogs: DailyLog[];
  isLoading: boolean;
  isSeeding: boolean;
  onSaveDailyLogs: (
    logDate: string,
    rows: DailyLogDraftRow[],
    existingByVehicleId: Record<string, DailyLog>,
  ) => Promise<void>;
  onSeedPdfFleet: () => Promise<void>;
  onNavigateVehicles: () => void;
}

function shiftDate(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T00:00:00`);
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

function nextCheckStatus(current: DailyCheckStatus): DailyCheckStatus {
  if (current === 'baik') return 'kurang';
  if (current === 'kurang') return 'masalah';
  return 'baik';
}

function StatusCellButton({
  value,
  label,
  onClick,
}: {
  value: DailyCheckStatus;
  label: string;
  onClick: () => void;
}) {
  if (value === 'baik') {
    return (
      <button
        type="button"
        onClick={onClick}
        title={`${label}: Baik (klik untuk ubah)`}
        className="w-full min-h-[34px] px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Baik</span>
      </button>
    );
  }
  if (value === 'kurang') {
    return (
      <button
        type="button"
        onClick={onClick}
        title={`${label}: Kurang / Perlu Tambah (klik untuk ubah)`}
        className="w-full min-h-[34px] px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Kurang</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${label}: Bermasalah (klik untuk ubah)`}
      className="w-full min-h-[34px] px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 text-red-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
    >
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
      <span>Masalah</span>
    </button>
  );
}

function escapeCsv(val: string | boolean): string {
  const s = typeof val === 'boolean' ? (val ? 'Sudah' : 'Belum') : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function DailySheetView({
  vehicles,
  dailyLogs,
  isLoading,
  isSeeding,
  onSaveDailyLogs,
  onSeedPdfFleet,
  onNavigateVehicles,
}: DailySheetViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [drafts, setDrafts] = useState<Record<string, DailyLogDraftRow>>({});
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const logsForDateByVehicle = useMemo(() => {
    const map: Record<string, DailyLog> = {};
    for (const log of dailyLogs) {
      if (log.logDate === selectedDate) {
        map[log.vehicleId] = log;
      }
    }
    return map;
  }, [dailyLogs, selectedDate]);

  // Synchronize draft rows whenever date, vehicles, or persisted logs change
  useEffect(() => {
    const next: Record<string, DailyLogDraftRow> = {};
    vehicles.forEach((v, vIdx) => {
      const saved = logsForDateByVehicle[v.id];
      const defaultUnitName =
        vIdx === 0
          ? 'CARRY RACING'
          : vIdx === 1
            ? 'CDE LONG CANTER'
            : vIdx === 2
              ? 'CDE CANTER'
              : vIdx === 3
                ? 'GRAND MAX'
                : v.brandModel;
      if (saved) {
        next[v.id] = {
          vehicleId: v.id,
          unitName:
            vIdx <= 3 && saved.unitName === v.brandModel ? defaultUnitName : saved.unitName,
          driverName: saved.driverName,
          startWarmup: saved.startWarmup,
          airRadiator: saved.airRadiator,
          airAki: saved.airAki,
          tekananBan: saved.tekananBan,
          minyakRem: saved.minyakRem,
          bbm: saved.bbm,
          closeCleanParked: saved.closeCleanParked,
          notes: saved.notes,
        };
      } else {
        next[v.id] = {
          vehicleId: v.id,
          unitName: defaultUnitName,
          driverName: v.assignedDriver || '-',
          startWarmup: false,
          airRadiator: 'baik',
          airAki: 'baik',
          tekananBan: 'baik',
          minyakRem: 'baik',
          bbm: '3/4',
          closeCleanParked: false,
          notes: '',
        };
      }
    });
    setDrafts(next);
    setHasUnsaved(false);
  }, [vehicles, logsForDateByVehicle, selectedDate]);

  const savedDates = useMemo(() => {
    const set = new Set<string>();
    for (const log of dailyLogs) {
      set.add(log.logDate);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a)).slice(0, 10);
  }, [dailyLogs]);

  const orderedRows = useMemo(
    () => vehicles.map((v) => drafts[v.id]).filter(Boolean) as DailyLogDraftRow[],
    [vehicles, drafts],
  );

  const summary = useMemo(() => {
    let startDone = 0;
    let closeDone = 0;
    let issues = 0;
    for (const row of orderedRows) {
      if (row.startWarmup) startDone += 1;
      if (row.closeCleanParked) closeDone += 1;
      if (
        row.airRadiator !== 'baik' ||
        row.airAki !== 'baik' ||
        row.tekananBan !== 'baik' ||
        row.minyakRem !== 'baik'
      ) {
        issues += 1;
      }
    }
    return { total: orderedRows.length, startDone, closeDone, issues };
  }, [orderedRows]);

  const updateRow = (vehicleId: string, patch: Partial<DailyLogDraftRow>) => {
    setDrafts((prev) => {
      const curr = prev[vehicleId];
      if (!curr) return prev;
      return {
        ...prev,
        [vehicleId]: { ...curr, ...patch },
      };
    });
    setHasUnsaved(true);
  };

  const handleMarkAllGood = () => {
    setDrafts((prev) => {
      const next: Record<string, DailyLogDraftRow> = {};
      for (const [id, row] of Object.entries(prev)) {
        next[id] = {
          ...row,
          startWarmup: true,
          airRadiator: 'baik',
          airAki: 'baik',
          tekananBan: 'baik',
          minyakRem: 'baik',
        };
      }
      return next;
    });
    setHasUnsaved(true);
  };

  const handleSaveAll = async () => {
    if (orderedRows.length === 0) return;
    setIsSaving(true);
    try {
      await onSaveDailyLogs(selectedDate, orderedRows, logsForDateByVehicle);
      setHasUnsaved(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportDailyCsv = () => {
    const headers = [
      'Tanggal',
      'Unit',
      'Driver',
      'Mulai (Panasin Mesin)',
      'Air Radiator',
      'Air Aki',
      'Tekanan Ban',
      'Minyak Rem',
      'BBM',
      'Close (Kebersihan & Parkir)',
      'Catatan',
    ];
    const lines = [
      headers.map(escapeCsv).join(','),
      ...orderedRows.map((r) =>
        [
          selectedDate,
          r.unitName,
          r.driverName,
          r.startWarmup,
          r.airRadiator,
          r.airAki,
          r.tekananBan,
          r.minyakRem,
          r.bbm,
          r.closeCleanParked,
          r.notes,
        ]
          .map(escapeCsv)
          .join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `data-harian-mobil-driver-${selectedDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (vehicles.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 max-w-2xl mx-auto text-center">
        <CarFront className="w-10 h-10 text-blue-700 mx-auto mb-3" />
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Siapkan Daftar Unit Mobil & Driver Harian
        </h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Muat langsung 6 unit armada dan driver sesuai lembar kerja Anda (CDD Long, CDE Long, CDE Canter, GranMax PFG, GranMax BYQ, Carry Racing), atau tambahkan unit kendaraan secara manual.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onSeedPdfFleet}
            disabled={isSeeding}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            <span>{isSeeding ? 'Menyiapkan Data...' : 'Muat 6 Unit Mobil & Driver'}</span>
          </button>
          <button
            type="button"
            onClick={onNavigateVehicles}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Tambah Manual</span>
          </button>
        </div>
      </div>
    );
  }

  const savedCountForDate = Object.keys(logsForDateByVehicle).length;

  return (
    <div className="space-y-5">
      {/* Print Header */}
      <div className="hidden print:block pb-4 border-b-2 border-slate-900">
        <h1 className="font-display text-xl font-bold text-slate-900">
          DATA HARIAN MOBIL DAN DRIVER
        </h1>
        <p className="text-xs font-mono text-slate-700 mt-1">
          Tanggal: {selectedDate} · Total Unit: {summary.total}
        </p>
      </div>

      {/* SOP Banner */}
      <div className="bg-gradient-to-r from-[#453f6c] via-indigo-900 to-blue-800 border border-indigo-950/30 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-white print:bg-none print:text-slate-900 print:border-slate-300">
        <div className="space-y-1">
          <h2 className="font-display text-sm font-bold text-white print:text-slate-900">
            Prosedur Harian Mobil & Driver
          </h2>
          <p className="text-xs text-indigo-100 print:text-slate-700">
            <span className="font-semibold text-emerald-300 print:text-slate-900">Mulai:</span> Start panasin mesin, cek tekanan ban, air radiator, air aki, dan minyak rem.
            <span className="mx-2 text-indigo-300/60" aria-hidden="true">·</span>
            <span className="font-semibold text-sky-300 print:text-slate-900">Close:</span> Cek kebersihan dan parkir di tempatnya.
          </p>
        </div>
        <p className="text-xs font-semibold text-amber-100 bg-amber-500/20 border border-amber-300/35 rounded-lg px-3.5 py-2 shrink-0 print:bg-slate-50 print:text-slate-800 print:border-slate-300">
          Tolong dijaga dan dirawat kendaraannya seperti anak sendiri
        </p>
      </div>

      {/* Toolbar: Date selector + Summary + Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
              aria-label="Tanggal sebelumnya"
              className="h-9 px-2.5 text-slate-600 hover:bg-slate-50 border-r border-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="relative flex items-center px-2.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                aria-label="Pilih tanggal data harian"
                className="h-9 text-xs font-mono text-slate-900 bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
              aria-label="Tanggal berikutnya"
              className="h-9 px-2.5 text-slate-600 hover:bg-slate-50 border-l border-slate-200 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="h-9 px-3 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Hari Ini
            </button>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums pl-1">
            <span>
              Mulai: <strong className="font-mono text-slate-900">{summary.startDone}/{summary.total}</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>
              Close: <strong className="font-mono text-slate-900">{summary.closeDone}/{summary.total}</strong>
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>
              Tersimpan: <strong className="font-mono text-slate-900">{savedCountForDate}/{summary.total}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleMarkAllGood}
            className="inline-flex items-center gap-1.5 h-9 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Tandai Mulai Baik</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 h-9 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={handleExportDailyCsv}
            className="inline-flex items-center gap-1.5 h-9 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh CSV</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isSaving}
            className="inline-flex items-center gap-2 h-9 px-4 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {isSaving
                ? 'Menyimpan...'
                : hasUnsaved
                  ? 'Simpan Perubahan'
                  : 'Simpan Data Harian'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Daily Checklist Table (matching PDF structure) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print:border-slate-400">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3 px-4 min-w-[165px]">Unit</th>
                <th className="py-3 px-3 min-w-[155px]">Driver</th>
                <th className="py-3 px-3 text-center min-w-[105px]">Mulai (Mesin)</th>
                <th className="py-3 px-2.5 text-center min-w-[105px]">Air Radiator</th>
                <th className="py-3 px-2.5 text-center min-w-[95px]">Air Aki</th>
                <th className="py-3 px-2.5 text-center min-w-[105px]">Tekanan Ban</th>
                <th className="py-3 px-2.5 text-center min-w-[105px]">Minyak Rem</th>
                <th className="py-3 px-2.5 min-w-[95px]">BBM</th>
                <th className="py-3 px-3 text-center min-w-[110px]">Close (Parkir)</th>
                <th className="py-3 px-3 min-w-[180px]">Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {orderedRows.map((row) => (
                <tr key={row.vehicleId} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
                    {row.unitName}
                  </td>

                  <td className="py-2.5 px-3">
                    <input
                      type="text"
                      value={row.driverName}
                      maxLength={80}
                      onChange={(e) => updateRow(row.vehicleId, { driverName: e.target.value })}
                      aria-label={`Driver untuk ${row.unitName}`}
                      className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-md text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-700 print:border-0 print:px-0"
                    />
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => updateRow(row.vehicleId, { startWarmup: !row.startWarmup })}
                      className={`w-full min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        row.startWarmup
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {row.startWarmup ? 'Sudah' : 'Belum'}
                    </button>
                  </td>

                  <td className="py-2.5 px-2.5">
                    <StatusCellButton
                      label="Air Radiator"
                      value={row.airRadiator}
                      onClick={() =>
                        updateRow(row.vehicleId, {
                          airRadiator: nextCheckStatus(row.airRadiator),
                        })
                      }
                    />
                  </td>

                  <td className="py-2.5 px-2.5">
                    <StatusCellButton
                      label="Air Aki"
                      value={row.airAki}
                      onClick={() =>
                        updateRow(row.vehicleId, {
                          airAki: nextCheckStatus(row.airAki),
                        })
                      }
                    />
                  </td>

                  <td className="py-2.5 px-2.5">
                    <StatusCellButton
                      label="Tekanan Ban"
                      value={row.tekananBan}
                      onClick={() =>
                        updateRow(row.vehicleId, {
                          tekananBan: nextCheckStatus(row.tekananBan),
                        })
                      }
                    />
                  </td>

                  <td className="py-2.5 px-2.5">
                    <StatusCellButton
                      label="Minyak Rem"
                      value={row.minyakRem}
                      onClick={() =>
                        updateRow(row.vehicleId, {
                          minyakRem: nextCheckStatus(row.minyakRem),
                        })
                      }
                    />
                  </td>

                  <td className="py-2.5 px-2.5">
                    <select
                      value={row.bbm}
                      onChange={(e) =>
                        updateRow(row.vehicleId, { bbm: e.target.value as DailyFuelLevel })
                      }
                      aria-label={`BBM ${row.unitName}`}
                      className="w-full h-[34px] px-2 bg-white border border-slate-200 rounded-md text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-700 print:border-0"
                    >
                      {DAILY_FUEL_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        updateRow(row.vehicleId, { closeCleanParked: !row.closeCleanParked })
                      }
                      className={`w-full min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        row.closeCleanParked
                          ? 'bg-blue-700 text-white hover:bg-blue-800'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {row.closeCleanParked ? 'Sudah' : 'Belum'}
                    </button>
                  </td>

                  <td className="py-2.5 px-3">
                    <input
                      type="text"
                      value={row.notes}
                      maxLength={300}
                      onChange={(e) => updateRow(row.vehicleId, { notes: e.target.value })}
                      placeholder="Catatan kondisi..."
                      aria-label={`Catatan ${row.unitName}`}
                      className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700 print:border-0 print:px-0"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 print:hidden">
          <span>
            Klik kolom Air Radiator, Air Aki, Tekanan Ban, atau Minyak Rem untuk mengganti status (Baik · Kurang · Masalah).
          </span>
          {hasUnsaved && (
            <span className="font-medium text-amber-700">
              Ada perubahan belum disimpan — klik Simpan Perubahan.
            </span>
          )}
        </div>
      </div>

      {/* Quick Date Archive Strip */}
      {savedDates.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3 print:hidden">
          <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Arsip Tanggal Tersimpan:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {savedDates.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                  d === selectedDate
                    ? 'bg-blue-700 text-white font-medium'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
