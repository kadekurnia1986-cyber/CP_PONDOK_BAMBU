import { useState } from 'react';
import { CheckCircle2, Printer, Trash2, X } from 'lucide-react';
import { CHECKLIST_CATEGORIES, type InspectionReport } from '../types/inspection';
import {
  ChecklistItemStatusLabel,
  FollowUpStatusLabel,
  OverallStatusLabel,
} from './StatusText';

interface ReportDetailModalProps {
  report: InspectionReport;
  onClose: () => void;
  onResolveFollowUp: (reportId: string, note: string) => Promise<void>;
  onDeleteReport: (reportId: string) => Promise<void>;
}

export function ReportDetailModal({
  report,
  onClose,
  onResolveFollowUp,
  onDeleteReport,
}: ReportDetailModalProps) {
  const [followUpNote, setFollowUpNote] = useState(report.followUpNote || '');
  const [isUpdating, setIsUpdating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const issues = report.checklist.filter((i) => i.status !== 'baik');

  const handleResolve = async () => {
    setIsUpdating(true);
    try {
      await onResolveFollowUp(report.id, followUpNote.trim() || 'Temuan telah diperbaiki dan diverifikasi.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onDeleteReport(report.id);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-0 sm:p-6 print:static print:bg-white print:p-0">
      <div className="bg-white w-full max-w-4xl max-h-screen sm:max-h-[90vh] sm:rounded-xl border border-slate-200 flex flex-col overflow-hidden print:max-h-none print:border-0 print:rounded-none">
        {/* Modal Header (hidden actions on print) */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0 print:border-b-2 print:border-slate-900">
          <div>
            <p className="text-xs font-mono text-slate-500">
              LAPORAN PENGECEKAN HARIAN · {report.inspectionDate}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
              {report.plateNumber} — {report.vehicleName}
            </h2>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak / PDF</span>
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label="Hapus laporan"
                className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer whitespace-nowrap"
                >
                  {isDeleting ? 'Menghapus...' : 'Konfirmasi Hapus'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-slate-600 hover:text-slate-900 ml-1 cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail laporan"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Report Content */}
        <div className="p-6 overflow-y-auto space-y-6 print:overflow-visible">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Pemeriksa</p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">{report.inspectorName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Shift & Tanggal</p>
              <p className="text-sm font-mono text-slate-900 mt-0.5 tabular-nums">
                {report.inspectionDate} · {report.shift}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Odometer & BBM</p>
              <p className="text-sm font-mono text-slate-900 mt-0.5 tabular-nums">
                {report.odometer.toLocaleString('id-ID')} km · {report.fuelLevel}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Status Kelayakan</p>
              <div className="mt-1">
                <OverallStatusLabel status={report.overallStatus} />
              </div>
            </div>
          </div>

          {/* Highlighted Issues */}
          {issues.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4">
              <h3 className="text-xs font-semibold text-amber-900 mb-2.5">
                Temuan Komponen Bermasalah ({issues.length})
              </h3>
              <ul className="space-y-2">
                {issues.map((item) => (
                  <li key={item.id} className="text-xs text-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <div>
                      <span className="font-medium">{item.label}</span>
                      {item.note && (
                        <span className="text-slate-600"> — {item.note}</span>
                      )}
                    </div>
                    <ChecklistItemStatusLabel status={item.status} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Notes */}
          {report.notes && (
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60">
              <p className="text-xs font-medium text-slate-500 mb-1">Catatan Tambahan Pemeriksa</p>
              <p className="text-sm text-slate-800 leading-relaxed">{report.notes}</p>
            </div>
          )}

          {/* Follow-up Action Section */}
          {report.followUpStatus !== 'not_needed' && (
            <div className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-semibold text-slate-900">Status Tindak Lanjut</span>
                <FollowUpStatusLabel status={report.followUpStatus} />
              </div>

              {report.followUpStatus === 'open' ? (
                <div className="space-y-2.5 print:hidden">
                  <input
                    type="text"
                    value={followUpNote}
                    onChange={(e) => setFollowUpNote(e.target.value)}
                    maxLength={500}
                    placeholder="Catat tindakan perbaikan yang telah dilakukan (mis. Ban ditambah angin, wiper diganti)..."
                    className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                  <button
                    type="button"
                    onClick={handleResolve}
                    disabled={isUpdating}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isUpdating ? 'Menyimpan...' : 'Tandai Selesai Ditangani'}</span>
                  </button>
                </div>
              ) : (
                report.followUpNote && (
                  <p className="text-xs text-slate-700">
                    Catatan penyelesaian: {report.followUpNote}
                  </p>
                )
              )}
            </div>
          )}

          {/* Full Checklist Breakdown */}
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Rincian Checklist Pemeriksaan ({report.passedCount}/{report.totalItems} Baik)
            </h3>
            <div className="space-y-4">
              {CHECKLIST_CATEGORIES.map((category) => {
                const catItems = report.checklist.filter((i) => i.category === category);
                if (catItems.length === 0) return null;
                return (
                  <div key={category} className="border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
                      {category}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {catItems.map((item) => (
                        <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs">
                          <div className="min-w-0">
                            <p className="text-slate-800">{item.label}</p>
                            {item.note && (
                              <p className="text-slate-500 mt-0.5">Catatan: {item.note}</p>
                            )}
                          </div>
                          <ChecklistItemStatusLabel status={item.status} />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
