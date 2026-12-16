import { useState } from 'react';
import { CarFront, ClipboardCheck, FileSpreadsheet, ShieldCheck } from 'lucide-react';

interface LoginScreenProps {
  onSignIn: () => Promise<void>;
  isLoading: boolean;
  errorMessage: string | null;
}

export function LoginScreen({ onSignIn, isLoading, errorMessage }: LoginScreenProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-14 border-b lg:border-b-0 lg:border-r border-slate-200">
        <div>
          <div className="flex items-center gap-2.5 text-slate-900">
            <div className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <CarFront className="w-5 h-5" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
              CekArmada
            </span>
          </div>

          <div className="mt-14 max-w-md">
            <p className="text-xs font-medium text-blue-700 tracking-wide mb-3">
              Sistem Inspeksi Kendaraan Harian
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight text-balance">
              Catat kondisi mobil sebelum jalan dalam hitungan menit
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              Pantau kelayakan jalan seluruh unit armada, dokumentasikan temuan kerusakan komponen, dan ekspor laporan harian secara rapi.
            </p>

            <div className="mt-8 space-y-4 border-t border-slate-200 pt-6">
              <div className="flex items-start gap-3">
                <ClipboardCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">24 Titik Pemeriksaan Terstruktur</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Mencakup mesin, rem, ban, kelistrikan, serta perlengkapan keselamatan kabin.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Tersimpan Otomatis di Cloud</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Setiap laporan langsung memperbarui odometer dan status kesiapan unit mobil.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Siap Cetak PDF & Unduh CSV</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Arsip riwayat inspeksi dapat dicetak atau diunduh untuk audit operasional.
                  </p>
                </div>
              </div>
            </div>

            {errorMessage && (
              <div className="mt-6 p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                {errorMessage}
              </div>
            )}

            <div className="mt-8">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isLoading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{isLoading ? 'Menghubungkan akun...' : 'Masuk dengan Google'}</span>
              </button>
            </div>
          </div>
        </div>

        <p className="mt-10 text-xs text-slate-500">
          CekArmada · Pencatatan Kelayakan Operasional Mobil Harian
        </p>
      </div>

      <div className="lg:col-span-7 relative bg-slate-900 min-h-[320px] lg:min-h-screen overflow-hidden flex items-end">
        {!imageFailed ? (
          <img
            src="/src/assets/images/fleet_inspection_bay_1797448351256.jpg"
            alt="Area pengecekan kendaraan operasional armada di pagi hari"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 flex items-center justify-center">
            <CarFront className="w-24 h-24 text-slate-700" />
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
          aria-hidden="true"
        />
        <div className="relative z-10 p-8 sm:p-12 max-w-2xl text-white">
          <p className="text-xs font-mono tracking-wider text-slate-300 mb-2">
            STANDAR OPERASIONAL PRA-PERJALANAN
          </p>
          <p className="font-display text-xl sm:text-2xl font-semibold leading-snug text-balance">
            Deteksi dini ban aus, rem bermasalah, atau kebocoran cairan sebelum kendaraan keluar dari pool.
          </p>
        </div>
      </div>
    </div>
  );
}
