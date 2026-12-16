import { ArrowRight, CarFront, ClipboardPlus, Database, FileText } from 'lucide-react';
import type { InspectionReport, Vehicle } from '../types/inspection';
import { CHECKLIST_CATEGORIES } from '../types/inspection';
import { OverallStatusLabel, VehicleStatusLabel } from './StatusText';

interface DashboardViewProps {
  vehicles: Vehicle[];
  inspections: InspectionReport[];
  isLoading: boolean;
  isSeeding: boolean;
  onStartInspection: (vehicleId?: string) => void;
  onOpenReport: (report: InspectionReport) => void;
  onNavigateVehicles: () => void;
  onNavigateHistory: () => void;
  onSeedSample: () => void;
}

export function DashboardView({
  vehicles,
  inspections,
  isLoading,
  isSeeding,
  onStartInspection,
  onOpenReport,
  onNavigateVehicles,
  onNavigateHistory,
  onSeedSample,
}: DashboardViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const todayInspections = inspections.filter((r) => r.inspectionDate === today);
  const readyVehicles = vehicles.filter((v) => v.operationalStatus === 'ready').length;
  const openIssues = inspections.filter((r) => r.followUpStatus === 'open').length;

  // Compute category issue breakdown from recent inspections
  const categoryStats = CHECKLIST_CATEGORIES.map((category) => {
    let totalChecks = 0;
    let issues = 0;
    for (const report of inspections.slice(0, 20)) {
      for (const item of report.checklist) {
        if (item.category === category) {
          totalChecks += 1;
          if (item.status !== 'baik') issues += 1;
        }
      }
    }
    const passRate = totalChecks > 0 ? Math.round(((totalChecks - issues) / totalChecks) * 100) : 100;
    return { category, totalChecks, issues, passRate };
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Inspeksi Hari Ini</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {todayInspections.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Tanggal {today}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Unit Siap Operasi</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {readyVehicles} <span className="text-sm font-normal text-slate-400">/ {vehicles.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Kondisi layak jalan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Temuan Perlu Tindak Lanjut</p>
          <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${openIssues > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {openIssues}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Laporan berstatus terbuka
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Laporan Tersimpan</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {inspections.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Riwayat pengecekan armada
          </p>
        </div>
      </div>

      {/* Empty state onboarding when no vehicles yet */}
      {vehicles.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Belum ada kendaraan terdaftar di armada Anda
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Muat langsung 6 unit mobil dan driver sesuai data operasional (CDD Long, CDE Long, CDE Canter, GranMax PFG, GranMax BYQ, Carry Racing) atau tambah unit baru secara manual.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onNavigateVehicles}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <CarFront className="w-4 h-4" />
              <span>Tambah Mobil Pertama</span>
            </button>
            <button
              type="button"
              onClick={onSeedSample}
              disabled={isSeeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>{isSeeding ? 'Memuat...' : 'Muat 6 Unit Mobil & Driver'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main 2-column operational area */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Inspections Table */}
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Laporan Pengecekan Terbaru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik baris laporan untuk melihat detail checklist dan cetak PDF
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {inspections.length === 0 ? (
            <div className="p-10 text-center">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-800">Belum ada laporan pengecekan</p>
              <p className="text-xs text-slate-500 mt-1 mb-5">
                Catat pemeriksaan kondisi mobil pertama Anda hari ini.
              </p>
              {vehicles.length > 0 && (
                <button
                  type="button"
                  onClick={() => onStartInspection()}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                >
                  <ClipboardPlus className="w-4 h-4" />
                  <span>Buat Laporan Pertama</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Tanggal & Shift</th>
                    <th className="py-2.5 px-4">Kendaraan</th>
                    <th className="py-2.5 px-4">Pemeriksa</th>
                    <th className="py-2.5 px-4 text-right">Odometer</th>
                    <th className="py-2.5 px-4 text-right">Temuan</th>
                    <th className="py-2.5 px-4">Kelayakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {inspections.slice(0, 8).map((report) => (
                    <tr
                      key={report.id}
                      onClick={() => onOpenReport(report)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs text-slate-900 tabular-nums">
                          {report.inspectionDate}
                        </span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-600">{report.shift}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {report.plateNumber}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[180px]">
                          {report.vehicleName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {report.inspectorName}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {report.odometer.toLocaleString('id-ID')} km
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {report.issueCount > 0 ? (
                          <span className="text-amber-700 font-medium">{report.issueCount} item</span>
                        ) : (
                          <span className="text-slate-500">0 item</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <OverallStatusLabel status={report.overallStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right column: Fleet readiness + Component health */}
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Status Unit Armada
              </h2>
              <button
                type="button"
                onClick={onNavigateVehicles}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
              >
                Kelola
              </button>
            </div>

            {vehicles.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada unit kendaraan.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {vehicles.slice(0, 5).map((v) => (
                  <div key={v.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-900">{v.plateNumber}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-600 truncate">{v.brandModel}</span>
                      </div>
                      <div className="mt-1">
                        <VehicleStatusLabel status={v.operationalStatus} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartInspection(v.id)}
                      className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Cek Unit
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
              Kesehatan Per Kategori
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Persentase kondisi baik dari 20 inspeksi terakhir
            </p>
            <div className="space-y-3.5">
              {categoryStats.map((stat) => (
                <div key={stat.category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700">{stat.category}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {stat.totalChecks > 0 ? `${stat.passRate}%` : '—'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        stat.passRate >= 90
                          ? 'bg-emerald-600'
                          : stat.passRate >= 75
                            ? 'bg-amber-500'
                            : 'bg-red-600'
                      }`}
                      style={{ width: `${stat.totalChecks > 0 ? stat.passRate : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
