import { useState } from 'react';
import { CarFront, ClipboardPlus, Database, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  VEHICLE_TYPES,
  type OperationalStatus,
  type Vehicle,
  type VehicleType,
} from '../types/inspection';
import type { VehicleInput } from '../services/fleetService';
import { VehicleStatusLabel } from './StatusText';

interface VehiclesViewProps {
  vehicles: Vehicle[];
  isSeeding: boolean;
  onCreateVehicle: (input: VehicleInput) => Promise<void>;
  onUpdateVehicle: (vehicleId: string, input: VehicleInput) => Promise<void>;
  onDeleteVehicle: (vehicleId: string) => Promise<void>;
  onStartInspection: (vehicleId: string) => void;
  onSeedSample: () => Promise<void>;
}

const EMPTY_FORM: VehicleInput = {
  plateNumber: '',
  brandModel: '',
  year: new Date().getFullYear(),
  color: '',
  vehicleType: 'Truck',
  assignedDriver: '',
  currentOdometer: 0,
  operationalStatus: 'ready',
};

export function VehiclesView({
  vehicles,
  isSeeding,
  onCreateVehicle,
  onUpdateVehicle,
  onDeleteVehicle,
  onStartInspection,
  onSeedSample,
}: VehiclesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VehicleInput>(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (v: Vehicle) => {
    setEditingId(v.id);
    setForm({
      plateNumber: v.plateNumber,
      brandModel: v.brandModel,
      year: v.year,
      color: v.color,
      vehicleType: v.vehicleType,
      assignedDriver: v.assignedDriver || '',
      currentOdometer: v.currentOdometer,
      operationalStatus: v.operationalStatus,
    });
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (form.plateNumber.trim().length < 2) {
      setErrorMsg('Plat nomor minimal 2 karakter.');
      return;
    }
    if (form.brandModel.trim().length < 2) {
      setErrorMsg('Merek & model mobil minimal 2 karakter.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editingId) {
        await onUpdateVehicle(editingId, form);
      } else {
        await onCreateVehicle(form);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data kendaraan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Daftar Kendaraan Armada
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Total {vehicles.length} unit mobil terdaftar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {vehicles.length === 0 && (
            <button
              type="button"
              onClick={onSeedSample}
              disabled={isSeeding}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{isSeeding ? 'Memuat...' : 'Muat 6 Unit Mobil & Driver'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Mobil</span>
          </button>
        </div>
      </div>

      {/* Table or Empty */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {vehicles.length === 0 ? (
          <div className="p-12 text-center">
            <CarFront className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-800">Belum ada mobil terdaftar</p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Tambahkan data kendaraan operasional untuk mulai mencatat pengecekan harian.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Mobil Pertama</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Unit / Plat</th>
                  <th className="py-3 px-4">Model & Tahun</th>
                  <th className="py-3 px-4">Driver Tetap</th>
                  <th className="py-3 px-4">Tipe & Warna</th>
                  <th className="py-3 px-4 text-right">Odometer</th>
                  <th className="py-3 px-4">Inspeksi Terakhir</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {vehicles.map((v, idx) => (
                  <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                      <div>{v.plateNumber}</div>
                      {idx === 3 && (
                        <div className="font-sans text-[11px] font-semibold text-blue-700 mt-0.5">
                          CP PONDOK BAMBU
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-medium text-slate-900">{v.brandModel}</div>
                      <div className="text-xs font-mono text-slate-500 tabular-nums">Tahun {v.year}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {v.assignedDriver || <span className="text-slate-400 font-normal">Belum diatur</span>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {v.vehicleType}
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      {v.color}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {v.currentOdometer.toLocaleString('id-ID')} km
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {v.lastInspectionDate ? (
                        <div>
                          <span className="font-mono tabular-nums text-slate-800">
                            {v.lastInspectionDate}
                          </span>
                          {v.lastInspectorName && (
                            <span className="text-slate-500"> · {v.lastInspectorName}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Belum pernah dicek</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <VehicleStatusLabel status={v.operationalStatus} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStartInspection(v.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors cursor-pointer"
                        >
                          <ClipboardPlus className="w-3.5 h-3.5" />
                          <span>Cek</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(v)}
                          aria-label={`Ubah ${v.plateNumber}`}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId !== v.id ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(v.id)}
                            aria-label={`Hapus ${v.plateNumber}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-md px-2 py-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteVehicle(v.id);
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Vehicle Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingId ? 'Ubah Data Kendaraan' : 'Tambah Kendaraan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Plat Nomor
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={form.plateNumber}
                    onChange={(e) => setForm({ ...form, plateNumber: e.target.value })}
                    placeholder="B 1234 XYZ"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono uppercase focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tipe Kendaraan
                  </label>
                  <select
                    value={form.vehicleType}
                    onChange={(e) =>
                      setForm({ ...form, vehicleType: e.target.value as VehicleType })
                    }
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-blue-700"
                  >
                    {VEHICLE_TYPES.map((t) => (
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
                    Merek & Model Mobil / Nama Unit
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={form.brandModel}
                    onChange={(e) => setForm({ ...form, brandModel: e.target.value })}
                    placeholder="CDD LONG / CDE CANTER"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Driver Tetap (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={form.assignedDriver || ''}
                    onChange={(e) => setForm({ ...form, assignedDriver: e.target.value })}
                    placeholder="Contoh: BANG AL - BAYU"
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tahun</label>
                  <input
                    type="number"
                    min={1980}
                    max={2035}
                    required
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Warna</label>
                  <input
                    type="text"
                    required
                    maxLength={30}
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="Silver"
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
                    required
                    value={form.currentOdometer}
                    onChange={(e) =>
                      setForm({ ...form, currentOdometer: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Operasional
                </label>
                <select
                  value={form.operationalStatus}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      operationalStatus: e.target.value as OperationalStatus,
                    })
                  }
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-blue-700"
                >
                  <option value="ready">Siap Operasi</option>
                  <option value="attention">Perlu Perhatian</option>
                  <option value="maintenance">Dalam Perbaikan</option>
                </select>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan Kendaraan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
