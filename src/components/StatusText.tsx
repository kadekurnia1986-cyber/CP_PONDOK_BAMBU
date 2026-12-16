import { AlertCircle, CheckCircle2, Clock, ShieldAlert, Wrench } from 'lucide-react';
import type {
  ChecklistItemStatus,
  FollowUpStatus,
  OperationalStatus,
  OverallStatus,
} from '../types/inspection';

export function OverallStatusLabel({ status }: { status: OverallStatus }) {
  if (status === 'layak') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Layak Jalan</span>
      </span>
    );
  }
  if (status === 'catatan') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Layak dengan Catatan</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
      <span>Tidak Layak Jalan</span>
    </span>
  );
}

export function VehicleStatusLabel({ status }: { status: OperationalStatus }) {
  if (status === 'ready') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Siap Operasi</span>
      </span>
    );
  }
  if (status === 'attention') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Perlu Perhatian</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
      <Wrench className="w-3.5 h-3.5 shrink-0" />
      <span>Dalam Perbaikan</span>
    </span>
  );
}

export function FollowUpStatusLabel({ status }: { status: FollowUpStatus }) {
  if (status === 'resolved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Selesai Ditangani</span>
      </span>
    );
  }
  if (status === 'open') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Menunggu Tindak Lanjut</span>
      </span>
    );
  }
  return (
    <span className="text-xs text-slate-500 whitespace-nowrap">
      Tidak Perlu Tindakan
    </span>
  );
}

export function ChecklistItemStatusLabel({ status }: { status: ChecklistItemStatus }) {
  if (status === 'baik') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Baik</span>
      </span>
    );
  }
  if (status === 'perlu_cek') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Perlu Cek</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
      <span>Rusak</span>
    </span>
  );
}
