import { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  CalendarCheck2,
  CarFront,
  CheckCircle2,
  ClipboardPlus,
  Droplets,
  Fuel,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createFuelLog,
  createVehicle,
  createWashLog,
  deleteFuelLog,
  deleteInspection,
  deleteVehicle,
  deleteWashLog,
  ensureUserProfile,
  saveDailyLogsBatch,
  seedSampleFleetData,
  submitInspectionReport,
  subscribeDailyLogs,
  subscribeFuelLogs,
  subscribeInspections,
  subscribeVehicles,
  subscribeWashLogs,
  updateFuelLog,
  updateInspectionFollowUp,
  updateVehicle,
  updateWashLog,
  type DailyLogDraftRow,
  type FuelLogInput,
  type InspectionSubmitInput,
  type VehicleInput,
  type WashLogInput,
} from './services/fleetService';
import type { DailyLog, FuelLog, InspectionReport, Vehicle, WashLog } from './types/inspection';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { DailySheetView } from './components/DailySheetView';
import { FuelReportView } from './components/FuelReportView';
import { WashReportView } from './components/WashReportView';
import { DashboardView } from './components/DashboardView';
import { InspectionFormView } from './components/InspectionFormView';
import { HistoryView } from './components/HistoryView';
import { VehiclesView } from './components/VehiclesView';
import { ReportDetailModal } from './components/ReportDetailModal';

type NavTab = 'daily' | 'fuel' | 'wash' | 'dashboard' | 'inspect' | 'history' | 'vehicles';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'daily', label: 'Data Harian', icon: CalendarCheck2 },
  { id: 'fuel', label: 'Laporan Isi BBM', icon: Fuel },
  { id: 'wash', label: 'Laporan Cuci Mobil', icon: Droplets },
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'inspect', label: 'Cek Lengkap', icon: ClipboardPlus },
  { id: 'history', label: 'Riwayat Laporan', icon: History },
  { id: 'vehicles', label: 'Daftar Mobil', icon: CarFront },
];

const TAB_TITLES: Record<NavTab, string> = {
  daily: 'Data Harian Mobil & Driver',
  fuel: 'Laporan Isi BBM',
  wash: 'Laporan Cuci Mobil & Bukti Foto',
  dashboard: 'Ringkasan Armada',
  inspect: 'Formulir Pengecekan Lengkap',
  history: 'Riwayat Laporan Inspeksi',
  vehicles: 'Daftar Kendaraan Armada',
};

function AppWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('daily');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [preselectedVehicleId, setPreselectedVehicleId] = useState<string | undefined>(undefined);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [washLogs, setWashLogs] = useState<WashLog[]>([]);
  const [inspections, setInspections] = useState<InspectionReport[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const [selectedReport, setSelectedReport] = useState<InspectionReport | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  if (runtimeError) {
    throw runtimeError;
  }

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          await ensureUserProfile(currentUser);
        } catch (err) {
          setRuntimeError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setVehicles([]);
        setDailyLogs([]);
        setFuelLogs([]);
        setWashLogs([]);
        setInspections([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);
    let vehiclesLoaded = false;
    let dailyLoaded = false;
    let fuelLoaded = false;
    let washLoaded = false;
    let inspectionsLoaded = false;

    const markLoaded = () => {
      if (vehiclesLoaded && dailyLoaded && fuelLoaded && washLoaded && inspectionsLoaded) {
        setDataLoading(false);
      }
    };

    const unsubVehicles = subscribeVehicles(
      uid,
      (rows) => {
        setVehicles(rows);
        vehiclesLoaded = true;
        markLoaded();
      },
      (err) => setRuntimeError(err),
    );

    const unsubDaily = subscribeDailyLogs(
      uid,
      (rows) => {
        setDailyLogs(rows);
        dailyLoaded = true;
        markLoaded();
      },
      (err) => setRuntimeError(err),
    );

    const unsubFuel = subscribeFuelLogs(
      uid,
      (rows) => {
        setFuelLogs(rows);
        fuelLoaded = true;
        markLoaded();
      },
      (err) => setRuntimeError(err),
    );

    const unsubWash = subscribeWashLogs(
      uid,
      (rows) => {
        setWashLogs(rows);
        washLoaded = true;
        markLoaded();
      },
      (err) => setRuntimeError(err),
    );

    const unsubInspections = subscribeInspections(
      uid,
      (rows) => {
        setInspections(rows);
        inspectionsLoaded = true;
        markLoaded();
      },
      (err) => setRuntimeError(err),
    );

    return () => {
      unsubVehicles();
      unsubDaily();
      unsubFuel();
      unsubWash();
      unsubInspections();
    };
  }, [authReady, uid]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk dengan Google. Silakan coba kembali.',
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleStartInspection = (vehicleId?: string) => {
    setPreselectedVehicleId(vehicleId);
    setActiveTab('inspect');
    setMobileNavOpen(false);
  };

  const handleSubmitInspection = async (input: InspectionSubmitInput) => {
    if (!uid) return;
    await submitInspectionReport(uid, input);
    showToast(`Laporan pengecekan ${input.vehicle.plateNumber} berhasil disimpan.`);
    setActiveTab('history');
  };

  const handleCreateVehicle = async (input: VehicleInput) => {
    if (!uid) return;
    await createVehicle(uid, input);
    showToast(`Kendaraan ${input.plateNumber.toUpperCase()} ditambahkan.`);
  };

  const handleUpdateVehicle = async (vehicleId: string, input: VehicleInput) => {
    await updateVehicle(vehicleId, input);
    showToast(`Data ${input.plateNumber.toUpperCase()} diperbarui.`);
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    await deleteVehicle(vehicleId);
    showToast('Kendaraan dihapus dari daftar armada.');
  };

  const handleResolveFollowUp = async (reportId: string, note: string) => {
    await updateInspectionFollowUp(reportId, 'resolved', note);
    setSelectedReport((prev) =>
      prev && prev.id === reportId
        ? { ...prev, followUpStatus: 'resolved', followUpNote: note }
        : prev,
    );
    showToast('Tindak lanjut laporan ditandai selesai.');
  };

  const handleDeleteReport = async (reportId: string) => {
    await deleteInspection(reportId);
    showToast('Laporan inspeksi berhasil dihapus.');
  };

  const handleSaveDailyLogs = async (
    logDate: string,
    rows: DailyLogDraftRow[],
    existingByVehicleId: Record<string, DailyLog>,
  ) => {
    if (!uid) return;
    await saveDailyLogsBatch(uid, logDate, rows, existingByVehicleId);
    showToast(`Data harian tanggal ${logDate} berhasil disimpan.`);
  };

  const handleCreateFuelLog = async (input: FuelLogInput) => {
    if (!uid) return;
    await createFuelLog(uid, input);
    showToast(`Laporan isi BBM ${input.vehicle.brandModel} berhasil disimpan.`);
  };

  const handleUpdateFuelLog = async (fuelLogId: string, input: FuelLogInput) => {
    await updateFuelLog(fuelLogId, input);
    showToast(`Laporan isi BBM ${input.vehicle.brandModel} diperbarui.`);
  };

  const handleDeleteFuelLog = async (fuelLogId: string, photoUrl?: string) => {
    await deleteFuelLog(fuelLogId, photoUrl);
    showToast('Catatan isi BBM berhasil dihapus.');
  };

  const handleCreateWashLog = async (input: WashLogInput) => {
    if (!uid) return;
    await createWashLog(uid, input);
    showToast(`Laporan cuci mobil ${input.vehicle.brandModel} berhasil disimpan.`);
  };

  const handleUpdateWashLog = async (washLogId: string, input: WashLogInput) => {
    await updateWashLog(washLogId, input);
    showToast(`Laporan cuci mobil ${input.vehicle.brandModel} diperbarui.`);
  };

  const handleDeleteWashLog = async (washLogId: string, photoUrl?: string) => {
    await deleteWashLog(washLogId, photoUrl);
    showToast('Catatan cuci mobil berhasil dihapus.');
  };

  const handleSeedSample = async () => {
    if (!uid) return;
    setIsSeeding(true);
    try {
      await seedSampleFleetData(uid);
      showToast('6 unit mobil & driver sesuai PDF berhasil dimuat.');
    } finally {
      setIsSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Memuat aplikasi...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSignIn={handleSignIn}
        isLoading={authLoading}
        errorMessage={authError}
      />
    );
  }

  return (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm print:hidden">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <div className={`min-h-screen bg-slate-50 flex ${selectedReport ? 'print:hidden' : ''}`}>
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden print:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 print:hidden ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="h-16 px-6 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-slate-900 min-w-0">
              <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                <img
                  src="/assets/aistudio/AL_21fbc847.png"
                  alt="CP Pondok Bambu"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <span className="font-display text-xs font-bold tracking-tight leading-tight">
                CEK ARMADA CP_PONDOK_BAMBU
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'inspect') setPreselectedVehicleId(undefined);
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-800'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200">
          <div className="px-2 mb-3">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.displayName || 'Operator Armada'}
            </p>
            <p className="text-xs text-slate-500 truncate mt-0.5">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 shrink-0 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">CekArmada</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold bg-[#453f6c] text-[#e2e5ed] truncate">
                CP PONDOK BAMBU — {TAB_TITLES[activeTab]}
              </h1>
            </div>
          </div>

          <div className="shrink-0">
            {activeTab !== 'inspect' && (
              <button
                type="button"
                onClick={() => handleStartInspection()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ClipboardPlus className="w-4 h-4 shrink-0" />
                <span>Buat Laporan</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto print:p-0">
          {toastMessage && (
            <div className="mb-6 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-xs font-medium text-emerald-900 print:hidden">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'daily' && (
            <DailySheetView
              vehicles={vehicles}
              dailyLogs={dailyLogs}
              isLoading={dataLoading}
              isSeeding={isSeeding}
              onSaveDailyLogs={handleSaveDailyLogs}
              onSeedPdfFleet={handleSeedSample}
              onNavigateVehicles={() => setActiveTab('vehicles')}
            />
          )}

          {activeTab === 'fuel' && (
            <FuelReportView
              vehicles={vehicles}
              fuelLogs={fuelLogs}
              isLoading={dataLoading}
              onCreateFuelLog={handleCreateFuelLog}
              onUpdateFuelLog={handleUpdateFuelLog}
              onDeleteFuelLog={handleDeleteFuelLog}
              onNavigateVehicles={() => setActiveTab('vehicles')}
            />
          )}

          {activeTab === 'wash' && (
            <WashReportView
              vehicles={vehicles}
              washLogs={washLogs}
              isLoading={dataLoading}
              onCreateWashLog={handleCreateWashLog}
              onUpdateWashLog={handleUpdateWashLog}
              onDeleteWashLog={handleDeleteWashLog}
              onNavigateVehicles={() => setActiveTab('vehicles')}
            />
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              vehicles={vehicles}
              inspections={inspections}
              isLoading={dataLoading}
              isSeeding={isSeeding}
              onStartInspection={handleStartInspection}
              onOpenReport={setSelectedReport}
              onNavigateVehicles={() => setActiveTab('vehicles')}
              onNavigateHistory={() => setActiveTab('history')}
              onSeedSample={handleSeedSample}
            />
          )}

          {activeTab === 'inspect' && (
            <InspectionFormView
              vehicles={vehicles}
              initialVehicleId={preselectedVehicleId}
              defaultInspectorName={user.displayName || ''}
              onSubmit={handleSubmitInspection}
              onNavigateVehicles={() => setActiveTab('vehicles')}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              inspections={inspections}
              vehicles={vehicles}
              onOpenReport={setSelectedReport}
              onStartInspection={() => handleStartInspection()}
            />
          )}

          {activeTab === 'vehicles' && (
            <VehiclesView
              vehicles={vehicles}
              isSeeding={isSeeding}
              onCreateVehicle={handleCreateVehicle}
              onUpdateVehicle={handleUpdateVehicle}
              onDeleteVehicle={handleDeleteVehicle}
              onStartInspection={(vId) => handleStartInspection(vId)}
              onSeedSample={handleSeedSample}
            />
          )}
        </main>
      </div>
      </div>

      {selectedReport && (
        <ReportDetailModal
          report={selectedReport}
          onClose={() => setSelectedReport(null)}
          onResolveFollowUp={handleResolveFollowUp}
          onDeleteReport={handleDeleteReport}
        />
      )}
    </>
  );
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

export default function App() {
  const workspace = (
    <ErrorBoundary>
      <AppWorkspace />
    </ErrorBoundary>
  );

  if (!GOOGLE_MAPS_API_KEY) {
    return workspace;
  }

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language="id"
      region="ID"
      libraries={['marker']}
    >
      {workspace}
    </APIProvider>
  );
}
