import { useState } from 'react';
import { Bike, BatteryCharging, MapPin, Calendar, CheckCircle2, QrCode, Navigation, ArrowRight, LogOut, Search, ChevronRight } from 'lucide-react';
import { ACCOUNTS_STORAGE_KEY, DEMO_ACCOUNTS, createPersonalData } from '../../data/initialState.js';
import { saveStateAtomically } from '../../services/localStorage.js';
import { normalizeVehiclePlate, formatCountdown, getCurrentTimeStr } from '../../utils/formatters.js';

export default function StudentMobileApp({ state, nowTick, showToast }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [mssvInput, setMssvInput] = useState('2210842');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [registerName, setRegisterName] = useState('');
  const [registerMssv, setRegisterMssv] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerPasswordConfirm, setRegisterPasswordConfirm] = useState('');
  const [accounts, setAccounts] = useState(() => {
    try {
      const savedAccounts = JSON.parse(localStorage.getItem(ACCOUNTS_STORAGE_KEY) || '[]');
      return Array.isArray(savedAccounts) ? [...DEMO_ACCOUNTS, ...savedAccounts] : DEMO_ACCOUNTS;
    } catch {
      return DEMO_ACCOUNTS;
    }
  });
  const currentAccount = accounts.find((item) => item.username === mssvInput.trim());
  const currentStudentName = currentAccount?.name || 'Sinh viên';
  const personalData = state.studentData?.[mssvInput.trim()] || createPersonalData(mssvInput.trim());
  const studentUsername = mssvInput.trim();
  const declaredPrivateVehicle = Boolean(
    personalData.privateParking.plate?.trim() &&
    personalData.privateParking.vehicleType?.trim()
  );
  const personalChargingPort = state.chargingPorts.find(
    (port) =>
      port.status === 'Charging' &&
      normalizeVehiclePlate(port.vehicleId) === normalizeVehiclePlate(personalData.privateParking.plate)
  );
  const personalCurrentBattery =
    personalChargingPort?.battery ?? personalData.privateParking.currentBattery;
  const [privateVehicleDraft, setPrivateVehicleDraft] = useState(null);
  const hasCurrentVehicleDraft = privateVehicleDraft?.username === studentUsername;
  const privateVehiclePlate = hasCurrentVehicleDraft
    ? privateVehicleDraft.plate
    : personalData.privateParking.plate || '';
  const privateVehicleType = hasCurrentVehicleDraft
    ? privateVehicleDraft.vehicleType
    : personalData.privateParking.vehicleType || '';
  const isEditingPrivateVehicle = !declaredPrivateVehicle ||
    (hasCurrentVehicleDraft && privateVehicleDraft.isEditing);
  const updatePrivateVehicleDraft = (updates) => {
    setPrivateVehicleDraft((current) => ({
      username: studentUsername,
      plate: current?.username === studentUsername
        ? current.plate
        : personalData.privateParking.plate || '',
      vehicleType: current?.username === studentUsername
        ? current.vehicleType
        : personalData.privateParking.vehicleType || '',
      isEditing: true,
      ...updates
    }));
  };
  const updatePersonalData = (prev, updater) => {
    const studentData = prev.studentData || {};
    const currentPersonalData = studentData[studentUsername] || createPersonalData(studentUsername);
    return {
      ...prev,
      studentData: {
        ...studentData,
        [studentUsername]: updater(currentPersonalData)
      }
    };
  };
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'find' | 'trips' | 'parking' | 'nav'
  const [selectedHubId, setSelectedHubId] = useState('metro');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [returnTargetHub, setReturnTargetHub] = useState('ktx-a');
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Form đặt đỗ & sạc xe cá nhân
  const [parkHub, setParkHub] = useState('ktx-a');
  const [arriveTime, setArriveTime] = useState('07:45');
  const [leaveTime, setLeaveTime] = useState('11:00');
  const [curBatDraft, setCurBatDraft] = useState({
    username: studentUsername,
    value: personalData.privateParking.currentBattery ?? 32
  });
  const curBat = curBatDraft.username === studentUsername
    ? curBatDraft.value
    : personalData.privateParking.currentBattery ?? 32;
  const setCurBat = (value) => setCurBatDraft({ username: studentUsername, value });
  const [targetBat, setTargetBat] = useState(80);
  const [wantsCharging, setWantsCharging] = useState(personalData.privateParking.wantsCharging ?? true);

  const selectedHub = state.hubs.find((h) => h.id === selectedHubId) || state.hubs[0];
  const fallbackHub = state.hubs.find((h) => h.id === 'ktx-a');
  const hubVehicles = state.vehicles.filter(
    (v) =>
      v.hubId === selectedHubId &&
      v.status === 'Available' &&
      (vehicleFilter === 'ALL' || v.type.includes(vehicleFilter))
  );

  // Đặt giữ xe trong 10 phút (Atomic check chống đặt trùng)
  const handleReserveVehicle = (vehicle) => {
    if (personalData.activeBooking) {
      showToast('Bạn đang có đơn giữ xe hoặc chuyến đi hiệu lực!', 'error');
      setActiveTab('trips');
      return;
    }

    const res = saveStateAtomically((prev) => {
      const targetV = prev.vehicles.find((v) => v.id === vehicle.id);
      const targetH = prev.hubs.find((h) => h.id === vehicle.hubId);
      if (!targetV || targetV.status !== 'Available' || !targetH || targetH.status === 'disconnected') {
        return null; // Xung đột: xe vừa bị người khác đặt hoặc Hub mất kết nối
      }

      const bookingCode = `GIU-1031-${Math.floor(1000 + Math.random() * 9000)}`;
      const newSharedAvail = Math.max(0, targetH.sharedAvailable - 1);
      const newRatio = newSharedAvail / targetH.sharedTotal;

      return updatePersonalData({
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === targetV.id ? { ...v, status: 'Reserved' } : v
        ),
        hubs: prev.hubs.map((h) =>
          h.id === targetH.id
            ? {
                ...h,
                sharedAvailable: newSharedAvail,
                status: newRatio < 0.1 ? 'warning' : 'online'
              }
            : h
        ),
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: `Student (${studentUsername})`,
            action: `Đặt giữ xe ${targetV.id} tại ${targetH.name} (Mã ${bookingCode})`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      }, (personal) => ({
        ...personal,
        activeBooking: {
          id: bookingCode,
          vehicleId: targetV.id,
          vehicleType: targetV.type,
          battery: targetV.battery,
          hubId: targetH.id,
          hubName: targetH.name,
          slot: targetV.slot,
          status: 'Confirmed',
          expiresAt: Date.now() + 10 * 60 * 1000, // 10 phút
          reservedRange: '07:30–07:40'
        }
      }));
    });

    if (!res.ok) {
      showToast('Xe vừa được người khác đặt hoặc không khả dụng. Vui lòng chọn xe khác!', 'error');
    } else {
      showToast(`Đã giữ xe ${vehicle.id} trong 10 phút!`, 'success');
      setActiveTab('home');
    }
  };

  // Hủy đặt chỗ
  const handleCancelBooking = () => {
    if (!personalData.activeBooking || personalData.activeBooking.status !== 'Confirmed') return;
    const booking = personalData.activeBooking;

    saveStateAtomically((prev) => {
      const personal = (prev.studentData?.[studentUsername]) || createPersonalData(studentUsername);
      if (!personal.activeBooking || personal.activeBooking.id !== booking.id) return prev;
      const updated = {
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === booking.vehicleId ? { ...v, status: 'Available' } : v
        ),
        hubs: prev.hubs.map((h) =>
          h.id === booking.hubId
            ? {
                ...h,
                sharedAvailable: Math.min(h.sharedTotal, h.sharedAvailable + 1),
                status:
                  (h.sharedAvailable + 1) / h.sharedTotal < 0.1
                    ? 'warning'
                    : 'online'
              }
            : h
        ),
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: `Student (${mssvInput.trim()})`,
            action: `Hủy giữ xe ${booking.vehicleId}, giải phóng tài nguyên tại ${booking.hubName}`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
      return updatePersonalData(updated, (p) => ({ ...p, activeBooking: null }));
    });

    showToast(`Đã hủy đặt chỗ ${booking.id} và giải phóng xe ${booking.vehicleId}.`, 'info');
  };

  // Quét QR mở khóa & Bắt đầu chuyến đi (UnlockPending -> InUse)
  const handleStartTrip = () => {
    if (!personalData.activeBooking) return;
    setIsUnlocking(true);

    // Bước 1: Chuyển sang UnlockPending
    saveStateAtomically((prev) =>
      updatePersonalData(prev, (personal) => ({
        ...personal,
        activeBooking: personal.activeBooking
          ? { ...personal.activeBooking, status: 'UnlockPending' }
          : null
      }))
    );

    // Bước 2: Sau 1 giây IoT Simulator xác nhận mở khóa -> Active
    setTimeout(() => {
      setIsUnlocking(false);
      saveStateAtomically((prev) => {
        const personal = prev.studentData?.[studentUsername] || createPersonalData(studentUsername);
        if (!personal.activeBooking) return prev;
        const b = personal.activeBooking;
        const updated = {
          ...prev,
          vehicles: prev.vehicles.map((v) =>
            v.id === b.vehicleId ? { ...v, status: 'InUse', hubId: null } : v
          ),
          auditLogs: [
            {
              id: `LOG-${Date.now()}`,
              time: getCurrentTimeStr(),
              actor: `Student (${mssvInput.trim()})`,
              action: `Quét QR mở khóa thành công xe ${b.vehicleId} -> Bắt đầu chuyến đi`
            },
            ...prev.auditLogs
          ].slice(0, 15)
        };
        return updatePersonalData(updated, (p) => ({
          ...p,
          activeBooking: { ...b, status: 'Active', startedAt: getCurrentTimeStr() }
        }));
      });
      showToast('IoT Simulator đã xác nhận mở khóa! Chuyến đi bắt đầu.', 'success');
      setActiveTab('trips');
    }, 900);
  };

  // Trả xe tại Hub đích & Kết thúc chuyến đi
  const handleReturnVehicle = () => {
    if (!personalData.activeBooking || personalData.activeBooking.status !== 'Active') return;
    const booking = personalData.activeBooking;
    const destHub = state.hubs.find((h) => h.id === returnTargetHub);

    if (!destHub || destHub.status === 'disconnected') {
      showToast('Hub đích đang mất kết nối telemetry, vui lòng chọn Hub khác!', 'error');
      return;
    }
    if (destHub.sharedAvailable >= destHub.sharedTotal) {
      showToast('Hub đích đã đầy xe. Vui lòng chọn Hub khác!', 'error');
      return;
    }

    saveStateAtomically((prev) => {
      const newBattery = Math.max(15, booking.battery - 6);
      const updated = {
        ...prev,
        vehicles: prev.vehicles.map((v) =>
          v.id === booking.vehicleId
            ? {
                ...v,
                status: 'Available',
                hubId: destHub.id,
                slot: `${destHub.id.slice(0, 1).toUpperCase()}-09`,
                battery: newBattery
              }
            : v
        ),
        hubs: prev.hubs.map((h) =>
          h.id === destHub.id
            ? {
                ...h,
                sharedAvailable: Math.min(h.sharedTotal, h.sharedAvailable + 1)
              }
            : h
        ),
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: `Student (${mssvInput.trim()})`,
            action: `Trả xe ${booking.vehicleId} tại ${destHub.name} (Pin còn ${newBattery}%)`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
      return updatePersonalData(updated, (personal) => ({
        ...personal,
        activeBooking: null,
        tripHistory: [
          {
            id: `TR-${Date.now()}`,
            date: `31/10 · ${getCurrentTimeStr().slice(0, 5)}`,
            route: `${booking.hubName} → ${destHub.name}`,
            vehicleId: booking.vehicleId,
            duration: '8 phút · 0đ (Gói SV)'
          },
          ...personal.tripHistory
        ]
      }));
    });

    showToast(`Đã khóa xe an toàn tại ${destHub.name}. Hoàn tất chuyến đi!`, 'success');
    setActiveTab('home');
  };

  const handleDeclarePrivateVehicle = (e) => {
    e.preventDefault();
    const plate = privateVehiclePlate.trim().toUpperCase();
    const vehicleType = privateVehicleType.trim();
    if (!plate || !vehicleType) {
      showToast('Nhập biển số và chọn loại xe trước khi lưu khai báo.', 'error');
      return;
    }

    const res = saveStateAtomically((prev) => {
      const personal = prev.studentData?.[studentUsername] || createPersonalData(studentUsername);
      const duplicatePlate = Object.entries(prev.studentData || {}).some(
        ([username, accountData]) =>
          username !== studentUsername &&
          String(accountData.privateParking?.plate || '').trim().toUpperCase() === plate
      );
      const plateChanged =
        String(personal.privateParking.plate || '').trim().toUpperCase() !== plate;
      if (
        duplicatePlate ||
        (plateChanged && ['Scheduled', 'CheckedIn'].includes(personal.privateParking.status))
      ) {
        return null;
      }

      const updated = {
        ...prev,
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: `PrivateEVOwner (${studentUsername})`,
            action: `${personal.privateParking.plate ? 'Cập nhật' : 'Khai báo'} xe cá nhân ${plate}`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
      return updatePersonalData(updated, (accountData) => ({
        ...accountData,
        privateParking: {
          ...accountData.privateParking,
          plate,
          vehicleType,
          status: accountData.privateParking.status === 'Undeclared'
            ? 'Ready'
            : accountData.privateParking.status
        }
      }));
    });

    if (!res.ok) {
      showToast(
        'Không thể lưu: biển số đã được tài khoản khác khai báo hoặc không thể đổi xe khi đang có lịch/check-in.',
        'error'
      );
      return;
    }
    setPrivateVehicleDraft({
      username: studentUsername,
      plate,
      vehicleType,
      isEditing: false
    });
    showToast(`Đã khai báo xe cá nhân ${plate}. Bạn có thể đăng ký chỗ đỗ và sạc.`, 'success');
  };

  // Lưu lịch đỗ xe & đăng ký sạc cá nhân
  const handleSavePrivateParkingAndCharge = (e) => {
    e.preventDefault();
    if (!declaredPrivateVehicle || isEditingPrivateVehicle) {
      showToast('Hãy khai báo xe cá nhân trước khi đăng ký đỗ hoặc sạc.', 'error');
      return;
    }
    const targetH = state.hubs.find((h) => h.id === parkHub);
    if (!targetH || targetH.status === 'disconnected') {
      showToast('Hub đã chọn đang mất kết nối. Vui lòng chọn Hub khác.', 'error');
      return;
    }
    if (personalData.privateParking.status === 'CheckedIn') {
      showToast('Xe đang check-in tại Hub. Hãy check-out trước khi đổi lịch đỗ hoặc sạc.', 'error');
      return;
    }
    const res = saveStateAtomically((prev) => {
      const personal = prev.studentData?.[studentUsername] || createPersonalData(studentUsername);
      const currentHub = prev.hubs.find((h) => h.id === parkHub);
      if (
        !personal.privateParking.plate ||
        !personal.privateParking.vehicleType ||
        !currentHub ||
        currentHub.status === 'disconnected'
      ) {
        return null;
      }
      const reqItem = wantsCharging ? {
        id: `CQ-${Date.now()}`,
        hubId: parkHub,
        vehicleId: personal.privateParking.plate,
        battery: Number(curBat),
        targetBattery: Number(targetBat),
        readyBy: leaveTime,
        priority: Number(curBat) <= 20 ? 1 : 2,
        status: 'Scheduled',
        estStart: `${arriveTime} · ${targetH?.name || 'Hub đã chọn'}`,
        reason: 'Đăng ký từ ứng dụng chủ xe cá nhân'
      } : null;
      const updated = {
        ...prev,
        chargingQueue: [
          ...prev.chargingQueue.filter((q) => q.vehicleId !== personal.privateParking.plate),
          ...(reqItem ? [reqItem] : [])
        ],
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: `PrivateEVOwner (${mssvInput.trim()})`,
            action: wantsCharging
              ? `Cập nhật lịch đỗ & sạc xe ${personal.privateParking.plate} tại ${targetH?.name}`
              : `Cập nhật lịch đỗ xe ${personal.privateParking.plate} tại ${targetH?.name}; không đăng ký sạc`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
      return updatePersonalData(updated, (p) => ({
        ...p,
        privateParking: {
          ...p.privateParking,
          hubId: parkHub,
          arriveTime,
          leaveTime,
          wantsCharging,
          currentBattery: Number(curBat),
          targetBattery: Number(targetBat),
          chargeWindow: `${arriveTime}–${leaveTime}`,
          assignedPort: wantsCharging ? 'Chờ phân bổ tại Hub' : null,
          status: 'Scheduled'
        }
      }));
    });
    if (!res.ok) {
      showToast('Không thể lưu lịch: xe chưa khai báo hoặc Hub không khả dụng.', 'error');
      return;
    }
    showToast('Đã giữ chỗ đỗ theo khung giờ và xếp lịch sạc dự kiến!', 'success');
  };

  // Check-in / Check-out xe cá nhân tại Hub
  const handleTogglePrivateCheckIn = () => {
    const curStatus = personalData.privateParking.status;
    if (!declaredPrivateVehicle || isEditingPrivateVehicle) {
      updatePrivateVehicleDraft({ isEditing: true });
      setActiveTab('parking');
      showToast('Hãy khai báo xe cá nhân trước khi đặt chỗ hoặc check-in.', 'error');
      return;
    }
    if (curStatus === 'Scheduled') {
      if (parkHub !== personalData.privateParking.hubId) {
        showToast('Hub đã chọn chưa được lưu vào đặt chỗ. Hãy lưu lịch đỗ trước khi check-in.', 'error');
        return;
      }
      const res = saveStateAtomically((prev) => {
        const personal = prev.studentData?.[studentUsername] || createPersonalData(studentUsername);
        const parkingHub = prev.hubs.find((h) => h.id === personal.privateParking.hubId);
        if (
          !personal.privateParking.plate ||
          !personal.privateParking.vehicleType ||
          personal.privateParking.status !== 'Scheduled' ||
          !parkingHub ||
          parkingHub.status === 'disconnected'
        ) return null;
        if (parkingHub.parkingUsed >= parkingHub.parkingTotal) return null;
        const chargeRequest = prev.chargingQueue.find(
          (item) => item.vehicleId === personal.privateParking.plate
        );
        if (
          personal.privateParking.wantsCharging &&
          (!chargeRequest || chargeRequest.hubId !== personal.privateParking.hubId)
        ) {
          return null;
        }
        const updated = {
          ...prev,
          hubs: prev.hubs.map((h) =>
            h.id === personal.privateParking.hubId
              ? { ...h, parkingUsed: Math.min(h.parkingTotal, h.parkingUsed + 1) }
              : h
          ),
          chargingQueue: prev.chargingQueue.map((q) =>
            personal.privateParking.wantsCharging &&
            q.vehicleId === personal.privateParking.plate &&
            q.hubId === personal.privateParking.hubId
              ? { ...q, status: 'Queued' }
              : q
          ),
          auditLogs: [
            {
              id: `LOG-${Date.now()}`,
              time: getCurrentTimeStr(),
              actor: `PrivateEVOwner (${studentUsername})`,
              action: personal.privateParking.wantsCharging
                ? `Check-in xe ${personal.privateParking.plate} vào ô ${personal.privateParking.slot} -> Đưa yêu cầu sạc vào hàng đợi`
                : `Check-in xe ${personal.privateParking.plate} vào ô ${personal.privateParking.slot} -> Chỉ đỗ, không sạc`
            },
            ...prev.auditLogs
          ].slice(0, 15)
        };
        return updatePersonalData(updated, (p) => ({
          ...p,
          privateParking: { ...p.privateParking, status: 'CheckedIn' }
        }));
      });
      if (!res.ok) {
        showToast(
          'Không thể check-in: Hub mất kết nối, hết chỗ hoặc yêu cầu sạc chưa thuộc Hub đã đặt. Kiểm tra và lưu lại lịch.',
          'error'
        );
      } else {
        const parkingHubName = state.hubs.find(
          (hub) => hub.id === personalData.privateParking.hubId
        )?.name || 'Hub đã đặt';
        showToast(
          personalData.privateParking.wantsCharging
            ? `Check-in tại ${parkingHubName}; yêu cầu sạc được xếp tại chính Hub này.`
            : `Check-in tại ${parkingHubName}; xe chỉ đỗ, không đăng ký sạc.`,
          'success'
        );
      }
    } else if (curStatus === 'CheckedIn') {
      saveStateAtomically((prev) => {
        const personal = prev.studentData?.[studentUsername] || createPersonalData(studentUsername);
        const updated = {
          ...prev,
          hubs: prev.hubs.map((h) =>
            h.id === personal.privateParking.hubId
              ? { ...h, parkingUsed: Math.max(0, h.parkingUsed - 1) }
              : h
          ),
          chargingQueue: prev.chargingQueue.filter((q) => q.vehicleId !== personal.privateParking.plate),
          chargingPorts: prev.chargingPorts.map((port) =>
            port.vehicleId === personal.privateParking.plate
              ? { ...port, status: 'Available', vehicleId: null, battery: null, startBattery: null, targetBattery: null, lastChargeTickAt: null, powerKw: 0, estEnd: null, trickle: false }
              : port
          ),
          auditLogs: [
            {
              id: `LOG-${Date.now()}`,
              time: getCurrentTimeStr(),
              actor: `PrivateEVOwner (${studentUsername})`,
              action: `Ngắt sạc an toàn & Check-out xe ${personal.privateParking.plate}, giải phóng ô đỗ`
            },
            ...prev.auditLogs
          ].slice(0, 15)
        };
        return updatePersonalData(updated, (p) => ({
          ...p,
          privateParking: { ...p.privateParking, status: 'Completed' }
        }));
      });
      setCurBat(personalData.privateParking.currentBattery);
      showToast('Đã xác nhận ngắt sạc an toàn và Check-out rời Hub!', 'info');
    } else {
      showToast('Hãy lưu lịch đỗ xe trước khi check-in.', 'error');
    }
  };

  // MÀN HÌNH ĐĂNG NHẬP MOBILE (FR-S01)
  if (!isLoggedIn) {
    const handleLogin = () => {
      const account = accounts.find(
        (item) => item.username === mssvInput.trim() && item.password === passwordInput
      );
      if (account) {
        const username = mssvInput.trim();
        setWantsCharging(
          state.studentData?.[username]?.privateParking?.wantsCharging ??
          createPersonalData(username).privateParking.wantsCharging
        );
        setParkHub(
          state.studentData?.[username]?.privateParking?.hubId ??
          createPersonalData(username).privateParking.hubId
        );
        setIsLoggedIn(true);
        setPasswordInput('');
        setLoginError('');
      } else {
        setLoginError('MSSV hoặc mật khẩu không đúng.');
      }
    };

    const handleRegister = () => {
      const username = registerMssv.trim();
      const name = registerName.trim();

      if (!name || !username || !registerPassword) {
        setLoginError('Vui lòng nhập đầy đủ họ tên, MSSV và mật khẩu.');
        return;
      }
      if (accounts.some((item) => item.username === username)) {
        setLoginError('MSSV này đã được đăng ký.');
        return;
      }
      if (registerPassword.length < 6) {
        setLoginError('Mật khẩu phải có ít nhất 6 ký tự.');
        return;
      }
      if (registerPassword !== registerPasswordConfirm) {
        setLoginError('Mật khẩu xác nhận không khớp.');
        return;
      }

      const newAccount = { username, password: registerPassword, name };
      const customAccounts = accounts.filter(
        (item) => !DEMO_ACCOUNTS.some((demo) => demo.username === item.username)
      );
      const nextCustomAccounts = [...customAccounts, newAccount];
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(nextCustomAccounts));
      setAccounts([...DEMO_ACCOUNTS, ...nextCustomAccounts]);
      saveStateAtomically((prev) => ({
        ...prev,
        studentData: {
          ...(prev.studentData || {}),
          [username]: createPersonalData(username)
        }
      }));
      setMssvInput(username);
      setPasswordInput('');
      setRegisterName('');
      setRegisterMssv('');
      setRegisterPassword('');
      setRegisterPasswordConfirm('');
      setLoginError('');
      setWantsCharging(true);
      setAuthMode('login');
      showToast('Đăng ký tài khoản thành công!', 'success');
    };

    return (
      <div className="w-full max-w-[410px] my-4 bg-[#FAF5F0] rounded-[36px] shadow-2xl border-[8px] border-stone-800 overflow-hidden flex flex-col">
        <div className="bg-[#C86D3B] text-white p-6 pt-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Bike className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">Smart E-Mobility</h1>
              <p className="text-xs text-orange-100">HUB / ĐHQG-HCM</p>
            </div>
          </div>
        </div>
        <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#9C522B] uppercase">
              CỔNG TRUY CẬP DỊCH VỤ
            </p>
            <h2 className="text-2xl font-bold text-[#3D2417] mt-1">
              {authMode === 'login' ? 'Chào bạn trở lại' : 'Tạo tài khoản mới'}
            </h2>
            <p className="text-xs text-[#7A5B4B] mt-1">
              {authMode === 'login'
                ? 'Đăng nhập để tiếp tục hành trình của bạn tại ĐHQG-HCM.'
                : 'Đăng ký tài khoản sinh viên để sử dụng dịch vụ.'}
            </p>

            <div className="mt-5 space-y-4">
              {authMode === 'login' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C3D2E] mb-1">
                      MSSV / Tài khoản được cấp
                    </label>
                    <input
                      type="text"
                      value={mssvInput}
                      onChange={(e) => {
                        setMssvInput(e.target.value);
                        setLoginError('');
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5D3C5] text-sm font-medium focus:outline-none focus:border-[#C86D3B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5C3D2E] mb-1">Mật khẩu</label>
                    <input
                      type="password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        setLoginError('');
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                      placeholder="Nhập mật khẩu"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5D3C5] text-sm"
                    />
                  </div>
                </>
              ) : (
                <>
                  {[
                    { label: 'Họ và tên', value: registerName, setValue: setRegisterName, type: 'text', placeholder: 'Nguyễn Văn A' },
                    { label: 'MSSV', value: registerMssv, setValue: setRegisterMssv, type: 'text', placeholder: '241xxxx' },
                    { label: 'Mật khẩu', value: registerPassword, setValue: setRegisterPassword, type: 'password', placeholder: 'Ít nhất 6 ký tự' },
                    { label: 'Xác nhận mật khẩu', value: registerPasswordConfirm, setValue: setRegisterPasswordConfirm, type: 'password', placeholder: 'Nhập lại mật khẩu' }
                  ].map((field) => (
                    <div key={field.label}>
                      <label className="block text-xs font-semibold text-[#5C3D2E] mb-1">{field.label}</label>
                      <input
                        type={field.type}
                        value={field.value}
                        onChange={(e) => {
                          field.setValue(e.target.value);
                          setLoginError('');
                        }}
                        onKeyDown={(e) => e.key === 'Enter' && handleRegister()}
                        placeholder={field.placeholder}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5D3C5] text-sm focus:outline-none focus:border-[#C86D3B]"
                      />
                    </div>
                  ))}
                </>
              )}
              {loginError && (
                <p className="text-xs font-semibold text-red-600" role="alert">
                  {loginError}
                </p>
              )}
              <button
                onClick={authMode === 'login' ? handleLogin : handleRegister}
                className="w-full py-3 rounded-xl bg-[#C86D3B] hover:bg-[#B25C2E] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition"
              >
                <span>{authMode === 'login' ? 'Đăng nhập' : 'Đăng ký'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'register' : 'login');
                  setLoginError('');
                }}
                className="w-full text-xs font-semibold text-[#9C522B] hover:text-[#C86D3B]"
              >
                {authMode === 'login' ? 'Chưa có tài khoản? Đăng ký ngay' : 'Đã có tài khoản? Đăng nhập'}
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#F3E7DC] border border-[#E5D3C5] text-xs text-[#6B4C3B] space-y-1.5">
            <p className="font-bold text-[#3D2417] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#C86D3B]" />
              Một tài khoản dùng chung
            </p>
            <p>
              Sinh viên sử dụng MSSV để tìm xe, đặt chuyến và đăng ký đỗ, sạc. Quyền truy cập được
              xác định tự động từ hồ sơ tài khoản (FR-S01).
            </p>
          </div>
        </div>
      </div>
    );
  }

  const remainingMs = personalData.activeBooking?.expiresAt
    ? personalData.activeBooking.expiresAt - nowTick
    : 0;

  return (
    <div className="w-full max-w-[415px] my-3 bg-[#FAF5F0] rounded-[38px] shadow-2xl border-[8px] border-stone-800 overflow-hidden flex flex-col h-[820px]">
      {/* Mobile Status Bar & App Header */}
      <div className="bg-[#FAF5F0] px-5 pt-3 pb-2.5 border-b border-[#EAD9CC] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#C86D3B] text-white flex items-center justify-center shadow-sm">
            <Bike className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-[#3D2417] leading-none">Smart E-Mobility</div>
            <div className="text-[10px] font-semibold text-[#9C522B] mt-0.5">HUB / ĐHQG-HCM</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold bg-[#F1E2D6] text-[#7A4426] px-2.5 py-1 rounded-full">
            {currentStudentName} · {mssvInput}
          </span>
          <button
            onClick={() => {
              setIsLoggedIn(false);
              setPasswordInput('');
              setLoginError('');
            }}
            title="Đăng xuất"
            className="p-1.5 rounded-lg text-[#8C6854] hover:bg-[#F1E2D6]"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Screen Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
        {/* ================= TAB 1: TRANG CHỦ ================= */}
        {activeTab === 'home' && (
          <>
            <div className="flex items-center justify-between text-[11px] text-[#8C6854]">
              <span>Dữ liệu cập nhật · {state.simTime}</span>
              <span>Chào {currentStudentName}</span>
            </div>
            <h1 className="text-2xl font-bold text-[#3D2417] -mt-2">Trang chủ</h1>

            {/* Card Xe hiện tại của bạn */}
            <div className="bg-white rounded-2xl p-4 border border-[#EAD9CC] shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#3D2417]">Xe hiện tại của bạn</span>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F7E5D7] text-[#B85B28]">
                  {personalData.activeBooking
                    ? personalData.activeBooking.status === 'Active'
                      ? 'Đang trong chuyến'
                      : 'Bạn đang giữ'
                    : 'Chưa giữ xe'}
                </span>
              </div>

              {personalData.activeBooking ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#F7E5D7] text-[#C86D3B] flex items-center justify-center">
                        <Bike className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="font-bold text-lg text-[#3D2417]">
                          {personalData.activeBooking.vehicleId}
                        </div>
                        <div className="text-xs text-[#7A5B4B]">
                          {personalData.activeBooking.vehicleType}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-bold text-[#C86D3B]">
                        {personalData.activeBooking.battery}%
                      </div>
                      <div className="w-14 h-1.5 bg-stone-200 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-[#C86D3B]"
                          style={{ width: `${personalData.activeBooking.battery}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-[#5C3D2E] space-y-0.5">
                    <div className="font-semibold">
                      {personalData.activeBooking.hubName} · Vị trí {personalData.activeBooking.slot}
                    </div>
                    <div className="text-[#8C6854]">
                      Mã giữ xe: <span className="font-mono font-semibold">{personalData.activeBooking.id}</span>
                    </div>
                  </div>

                  {personalData.activeBooking.status === 'Confirmed' && (
                    <div className="bg-[#F9ECE2] rounded-xl p-3 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-[#7A4426]">
                          Thời gian giữ còn lại
                        </div>
                        <div className="text-[10px] text-[#9C6648]">
                          Tự hủy sau 10 phút (FR-NI01)
                        </div>
                      </div>
                      <div className="text-xl font-bold font-mono text-[#C86D3B]">
                        {formatCountdown(remainingMs)}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {personalData.activeBooking.status === 'Confirmed' ? (
                      <>
                        <button
                          onClick={handleStartTrip}
                          disabled={isUnlocking}
                          className="col-span-2 py-2.5 px-3 rounded-xl bg-[#C86D3B] hover:bg-[#B25C2E] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow"
                        >
                          <QrCode className="w-4 h-4" />
                          <span>
                            {isUnlocking ? 'Đang gửi lệnh mở khóa IoT...' : 'Quét QR nhận xe / Mở khóa'}
                          </span>
                        </button>
                        <button
                          onClick={() => setActiveTab('nav')}
                          className="py-2 px-3 rounded-xl bg-[#F5E8DE] text-[#7A4426] font-semibold text-xs flex items-center justify-center gap-1"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          <span>Dẫn đường</span>
                        </button>
                        <button
                          onClick={handleCancelBooking}
                          className="py-2 px-3 rounded-xl border border-[#DFC7B6] text-[#7A5B4B] font-semibold text-xs"
                        >
                          Hủy đặt chỗ
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setActiveTab('trips')}
                        className="col-span-2 py-2.5 px-3 rounded-xl bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đang di chuyển · Mở màn hình Trả xe</span>
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="bg-[#FAF5F0] rounded-xl p-3.5 text-center space-y-2">
                  <p className="text-xs text-[#7A5B4B]">
                    Bạn chưa giữ phương tiện dùng chung nào. Tìm xe gần nhất tại Ga Metro hoặc KTX!
                  </p>
                  <button
                    onClick={() => setActiveTab('find')}
                    className="w-full py-2.5 rounded-xl bg-[#C86D3B] text-white font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Tìm & đặt xe ngay</span>
                  </button>
                </div>
              )}
            </div>

            {/* Card Lịch đỗ & sạc xe cá nhân */}
            <div className="bg-white rounded-2xl p-4 border border-[#EAD9CC] shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#3D2417]">Lịch đỗ & sạc</span>
                <button
                  onClick={() => setActiveTab('parking')}
                  className="text-xs font-semibold text-[#C86D3B]"
                >
                  Chi tiết →
                </button>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8C6854]">Hôm nay · 31/10</span>
                <span className="px-2 py-0.5 rounded-full bg-[#F7E5D7] text-[#B85B28] font-semibold text-[11px]">
                  {personalData.privateParking.status === 'Scheduled'
                    ? 'Đã lên lịch'
                    : personalData.privateParking.status === 'CheckedIn'
                    ? 'Đã check-in'
                    : personalData.privateParking.status === 'Undeclared'
                    ? 'Chưa khai báo'
                    : personalData.privateParking.status === 'Ready'
                    ? 'Chưa đặt lịch'
                    : 'Đã hoàn tất'}
                </span>
              </div>
              <div>
                <div className="font-bold text-base text-[#3D2417]">
                  {personalData.privateParking.plate || 'Chưa khai báo xe cá nhân'}
                </div>
                {declaredPrivateVehicle && (
                  <div className="text-[11px] text-[#8C6854]">
                    {personalData.privateParking.vehicleType} · Pin {personalCurrentBattery}%
                  </div>
                )}
              </div>
              {['Scheduled', 'CheckedIn'].includes(personalData.privateParking.status) ? (
                <div className="text-xs text-[#5C3D2E] space-y-1 pt-1 border-t border-[#F3E7DC]">
                  <div>
                    🅿️ Đỗ {personalData.privateParking.arriveTime}–{personalData.privateParking.leaveTime} · {state.hubs.find((hub) => hub.id === personalData.privateParking.hubId)?.name || 'Hub'} · Chỗ {personalData.privateParking.slot}
                  </div>
                  <div>
                    {!personalData.privateParking.wantsCharging
                      ? '🅿️ Chỉ đỗ xe, không đăng ký sạc'
                      : personalData.privateParking.status === 'CheckedIn' &&
                        personalCurrentBattery >= personalData.privateParking.targetBattery
                      ? `⚡ Đã đạt mục tiêu pin · ${personalCurrentBattery}%`
                      : personalData.privateParking.status === 'CheckedIn'
                      ? `⚡ Pin ${personalCurrentBattery}% · ${
                          personalChargingPort
                            ? `Đang sạc tại ${personalChargingPort.id}`
                            : 'Đang chờ cấp cổng'
                        }`
                      : `⚡ Sạc dự kiến ${personalData.privateParking.chargeWindow} · ${personalData.privateParking.assignedPort || 'Chờ phân bổ'}`}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[#8C6854] pt-1 border-t border-[#F3E7DC]">
                  {declaredPrivateVehicle
                    ? 'Chưa có lịch đỗ xe cá nhân đang hoạt động.'
                    : 'Khai báo xe cá nhân để sử dụng dịch vụ đỗ và sạc.'}
                </div>
              )}
            </div>

            {/* Card Xe có thể đặt nhanh */}
            <div className="bg-white rounded-2xl p-4 border border-[#EAD9CC] shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#3D2417]">Xe có thể đặt nhanh</span>
                <button
                  onClick={() => setActiveTab('find')}
                  className="text-xs font-semibold text-[#C86D3B]"
                >
                  Tìm xe →
                </button>
              </div>
              {state.vehicles
                .filter((v) => v.status === 'Available')
                .slice(0, 3)
                .map((v) => {
                  const h = state.hubs.find((hub) => hub.id === v.hubId);
                  return (
                    <div
                      key={v.id}
                      onClick={() => handleReserveVehicle(v)}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF5F0] hover:bg-[#F3E5D8] cursor-pointer transition"
                    >
                      <div className="flex items-center gap-2.5">
                        <Bike className="w-4 h-4 text-[#C86D3B]" />
                        <div>
                          <div className="text-xs font-bold text-[#3D2417]">{v.id}</div>
                          <div className="text-[10px] text-[#8C6854]">{h?.name}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#C86D3B]">
                        <span>{v.battery}%</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Lịch sử đặt xe */}
            <div className="bg-white rounded-2xl p-4 border border-[#EAD9CC] shadow-sm space-y-2">
              <span className="text-sm font-bold text-[#3D2417]">Lịch sử đặt xe</span>
              {personalData.tripHistory.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between py-1.5 border-b last:border-b-0 border-[#F3E7DC] text-xs"
                >
                  <div>
                    <div className="text-[11px] text-[#8C6854]">{t.date}</div>
                    <div className="font-medium text-[#3D2417]">{t.route}</div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#7A5B4B]">
                    {t.vehicleId}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ================= TAB 2: TÌM XE & HUB () ================= */}
        {activeTab === 'find' && (
          <>
            <div>
              <h1 className="text-xl font-bold text-[#3D2417]">Tìm xe & Hub</h1>
              <p className="text-xs text-[#7A5B4B]">
                Chọn điểm nhận xe hoặc tìm chỗ đỗ, cổng sạc phù hợp.
              </p>
            </div>

            {/* Bộ lọc */}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedHubId}
                onChange={(e) => setSelectedHubId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#E5D3C5] text-xs font-semibold text-[#3D2417]"
              >
                {state.hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
              <select
                value={vehicleFilter}
                onChange={(e) => setVehicleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-[#E5D3C5] text-xs font-semibold text-[#3D2417]"
              >
                <option value="ALL">Tất cả xe điện</option>
                <option value="đạp">Xe đạp điện</option>
                <option value="máy">Xe máy điện</option>
              </select>
            </div>

            {/* Sơ đồ mạng lưới 2D tương tác */}
            <div className="bg-[#EBF2EA] rounded-2xl p-3 border border-[#D3E0D1] relative h-52 overflow-hidden">
              <span className="text-[10px] font-semibold bg-white/90 px-2 py-0.5 rounded-md text-stone-600">
                Sơ đồ 2D · ĐHQG-HCM
              </span>
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100">
                <line x1="18" y1="78" x2="28" y2="22" stroke="#2D6A4F" strokeWidth="0.7" strokeDasharray="2,2" />
                <line x1="28" y1="22" x2="75" y2="20" stroke="#2D6A4F" strokeWidth="0.7" strokeDasharray="2,2" />
                <line x1="18" y1="78" x2="72" y2="75" stroke="#2D6A4F" strokeWidth="0.7" strokeDasharray="2,2" />
                <line x1="75" y1="20" x2="72" y2="75" stroke="#2D6A4F" strokeWidth="0.7" strokeDasharray="2,2" />
                <line x1="28" y1="22" x2="72" y2="75" stroke="#2D6A4F" strokeWidth="0.7" strokeDasharray="2,2" />
              </svg>

              {state.hubs.map((h) => {
                const isSelected = h.id === selectedHubId;
                const badgeColor =
                  h.status === 'disconnected'
                    ? 'bg-stone-500'
                    : h.status === 'warning'
                    ? 'bg-amber-700'
                    : 'bg-emerald-700';
                return (
                  <button
                    key={h.id}
                    onClick={() => setSelectedHubId(h.id)}
                    style={{ left: `${h.coords.x}%`, top: `${h.coords.y}%` }}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute flex flex-col items-center transition transform ${
                      isSelected ? 'scale-110 z-10' : 'opacity-90 hover:scale-105'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full ${badgeColor} text-white text-[10px] font-bold flex items-center justify-center shadow ring-2 ${
                        isSelected ? 'ring-[#C86D3B]' : 'ring-white'
                      }`}
                    >
                      {h.name.charAt(0)}
                    </div>
                    <div className="mt-0.5 bg-white/95 px-1.5 py-0.5 rounded shadow text-[9px] font-bold text-stone-800 whitespace-nowrap">
                      {h.name} (
                      {h.status === 'disconnected'
                        ? 'Mất KN'
                        : h.sharedAvailable <= 0
                        ? 'Hết xe'
                        : h.status === 'warning'
                        ? 'Sắp hết xe'
                        : `${h.sharedAvailable} xe`}
                      )
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Danh sách xe khả dụng tại Hub đang chọn */}
            <div className="bg-white rounded-2xl p-3.5 border border-[#EAD9CC] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-[#3D2417]">{selectedHub.name}</div>
                  <div className="text-[11px] text-[#8C6854]">
                    {selectedHub.sharedAvailable} xe sẵn sàng ·{' '}
                    {selectedHub.parkingTotal - selectedHub.parkingUsed} chỗ đỗ trống ·{' '}
                    {selectedHub.chargersFree}/{selectedHub.chargersTotal} cổng rảnh
                  </div>
                </div>
                {selectedHub.status === 'warning' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                    {selectedHub.sharedAvailable <= 0 ? 'Hết xe' : 'Sắp hết xe'}
                  </span>
                )}
                {selectedHub.status !== 'warning' && selectedHub.status !== 'disconnected' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    Còn xe
                  </span>
                )}
                {selectedHub.status === 'disconnected' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-200 text-stone-700">
                    Mất kết nối
                  </span>
                )}
              </div>

              {selectedHub.status === 'disconnected' ? (
                <div className="p-3 rounded-xl bg-stone-100 text-xs text-stone-700 space-y-1">
                  <div className="font-bold">⚠️ Dữ liệu tạm thời gián đoạn từ {selectedHub.lastUpdated}</div>
                  <p>
                    Hệ thống tạm khóa đặt mới để tránh sai lệch (NFR-R01). Gợi ý Hub lân cận:{' '}
                    <button
                      onClick={() => setSelectedHubId('ktx-a')}
                      className="underline font-bold text-[#C86D3B]"
                    >
                      KTX khu A ({fallbackHub?.sharedAvailable || 0} xe)
                    </button>
                  </p>
                </div>
              ) : hubVehicles.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 text-xs text-amber-900 space-y-1">
                  <div className="font-bold">Hiện không có xe sẵn sàng cho thuê tại {selectedHub.name}</div>
                  <p>
                    Gợi ý Hub lân cận còn nhiều xe:{' '}
                    <button
                      onClick={() => setSelectedHubId('ktx-a')}
                      className="underline font-bold text-[#C86D3B]"
                    >
                      KTX khu A (Cách 0,8 km)
                    </button>
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {hubVehicles.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF5F0] border border-[#EAD9CC]"
                    >
                      <div>
                        <div className="text-xs font-bold text-[#3D2417] flex items-center gap-1.5">
                          <span>{v.id}</span>
                          <span className="text-[10px] font-normal text-[#8C6854]">· Ô {v.slot}</span>
                        </div>
                        <div className="text-[11px] text-[#7A5B4B]">
                          {v.type} · Pin <strong className="text-emerald-700">{v.battery}%</strong>
                        </div>
                      </div>
                      {v.status === 'Available' ? (
                        <button
                          onClick={() => handleReserveVehicle(v)}
                          className="px-3 py-1.5 rounded-lg bg-[#C86D3B] hover:bg-[#B25C2E] text-white text-xs font-semibold shadow-sm"
                        >
                          Giữ xe (10p)
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-stone-200 text-stone-600">
                          {v.status === 'OutOfService' ? 'Bảo trì' : 'Đã giữ/bận'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Danh sách 5 Hub trong mạng lưới */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#3D2417]">05 Hub trong mạng lưới</div>
              {state.hubs.map((h) => (
                <button
                  key={h.id}
                  onClick={() => setSelectedHubId(h.id)}
                  className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between ${
                    h.id === selectedHubId
                      ? 'bg-[#F8EAE0] border-[#C86D3B]'
                      : 'bg-white border-[#EAD9CC]'
                  }`}
                >
                  <div>
                    <div className="font-bold text-xs text-[#3D2417]">{h.name}</div>
                    <div className="text-[11px] text-[#8C6854]">
                      {h.distance} · Cập nhật {h.lastUpdated}
                    </div>
                    <div className="text-[11px] font-semibold text-[#5C3D2E] mt-0.5">
                      {h.sharedAvailable} xe · {h.parkingTotal - h.parkingUsed} chỗ trống ·{' '}
                      {h.chargersFree}/{h.chargersTotal} cổng rảnh
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      h.status === 'disconnected'
                        ? 'bg-stone-200 text-stone-700'
                        : h.status === 'warning'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {h.status === 'disconnected'
                      ? 'Mất kết nối'
                      : h.status === 'warning'
                      ? 'Sắp hết xe'
                      : 'Sẵn sàng'}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* ================= TAB 3: LỊCH & CHUYẾN ĐI () ================= */}
        {activeTab === 'trips' && (
          <>
            <h1 className="text-xl font-bold text-[#3D2417]">Lịch & Chuyến đi</h1>

            {personalData.activeBooking ? (
              <div className="bg-white rounded-2xl p-4 border border-[#EAD9CC] shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#C86D3B]">
                    {personalData.activeBooking.status === 'Active'
                      ? '● Chuyến đi đang chạy (Active)'
                      : '✓ Đã giữ xe tại Hub'}
                  </span>
                  {personalData.activeBooking.status === 'Confirmed' && (
                    <span className="font-mono font-bold text-sm text-[#C86D3B]">
                      {formatCountdown(remainingMs)}
                    </span>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#FAF5F0] flex items-center justify-between">
                  <div>
                    <div className="font-bold text-lg text-[#3D2417]">
                      {personalData.activeBooking.vehicleId}
                    </div>
                    <div className="text-xs text-[#7A5B4B]">
                      Điểm nhận: {personalData.activeBooking.hubName} · Ô {personalData.activeBooking.slot}
                    </div>
                    <div className="text-[11px] text-[#8C6854] font-mono mt-0.5">
                      Mã đơn: {personalData.activeBooking.id}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-emerald-700">
                      {personalData.activeBooking.battery}%
                    </div>
                    <div className="text-[10px] text-stone-500">Mức pin</div>
                  </div>
                </div>

                {personalData.activeBooking.status === 'Confirmed' ? (
                  <>
                    <div className="flex gap-2">
                      <button
                        onClick={handleStartTrip}
                        disabled={isUnlocking}
                        className="flex-1 py-2.5 rounded-xl bg-[#C86D3B] text-white font-semibold text-xs flex items-center justify-center gap-1.5"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>{isUnlocking ? 'Đang mở khóa...' : 'Nhận xe (Quét QR)'}</span>
                      </button>
                      <button
                        onClick={handleCancelBooking}
                        className="px-3.5 py-2.5 rounded-xl border border-[#DFC7B6] text-xs font-semibold text-[#7A5B4B]"
                      >
                        Hủy
                      </button>
                    </div>

                    <div className="pt-2 border-t border-[#F3E7DC] space-y-2">
                      <div className="text-xs font-bold text-[#3D2417]">Nhận xe trong 3 bước</div>
                      <div className="text-xs text-[#5C3D2E] space-y-1.5">
                        <div>1. Đến đúng Hub {personalData.activeBooking.hubName} · Vị trí {personalData.activeBooking.slot}</div>
                        <div>2. Kiểm tra phanh, pin và quét mã QR trên xe</div>
                        <div>3. Xác nhận mở khóa IoT thành công để bắt đầu tính chuyến</div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      Xe đang mở khóa và di chuyển. Khi tới Hub đích, hãy đỗ vào ô trống và bấm kết
                      thúc chuyến đi ().
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5C3D2E] mb-1">
                        Chọn Hub đích trả xe:
                      </label>
                      <select
                        value={returnTargetHub}
                        onChange={(e) => setReturnTargetHub(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5D3C5] text-xs font-semibold"
                      >
                        {state.hubs
                          .filter((h) => h.status !== 'disconnected')
                          .map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name} (Đang có {h.sharedAvailable}/{h.sharedTotal} xe)
                            </option>
                          ))}
                      </select>
                    </div>
                    <button
                      onClick={handleReturnVehicle}
                      className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs shadow"
                    >
                      Đỗ vào ô & Kết thúc chuyến đi (Khóa xe)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-5 border border-[#EAD9CC] text-center space-y-2">
                <p className="text-xs text-[#7A5B4B]">Không có đơn giữ xe hay chuyến đi nào đang chạy.</p>
                <button
                  onClick={() => setActiveTab('find')}
                  className="px-4 py-2 rounded-xl bg-[#C86D3B] text-white text-xs font-semibold"
                >
                  Tìm xe khả dụng
                </button>
              </div>
            )}
          </>
        )}

        {/* ================= TAB 4: ĐỖ XE & SẠC CÁ NHÂN (, , ) ================= */}
        {activeTab === 'parking' && (
          <>
            <div>
              <h1 className="text-xl font-bold text-[#3D2417]">Đỗ xe & Đăng ký sạc</h1>
              <p className="text-xs text-[#7A5B4B]">
                Khai báo xe cá nhân trước khi đăng ký đỗ xe hoặc sạc tại Hub.
              </p>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#EAD9CC] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#3D2417]">Khai báo xe cá nhân</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F7E5D7] text-[#B85B28]">
                  {declaredPrivateVehicle ? 'Đã khai báo' : 'Chưa khai báo'}
                </span>
              </div>
              {isEditingPrivateVehicle ? (
                <form onSubmit={handleDeclarePrivateVehicle} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C3D2E] mb-1">
                      Biển số xe
                    </label>
                    <input
                      type="text"
                      value={privateVehiclePlate}
                      onChange={(e) => updatePrivateVehicleDraft({ plate: e.target.value })}
                      maxLength={15}
                      autoComplete="off"
                      placeholder="Nhập biển số xe điện"
                      required
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF5F0] border border-[#E5D3C5] text-xs font-semibold uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#5C3D2E] mb-1">
                      Loại phương tiện
                    </label>
                    <select
                      value={privateVehicleType}
                      onChange={(e) => updatePrivateVehicleDraft({ vehicleType: e.target.value })}
                      required
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF5F0] border border-[#E5D3C5] text-xs font-semibold"
                    >
                      <option value="">Chọn loại xe</option>
                      <option value="Xe đạp điện cá nhân">Xe đạp điện</option>
                      <option value="Xe máy điện cá nhân">Xe máy điện</option>
                      <option value="Ô tô điện cá nhân">Ô tô điện</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 rounded-xl bg-[#114B38] hover:bg-[#0D3B2C] text-white font-semibold text-xs"
                    >
                      {declaredPrivateVehicle ? 'Lưu thông tin xe' : 'Khai báo xe'}
                    </button>
                    {declaredPrivateVehicle && (
                      <button
                        type="button"
                        onClick={() => {
                          setPrivateVehicleDraft({
                            username: studentUsername,
                            plate: personalData.privateParking.plate,
                            vehicleType: personalData.privateParking.vehicleType,
                            isEditing: false
                          });
                        }}
                        className="px-4 py-2 rounded-xl border border-[#E5D3C5] text-[#7A5B4B] text-xs font-semibold"
                      >
                        Hủy
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#3D2417]">
                      {personalData.privateParking.plate}
                    </div>
                    <div className="text-[11px] text-[#7A5B4B]">
                      {personalData.privateParking.vehicleType}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPrivateVehicleDraft({
                        username: studentUsername,
                        plate: personalData.privateParking.plate,
                        vehicleType: personalData.privateParking.vehicleType,
                        isEditing: true
                      })
                    }
                    disabled={['Scheduled', 'CheckedIn'].includes(personalData.privateParking.status)}
                    className="px-3 py-1.5 rounded-lg border border-[#E5D3C5] text-xs font-semibold text-[#7A5B4B] disabled:opacity-50"
                  >
                    Sửa
                  </button>
                </div>
              )}
            </div>

            {declaredPrivateVehicle && !isEditingPrivateVehicle ? (
            <form
              onSubmit={handleSavePrivateParkingAndCharge}
              className="bg-white rounded-2xl p-4 border border-[#EAD9CC] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#3D2417]">Thông tin đỗ xe cá nhân</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#F7E5D7] text-[#B85B28]">
                  {personalData.privateParking.status === 'Ready'
                    ? 'Đã khai báo · Chưa đặt lịch'
                    : personalData.privateParking.status}
                </span>
              </div>
              <div className="text-[11px] text-[#7A5B4B]">
                Đặt chỗ hiện tại: {state.hubs.find((hub) => hub.id === personalData.privateParking.hubId)?.name || 'Chưa chọn Hub'}
              </div>
              {personalData.privateParking.status === 'Scheduled' &&
                personalData.privateParking.wantsCharging && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-100 text-[11px] text-sky-900">
                    Pin hiện tại {personalCurrentBattery}%. Phiên sạc bắt đầu sau khi xe check-in và Hub cấp cổng.
                  </div>
                )}
              {personalData.privateParking.status === 'CheckedIn' &&
                personalData.privateParking.wantsCharging && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-900">Pin hiện tại</span>
                      <span className="font-bold text-emerald-800">
                        {personalCurrentBattery}% / mục tiêu {personalData.privateParking.targetBattery}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{
                          width: `${Math.min(100, personalCurrentBattery)}%`
                        }}
                      />
                    </div>
                    <p className="text-[10px] text-emerald-800">
                      {personalChargingPort
                        ? `Đang sạc tại cổng ${personalChargingPort.id}`
                        : personalCurrentBattery >= personalData.privateParking.targetBattery
                        ? 'Đã đạt mức pin mục tiêu'
                        : 'Đã check-in, đang chờ Hub cấp cổng sạc'}
                    </p>
                  </div>
                )}

              <div>
                <label className="block text-[11px] font-semibold text-[#5C3D2E] mb-1">
                  Hub đỗ xe
                </label>
                <select
                  value={parkHub}
                  onChange={(e) => setParkHub(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF5F0] border border-[#E5D3C5] text-xs font-semibold"
                >
                  {state.hubs
                    .filter((h) => h.status !== 'disconnected')
                    .map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C3D2E] mb-1">
                    Đến dự kiến
                  </label>
                  <input
                    type="text"
                    value={arriveTime}
                    onChange={(e) => setArriveTime(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#FAF5F0] border border-[#E5D3C5] text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C3D2E] mb-1">
                    Rời đi dự kiến
                  </label>
                  <input
                    type="text"
                    value={leaveTime}
                    onChange={(e) => setLeaveTime(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#FAF5F0] border border-[#E5D3C5] text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Điểm nhấn UX trong báo cáo: phân biệt rõ năng lực theo khung giờ vs chỗ trống hiện tại */}
              <div className="p-2.5 rounded-xl bg-[#F9ECE2] text-[11px] text-[#7A4426] space-y-0.5">
                <div className="font-bold">
                  6 chỗ có thể đặt trong khung {arriveTime}–{leaveTime}
                </div>
                <div className="text-[10px] opacity-85">
                  Khác với 10 chỗ đang trống lúc 07:30 (Đã trừ các đặt chỗ trùng khung giờ).
                </div>
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl border border-[#E5D3C5] bg-[#FAF5F0] cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#3D2417]">Đăng ký sạc pin</div>
                  <div className="text-[10px] text-[#7A5B4B]">
                    Tắt nếu xe chỉ cần đỗ và không vào hàng đợi sạc
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={wantsCharging}
                  onChange={(e) => setWantsCharging(e.target.checked)}
                  className="h-4 w-4 accent-[#C86D3B]"
                />
              </label>

              {wantsCharging && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C3D2E] mb-1">
                    {personalData.privateParking.status === 'CheckedIn'
                      ? 'Pin hiện tại (%)'
                      : 'Pin khi đăng ký (%)'}
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="95"
                    value={personalData.privateParking.status === 'CheckedIn'
                      ? personalCurrentBattery
                      : curBat}
                    onChange={(e) => setCurBat(e.target.value)}
                    readOnly={personalData.privateParking.status === 'CheckedIn'}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#FAF5F0] border border-[#E5D3C5] text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C3D2E] mb-1">
                    Pin mong muốn (%)
                  </label>
                  <input
                    type="number"
                    min="20"
                    max="100"
                    value={targetBat}
                    onChange={(e) => setTargetBat(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl bg-[#FAF5F0] border border-[#E5D3C5] text-xs font-semibold"
                  />
                </div>
              </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#C86D3B] hover:bg-[#B25C2E] text-white font-semibold text-xs"
              >
                Lưu & Cập nhật lịch đỗ / sạc
              </button>
            </form>
            ) : (
              <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-xs text-amber-900">
                Khai báo xe cá nhân thành công để mở chức năng đặt chỗ đỗ và đăng ký sạc.
              </div>
            )}

            {/* Thao tác Check-in / Check-out tại Hub () */}
            <div className="bg-white rounded-2xl p-4 border border-[#EAD9CC] space-y-2.5">
              <div className="text-xs font-bold text-[#3D2417]">
                Check-in / Check-out tại Hub (Mã {personalData.privateParking.id})
              </div>
              <p className="text-[11px] text-[#7A5B4B]">
                Khi xe cá nhân đến Hub, bấm Check-in để xác nhận chiếm ô {personalData.privateParking.slot}{' '}
                {personalData.privateParking.wantsCharging
                  ? 'và đưa yêu cầu sạc vào hàng đợi thông minh.'
                  : '— xe không đăng ký sạc, chỉ chiếm ô đỗ.'}
              </p>
              <button
                onClick={handleTogglePrivateCheckIn}
                disabled={
                    !declaredPrivateVehicle ||
                    isEditingPrivateVehicle ||
                    !['Scheduled', 'CheckedIn'].includes(personalData.privateParking.status)
                }
                className={`w-full py-2.5 rounded-xl font-semibold text-xs text-white transition ${
                  personalData.privateParking.status === 'Scheduled'
                    ? 'bg-emerald-700 hover:bg-emerald-800'
                    : personalData.privateParking.status === 'CheckedIn'
                    ? 'bg-amber-700 hover:bg-amber-800'
                      : 'bg-stone-400 cursor-not-allowed'
                }`}
              >
                {personalData.privateParking.status === 'Scheduled'
                  ? 'Quét QR Check-in vào ô đỗ'
                  : personalData.privateParking.status === 'CheckedIn'
                  ? 'Ngắt sạc an toàn & Check-out rời Hub'
                    : !declaredPrivateVehicle
                    ? 'Khai báo xe trước khi check-in'
                    : 'Lưu lịch đỗ trước khi check-in'}
              </button>
            </div>
          </>
        )}

        {/* ================= TAB PHỤ: DẪN ĐƯỜNG ĐẾN HUB ================= */}
        {activeTab === 'nav' && (
          <div className="space-y-3">
            <button
              onClick={() => setActiveTab('home')}
              className="text-xs font-bold text-[#C86D3B]"
            >
              ← Quay lại Trang chủ
            </button>
            <div className="bg-[#C86D3B] text-white p-3.5 rounded-2xl">
              <div className="font-bold text-sm">Đi thẳng 80 m, rồi rẽ phải</div>
              <div className="text-xs text-orange-100">Theo lối đi bộ đường nội khu ĐHQG</div>
            </div>
            <div className="bg-[#EBF2EA] h-64 rounded-2xl border border-[#D3E0D1] relative flex items-center justify-center">
              <div className="text-center space-y-1">
                <MapPin className="w-8 h-8 text-[#C86D3B] mx-auto animate-bounce" />
                <div className="font-bold text-sm text-stone-800">
                  {personalData.activeBooking?.hubName || 'Metro ĐHQG'}
                </div>
                <div className="text-xs text-stone-600">280 m · 4 phút đi bộ</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation 4 Tabs */}
      <nav className="bg-white border-t border-[#EAD9CC] px-2 py-2 grid grid-cols-4 shrink-0">
        {[
          { id: 'home', label: 'Trang chủ', icon: Bike },
          { id: 'find', label: 'Tìm xe & Hub', icon: MapPin },
          { id: 'trips', label: 'Lịch & Chuyến đi', icon: Calendar },
          { id: 'parking', label: 'Đỗ xe & Sạc', icon: BatteryCharging }
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-semibold transition ${
                active ? 'bg-[#F7E5D7] text-[#B85B28]' : 'text-[#8C6854] hover:text-[#3D2417]'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// ============================================================================
// 5. GIAO DIỆN ADMIN WEB (TÔNG XANH RỪNG ĐẬM #114B38 & NỀN SÁNG #F4F7F5)
// ============================================================================
