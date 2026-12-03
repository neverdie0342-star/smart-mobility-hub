export const STORAGE_KEY = 'smart_emobility_state_v1';
export const ACCOUNTS_STORAGE_KEY = 'smart_emobility_accounts_v1';
export const WHAT_IF_HISTORY_KEY = 'smart_emobility_whatif_history_v1';
export const DEMO_ACCOUNTS = [
  { username: '2210842', password: '123456', name: 'An Nguyễn' },
  { username: '2411030', password: '123456', name: 'Văn Hiển' }
];

export const createPersonalData = (username) => ({
  activeBooking: null,
  tripHistory: [],
  privateParking: {
    id: `DO-${username}`,
    plate: '',
    vehicleType: '',
    hubId: 'ktx-a',
    slot: 'A-21',
    arriveTime: '07:45',
    leaveTime: '11:00',
    status: 'Undeclared',
    wantsCharging: true,
    currentBattery: 32,
    targetBattery: 80,
    chargeWindow: '07:45–10:30',
    assignedPort: null
  }
});


export const INITIAL_STATE = {
  version: 9,
  simTime: '07:30:00',
  lastSyncAt: Date.now(),
  hubs: [
    {
      id: 'metro',
      name: 'Metro ĐHQG',
      subtitle: 'Cửa ga tuyến số 1',
      distance: 'Cửa ga',
      walkMinutes: 4,
      sharedAvailable: 4,
      sharedTotal: 20,
      parkingUsed: 19,
      parkingTotal: 20,
      chargersFree: 1,
      chargersTotal: 2,
      powerLimitKw: 6,
      status: 'online',
      lastUpdated: '07:30:00',
      coords: { x: 18, y: 78 }
    },
    {
      id: 'ktx-a',
      name: 'KTX khu A',
      subtitle: 'Cổng chính KTX A',
      distance: 'Cách Metro 0,8 km',
      walkMinutes: 10,
      sharedAvailable: 7,
      sharedTotal: 24,
      parkingUsed: 20,
      parkingTotal: 30,
      chargersFree: 3,
      chargersTotal: 6,
      powerLimitKw: 8,
      status: 'online',
      lastUpdated: '07:29:58',
      coords: { x: 28, y: 22 }
    },
    {
      id: 'ktx-b',
      name: 'KTX khu B',
      subtitle: 'Khu vực nhà xe B3',
      distance: 'Cách Metro 2,4 km',
      walkMinutes: 25,
      sharedAvailable: 5,
      sharedTotal: 20,
      parkingUsed: 24,
      parkingTotal: 30,
      chargersFree: 3,
      chargersTotal: 4,
      powerLimitKw: 8,
      status: 'online',
      lastUpdated: '07:29:55',
      coords: { x: 75, y: 20 }
    },
    {
      id: 'hcmut',
      name: 'Trường ĐH Bách khoa',
      subtitle: 'Cổng Tô Hiến Thành / CS2',
      distance: 'Cách Metro 1,6 km',
      walkMinutes: 18,
      sharedAvailable: 5,
      sharedTotal: 16,
      parkingUsed: 12,
      parkingTotal: 20,
      chargersFree: 3,
      chargersTotal: 4,
      powerLimitKw: 8,
      status: 'online',
      lastUpdated: '07:29:57',
      coords: { x: 72, y: 75 }
    },
    {
      id: 'library',
      name: 'Thư viện Trung tâm',
      subtitle: 'Sảnh chính thư viện',
      distance: 'Cách Metro 1,1 km',
      walkMinutes: 12,
      sharedAvailable: 5,
      sharedTotal: 10,
      parkingUsed: 11,
      parkingTotal: 20,
      chargersFree: 2,
      chargersTotal: 2,
      powerLimitKw: 4,
      status: 'online',
      lastUpdated: '07:30:00',
      coords: { x: 46, y: 48 }
    }
  ],
  vehicles: [
    { id: 'EV-M01', type: 'Xe đạp điện dùng chung', hubId: 'metro', slot: 'M-04', battery: 78, status: 'Available' },
    { id: 'EV-M02', type: 'Xe đạp điện dùng chung', hubId: 'metro', slot: 'M-05', battery: 18, status: 'Charging' },
    { id: 'EV-M03', type: 'Xe máy điện dùng chung', hubId: 'metro', slot: 'M-06', battery: 19, status: 'Available' },
    { id: 'EV-M05', type: 'Xe đạp điện dùng chung', hubId: 'metro', slot: 'M-08', battery: 93, status: 'Available' },
    { id: 'EV-M06', type: 'Xe máy điện dùng chung', hubId: 'metro', slot: 'M-09', battery: 71, status: 'Available' },
    { id: 'EV-A07', type: 'Xe đạp điện dùng chung', hubId: 'ktx-a', slot: 'A-07', battery: 18, status: 'Charging' },
    { id: 'EV-A11', type: 'Xe đạp điện dùng chung', hubId: 'ktx-a', slot: 'A-11', battery: 72, status: 'Available' },
    { id: 'EV-A14', type: 'Xe máy điện dùng chung', hubId: 'ktx-a', slot: 'A-14', battery: 18, status: 'Available' },
    { id: 'EV-A15', type: 'Xe đạp điện dùng chung', hubId: 'ktx-a', slot: 'A-15', battery: 18, status: 'Available' },
    { id: 'EV-A16', type: 'Xe đạp điện dùng chung', hubId: 'ktx-a', slot: 'A-16', battery: 69, status: 'Available' },
    { id: 'EV-A17', type: 'Xe máy điện dùng chung', hubId: 'ktx-a', slot: 'A-17', battery: 76, status: 'Available' },
    { id: 'EV-A18', type: 'Xe đạp điện dùng chung', hubId: 'ktx-a', slot: 'A-18', battery: 52, status: 'Available' },
    { id: 'EV-A19', type: 'Xe đạp điện dùng chung', hubId: 'ktx-a', slot: 'A-19', battery: 95, status: 'Available' },
    { id: 'EV-B03', type: 'Xe đạp điện dùng chung', hubId: 'ktx-b', slot: 'B-03', battery: 84, status: 'Available' },
    { id: 'EV-B08', type: 'Xe máy điện dùng chung', hubId: 'ktx-b', slot: 'B-08', battery: 18, status: 'Charging' },
    { id: 'EV-B09', type: 'Xe đạp điện dùng chung', hubId: 'ktx-b', slot: 'B-09', battery: 19, status: 'Available' },
    { id: 'EV-B10', type: 'Xe đạp điện dùng chung', hubId: 'ktx-b', slot: 'B-10', battery: 81, status: 'Available' },
    { id: 'EV-B11', type: 'Xe máy điện dùng chung', hubId: 'ktx-b', slot: 'B-11', battery: 58, status: 'Available' },
    { id: 'EV-B12', type: 'Xe đạp điện dùng chung', hubId: 'ktx-b', slot: 'B-12', battery: 90, status: 'Available' },
    { id: 'EV-K05', type: 'Xe đạp điện dùng chung', hubId: 'hcmut', slot: 'K-05', battery: 17, status: 'Available' },
    { id: 'EV-K06', type: 'Xe đạp điện dùng chung', hubId: 'hcmut', slot: 'K-06', battery: 18, status: 'Charging' },
    { id: 'EV-K08', type: 'Xe máy điện dùng chung', hubId: 'hcmut', slot: 'K-08', battery: 62, status: 'Available' },
    { id: 'EV-K09', type: 'Xe đạp điện dùng chung', hubId: 'hcmut', slot: 'K-09', battery: 85, status: 'Available' },
    { id: 'EV-K10', type: 'Xe đạp điện dùng chung', hubId: 'hcmut', slot: 'K-10', battery: 70, status: 'Available' },
    { id: 'EV-K11', type: 'Xe máy điện dùng chung', hubId: 'hcmut', slot: 'K-11', battery: 92, status: 'Available' },
    { id: 'EV-K12', type: 'Xe đạp điện dùng chung', hubId: 'hcmut', slot: 'K-12', battery: 45, status: 'Available' },
    { id: 'EV-L01', type: 'Xe đạp điện dùng chung', hubId: 'library', slot: 'L-01', battery: 76, status: 'Available' },
    { id: 'EV-L02', type: 'Xe đạp điện dùng chung', hubId: 'library', slot: 'L-02', battery: 84, status: 'Available' },
    { id: 'EV-L03', type: 'Xe đạp điện dùng chung', hubId: 'library', slot: 'L-03', battery: 68, status: 'Available' },
    { id: 'EV-L04', type: 'Xe máy điện dùng chung', hubId: 'library', slot: 'L-04', battery: 72, status: 'Available' },
    { id: 'EV-L05', type: 'Xe máy điện dùng chung', hubId: 'library', slot: 'L-05', battery: 89, status: 'Available' }
  ],
  // Đơn giữ xe / chuyến đi hiện tại của sinh viên MSSV 2210842
  activeBooking: null, // { id: 'GIU-1031-0842', vehicleId: 'EV-M01', hubId: 'metro', slot: 'M-04', status: 'Confirmed' | 'UnlockPending' | 'Active', expiresAt: timestamp, startedAt: string }
  tripHistory: [
    { id: 'TR-1030-01', date: '30/10 · 16:42', route: 'KTX khu A → Metro ĐHQG', vehicleId: 'EV-A07', duration: '9 phút' },
    { id: 'TR-1030-02', date: '30/10 · 07:26', route: 'Metro ĐHQG → Thư viện Trung tâm', vehicleId: 'EV-M04', duration: '7 phút' }
  ],
  // Hồ sơ xe cá nhân mặc định của tài khoản demo
  privateParking: {
    id: 'DO-1031-021',
    plate: '',
    vehicleType: '',
    hubId: 'ktx-a',
    slot: 'A-21',
    arriveTime: '07:45',
    leaveTime: '11:00',
    status: 'Undeclared', // 'Undeclared' | 'Scheduled' | 'CheckedIn' | 'Completed'
    wantsCharging: true,
    currentBattery: 32,
    targetBattery: 80,
    chargeWindow: '07:45–10:30',
    assignedPort: null
  },
  studentData: {
    '2210842': {
      activeBooking: null,
      tripHistory: [
        { id: 'TR-1030-01', date: '30/10 · 16:42', route: 'KTX khu A → Metro ĐHQG', vehicleId: 'EV-A07', duration: '9 phút' },
        { id: 'TR-1030-02', date: '30/10 · 07:26', route: 'Metro ĐHQG → Thư viện Trung tâm', vehicleId: 'EV-M04', duration: '7 phút' }
      ],
      privateParking: {
        id: 'DO-1031-021',
        plate: '',
        vehicleType: '',
        hubId: 'ktx-a',
        slot: 'A-21',
        arriveTime: '07:45',
        leaveTime: '11:00',
        status: 'Undeclared',
        wantsCharging: true,
        currentBattery: 32,
        targetBattery: 80,
        chargeWindow: '07:45–10:30',
        assignedPort: null
      }
    },
    '2411030': createPersonalData('2411030')
  },
  // Sạc thông minh tại KTX khu A
  chargingPorts: [
    { id: 'M-C01', hubId: 'metro', status: 'Charging', vehicleId: 'EV-M02', battery: 18, startBattery: 18, powerKw: 3.0, estEnd: '08:10', trickle: false },
    { id: 'M-C02', hubId: 'metro', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'A-C01', hubId: 'ktx-a', status: 'Charging', vehicleId: 'EV-A07', battery: 18, startBattery: 18, powerKw: 3.0, estEnd: '07:35', trickle: false },
    { id: 'A-C02', hubId: 'ktx-a', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'A-C03', hubId: 'ktx-a', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'A-C04', hubId: 'ktx-a', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'A-C05', hubId: 'ktx-a', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'A-C06', hubId: 'ktx-a', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'B-C01', hubId: 'ktx-b', status: 'Charging', vehicleId: 'EV-B08', battery: 18, startBattery: 18, powerKw: 3.0, estEnd: '08:20', trickle: false },
    { id: 'B-C02', hubId: 'ktx-b', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'B-C03', hubId: 'ktx-b', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'B-C04', hubId: 'ktx-b', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'H-C01', hubId: 'hcmut', status: 'Charging', vehicleId: 'EV-K06', battery: 18, startBattery: 18, powerKw: 3.0, estEnd: '08:15', trickle: false },
    { id: 'H-C02', hubId: 'hcmut', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'H-C03', hubId: 'hcmut', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'H-C04', hubId: 'hcmut', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'L-C01', hubId: 'library', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false },
    { id: 'L-C02', hubId: 'library', status: 'Available', vehicleId: null, battery: null, powerKw: 0, estEnd: null, trickle: false }
  ],
  chargingQueue: [],
  // Lệnh điều phối xe
  redistributionOrders: [],
  incidents: [],
  auditLogs: [
    { id: 'LOG-01', time: '07:30:00', actor: 'IoT Simulator', action: 'Đồng bộ telemetry 5/5 Hub thành công (seq #1042)' },
    { id: 'LOG-02', time: '07:25:10', actor: 'System (FR-NI03)', action: 'Cảnh báo tài nguyên tại Metro ĐHQG: Xe sẵn sàng 5%, Bãi đỗ 95%' }
  ]
};

// ============================================================================
