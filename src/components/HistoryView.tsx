import { useMemo, useState } from 'react';
import { Download, FileText, Search } from 'lucide-react';
import type { InspectionReport, OverallStatus, Vehicle } from '../types/inspection';
import { FollowUpStatusLabel, OverallStatusLabel } from './StatusText';

interface HistoryViewProps {
  inspections: InspectionReport[];
  vehicles: Vehicle[];
  onOpenReport: (report: InspectionReport) => void;
  onStartInspection: () => void;
}

type StatusFilter = 'all' | OverallStatus;

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function HistoryView({
  inspections,
  vehicles,
  onOpenReport,
  onStartInspection,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [vehicleFilter, setVehicleFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inspections.filter((r) => {
      if (statusFilter !== 'all' && r.overallStatus !== statusFilter) return false;
      if (vehicleFilter !== 'all' && r.vehicleId !== vehicleFilter) return false;
      if (dateFilter && r.inspectionDate !== dateFilter) return false;
      if (q) {
        const hay = `${r.plateNumber} ${r.vehicleName} ${r.inspectorName} ${r.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inspections, searchQuery, statusFilter, vehicleFilter, dateFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Tanggal',
      'Shift',
      'Plat Nomor',
      'Model Mobil',
      'Pemeriksa',
      'Odometer (km)',
      'BBM',
      'Kelayakan',
      'Komponen Baik',
      'Temuan Bermasalah',
      'Tindak Lanjut',
      'Catatan',
    ];
    const statusLabel = (s: OverallStatus) =>
      s === 'layak' ? 'Layak Jalan' : s === 'catatan' ? 'Layak dengan Catatan' : 'Tidak Layak Jalan';
    const followLabel = (f: string) =>
      f === 'resolved' ? 'Selesai Ditangani' : f === 'open' ? 'Menunggu Tindak Lanjut' : 'Tidak Perlu';

    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...filtered.map((r) =>
        [
          r.inspectionDate,
          r.shift,
          r.plateNumber,
          r.vehicleName,
          r.inspectorName,
          r.odometer,
          r.fuelLevel,
          statusLabel(r.overallStatus),
          r.passedCount,
          r.issueCount,
          followLabel(r.followUpStatus),
          r.notes,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-pengecekan-mobil-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari plat, mobil, atau pemeriksa..."
              className="w-full h-9 pl-9 pr-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-700"
            />
          </div>

          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            aria-label="Filter kendaraan"
            className="h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">Semua Kendaraan</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plateNumber} — {v.brandModel}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter tanggal"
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

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'all' as StatusFilter, label: 'Semua' },
              { id: 'layak' as StatusFilter, label: 'Layak' },
              { id: 'catatan' as StatusFilter, label: 'Catatan' },
              { id: 'tidak_layak' as StatusFilter, label: 'Tidak Layak' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-9 h-9 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800">
              {inspections.length === 0
                ? 'Belum ada riwayat laporan pengecekan'
                : 'Tidak ada laporan yang cocok dengan filter'}
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              {inspections.length === 0
                ? 'Buat laporan pengecekan harian pertama Anda untuk mulai mencatat.'
                : 'Coba ubah kata kunci pencarian atau filter status.'}
            </p>
            {inspections.length === 0 && (
              <button
                type="button"
                onClick={onStartInspection}
                className="px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                Buat Laporan Baru
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Tanggal & Shift</th>
                  <th className="py-3 px-4">Kendaraan</th>
                  <th className="py-3 px-4">Pemeriksa</th>
                  <th className="py-3 px-4 text-right">Odometer</th>
                  <th className="py-3 px-4">BBM</th>
                  <th className="py-3 px-4 text-right">Skor Komponen</th>
                  <th className="py-3 px-4">Kelayakan</th>
                  <th className="py-3 px-4">Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((report) => (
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
                      <div className="text-xs text-slate-500 truncate max-w-[200px]">
                        {report.vehicleName}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {report.inspectorName}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {report.odometer.toLocaleString('id-ID')} km
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {report.fuelLevel}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="text-slate-900 font-medium">{report.passedCount}</span>
                      <span className="text-slate-400">/{report.totalItems}</span>
                      {report.issueCount > 0 && (
                        <span className="ml-1.5 text-amber-700">({report.issueCount} temuan)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <OverallStatusLabel status={report.overallStatus} />
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <FollowUpStatusLabel status={report.followUpStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
