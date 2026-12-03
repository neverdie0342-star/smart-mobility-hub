import { useState, useEffect, useCallback, useMemo } from 'react';
import { RefreshCw, ExternalLink, Smartphone, Monitor, X, Info } from 'lucide-react';
import { STORAGE_KEY, INITIAL_STATE } from './data/initialState.js';
import { loadStateFromStorage, saveStateAtomically } from './services/localStorage.js';
import { runSmartChargingAllocation } from './features/charging/chargingLogic.js';
import { normalizeVehiclePlate, getCurrentTimeStr } from './utils/formatters.js';
import StudentMobileApp from './features/student/StudentMobileApp.jsx';
import AdminLogin from './features/admin/AdminLogin.jsx';
import AdminWebDashboard from './features/admin/AdminWebDashboard.jsx';

export default function App() {
  // Chế độ giao diện mặc định: đọc từ URL query ?mode=admin hoặc ?mode=student
  const initialMode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'admin' ? 'ADMIN' : 'STUDENT';
  }, []);

  const [viewMode, setViewMode] = useState(initialMode);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [appState, setAppState] = useState(() => loadStateFromStorage());
  const [toast, setToast] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [iotPulseCount, setIotPulseCount] = useState(0);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // LẮNG NGHE ĐỒNG BỘ GIỮA CÁC TAB (CÁCH 3: window 'storage' + custom event cùng tab)
  useEffect(() => {
    const refreshStateFromStorage = () => {
      if (document.visibilityState === 'visible') {
        setAppState(loadStateFromStorage());
      }
    };
    const handleStorageChange = (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setAppState(parsed);
        } catch (err) {
          console.error('Lỗi parse dữ liệu đồng bộ:', err);
        }
      }
    };

    const handleLocalUpdate = (e) => {
      if (e.detail) {
        setAppState(e.detail);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('local-state-updated', handleLocalUpdate);
    window.addEventListener('focus', refreshStateFromStorage);
    document.addEventListener('visibilitychange', refreshStateFromStorage);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('local-state-updated', handleLocalUpdate);
      window.removeEventListener('focus', refreshStateFromStorage);
      document.removeEventListener('visibilitychange', refreshStateFromStorage);
    };
  }, []);

  // ĐỒNG HỒ HIỂN THỊ COUNTDOWN CỤC BỘ (CHỈ CẬP NHẬT UI MỖI GIÂY, KHÔNG GHI STORAGE)
  useEffect(() => {
    const uiTimer = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(uiTimer);
  }, []);

  // SINGLE BACKGROUND WORKER: CHỈ DUY NHẤT TAB ADMIN CHẠY setInterval GHI DỮ LIỆU IOT & HẾT HẠN (FR-NI01)
  useEffect(() => {
    if (viewMode !== 'ADMIN' || !isAdminAuthenticated) return;

    const workerInterval = setInterval(() => {
      const timeStr = getCurrentTimeStr();
      setIotPulseCount((c) => c + 1);

      saveStateAtomically((prev) => {
        let updated = { ...prev, simTime: timeStr };
        let logs = [...prev.auditLogs];
        const completedVehicleIds = new Set();
        const completedSharedByHub = new Map();
        const completedPersonalVehicleBatteries = new Map();

        // FR-NI02: tiến trình phiên sạc và tự động cấp cổng trống cho yêu cầu Queued
        updated.chargingPorts = prev.chargingPorts.map((port) => {
          if (port.status !== 'Charging') return port;
          const now = Date.now();
          const lastChargeTickAt = port.lastChargeTickAt || now;
          const chargeIncrements = Math.floor((now - lastChargeTickAt) / 15000);
          const personalParking = Object.values(prev.studentData || {})
            .map((personal) => personal.privateParking)
            .find((parking) =>
              normalizeVehiclePlate(parking?.plate) === normalizeVehiclePlate(port.vehicleId)
            );
          const configuredTargets = [personalParking?.targetBattery, port.targetBattery]
            .filter((target) => target !== null && target !== undefined && target !== '')
            .map(Number)
            .filter((target) => Number.isFinite(target) && target >= 0);
          const chargeTarget = configuredTargets.length
            ? Math.min(100, ...configuredTargets)
            : 100;
          if (chargeIncrements === 0 && (Number(port.battery) || 0) < chargeTarget) {
            return { ...port, lastChargeTickAt };
          }
          const battery = Math.min(chargeTarget, (port.battery || 0) + chargeIncrements);
          if (battery >= chargeTarget) {
            logs.unshift({
              id: `LOG-${Date.now()}-${port.id}`,
              time: timeStr,
              actor: 'ChargingScheduler (FR-NI02)',
              action: `Hoàn tất sạc xe ${port.vehicleId} tại cổng ${port.id}; cổng chuyển sang Sẵn sàng`
            });
            const vehicle = prev.vehicles.find((item) => item.id === port.vehicleId);
            if (vehicle) {
              completedVehicleIds.add(vehicle.id);
              completedSharedByHub.set(
                vehicle.hubId,
                (completedSharedByHub.get(vehicle.hubId) || 0) + 1
              );
            } else {
              completedPersonalVehicleBatteries.set(normalizeVehiclePlate(port.vehicleId), battery);
            }
            return {
              ...port,
              status: 'Available',
              vehicleId: null,
              battery: null,
              startBattery: null,
              targetBattery: null,
              lastChargeTickAt: null,
              powerKw: 0,
              estEnd: null,
              trickle: false
            };
          }
          return { ...port, battery, lastChargeTickAt: now };
        });
        updated.vehicles = prev.vehicles.map((vehicle) => {
          const chargingPort = updated.chargingPorts.find(
            (port) => port.status === 'Charging' && port.vehicleId === vehicle.id
          );
          if (chargingPort) {
            return { ...vehicle, status: 'Charging', battery: chargingPort.battery };
          }
          return completedVehicleIds.has(vehicle.id)
            ? { ...vehicle, status: 'Available', battery: 100 }
            : vehicle;
        });
        updated.hubs = prev.hubs.map((hub) => ({
          ...hub,
          sharedAvailable: Math.min(
            hub.sharedTotal,
            hub.sharedAvailable + (completedSharedByHub.get(hub.id) || 0)
          )
        }));
        updated.chargingQueue = prev.chargingQueue;
        const allocated = runSmartChargingAllocation(updated);
        if (allocated !== updated) {
          updated = allocated;
          logs = [...allocated.auditLogs];
        }

        // 1. Cập nhật timestamp telemetry cho các Hub đang Online/Warning (trừ Hub Mất kết nối)
        updated.hubs = updated.hubs.map((h) =>
          h.status !== 'disconnected' ? { ...h, lastUpdated: timeStr } : h
        );

        // 2. Tự động kiểm tra hết hạn giữ xe 10 phút (FR-NI01)
        updated.studentData = { ...(prev.studentData || {}) };
        Object.entries(updated.studentData).forEach(([username, personal]) => {
          if (
            personal.activeBooking &&
            personal.activeBooking.status === 'Confirmed' &&
            Date.now() > personal.activeBooking.expiresAt
          ) {
            const expiredBooking = personal.activeBooking;
            updated.studentData[username] = { ...personal, activeBooking: null };
            updated.vehicles = updated.vehicles.map((v) =>
              v.id === expiredBooking.vehicleId ? { ...v, status: 'Available' } : v
            );
            updated.hubs = updated.hubs.map((h) =>
              h.id === expiredBooking.hubId
                ? { ...h, sharedAvailable: Math.min(h.sharedTotal, h.sharedAvailable + 1) }
                : h
            );
            logs.unshift({
              id: `LOG-${Date.now()}`,
              time: timeStr,
              actor: `Worker (FR-NI01 · ${username})`,
              action: `Đơn giữ xe ${expiredBooking.id} quá hạn 10 phút -> Tự động giải phóng xe ${expiredBooking.vehicleId}`
            });
          }

          const currentPersonal = updated.studentData[username];
          const parking = currentPersonal.privateParking;
          if (!parking?.plate) return;
          const chargingPort = updated.chargingPorts.find(
            (port) =>
              port.status === 'Charging' &&
              normalizeVehiclePlate(port.vehicleId) === normalizeVehiclePlate(parking.plate)
          );
          if (chargingPort) {
            updated.studentData[username] = {
              ...currentPersonal,
              privateParking: {
                ...parking,
                currentBattery: chargingPort.battery,
                assignedPort: chargingPort.id
              }
            };
          } else if (completedPersonalVehicleBatteries.has(normalizeVehiclePlate(parking.plate))) {
            updated.studentData[username] = {
              ...currentPersonal,
              privateParking: {
                ...parking,
                currentBattery: completedPersonalVehicleBatteries.get(
                  normalizeVehiclePlate(parking.plate)
                ),
                assignedPort: null
              }
            };
          }
        });

        updated.auditLogs = logs.slice(0, 15);
        return updated;
      });
    }, 3000);

    return () => clearInterval(workerInterval);
  }, [viewMode, isAdminAuthenticated]);

  const handleResetDemoData = () => {
    const fresh = JSON.parse(JSON.stringify(INITIAL_STATE));
    fresh.lastSyncAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setAppState(fresh);
    showToast('Đã khôi phục dữ liệu mẫu mốc 07:30:00 · 31/10/2026', 'success');
  };

  const handleOpenSecondTab = () => {
    const targetMode = viewMode === 'STUDENT' ? 'admin' : 'student';
    const url = `${window.location.origin}${window.location.pathname}?mode=${targetMode}`;
    window.open(url, '_blank');
  };

  return (
    <div className="min-h-screen flex flex-col bg-stone-200 font-sans text-stone-900">
      {/* =====================================================================
          THANH ĐIỀU KHIỂN DEMO & ĐỒNG BỘ TAB (DEMO CONTROL BAR)
         ===================================================================== */}
      <header className="sticky top-0 z-50 bg-stone-900 text-white px-4 py-2.5 shadow-md border-b border-stone-700">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 rounded-full text-xs font-medium text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>Sync: localStorage Active</span>
            </div>
            <span className="hidden md:inline text-xs text-stone-400">
              {viewMode === 'ADMIN'
                ? isAdminAuthenticated
                  ? `IoT Worker: ĐANG CHẠY (Nhịp #${iotPulseCount})`
                  : 'Admin: Chờ đăng nhập'
                : 'IoT Worker: Chỉ đọc (Chờ Admin sync)'}
            </span>
          </div>

          {/* Bộ chuyển đổi góc nhìn */}
          <div className="flex items-center bg-stone-800 p-1 rounded-lg border border-stone-700">
            <button
              onClick={() => {
                setViewMode('STUDENT');
                setIsAdminAuthenticated(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                viewMode === 'STUDENT'
                  ? 'bg-[#C86D3B] text-white shadow'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Giao diện Sinh viên (Mobile)</span>
            </button>
            <button
              onClick={() => setViewMode('ADMIN')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                viewMode === 'ADMIN'
                  ? 'bg-[#114B38] text-white shadow'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Giao diện Admin Web</span>
            </button>
          </div>

          {/* Các nút hỗ trợ thuyết trình */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleOpenSecondTab}
              title="Mở thêm tab thứ 2 để đặt cạnh nhau và xem đồng bộ thời gian thực"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition shadow-sm"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Mở Tab {viewMode === 'STUDENT' ? 'Admin' : 'Sinh viên'} song song</span>
            </button>
            <button
              onClick={handleResetDemoData}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-700 hover:bg-stone-600 text-stone-200 text-xs font-medium transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset mẫu (07:30)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Thông báo Toast nổi */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-bounce">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-red-950 text-red-100 border-red-700'
                : toast.type === 'success'
                ? 'bg-emerald-950 text-emerald-100 border-emerald-700'
                : 'bg-stone-900 text-white border-stone-700'
            }`}
          >
            <Info className="w-4 h-4 shrink-0 text-amber-400" />
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* NỘI DUNG CHÍNH THEO CHẾ ĐỘ ĐANG CHỌN */}
      <main className="flex-1 flex justify-center">
        {viewMode === 'STUDENT' ? (
          <StudentMobileApp
            state={appState}
            nowTick={nowTick}
            showToast={showToast}
          />
        ) : isAdminAuthenticated ? (
          <AdminWebDashboard
            state={appState}
            showToast={showToast}
            onLogout={() => setIsAdminAuthenticated(false)}
          />
        ) : (
          <AdminLogin onLogin={() => setIsAdminAuthenticated(true)} />
        )}
      </main>
    </div>
  );
}

// ============================================================================
// 4. GIAO DIỆN SINH VIÊN (MOBILE UI - TÔNG CAM ĐẤT #C86D3B & NỀN KEM #FAF5F0)
// ============================================================================
