import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Bike, BatteryCharging, MapPin, Calendar, Clock, AlertTriangle, CheckCircle2,
  QrCode, Navigation, RefreshCw, ShieldAlert, Sliders, Play, ArrowRight,
  ExternalLink, Smartphone, Monitor, Zap, Wrench, LogOut, Search, X,
  Info, Activity, Send, CheckSquare, Square, ChevronRight, Layers, Bell
} from 'lucide-react';

// ============================================================================
// 1. CONSTANTS & INITIAL SEED DATA (MỐC 07:30:00 · 31/10/2026 THEO BÁO CÁO)
// ============================================================================
const STORAGE_KEY = 'smart_emobility_state_v1';
const ACCOUNTS_STORAGE_KEY = 'smart_emobility_accounts_v1';
const WHAT_IF_HISTORY_KEY = 'smart_emobility_whatif_history_v1';
const DEMO_ACCOUNTS = [
  { username: '2210842', password: '123456', name: 'An Nguyễn' },
  { username: '2411030', password: '123456', name: 'Văn Hiển' }
];

const createPersonalData = (username) => ({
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

const normalizeVehiclePlate = (plate) => String(plate || '').trim().toUpperCase();

const INITIAL_STATE = {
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
  // Sạc thông minh tại KTX khu A (UC09)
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
  // Lệnh điều phối xe (UC11)
  redistributionOrders: [],
  incidents: [],
  auditLogs: [
    { id: 'LOG-01', time: '07:30:00', actor: 'IoT Simulator', action: 'Đồng bộ telemetry 5/5 Hub thành công (seq #1042)' },
    { id: 'LOG-02', time: '07:25:10', actor: 'System (FR-NI03)', action: 'Cảnh báo tài nguyên tại Metro ĐHQG: Xe sẵn sàng 5%, Bãi đỗ 95%' }
  ]
};

// ============================================================================
// 2. HELPER FUNCTIONS (ATOMIC STORAGE SYNC & TIME FORMATTING)
// ============================================================================
function loadStateFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_STATE));
      return INITIAL_STATE;
    }
    const saved = JSON.parse(raw);
    const needsQueueSeedMigration = (saved.version || 1) < 4;
    const needsIncidentSeedMigration = (saved.version || 1) < 5;
    const needsLibrarySeedMigration = (saved.version || 1) < 6;
    const needsLibraryFleetMigration = (saved.version || 1) < 7;
    const needsPersonalVehicleDeclarationMigration = (saved.version || 1) < 9;
    const savedVehicles = Array.isArray(saved.vehicles) ? saved.vehicles : [];
    const mergedVehicles = INITIAL_STATE.vehicles.map((demoVehicle) => {
      const savedVehicle = savedVehicles.find((vehicle) => vehicle.id === demoVehicle.id);
      return savedVehicle ? { ...demoVehicle, ...savedVehicle } : demoVehicle;
    });

    const savedHubs = Array.isArray(saved.hubs) ? saved.hubs : [];
    const mergedHubs = INITIAL_STATE.hubs.map((demoHub) => {
      const savedHub = savedHubs.find((hub) => hub.id === demoHub.id);
      return savedHub ? { ...demoHub, ...savedHub } : demoHub;
    });

    if (JSON.stringify(saved.vehicles) !== JSON.stringify(mergedVehicles)) {
      saved.vehicles = mergedVehicles;
    }
    if (JSON.stringify(saved.hubs) !== JSON.stringify(mergedHubs)) {
      saved.hubs = mergedHubs;
    }
    const savedPorts = Array.isArray(saved.chargingPorts) ? saved.chargingPorts : [];
    const portVehicleAliases = {
      'EV-A02': 'EV-A07',
      'EV-A04': 'EV-A11'
    };
    saved.chargingPorts = [
      ...savedPorts,
      ...INITIAL_STATE.chargingPorts.filter(
        (demoPort) => !savedPorts.some((port) => port.id === demoPort.id)
      )
    ].map((port) => ({
      ...port,
      vehicleId: portVehicleAliases[port.vehicleId] || port.vehicleId
    }));
    const parkingHubByVehicle = new Map();
    if (saved.privateParking?.plate && saved.privateParking.hubId) {
      parkingHubByVehicle.set(saved.privateParking.plate, saved.privateParking.hubId);
    }
    Object.values(saved.studentData || {}).forEach((personal) => {
      if (personal.privateParking?.plate && personal.privateParking.hubId) {
        parkingHubByVehicle.set(personal.privateParking.plate, personal.privateParking.hubId);
      }
    });
    saved.chargingQueue = (Array.isArray(saved.chargingQueue) ? saved.chargingQueue : [])
      .map((item) => ({
        ...item,
        vehicleId: ({
          'EV-A03': 'EV-A14',
          'EV-A09': 'EV-A15'
        })[item.vehicleId] || item.vehicleId,
        hubId: item.hubId || parkingHubByVehicle.get(item.vehicleId) || 'ktx-a'
      }));
    if ((saved.version || 1) < 3) {
      const seededPortIds = new Set([
        'M-C01', 'A-C01', 'A-C02', 'B-C01', 'B-C02', 'H-C01', 'H-C02', 'H-C03'
      ]);
      saved.chargingPorts = saved.chargingPorts.map((port) => {
        const demoPort = INITIAL_STATE.chargingPorts.find((item) => item.id === port.id);
        return seededPortIds.has(port.id) && demoPort ? demoPort : port;
      });
      saved.chargingQueue = saved.chargingQueue.map((item) => {
        const demoRequest = INITIAL_STATE.chargingQueue.find((request) => request.id === item.id);
        return demoRequest
          ? {
              ...item,
              vehicleId: demoRequest.vehicleId,
              battery: demoRequest.battery,
              hubId: demoRequest.hubId
            }
          : item;
      });
      saved.version = 3;
    }
    if (needsQueueSeedMigration) {
      const seededQueueIds = new Set(['CQ-01', 'CQ-02', 'CQ-03', 'CQ-M01', 'CQ-B01', 'CQ-H01']);
      saved.chargingQueue = saved.chargingQueue.filter(
        (item) => item && !seededQueueIds.has(item.id)
      );
      saved.version = 4;
    }
    if (needsIncidentSeedMigration) {
      const seededIncidentIds = new Set(['SC-022', 'SC-023', 'SC-024', 'SC-025']);
      saved.incidents = (Array.isArray(saved.incidents) ? saved.incidents : [])
        .filter((incident) => !seededIncidentIds.has(incident.id));
      saved.chargingPorts = saved.chargingPorts.map((port) =>
        port.id === 'A-C06' && port.status === 'OutOfService' && port.estEnd === 'Sự cố SC-024'
          ? { ...port, status: 'Available', estEnd: null }
          : port
      );
      const faultVehicleIndex = mergedVehicles.findIndex((vehicle) =>
        vehicle.id === 'EV-K12' &&
        vehicle.status === 'OutOfService' &&
        vehicle.issue === 'Lỗi phanh (SC-025)'
      );
      if (faultVehicleIndex !== -1) {
        mergedVehicles[faultVehicleIndex] = {
          ...mergedVehicles[faultVehicleIndex],
          status: 'Available',
          issue: null
        };
      }
      saved.version = 5;
    }
    if (needsLibrarySeedMigration) {
      const libraryHubIndex = mergedHubs.findIndex(
        (hub) =>
          hub.id === 'library' &&
          hub.status === 'disconnected' &&
          hub.lastUpdated === '07:18:00'
      );
      if (libraryHubIndex !== -1) {
        mergedHubs[libraryHubIndex] = {
          ...mergedHubs[libraryHubIndex],
          status: 'warning',
          chargersFree: 2,
          lastUpdated: '07:30:00'
        };
      }
      saved.chargingPorts = saved.chargingPorts.map((port) =>
        port.hubId === 'library' &&
        port.status === 'Disconnected' &&
        port.estEnd === 'Hub mất kết nối'
          ? { ...port, status: 'Available', estEnd: null }
          : port
      );
      saved.auditLogs = (Array.isArray(saved.auditLogs) ? saved.auditLogs : []).map((log) =>
        log.id === 'LOG-01' &&
        log.actor === 'IoT Simulator' &&
        typeof log.action === 'string' &&
        log.action.includes('4/5 Hub')
          ? { ...log, action: 'Đồng bộ telemetry 5/5 Hub thành công (seq #1042)' }
          : log
      );
      saved.version = 6;
    }
    if (needsLibraryFleetMigration) {
      const libraryHubIndex = mergedHubs.findIndex((hub) => hub.id === 'library');
      if (libraryHubIndex !== -1) {
        mergedHubs[libraryHubIndex] = {
          ...mergedHubs[libraryHubIndex],
          status: 'online',
          sharedAvailable: 5
        };
      }
      saved.version = 7;
    }
    if (needsPersonalVehicleDeclarationMigration) {
      const seededPlates = new Set(['59X3-218.42']);
      Object.keys(saved.studentData || {}).forEach((username) => {
        seededPlates.add(`59X3-${username.slice(-3)}.${username.slice(-2)}`);
      });
      const personalRecords = [
        saved.privateParking,
        ...Object.values(saved.studentData || {}).map((personal) => personal.privateParking)
      ];
      const checkedInSeededPlates = new Set(
        personalRecords
          .filter(
            (parking) =>
              parking?.status === 'CheckedIn' && seededPlates.has(parking.plate)
          )
          .map((parking) => parking.plate)
      );
      const removeSeededDeclaration = (parking) =>
        parking && seededPlates.has(parking.plate) && !checkedInSeededPlates.has(parking.plate)
          ? {
              ...parking,
              plate: '',
              vehicleType: '',
              status: 'Undeclared',
              assignedPort: null
            }
          : parking;

      saved.privateParking = removeSeededDeclaration(saved.privateParking);
      Object.values(saved.studentData || {}).forEach((personal) => {
        personal.privateParking = removeSeededDeclaration(personal.privateParking);
      });
      saved.chargingQueue = saved.chargingQueue.filter(
        (request) =>
          !seededPlates.has(request.vehicleId) ||
          checkedInSeededPlates.has(request.vehicleId)
      );
      saved.chargingPorts = saved.chargingPorts.map((port) =>
        port.status === 'Scheduled' &&
        seededPlates.has(port.vehicleId) &&
        !checkedInSeededPlates.has(port.vehicleId)
          ? {
              ...port,
              status: 'Available',
              vehicleId: null,
              battery: null,
              startBattery: null,
              powerKw: 0,
              estEnd: null
            }
          : port
      );
      saved.version = 9;
    }
    if (saved.privateParking) {
      saved.privateParking = {
        ...createPersonalData('2210842').privateParking,
        ...saved.privateParking,
        wantsCharging: saved.privateParking.wantsCharging ?? true
      };
    }
    if (!saved.studentData) {
      saved.studentData = {
        '2210842': {
          activeBooking: saved.activeBooking || null,
          tripHistory: saved.tripHistory || [],
          privateParking: saved.privateParking || createPersonalData('2210842').privateParking
        },
        '2411030': createPersonalData('2411030')
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    }
    if (saved.studentData) {
      ['2210842', '2411030'].forEach((username) => {
        const demoPersonal = createPersonalData(username);
        const personal = saved.studentData[username];
        if (personal) {
          saved.studentData[username] = {
            ...demoPersonal,
            ...personal,
            privateParking: {
              ...demoPersonal.privateParking,
              ...personal.privateParking,
              wantsCharging: personal.privateParking?.wantsCharging ?? true
            }
          };
        }
      });
    }
    const activePortsByVehicle = new Map(
      saved.chargingPorts
        .filter((port) => port.status === 'Charging' && port.vehicleId)
        .map((port) => [port.vehicleId, port])
    );
    const queuedVehicles = new Map(
      saved.chargingQueue
        .filter((item) => item.status === 'Queued')
        .map((item) => [item.vehicleId, item])
    );
    mergedVehicles.forEach((vehicle, index) => {
      const activePort = activePortsByVehicle.get(vehicle.id);
      const queuedRequest = queuedVehicles.get(vehicle.id);
      if (activePort) {
        mergedVehicles[index] = {
          ...vehicle,
          status: 'Charging',
          battery: activePort.battery
        };
      } else if (queuedRequest) {
        mergedVehicles[index] = {
          ...vehicle,
          status: 'ChargingQueued',
          battery: queuedRequest.battery
        };
      } else if (vehicle.status === 'Charging' || vehicle.status === 'ChargingQueued') {
        mergedVehicles[index] = { ...vehicle, status: 'Available' };
      }
    });
    saved.vehicles = mergedVehicles;
    saved.hubs = mergedHubs.map((hub) => ({
      ...hub,
      sharedAvailable: mergedVehicles.filter(
        (vehicle) => vehicle.hubId === hub.id && vehicle.status === 'Available'
      ).length
    }));
    if (
      needsQueueSeedMigration ||
      needsIncidentSeedMigration ||
      needsLibrarySeedMigration ||
      needsLibraryFleetMigration ||
      needsPersonalVehicleDeclarationMigration
    ) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    }
    return saved;
  } catch (e) {
    return INITIAL_STATE;
  }
}

function saveStateAtomically(updaterFn) {
  // Đọc lại bản mới nhất từ localStorage ngay trước khi ghi để tránh Race Condition giữa các tab (NFR-C01)
  const latest = loadStateFromStorage();
  const next = updaterFn(latest);
  if (!next) return { ok: false, reason: 'Thao tác bị từ chối do xung đột dữ liệu.' };
  next.hubs = next.hubs.map((hub) => {
    if (hub.status === 'disconnected') return hub;
    if (hub.sharedAvailable <= 0) return { ...hub, status: 'warning' };
    const lowVehicleStock = hub.sharedTotal > 0 && hub.sharedAvailable / hub.sharedTotal < 0.1;
    return { ...hub, status: lowVehicleStock ? 'warning' : 'online' };
  });
  next.lastSyncAt = Date.now();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  // Phát sự kiện nội bộ cho cùng tab (vì window 'storage' event chỉ kích hoạt ở các tab KHÁC)
  window.dispatchEvent(new CustomEvent('local-state-updated', { detail: next }));
  return { ok: true, state: next };
}

function runSmartChargingAllocation(prev, selectedHubId = null) {
  const queued = prev.chargingQueue
    .filter((item) => item.status === 'Queued')
    .sort((a, b) => (a.priority || 99) - (b.priority || 99));
  if (!queued.length) return prev;

  let ports = prev.chargingPorts.map((port) => ({ ...port }));
  let queue = prev.chargingQueue.map((item) => ({ ...item }));
  const newLogs = [];
  const newlyChargingVehicles = [];

  Object.values(
    ports.reduce((groups, port) => {
      (groups[port.hubId] ||= []).push(port);
      return groups;
    }, {})
  ).forEach((hubPorts) => {
    const hub = prev.hubs.find((item) => item.id === hubPorts[0].hubId);
    if (!hub || hub.status === 'disconnected' || (selectedHubId && hub.id !== selectedHubId)) return;

    let currentPower = hubPorts
      .filter((port) => port.status === 'Charging')
      .reduce((sum, port) => sum + (port.powerKw || 0), 0);
    const powerLimit = hub.powerLimitKw || 8;

    hubPorts.forEach((port) => {
      if (port.status !== 'Available') return;
      const request = queued.find((item) =>
        (item.hubId || 'ktx-a') === port.hubId &&
        queue.some((queuedItem) => queuedItem.id === item.id && queuedItem.status === 'Queued')
      );
      if (!request) return;
      const fleetVehicle = prev.vehicles.find((vehicle) => vehicle.id === request.vehicleId);
      if (fleetVehicle && !['Available', 'ChargingQueued'].includes(fleetVehicle.status)) return;

      const requestedPower = request.battery <= 20 ? 3 : 1.5;
      if (currentPower + requestedPower > powerLimit) return;

      port.status = 'Charging';
      port.vehicleId = request.vehicleId;
      port.battery = request.battery;
      port.startBattery = request.battery;
      port.targetBattery = request.targetBattery ?? null;
      port.lastChargeTickAt = Date.now();
      port.powerKw = requestedPower;
      port.trickle = false;
      port.estEnd = 'Đang tự động sạc';
      if (fleetVehicle) newlyChargingVehicles.push(fleetVehicle);
      currentPower += requestedPower;
      queue = queue.filter((item) => item.id !== request.id);
      newLogs.unshift({
        id: `LOG-${Date.now()}-${port.id}`,
        time: getCurrentTimeStr(),
        actor: 'ChargingScheduler (FR-NI02)',
        action: `Tự động cấp cổng ${port.id} tại ${hub.name} cho xe ${request.vehicleId} (${requestedPower} kW)`
      });
      queued.splice(queued.findIndex((item) => item.id === request.id), 1);
    });

    if (currentPower > powerLimit) {
      hubPorts
        .filter((port) => port.status === 'Charging' && port.battery >= 80)
        .forEach((port) => {
          port.powerKw = 0.5;
          port.trickle = true;
        });
    }
  });

  if (!newLogs.length) return prev;
  const portById = new Map(ports.map((port) => [port.id, port]));
  const newlyChargingIds = new Set(newlyChargingVehicles.map((vehicle) => vehicle.id));
  const availableByHub = new Map();
  newlyChargingVehicles.forEach((vehicle) => {
    if (vehicle.status === 'Available') {
      availableByHub.set(vehicle.hubId, (availableByHub.get(vehicle.hubId) || 0) + 1);
    }
  });
  return {
    ...prev,
    chargingPorts: prev.chargingPorts.map((port) => portById.get(port.id) || port),
    chargingQueue: queue,
    vehicles: prev.vehicles.map((vehicle) =>
      newlyChargingIds.has(vehicle.id) ? { ...vehicle, status: 'Charging' } : vehicle
    ),
    hubs: prev.hubs.map((hub) => ({
      ...hub,
      sharedAvailable: Math.max(0, hub.sharedAvailable - (availableByHub.get(hub.id) || 0))
    })),
    auditLogs: [...newLogs, ...prev.auditLogs].slice(0, 15)
  };
}

function getWhatIfSnapshotKey(state) {
  return JSON.stringify({
    hubs: state.hubs.map((hub) => [
      hub.id,
      hub.status,
      hub.sharedAvailable,
      hub.sharedTotal,
      hub.chargersFree,
      hub.chargersTotal,
      hub.parkingUsed,
      hub.parkingTotal
    ]),
    vehicles: state.vehicles.map((vehicle) => [
      vehicle.id,
      vehicle.hubId,
      vehicle.status,
      vehicle.battery
    ]),
    chargingQueue: state.chargingQueue.map((item) => [
      item.id,
      item.hubId,
      item.vehicleId,
      item.battery,
      item.priority,
      item.status
    ]),
    chargingPorts: state.chargingPorts.map((port) => [
      port.id,
      port.hubId,
      port.status,
      port.vehicleId
    ])
  });
}

function getWhatIfVehicleHash(vehicleId) {
  return String(vehicleId).split('').reduce(
    (hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0,
    2166136261
  );
}

function runWhatIfSimulation(state, { scenario, demandPer30Minutes, failureRate }) {
  const durationMinutes = 60;
  const targetHubId = scenario === 'metro_rush' ? 'metro' : 'ktx-a';
  const targetHub = state.hubs.find((hub) => hub.id === targetHubId);
  const demandPerHour = demandPer30Minutes * 2;
  const demandEvents = Array(durationMinutes).fill(0);
  const failuresByMinute = Array.from({ length: durationMinutes }, () => []);
  const failedVehicleIds = new Set();
  const availableByHub = new Map();

  state.hubs.forEach((hub) => {
    const isConnected = hub.status !== 'disconnected';
    const available = isConnected ? Math.max(0, Number(hub.sharedAvailable) || 0) : 0;
    availableByHub.set(hub.id, available);
  });

  const vehiclesSubjectToFailure = state.vehicles
    .filter((vehicle) =>
      vehicle.status === 'Available' &&
      state.hubs.some((hub) => hub.id === vehicle.hubId && hub.status !== 'disconnected')
    )
    .sort((a, b) => getWhatIfVehicleHash(a.id) - getWhatIfVehicleHash(b.id));
  const failureCount = Math.min(
    vehiclesSubjectToFailure.length,
    Math.round(vehiclesSubjectToFailure.length * failureRate / 100)
  );
  vehiclesSubjectToFailure.slice(0, failureCount).forEach((vehicle, index) => {
    failedVehicleIds.add(vehicle.id);
    const minute = Math.min(
      durationMinutes - 1,
      Math.floor((index + 1) * durationMinutes / (failureCount + 1))
    );
    failuresByMinute[minute].push(vehicle.hubId);
  });

  for (let request = 0; request < demandPerHour; request += 1) {
    const minute = Math.min(
      durationMinutes - 1,
      Math.floor(request * durationMinutes / demandPerHour)
    );
    demandEvents[minute] += 1;
  }

  let servedDemand = 0;
  let unmetDemand = 0;
  let simulatedFailures = 0;
  const actualFailuresByHub = new Map();

  for (let minute = 0; minute < durationMinutes; minute += 1) {
    failuresByMinute[minute].forEach((hubId) => {
      const available = availableByHub.get(hubId) || 0;
      if (available > 0) availableByHub.set(hubId, available - 1);
      actualFailuresByHub.set(hubId, (actualFailuresByHub.get(hubId) || 0) + 1);
      simulatedFailures += 1;
    });

    for (let request = 0; request < demandEvents[minute]; request += 1) {
      const available = availableByHub.get(targetHubId) || 0;
      if (targetHub?.status !== 'disconnected' && available > 0) {
        availableByHub.set(targetHubId, available - 1);
        servedDemand += 1;
      } else {
        unmetDemand += 1;
      }
    }
  }

  const hubResults = state.hubs.map((hub) => {
    const isAffectedByOutage = scenario === 'ktx_outage' && hub.id === 'ktx-a';
    const connected = hub.status !== 'disconnected';
    const finalAvailable = availableByHub.get(hub.id) || 0;
    const failureCount = actualFailuresByHub.get(hub.id) || 0;
    const isDemandHub = hub.id === targetHubId;
    const flags = [];

    if (!connected) flags.push('Mất kết nối');
    if (isDemandHub && unmetDemand > 0) flags.push('Thiếu xe dự kiến');
    if (connected && hub.sharedTotal > 0 && finalAvailable / hub.sharedTotal < 0.1) {
      flags.push('Tồn xe dưới 10%');
    }
    if (hub.parkingTotal > 0 && hub.parkingUsed / hub.parkingTotal >= 0.9) {
      flags.push('Bãi đỗ gần đầy');
    }
    if (isAffectedByOutage) flags.push('Trạm sạc mất điện');

    return {
      hubId: hub.id,
      name: hub.name,
      connected,
      initialAvailable: hub.sharedAvailable,
      finalAvailable,
      failures: failureCount,
      demand: isDemandHub ? demandPerHour : 0,
      served: isDemandHub ? servedDemand : 0,
      unmet: isDemandHub ? unmetDemand : 0,
      chargerFree: connected
        ? (isAffectedByOutage ? 0 : hub.chargersFree)
        : 0,
      chargerTotal: hub.chargersTotal,
      affectedChargingSessions: isAffectedByOutage
        ? state.chargingPorts.filter(
            (port) => port.hubId === hub.id && port.status === 'Charging'
          ).length
        : 0,
      affectedChargingRequests: isAffectedByOutage
        ? state.chargingQueue.filter(
            (item) =>
              item.hubId === hub.id &&
              (item.status === 'Queued' || item.status === 'Scheduled')
          ).length
        : 0,
      flags
    };
  });

  const targetResult = hubResults.find((hub) => hub.hubId === targetHubId);
  const destinationHub = targetHub;
  const destinationRoom = destinationHub
    ? Math.max(0, destinationHub.sharedTotal - destinationHub.sharedAvailable)
    : 0;
  const dispatchOptions = state.hubs
    .filter((hub) => hub.status !== 'disconnected' && hub.id !== targetHubId)
    .map((hub) => {
      const hubResult = hubResults.find((result) => result.hubId === hub.id);
      const reserve = Math.ceil(hub.sharedTotal * 0.2);
      const vehicleIds = state.vehicles
        .filter((vehicle) =>
          vehicle.hubId === hub.id &&
          vehicle.status === 'Available' &&
          vehicle.battery >= 15 &&
          !failedVehicleIds.has(vehicle.id)
        )
        .sort((a, b) => b.battery - a.battery)
        .map((vehicle) => vehicle.id);
      const maxCount = Math.min(
        vehicleIds.length,
        Math.max(0, (hubResult?.finalAvailable || 0) - reserve),
        destinationRoom
      );
      return { hubId: hub.id, hubName: hub.name, vehicleIds, maxCount };
    })
    .sort((a, b) => b.maxCount - a.maxCount);
  const selectedDonor = dispatchOptions.find((option) => option.maxCount > 0);
  const recommendedDispatchCount = Math.min(
    targetResult?.unmet || 0,
    selectedDonor?.maxCount || 0
  );
  const dispatchRecommendation = selectedDonor && recommendedDispatchCount > 0
    ? {
        sourceHubId: selectedDonor.hubId,
        sourceHubName: selectedDonor.hubName,
        targetHubId,
        targetHubName: targetHub?.name || targetHubId,
        vehicleIds: selectedDonor.vehicleIds,
        maxCount: selectedDonor.maxCount,
        recommendedCount: recommendedDispatchCount
      }
    : null;

  const activeChargingVehicleIds = new Set(
    state.chargingPorts
      .filter((port) => port.status === 'Charging')
      .map((port) => port.vehicleId)
  );
  const queuedVehicleIds = new Set(
    state.chargingQueue
      .filter((item) => item.status === 'Queued')
      .map((item) => item.vehicleId)
  );
  const chargingRecommendation = state.vehicles
    .filter((vehicle) => {
      const hub = state.hubs.find((item) => item.id === vehicle.hubId);
      const affectedByOutage = scenario === 'ktx_outage' && vehicle.hubId === 'ktx-a';
      const canQueue = vehicle.status === 'Available' || (
        vehicle.status === 'ChargingQueued' && queuedVehicleIds.has(vehicle.id)
      );
      return (
        vehicle.battery < 15 &&
        hub?.status !== 'disconnected' &&
        !affectedByOutage &&
        canQueue &&
        !activeChargingVehicleIds.has(vehicle.id)
      );
    })
    .sort((a, b) => a.battery - b.battery)
    .slice(0, 5)
    .map((vehicle) => ({
      vehicleId: vehicle.id,
      hubId: vehicle.hubId,
      battery: vehicle.battery
    }));

  return {
    snapshotKey: getWhatIfSnapshotKey(state),
    scenario,
    targetHubId,
    durationMinutes,
    demandPer30Minutes,
    demandPerHour,
    failureRate,
    totalFailures: simulatedFailures,
    servedDemand,
    unmetDemand,
    hubResults,
    dispatchOptions,
    dispatchRecommendation,
    chargingRecommendation
  };
}

function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function getCurrentTimeStr() {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

// ============================================================================
// 3. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Chế độ giao diện mặc định: đọc từ URL query ?mode=admin hoặc ?mode=student
  const initialMode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'admin' ? 'ADMIN' : 'STUDENT';
  }, []);

  const [viewMode, setViewMode] = useState(initialMode);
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

  // SINGLE BACKGROUND WORKER: CHỈ DUY NHẤT TAB ADMIN CHẠY setInterval GHI DỮ LIỆU IOT & HẾT HẠN (FR-NI01, UC15)
  useEffect(() => {
    if (viewMode !== 'ADMIN') return;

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
  }, [viewMode]);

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
                ? `IoT Worker: ĐANG CHẠY (Nhịp #${iotPulseCount})`
                : 'IoT Worker: Chỉ đọc (Chờ Admin sync)'}
            </span>
          </div>

          {/* Bộ chuyển đổi góc nhìn */}
          <div className="flex items-center bg-stone-800 p-1 rounded-lg border border-stone-700">
            <button
              onClick={() => setViewMode('STUDENT')}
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
        ) : (
          <AdminWebDashboard
            state={appState}
            showToast={showToast}
          />
        )}
      </main>
    </div>
  );
}

// ============================================================================
// 4. GIAO DIỆN SINH VIÊN (MOBILE UI - TÔNG CAM ĐẤT #C86D3B & NỀN KEM #FAF5F0)
// ============================================================================
function StudentMobileApp({ state, nowTick, showToast }) {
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

  // UC02: Đặt giữ xe trong 10 phút (Atomic check chống đặt trùng)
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
            action: `UC02: Đặt giữ xe ${targetV.id} tại ${targetH.name} (Mã ${bookingCode})`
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

  // UC06: Hủy đặt chỗ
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
            action: `UC06: Hủy giữ xe ${booking.vehicleId}, giải phóng tài nguyên tại ${booking.hubName}`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
      return updatePersonalData(updated, (p) => ({ ...p, activeBooking: null }));
    });

    showToast(`Đã hủy đặt chỗ ${booking.id} và giải phóng xe ${booking.vehicleId}.`, 'info');
  };

  // UC03: Quét QR mở khóa & Bắt đầu chuyến đi (UnlockPending -> InUse)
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
              action: `UC03: Quét QR mở khóa thành công xe ${b.vehicleId} -> Bắt đầu chuyến đi`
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

  // UC04: Trả xe tại Hub đích & Kết thúc chuyến đi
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
            action: `UC04: Trả xe ${booking.vehicleId} tại ${destHub.name} (Pin còn ${newBattery}%)`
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
            action: `UC07: ${personal.privateParking.plate ? 'Cập nhật' : 'Khai báo'} xe cá nhân ${plate}`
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

  // UC07 & UC08: Lưu lịch đỗ xe & đăng ký sạc cá nhân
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
              ? `UC07/UC08: Cập nhật lịch đỗ & sạc xe ${personal.privateParking.plate} tại ${targetH?.name}`
              : `UC07: Cập nhật lịch đỗ xe ${personal.privateParking.plate} tại ${targetH?.name}; không đăng ký sạc`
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

  // UC16: Check-in / Check-out xe cá nhân tại Hub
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
                ? `UC16: Check-in xe ${personal.privateParking.plate} vào ô ${personal.privateParking.slot} -> Đưa yêu cầu sạc vào hàng đợi`
                : `UC16: Check-in xe ${personal.privateParking.plate} vào ô ${personal.privateParking.slot} -> Chỉ đỗ, không sạc`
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
              action: `UC16: Ngắt sạc an toàn & Check-out xe ${personal.privateParking.plate}, giải phóng ô đỗ`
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

        {/* ================= TAB 2: TÌM XE & HUB (UC01 & UC02) ================= */}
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

        {/* ================= TAB 3: LỊCH & CHUYẾN ĐI (UC03 & UC04) ================= */}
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
                      thúc chuyến đi (UC04).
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

        {/* ================= TAB 4: ĐỖ XE & SẠC CÁ NHÂN (UC07, UC08, UC16) ================= */}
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
                Lưu & Cập nhật lịch đỗ / sạc (UC07 & UC08)
              </button>
            </form>
            ) : (
              <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-xs text-amber-900">
                Khai báo xe cá nhân thành công để mở chức năng đặt chỗ đỗ và đăng ký sạc.
              </div>
            )}

            {/* Thao tác Check-in / Check-out tại Hub (UC16) */}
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
function AdminWebDashboard({ state, showToast }) {
  const [adminMenu, setAdminMenu] = useState('overview'); // 'overview' | 'charging' | 'whatif' | 'incidents'
  const [selectedChargingHubId, setSelectedChargingHubId] = useState('ktx-a');

  // State cho Tạo lệnh điều phối (UC11)
  const [dispatchSource, setDispatchSource] = useState('ktx-a');
  const [dispatchTarget, setDispatchTarget] = useState('metro');
  const [dispatchCount, setDispatchCount] = useState(4);

  // State cho Sạc thông minh (UC09)
  const [overrideVehicle, setOverrideVehicle] = useState('EV-A14');
  const [overrideReason, setOverrideReason] = useState('Yêu cầu nhận xe sớm lúc 08:00');
  const [queueVehicleId, setQueueVehicleId] = useState('');

  // State cho Mô phỏng What-if (UC12 & UC13)
  const [scenario, setScenario] = useState('metro_rush');
  const [simDemand, setSimDemand] = useState(8);
  const [simFailureRate, setSimFailureRate] = useState(5);
  const [simTransferCount, setSimTransferCount] = useState(0);
  const [simRunCount, setSimRunCount] = useState(0);
  const [simulationHistory, setSimulationHistory] = useState(() => {
    try {
      const history = JSON.parse(localStorage.getItem(WHAT_IF_HISTORY_KEY) || '[]');
      return Array.isArray(history) ? history.slice(0, 10) : [];
    } catch (error) {
      console.error('Không thể đọc lịch sử mô phỏng What-if:', error);
      return [];
    }
  });
  const [simulationResult, setSimulationResult] = useState(null);
  const [applyCheck1, setApplyCheck1] = useState(false);
  const [applyCheck2, setApplyCheck2] = useState(false);

  // State cho Sự cố & Bảo trì (UC14)
  const [selectedIncidentId, setSelectedIncidentId] = useState('SC-024');
  const [showNewIncidentModal, setShowNewIncidentModal] = useState(false);
  const [newIncTitle, setNewIncTitle] = useState('');
  const [newIncHub, setNewIncHub] = useState('');
  const [newIncAsset, setNewIncAsset] = useState('');
  const availableIncidentAssets = [
    ...state.chargingPorts
      .filter((port) => port.hubId === newIncHub && port.status === 'Available')
      .map((port) => ({ id: port.id, label: `Cổng sạc ${port.id}` })),
    ...state.vehicles
      .filter((vehicle) => vehicle.hubId === newIncHub && vehicle.status === 'Available')
      .map((vehicle) => ({ id: vehicle.id, label: `${vehicle.id} · ${vehicle.type}` }))
  ].filter((asset) =>
    state.hubs.some((hub) => hub.id === newIncHub && hub.status !== 'disconnected') &&
    !state.incidents.some(
      (incident) => incident.assetId === asset.id && incident.status !== 'Đã khôi phục'
    )
  );
  const selectedIncidentAssetId = availableIncidentAssets.some((asset) => asset.id === newIncAsset)
    ? newIncAsset
    : availableIncidentAssets[0]?.id || '';

  // Tính toán KPI tổng hợp từ các Hub có kết nối (FR-NI03)
  const kpis = useMemo(() => {
    const connectedHubs = state.hubs.filter((h) => h.status !== 'disconnected');
    const disconnectedHubs = state.hubs.filter((h) => h.status === 'disconnected');

    const totalSharedAvail = connectedHubs.reduce((acc, h) => acc + h.sharedAvailable, 0);
    const totalSharedCap = state.hubs.reduce((acc, h) => acc + h.sharedTotal, 0);

    const totalParkingFree = connectedHubs.reduce(
      (acc, h) => acc + (h.parkingTotal - h.parkingUsed),
      0
    );
    const totalParkingCap = connectedHubs.reduce((acc, h) => acc + h.parkingTotal, 0);

    const alertHubs = connectedHubs.filter(
      (h) => h.sharedAvailable / h.sharedTotal < 0.1 || h.parkingUsed / h.parkingTotal >= 0.9
    );

    return {
      totalSharedAvail,
      totalSharedCap,
      connectedCount: connectedHubs.length,
      totalParkingFree,
      totalParkingCap,
      alertHubs,
      disconnectedHubs
    };
  }, [state.hubs]);

  // UC11: Tạo lệnh điều chuyển xe
  const executeCreateDispatch = (srcId, dstId, count, sourceNote = 'Tạo thủ công từ Tổng quan') => {
    const qty = Number(count);
    if (!qty || qty <= 0 || srcId === dstId) {
      showToast('Số lượng xe hoặc Hub nguồn/đích không hợp lệ!', 'error');
      return false;
    }

    const res = saveStateAtomically((prev) => {
      const src = prev.hubs.find((h) => h.id === srcId);
      const dst = prev.hubs.find((h) => h.id === dstId);
      if (!src || !dst || src.status === 'disconnected' || dst.status === 'disconnected') {
        return null;
      }
      if (src.sharedAvailable < qty || dst.sharedAvailable + qty > dst.sharedTotal) {
        return null;
      }

      const vehiclesToDispatch = prev.vehicles
        .filter((vehicle) =>
          vehicle.hubId === src.id &&
          vehicle.status === 'Available'
        )
        .slice(0, qty);
      if (vehiclesToDispatch.length < qty) {
        return null;
      }

      const orderId = `DP-${Math.floor(100 + Math.random() * 900)}`;
      const newOrder = {
        id: orderId,
        sourceId: src.id,
        sourceName: src.name,
        targetId: dst.id,
        targetName: dst.name,
        count: qty,
        vehicleIds: vehiclesToDispatch.map((vehicle) => vehicle.id),
        status: 'InTransit',
        createdAt: getCurrentTimeStr(),
        note: sourceNote
      };

      const newSrcAvail = src.sharedAvailable - qty;
      return {
        ...prev,
        vehicles: prev.vehicles.map((vehicle) =>
          newOrder.vehicleIds.includes(vehicle.id)
            ? { ...vehicle, status: 'InTransit', hubId: null }
            : vehicle
        ),
        hubs: prev.hubs.map((h) =>
          h.id === src.id
            ? {
                ...h,
                sharedAvailable: newSrcAvail,
                status: newSrcAvail / h.sharedTotal < 0.1 ? 'warning' : h.status
              }
            : h
        ),
        redistributionOrders: [newOrder, ...prev.redistributionOrders],
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: 'Mai Linh (Operator)',
            action: `UC11: Lệnh điều phối ${orderId} chuyển ${qty} xe từ ${src.name} → ${dst.name} (Đang vận chuyển)`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
    });

    if (!res.ok) {
      showToast('Không thể lập lệnh: Hub nguồn thiếu xe, Hub đích đầy hoặc mất kết nối!', 'error');
      return false;
    }
    showToast(`Đã tạo lệnh điều phối ${qty} xe (${srcId} → ${dstId}). Đang vận chuyển!`, 'success');
    return true;
  };

  // Xác nhận xe điều phối đã tới Hub đích (Hoàn tất UC11)
  const handleCompleteDispatchOrder = (orderId) => {
    saveStateAtomically((prev) => {
      const ord = prev.redistributionOrders.find((o) => o.id === orderId);
      if (!ord || ord.status === 'Completed') return prev;

      return {
        ...prev,
        redistributionOrders: prev.redistributionOrders.map((o) =>
          o.id === orderId ? { ...o, status: 'Completed' } : o
        ),
        vehicles: prev.vehicles.map((vehicle) => {
          if (!ord.vehicleIds?.includes(vehicle.id)) return vehicle;
          const destinationVehicleIndex = prev.vehicles
            .filter((v) => v.hubId === ord.targetId)
            .length;
          return {
            ...vehicle,
            status: 'Available',
            hubId: ord.targetId,
            slot: `${ord.targetId.slice(0, 1).toUpperCase()}-D${String(destinationVehicleIndex + 1).padStart(2, '0')}`
          };
        }),
        hubs: prev.hubs.map((h) => {
          if (h.id !== ord.targetId) return h;
          const updatedAvail = Math.min(h.sharedTotal, h.sharedAvailable + ord.count);
          const isStillWarning = h.sharedTotal > 0 && updatedAvail / h.sharedTotal < 0.1;
          return {
            ...h,
            sharedAvailable: updatedAvail,
            status: isStillWarning ? 'warning' : 'online'
          };
        }),
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: 'Mai Linh (Operator)',
            action: `UC11: Hoàn tất lệnh ${orderId} — Đã bàn giao ${ord.count} xe vào ${ord.targetName}`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
    });
    showToast(`Đã xác nhận nhận xe tại Hub đích cho lệnh ${orderId}!`, 'success');
  };

  // UC09: Điều chỉnh ưu tiên hàng đợi sạc (bắt buộc có lý do)
  const handleOverridePriority = (e) => {
    e.preventDefault();
    if (!overrideReason.trim()) {
      showToast('Bắt buộc nhập lý do khi can thiệp thủ công ưu tiên sạc (UC09)!', 'error');
      return;
    }
    saveStateAtomically((prev) => {
      const target = prev.chargingQueue.find(
        (q) => q.vehicleId === selectedOverrideVehicle &&
          (q.hubId || 'ktx-a') === selectedChargingHubId
      );
      const selectedHubRequests = prev.chargingQueue.filter(
        (q) => (q.hubId || 'ktx-a') === selectedChargingHubId
      );
      const otherHubRequests = prev.chargingQueue.filter(
        (q) => (q.hubId || 'ktx-a') !== selectedChargingHubId
      );
      const reordered = target
        ? [
            { ...target, priority: 1, reason: `Can thiệp thủ công: ${overrideReason}` },
            ...selectedHubRequests.filter((q) => q.id !== target.id)
          ].map((item, idx) => ({ ...item, priority: idx + 1 }))
            .concat(otherHubRequests)
        : prev.chargingQueue;

      return {
        ...prev,
        chargingQueue: reordered,
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: 'Mai Linh (Operator)',
            action: `UC09: Đưa xe ${selectedOverrideVehicle} tại ${selectedChargingHub.name} lên ưu tiên #1 (Lý do: ${overrideReason})`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
    });
    showToast(`Đã cập nhật ưu tiên sạc cho ${selectedOverrideVehicle} và ghi nhật ký!`, 'success');
  };

  const handleQueueSharedVehicle = (e) => {
    e.preventDefault();
    const res = saveStateAtomically((prev) => {
      const hub = prev.hubs.find((item) => item.id === selectedChargingHubId);
      const vehicle = prev.vehicles.find((item) => item.id === selectedQueueVehicleId);
      if (
        !hub ||
        hub.status === 'disconnected' ||
        !vehicle ||
        vehicle.hubId !== selectedChargingHubId ||
        vehicle.status !== 'Available' ||
        prev.chargingQueue.some((item) => item.vehicleId === vehicle.id) ||
        prev.chargingPorts.some((port) => port.vehicleId === vehicle.id)
      ) {
        return null;
      }

      const hubRequests = prev.chargingQueue.filter(
        (item) => (item.hubId || 'ktx-a') === hub.id
      );
      const priority = vehicle.battery <= 20
        ? 1
        : Math.max(0, ...hubRequests.map((item) => item.priority || 0)) + 1;
      const request = {
        id: `CQ-${Date.now()}`,
        hubId: hub.id,
        vehicleId: vehicle.id,
        battery: vehicle.battery,
        readyBy: 'Theo nhu cầu vận hành',
        priority,
        status: 'Queued',
        estStart: 'Chờ scheduler phân bổ',
        reason: 'Operator xác nhận xe đã kết nối tại Hub'
      };
      const chargingQueue = prev.chargingQueue.map((item) =>
        vehicle.battery <= 20 && (item.hubId || 'ktx-a') === hub.id
          ? { ...item, priority: (item.priority || 0) + 1 }
          : item
      );
      const updated = {
        ...prev,
        vehicles: prev.vehicles.map((item) =>
          item.id === vehicle.id ? { ...item, status: 'ChargingQueued' } : item
        ),
        hubs: prev.hubs.map((item) =>
          item.id === hub.id
            ? { ...item, sharedAvailable: Math.max(0, item.sharedAvailable - 1) }
            : item
        ),
        chargingQueue: [...chargingQueue, request],
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: 'Mai Linh (Operator)',
            action: `UC09: Xác nhận xe ${vehicle.id} (${vehicle.battery}% pin) đã kết nối tại ${hub.name}; thêm vào hàng đợi sạc`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
      return runSmartChargingAllocation(updated, hub.id);
    });

    if (!res.ok) {
      showToast('Không thể thêm xe: hãy chọn xe sẵn sàng thuộc Hub đang kết nối.', 'error');
      return;
    }
    const isCharging = res.state.chargingPorts.some(
      (port) => port.vehicleId === selectedQueueVehicleId && port.status === 'Charging'
    );
    showToast(
      isCharging
        ? `Xe ${selectedQueueVehicleId} đã được cấp cổng sạc tại ${selectedChargingHub.name}.`
        : `Xe ${selectedQueueVehicleId} đã vào hàng đợi tại ${selectedChargingHub.name}; sẽ tự cấp cổng khi đủ công suất.`,
      'success'
    );
    setQueueVehicleId('');
  };

  const handleRunWhatIfSimulation = () => {
    if (
      !Number.isInteger(simDemand) ||
      simDemand < 1 ||
      simDemand > 30 ||
      !Number.isFinite(simFailureRate) ||
      simFailureRate < 0 ||
      simFailureRate > 100
    ) {
      showToast('Nhu cầu phải từ 1–30 lượt/30 phút và tỷ lệ hỏng từ 0–100%.', 'error');
      return;
    }

    const result = runWhatIfSimulation(state, {
      scenario,
      demandPer30Minutes: simDemand,
      failureRate: simFailureRate
    });
    const runNumber = simRunCount + 1;
    const record = {
      ...result,
      simulationId: `SIM-${Date.now()}`,
      runNumber,
      snapshotAt: state.lastSyncAt,
      generatedAt: new Date().toLocaleString('vi-VN'),
      appliedAt: null
    };
    let nextHistory;
    try {
      const savedHistory = JSON.parse(localStorage.getItem(WHAT_IF_HISTORY_KEY) || '[]');
      if (!Array.isArray(savedHistory)) {
        throw new Error('Dữ liệu lịch sử mô phỏng không hợp lệ.');
      }
      nextHistory = [record, ...savedHistory].slice(0, 10);
      localStorage.setItem(WHAT_IF_HISTORY_KEY, JSON.stringify(nextHistory));
    } catch (error) {
      console.error('Không thể lưu lịch sử mô phỏng What-if:', error);
      showToast('Mô phỏng đã chạy nhưng không lưu được kết quả vào lịch sử.', 'error');
      return;
    }

    setSimulationResult(record);
    setSimulationHistory(nextHistory);
    setSimRunCount(runNumber);
    setSimTransferCount(result.dispatchRecommendation?.recommendedCount || 0);
    setApplyCheck1(false);
    setApplyCheck2(false);
    showToast('Mô phỏng 60 phút đã hoàn tất trên snapshot; dữ liệu vận hành chưa bị thay đổi.', 'success');
  };

  const simulationIsStale = Boolean(
    simulationResult &&
    (
      simulationResult.snapshotKey !== getWhatIfSnapshotKey(state) ||
      simulationResult.scenario !== scenario ||
      simulationResult.demandPer30Minutes !== simDemand ||
      simulationResult.failureRate !== simFailureRate
    )
  );
  const linkedDispatchOrder = simulationResult?.appliedAt
    ? state.redistributionOrders.find(
        (order) =>
          order.id === simulationResult.dispatchOrderId ||
          order.note === `UC13 từ ${simulationResult.simulationId}`
      )
    : null;

  // UC13: Apply the selected recommendations atomically against the simulated snapshot.
  const handleApplyWhatIfRecommendations = () => {
    if (!simulationResult || simulationIsStale) {
      showToast('Snapshot đã thay đổi hoặc chưa chạy mô phỏng. Hãy chạy lại trước khi áp dụng.', 'error');
      return;
    }
    if (!applyCheck1 && !applyCheck2) {
      showToast('Vui lòng chọn ít nhất một đề xuất để áp dụng.', 'error');
      return;
    }
    if (
      applyCheck1 &&
      (
        !simulationResult.dispatchRecommendation ||
        !Number.isInteger(simTransferCount) ||
        simTransferCount < 1 ||
        simTransferCount > simulationResult.dispatchRecommendation.maxCount
      )
    ) {
      showToast('Số xe điều chuyển không hợp lệ theo kết quả mô phỏng.', 'error');
      return;
    }
    if (applyCheck2 && simulationResult.chargingRecommendation.length === 0) {
      showToast('Không có xe pin dưới 15% để áp dụng đề xuất sạc.', 'error');
      return;
    }

    const res = saveStateAtomically((prev) => {
      if (getWhatIfSnapshotKey(prev) !== simulationResult.snapshotKey) return null;

      let next = {
        ...prev,
        hubs: [...prev.hubs],
        vehicles: [...prev.vehicles],
        chargingQueue: [...prev.chargingQueue],
        redistributionOrders: [...(prev.redistributionOrders || [])],
        auditLogs: [...(prev.auditLogs || [])]
      };
      const appliedLogs = [];

      if (applyCheck1) {
        const recommendation = simulationResult.dispatchRecommendation;
        const source = next.hubs.find((hub) => hub.id === recommendation.sourceHubId);
        const target = next.hubs.find((hub) => hub.id === recommendation.targetHubId);
        const vehicleIds = recommendation.vehicleIds.slice(0, simTransferCount);
        const vehicles = next.vehicles.filter((vehicle) =>
          vehicleIds.includes(vehicle.id) &&
          vehicle.hubId === recommendation.sourceHubId &&
          vehicle.status === 'Available'
        );
        if (
          !source ||
          !target ||
          source.status === 'disconnected' ||
          target.status === 'disconnected' ||
          source.sharedAvailable < simTransferCount ||
          target.sharedAvailable + simTransferCount > target.sharedTotal ||
          vehicles.length !== simTransferCount
        ) {
          return null;
        }

        const orderId = `DP-${Date.now()}-${simulationResult.runNumber}`;
        const vehicleIdsForOrder = vehicles.map((vehicle) => vehicle.id);
        next = {
          ...next,
          vehicles: next.vehicles.map((vehicle) =>
            vehicleIdsForOrder.includes(vehicle.id)
              ? { ...vehicle, status: 'InTransit', hubId: null }
              : vehicle
          ),
          hubs: next.hubs.map((hub) =>
            hub.id === source.id
              ? { ...hub, sharedAvailable: hub.sharedAvailable - simTransferCount }
              : hub
          ),
          redistributionOrders: [
            {
              id: orderId,
              sourceId: source.id,
              sourceName: source.name,
              targetId: target.id,
              targetName: target.name,
              count: simTransferCount,
              vehicleIds: vehicleIdsForOrder,
              status: 'InTransit',
              createdAt: getCurrentTimeStr(),
              note: `UC13 từ ${simulationResult.simulationId}`
            },
            ...next.redistributionOrders
          ]
        };
        appliedLogs.push({
          id: `LOG-${Date.now()}-WHATIF-DISPATCH`,
          time: getCurrentTimeStr(),
          actor: 'Mai Linh (Operator)',
          action: `UC13 ${simulationResult.simulationId}: Điều phối ${simTransferCount} xe từ ${source.name} đến ${target.name}`
        });
      }

      if (applyCheck2) {
        const candidatesByHub = new Map();
        simulationResult.chargingRecommendation.forEach((candidate) => {
          const candidates = candidatesByHub.get(candidate.hubId) || [];
          candidates.push(candidate);
          candidatesByHub.set(candidate.hubId, candidates);
        });

        const newlyQueuedVehicleIds = new Set();
        for (const [hubId, candidates] of candidatesByHub.entries()) {
          const hub = next.hubs.find((item) => item.id === hubId);
          if (!hub || hub.status === 'disconnected') return null;

          candidates.sort((a, b) => a.battery - b.battery);
          const selectedIds = new Set(candidates.map((candidate) => candidate.vehicleId));
          const newRequests = [];
          for (const candidate of candidates) {
            const vehicle = next.vehicles.find((item) => item.id === candidate.vehicleId);
            const queuedRequest = next.chargingQueue.find(
              (item) => item.vehicleId === candidate.vehicleId && item.status === 'Queued'
            );
            const hasOtherRequest = next.chargingQueue.some(
              (item) => item.vehicleId === candidate.vehicleId
            );
            const isAlreadyCharging = next.chargingPorts.some(
              (port) => port.status === 'Charging' && port.vehicleId === candidate.vehicleId
            );
            if (
              !vehicle ||
              vehicle.hubId !== hubId ||
              isAlreadyCharging ||
              (queuedRequest && queuedRequest.hubId !== hubId) ||
              (!queuedRequest && (hasOtherRequest || vehicle.status !== 'Available'))
            ) {
              return null;
            }

            if (!queuedRequest) {
              if (hub.sharedAvailable < newRequests.length + 1) return null;
              newRequests.push({
                id: `CQ-${Date.now()}-${candidate.vehicleId}`,
                hubId,
                vehicleId: vehicle.id,
                battery: vehicle.battery,
                readyBy: 'Theo nhu cầu vận hành',
                priority: candidates.indexOf(candidate) + 1,
                status: 'Queued',
                estStart: 'Ưu tiên từ mô phỏng What-if',
                reason: `UC13 ${simulationResult.simulationId}: Pin dưới 15%`
              });
              newlyQueuedVehicleIds.add(vehicle.id);
            }
          }

          next.chargingQueue = [
            ...next.chargingQueue,
            ...newRequests
          ];
          const hubQueue = next.chargingQueue
            .filter((item) => item.hubId === hubId && item.status === 'Queued')
            .sort((a, b) => {
              const aSelected = selectedIds.has(a.vehicleId);
              const bSelected = selectedIds.has(b.vehicleId);
              if (aSelected !== bSelected) return aSelected ? -1 : 1;
              return (a.priority || 99) - (b.priority || 99);
            });
          const priorities = new Map(
            hubQueue.map((item, index) => [item.id, index + 1])
          );
          next.chargingQueue = next.chargingQueue.map((item) =>
            priorities.has(item.id)
              ? {
                  ...item,
                  priority: priorities.get(item.id),
                  reason: selectedIds.has(item.vehicleId)
                    ? `UC13 ${simulationResult.simulationId}: Ưu tiên xe pin dưới 15%`
                    : item.reason
                }
              : item
          );
          next.hubs = next.hubs.map((item) =>
            item.id === hubId
              ? {
                  ...item,
                  sharedAvailable: Math.max(0, item.sharedAvailable - newRequests.length)
                }
              : item
          );
        }

        next.vehicles = next.vehicles.map((vehicle) =>
          newlyQueuedVehicleIds.has(vehicle.id)
            ? { ...vehicle, status: 'ChargingQueued' }
            : vehicle
        );
        appliedLogs.push({
          id: `LOG-${Date.now()}-WHATIF-CHARGING`,
          time: getCurrentTimeStr(),
          actor: 'Mai Linh (Operator)',
          action: `UC13 ${simulationResult.simulationId}: Ưu tiên sạc ${simulationResult.chargingRecommendation.length} xe pin dưới 15%`
        });
      }

      const allocated = runSmartChargingAllocation(next);
      if (allocated !== next) next = allocated;
      next.auditLogs = [...appliedLogs, ...next.auditLogs].slice(0, 15);
      return next;
    });

    if (!res.ok) {
      showToast('Snapshot hoặc tài nguyên đã thay đổi; chưa áp dụng đề xuất nào. Hãy chạy mô phỏng lại.', 'error');
      return;
    }

    const appliedDispatchOrder = applyCheck1
      ? res.state.redistributionOrders.find(
          (order) => order.note === `UC13 từ ${simulationResult.simulationId}`
        )
      : null;
    const appliedResult = {
      ...simulationResult,
      appliedAt: new Date().toISOString(),
      dispatchOrderId: appliedDispatchOrder?.id || null
    };
    let historySaved = true;
    try {
      const savedHistory = JSON.parse(localStorage.getItem(WHAT_IF_HISTORY_KEY) || '[]');
      if (!Array.isArray(savedHistory)) {
        throw new Error('Dữ liệu lịch sử mô phỏng không hợp lệ.');
      }
      const nextHistory = savedHistory.map((item) =>
        item.simulationId === appliedResult.simulationId ? appliedResult : item
      );
      localStorage.setItem(WHAT_IF_HISTORY_KEY, JSON.stringify(nextHistory));
      setSimulationHistory(nextHistory);
    } catch (error) {
      historySaved = false;
      console.error('Không thể cập nhật lịch sử What-if sau khi áp dụng:', error);
    }
    setSimulationResult(appliedResult);
    const successMessage = appliedDispatchOrder
      ? `Đã tạo lệnh ${appliedDispatchOrder.id}; ${appliedDispatchOrder.count} xe đang vận chuyển đến ${appliedDispatchOrder.targetName}. Xác nhận xe đến nơi tại đây.`
      : `Đã áp dụng các đề xuất được chọn từ ${simulationResult.simulationId}.`;
    showToast(
      historySaved
        ? successMessage
        : `Đề xuất đã áp dụng, nhưng không cập nhật được lịch sử ${simulationResult.simulationId}.`,
      historySaved ? 'success' : 'error'
    );
  };

  // UC14: Ghi nhận sự cố mới & tự động cách ly thiết bị
  const handleCreateIncident = (e) => {
    e.preventDefault();
    if (!newIncTitle.trim() || !selectedIncidentAssetId) {
      showToast('Nhập mô tả và chọn thiết bị khả dụng để ghi nhận sự cố.', 'error');
      return;
    }

    const res = saveStateAtomically((prev) => {
      const hubObj = prev.hubs.find((h) => h.id === newIncHub);
      const chargingPort = prev.chargingPorts.find(
        (port) =>
          port.id === selectedIncidentAssetId &&
          port.hubId === newIncHub &&
          port.status === 'Available'
      );
      const vehicle = prev.vehicles.find(
        (item) =>
          item.id === selectedIncidentAssetId &&
          item.hubId === newIncHub &&
          item.status === 'Available'
      );
      const hasOpenIncident = prev.incidents.some(
        (incident) =>
          incident.assetId === selectedIncidentAssetId &&
          incident.status !== 'Đã khôi phục'
      );
      if (!hubObj || hubObj.status === 'disconnected' || (!chargingPort && !vehicle) || hasOpenIncident) {
        return null;
      }

      const newId = `SC-0${26 + prev.incidents.length}`;
      const newInc = {
        id: newId,
        title: newIncTitle.trim(),
        hubId: newIncHub,
        hubName: hubObj.name,
        assetId: selectedIncidentAssetId,
        assetType: chargingPort ? 'ChargingPort' : 'Vehicle',
        severity: 'Cao',
        assignee: 'Minh Khang',
        status: 'Đã cách ly',
        reportedAt: `31/10 · ${getCurrentTimeStr().slice(0, 5)}`,
        description: 'Ghi nhận thủ công từ trung tâm điều hành. Thiết bị đã bị cách ly khỏi danh sách khả dụng.',
        timeline: [
          {
            time: getCurrentTimeStr().slice(0, 5),
            text: `Ghi nhận sự cố & tự động cách ly ${selectedIncidentAssetId}`
          }
        ],
        checks: [true, false, false, false, false]
      };

      return {
        ...prev,
        incidents: [newInc, ...prev.incidents],
        hubs: prev.hubs.map((hub) =>
          hub.id === newIncHub && vehicle
            ? { ...hub, sharedAvailable: Math.max(0, hub.sharedAvailable - 1) }
            : hub
        ),
        chargingPorts: prev.chargingPorts.map((p) =>
          p.id === selectedIncidentAssetId
            ? { ...p, status: 'OutOfService', vehicleId: null, powerKw: 0, estEnd: `Sự cố ${newId}` }
            : p
        ),
        vehicles: prev.vehicles.map((v) =>
          v.id === selectedIncidentAssetId ? { ...v, status: 'OutOfService', issue: newId } : v
        ),
        auditLogs: [
          {
            id: `LOG-${Date.now()}`,
            time: getCurrentTimeStr(),
            actor: 'Mai Linh (Operator)',
            action: `UC14: Báo cáo sự cố ${newId} (${newIncTitle}) -> Đã cách ly ${selectedIncidentAssetId}`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
    });

    if (!res.ok) {
      showToast('Không thể ghi nhận: Hub hoặc thiết bị không còn khả dụng.', 'error');
      return;
    }
    setSelectedIncidentId(res.state.incidents[0].id);
    setNewIncTitle('');
    setNewIncAsset('');
    setShowNewIncidentModal(false);
    showToast(`Đã ghi nhận sự cố và cách ly thiết bị ${selectedIncidentAssetId}!`, 'success');
  };

  // UC14: Tick checklist an toàn & Khôi phục thiết bị sau kiểm tra đạt
  const selectedIncident =
    state.incidents.find((i) => i.id === selectedIncidentId) || state.incidents[0];

  const handleToggleSafetyCheck = (idx) => {
    saveStateAtomically((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) => {
        if (inc.id !== selectedIncident.id) return inc;
        const nextChecks = [...inc.checks];
        nextChecks[idx] = !nextChecks[idx];
        return { ...inc, checks: nextChecks };
      })
    }));
  };

  const handleRecoverAsset = () => {
    if (!selectedIncident || !selectedIncident.checks.every(Boolean)) return;

    saveStateAtomically((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) =>
        inc.id === selectedIncident.id
          ? {
              ...inc,
              status: 'Đã khôi phục',
              timeline: [
                ...inc.timeline,
                {
                  time: getCurrentTimeStr().slice(0, 5),
                  text: 'Đạt 5/5 bước kiểm tra an toàn · Đã khôi phục phục vụ'
                }
              ]
            }
          : inc
      ),
      hubs: prev.hubs.map((hub) =>
        hub.id === selectedIncident.hubId &&
        prev.vehicles.some(
          (vehicle) =>
            vehicle.id === selectedIncident.assetId && vehicle.status === 'OutOfService'
        )
          ? { ...hub, sharedAvailable: Math.min(hub.sharedTotal, hub.sharedAvailable + 1) }
          : hub
      ),
      chargingPorts: prev.chargingPorts.map((p) =>
        p.id === selectedIncident.assetId
          ? { ...p, status: 'Available', estEnd: null }
          : p
      ),
      vehicles: prev.vehicles.map((v) =>
        v.id === selectedIncident.assetId ? { ...v, status: 'Available', issue: null } : v
      ),
      auditLogs: [
        {
          id: `LOG-${Date.now()}`,
          time: getCurrentTimeStr(),
          actor: 'Maintenance Staff',
          action: `UC14: Xác minh an toàn & khôi phục thiết bị ${selectedIncident.assetId} (${selectedIncident.id})`
        },
        ...prev.auditLogs
      ].slice(0, 15)
    }));
    showToast(`Thiết bị ${selectedIncident.assetId} đã vượt qua kiểm tra và hoạt động trở lại!`, 'success');
  };

  const selectedChargingHub = state.hubs.find((hub) => hub.id === selectedChargingHubId) || state.hubs[0];
  const chargingHubPorts = state.chargingPorts.filter((port) => port.hubId === selectedChargingHub.id);
  const chargingHubQueue = state.chargingQueue.filter((item) => (item.hubId || 'ktx-a') === selectedChargingHub.id);
  const queueableHubVehicles = state.vehicles
    .filter((vehicle) => vehicle.hubId === selectedChargingHub.id && vehicle.status === 'Available')
    .sort((a, b) => a.battery - b.battery);
  const selectedQueueVehicleId = queueableHubVehicles.some((vehicle) => vehicle.id === queueVehicleId)
    ? queueVehicleId
    : queueableHubVehicles[0]?.id || '';
  const chargingPowerKw = chargingHubPorts
    .filter((p) => p.status === 'Charging')
    .reduce((sum, p) => sum + (p.powerKw || 0), 0);
  const activeChargingPorts = chargingHubPorts.filter((p) => p.status === 'Charging').length;
  const chargingPowerLimitKw = selectedChargingHub.powerLimitKw || 8;
  const selectedOverrideVehicle = chargingHubQueue.some((item) => item.vehicleId === overrideVehicle)
    ? overrideVehicle
    : chargingHubQueue[0]?.vehicleId || '';

  return (
    <div className="w-full max-w-7xl my-3 mx-3 bg-[#F4F7F5] rounded-2xl shadow-xl border border-stone-300 overflow-hidden flex flex-col md:flex-row min-h-[800px]">
      {/* SIDEBAR TRÁI */}
      <aside className="w-full md:w-64 bg-white border-r border-stone-200 flex flex-col justify-between p-4 shrink-0">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-1">
            <div className="w-10 h-10 rounded-xl bg-[#114B38] text-white flex items-center justify-center shadow-sm">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-stone-900">Smart E-Mobility</div>
              <div className="text-[11px] font-semibold text-emerald-800">HUB / ĐHQG-HCM</div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Điều hành mạng lưới
            </div>
            {[
              { id: 'overview', label: 'Tổng quan vận hành', icon: Layers },
              { id: 'charging', label: 'Sạc thông minh', icon: BatteryCharging },
              { id: 'whatif', label: 'Mô phỏng What-if', icon: Sliders },
              { id: 'incidents', label: 'Sự cố & Bảo trì', icon: Wrench }
            ].map((item) => {
              const Icon = item.icon;
              const active = adminMenu === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setAdminMenu(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                    active
                      ? 'bg-[#E3F1EC] text-[#114B38]'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-xl bg-[#F4F7F5] border border-stone-200 space-y-1 text-xs">
            <div className="font-bold text-stone-800">Mạng lưới ĐHQG-HCM</div>
            <div className="text-stone-500">05 Hub · Bản đồ 2D</div>
            <div className="text-emerald-800 font-semibold flex items-center gap-1 pt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Tài khoản vận hành</span>
            </div>
          </div>
        </div>

        {/* Nhật ký đối soát thời gian thực (FR-NI04) */}
        <div className="mt-6 pt-4 border-t border-stone-200">
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">
            Nhật ký hệ thống (FR-NI04)
          </div>
          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {state.auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="text-[11px] bg-stone-50 p-2 rounded-lg border border-stone-200">
                <div className="flex justify-between text-[10px] text-stone-400 font-mono">
                  <span>{log.actor}</span>
                  <span>{log.time}</span>
                </div>
                <div className="text-stone-700 mt-0.5 leading-snug">{log.action}</div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col">
        {/* Top Admin Header */}
        <div className="bg-white border-b border-stone-200 px-6 py-3 flex items-center justify-between">
          <div className="text-xs text-stone-500">
            ĐHQG-HCM / <span className="font-semibold text-stone-800">Trung tâm điều hành</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs bg-stone-100 text-stone-600 px-2.5 py-1 rounded-md font-mono">
              Snapshot · {state.simTime}
            </span>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-[#D8EDE5] text-[#114B38] font-bold text-xs flex items-center justify-center">
                ML
              </div>
              <span className="text-xs font-semibold text-stone-800">Mai Linh · Vận hành</span>
            </div>
          </div>
        </div>

        <div className="p-6 flex-1 space-y-6 overflow-y-auto">
          {/* =================================================================
              PHÂN HỆ 1: TỔNG QUAN VẬN HÀNH (UC10 & UC11)
             ================================================================= */}
          {adminMenu === 'overview' && (
            <>
              <div>
                <h1 className="text-2xl font-bold text-stone-900">Tổng quan vận hành</h1>
                <p className="text-xs text-stone-500 mt-0.5">
                  Ảnh chụp mạng lưới lúc {state.simTime} · 31/10/2026 · {kpis.connectedCount}/5 Hub đang gửi dữ liệu
                </p>
              </div>

              {/* 4 Thẻ KPI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                  <div className="text-xs text-stone-500 font-medium">Xe dùng chung sẵn sàng</div>
                  <div className="text-3xl font-bold text-stone-900 mt-1">
                    {kpis.totalSharedAvail} xe
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    Tại {kpis.connectedCount} Hub có kết nối / {kpis.totalSharedCap} xe quản lý
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                  <div className="text-xs text-stone-500 font-medium">Chỗ đỗ cá nhân đang trống</div>
                  <div className="text-3xl font-bold text-stone-900 mt-1">
                    {kpis.totalParkingFree} / {kpis.totalParkingCap}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    Chỉ tính {kpis.connectedCount} Hub có dữ liệu xác minh
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                  <div className="text-xs text-stone-500 font-medium">Hub thiếu xe & gần đầy bãi</div>
                  <div className="text-3xl font-bold text-amber-700 mt-1">
                    {kpis.alertHubs.length} Hub
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    {kpis.alertHubs.length > 0
                      ? kpis.alertHubs.map((h) => h.name).join(', ')
                      : 'Tất cả Hub đều ổn định'}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
                  <div className="text-xs text-stone-500 font-medium">Hub mất kết nối</div>
                  <div className="text-3xl font-bold text-red-700 mt-1">
                    {kpis.disconnectedHubs.length} / 5
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    Thư viện Trung tâm · Từ 07:18
                  </div>
                </div>
              </div>

              {/* Bản đồ 2D + Tạo lệnh điều phối */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-3">
                  <div className="bg-[#EBF2EA] rounded-2xl border border-[#D3E0D1] h-64 relative p-4 overflow-hidden">
                    <span className="text-xs font-semibold bg-white/90 px-2.5 py-1 rounded-lg text-stone-700 shadow-sm">
                      Sơ đồ 2D · Không theo tỷ lệ
                    </span>

                    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100">
                      <line x1="18" y1="78" x2="28" y2="22" stroke="#114B38" strokeWidth="0.6" strokeDasharray="2,2" />
                      <line x1="28" y1="22" x2="75" y2="20" stroke="#114B38" strokeWidth="0.6" strokeDasharray="2,2" />
                      <line x1="18" y1="78" x2="72" y2="75" stroke="#114B38" strokeWidth="0.6" strokeDasharray="2,2" />
                      <line x1="75" y1="20" x2="72" y2="75" stroke="#114B38" strokeWidth="0.6" strokeDasharray="2,2" />
                      <line x1="28" y1="22" x2="72" y2="75" stroke="#114B38" strokeWidth="0.6" strokeDasharray="2,2" />
                    </svg>

                    {state.hubs.map((h) => {
                      const dotBg =
                        h.status === 'disconnected'
                          ? 'bg-stone-500'
                          : h.status === 'warning'
                          ? 'bg-amber-700'
                          : 'bg-[#114B38]';
                      return (
                        <div
                          key={h.id}
                          style={{ left: `${h.coords.x}%`, top: `${h.coords.y}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                        >
                          <div
                            className={`w-7 h-7 rounded-full ${dotBg} text-white font-bold text-xs flex items-center justify-center shadow-md ring-2 ring-white`}
                          >
                            {h.name.charAt(0)}
                          </div>
                          <div className="mt-1 bg-white/95 px-2.5 py-1 rounded-lg shadow text-[11px] whitespace-nowrap border border-stone-200">
                            <div className="font-bold text-stone-800">{h.name}</div>
                            <div className="text-[10px] text-emerald-800 font-semibold">
                              {h.status === 'disconnected'
                                ? 'Mất kết nối'
                                : `${h.sharedAvailable} xe · ${h.parkingTotal - h.parkingUsed} chỗ`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Cảnh báo Stale Data (NFR-R01) */}
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>
                      <strong>Thư viện Trung tâm mất kết nối 12 phút.</strong> Không kết luận quá
                      tải; không dùng số liệu cũ để tạo lệnh điều phối (NFR-R01).
                    </span>
                  </div>
                </div>

                {/* Khối Tạo lệnh điều phối (UC11) */}
                <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm flex flex-col justify-between space-y-3">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-bold text-base text-stone-900">Tạo lệnh điều phối</h2>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        UC11 · Dispatch
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Hub nguồn
                      </label>
                      <select
                        value={dispatchSource}
                        onChange={(e) => setDispatchSource(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-semibold"
                      >
                        {state.hubs
                          .filter((h) => h.status !== 'disconnected')
                          .map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name} · {h.sharedAvailable} xe
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Hub đích
                      </label>
                      <select
                        value={dispatchTarget}
                        onChange={(e) => setDispatchTarget(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-semibold"
                      >
                        {state.hubs
                          .filter((h) => h.status !== 'disconnected')
                          .map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name} · {h.sharedAvailable} xe
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Số xe điều phối
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="15"
                        value={dispatchCount}
                        onChange={(e) => setDispatchCount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-bold"
                      />
                    </div>

                    <button
                      onClick={() =>
                        executeCreateDispatch(dispatchSource, dispatchTarget, dispatchCount)
                      }
                      className="w-full py-2.5 rounded-xl bg-[#114B38] hover:bg-[#0D3B2C] text-white font-semibold text-xs flex items-center justify-center gap-2 shadow"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Tạo lệnh điều phối {dispatchCount} xe</span>
                    </button>
                  </div>

                  {/* Danh sách lệnh đang vận chuyển (InTransit) */}
                  {state.redistributionOrders.length > 0 && (
                    <div className="pt-2 border-t border-stone-200 space-y-2">
                      <div className="text-[11px] font-bold text-stone-700">
                        Lệnh điều phối gần đây:
                      </div>
                      {state.redistributionOrders.slice(0, 2).map((o) => (
                        <div
                          key={o.id}
                          className="p-2.5 rounded-xl bg-[#F4F7F5] border border-stone-200 text-xs space-y-1.5"
                        >
                          <div className="flex justify-between font-bold">
                            <span>
                              {o.id}: {o.sourceName} → {o.targetName} ({o.count} xe)
                            </span>
                            <span
                              className={
                                o.status === 'Completed' ? 'text-emerald-700' : 'text-amber-700'
                              }
                            >
                              {o.status === 'Completed' ? 'Hoàn tất' : 'Đang vận chuyển'}
                            </span>
                          </div>
                          {o.status !== 'Completed' && (
                            <button
                              onClick={() => handleCompleteDispatchOrder(o.id)}
                              className="w-full py-1.5 rounded-lg bg-emerald-700 text-white text-[11px] font-semibold"
                            >
                              Xác nhận Hub đích đã nhận đủ {o.count} xe
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Bảng sức chứa & trạng thái các Hub */}
              <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-stone-900">
                      Sức chứa & trạng thái các Hub
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      Xe sẵn sàng / tổng xe · Chỗ đỗ cá nhân đã dùng / sức chứa · Cổng sạc rảnh
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#114B38]">
                    Cập nhật {state.simTime}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 text-stone-500 font-semibold border-b border-stone-200">
                      <tr>
                        <th className="py-3 px-4">Hub</th>
                        <th className="py-3 px-4">Xe sẵn sàng</th>
                        <th className="py-3 px-4">Bãi đỗ cá nhân</th>
                        <th className="py-3 px-4">Cổng sạc rảnh</th>
                        <th className="py-3 px-4">Trạng thái</th>
                        <th className="py-3 px-4">Cập nhật</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {state.hubs.map((h) => {
                        const bikePct = Math.round((h.sharedAvailable / h.sharedTotal) * 100);
                        const parkPct = Math.round((h.parkingUsed / h.parkingTotal) * 100);
                        const hubPorts = state.chargingPorts.filter((port) => port.hubId === h.id);
                        const freeHubPorts = hubPorts.filter((port) => port.status === 'Available').length;
                        return (
                          <tr key={h.id} className="hover:bg-stone-50">
                            <td className="py-3 px-4 font-bold text-stone-900">{h.name}</td>
                            <td className="py-3 px-4">
                              {h.sharedAvailable} / {h.sharedTotal} ·{' '}
                              <span className={bikePct < 10 ? 'text-red-600 font-bold' : ''}>
                                {bikePct}%
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {h.parkingUsed} / {h.parkingTotal} ·{' '}
                              <span className={parkPct >= 90 ? 'text-amber-700 font-bold' : ''}>
                                {parkPct}%
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {h.status === 'disconnected'
                                ? 'Chưa xác minh'
                                : `${freeHubPorts} / ${hubPorts.length}`}
                            </td>
                            <td className="py-3 px-4">
                              {h.status === 'disconnected' ? (
                                <span className="text-red-600 font-bold">Mất kết nối</span>
                              ) : h.status === 'warning' ? (
                                <span className="text-amber-700 font-bold">Cảnh báo tài nguyên</span>
                              ) : (
                                <span className="text-emerald-700 font-semibold">Bình thường</span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-stone-500">{h.lastUpdated}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* =================================================================
              PHÂN HỆ 2: SẠC THÔNG MINH (UC09)
             ================================================================= */}
          {adminMenu === 'charging' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-stone-900">Sạc thông minh</h1>
                  <p className="text-xs text-stone-500">
                    Theo dõi cổng sạc và phân bổ tự động theo từng Hub (BR07).
                  </p>
                </div>
                <button
                  onClick={() => {
                    const res = saveStateAtomically((prev) =>
                      runSmartChargingAllocation(prev, selectedChargingHubId)
                    );
                    showToast(
                      res.ok
                        ? `Đã kiểm tra hàng đợi tại ${selectedChargingHub.name} và cấp cổng nếu đủ điều kiện.`
                        : 'Không thể phân bổ cổng sạc.',
                      res.ok ? 'success' : 'error'
                    );
                  }}
                  className="px-4 py-2 rounded-xl bg-[#114B38] hover:bg-[#0D3B2C] text-white text-xs font-semibold flex items-center gap-2 shadow"
                  disabled={selectedChargingHub.status === 'disconnected' || chargingHubQueue.every((item) => item.status !== 'Queued')}
                  title={selectedChargingHub.status === 'disconnected' ? 'Hub mất kết nối' : 'Không có yêu cầu đang chờ'}
                >
                  <Zap className="w-4 h-4 text-amber-300" />
                  <span>Phân bổ hàng đợi Hub đang chọn</span>
                </button>
              </div>

              <div className="flex items-center gap-3">
                <label htmlFor="charging-hub" className="text-xs font-semibold text-stone-700">
                  Hub quản lý
                </label>
                <select
                  id="charging-hub"
                  value={selectedChargingHubId}
                  onChange={(e) => setSelectedChargingHubId(e.target.value)}
                  className="min-w-64 px-3 py-2 rounded-xl bg-white border border-stone-300 text-xs font-semibold"
                >
                  {state.hubs.map((hub) => (
                    <option key={hub.id} value={hub.id}>{hub.name}</option>
                  ))}
                </select>
                {selectedChargingHub.status === 'disconnected' && (
                  <span className="text-xs font-semibold text-red-700">
                    Hub mất kết nối — phân bổ đang tạm dừng
                  </span>
                )}
              </div>

              {/* Thanh công suất Hub đang chọn */}
              <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span>
                    {selectedChargingHub.name} · {activeChargingPorts} / {chargingHubPorts.length} cổng đang sạc
                    {' · '} {chargingPowerKw.toFixed(1)} / {chargingPowerLimitKw} kW
                  </span>
                  <span className="text-emerald-800">
                    {Math.round((chargingPowerKw / chargingPowerLimitKw) * 100)}% phụ tải
                  </span>
                </div>
                <div className="w-full h-2.5 bg-stone-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#114B38] transition-all"
                    style={{ width: `${Math.min(100, (chargingPowerKw / chargingPowerLimitKw) * 100)}%` }}
                  />
                </div>
                <div className="text-[10px] text-stone-500">
                  Chỉ tính cổng có trạng thái <strong>Đang sạc</strong>. Cổng đã lên lịch không tính vào phụ tải hiện tại.
                </div>
              </div>

              <form
                onSubmit={handleQueueSharedVehicle}
                className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex flex-col sm:flex-row sm:items-end gap-3"
              >
                <div className="flex-1">
                  <label htmlFor="shared-charge-vehicle" className="block text-xs font-semibold text-stone-700 mb-1">
                    Thêm xe Hub vào hàng đợi sạc
                  </label>
                  <select
                    id="shared-charge-vehicle"
                    value={selectedQueueVehicleId}
                    onChange={(e) => setQueueVehicleId(e.target.value)}
                    disabled={queueableHubVehicles.length === 0 || selectedChargingHub.status === 'disconnected'}
                    className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-semibold"
                  >
                    {queueableHubVehicles.length === 0 ? (
                      <option value="">Không có xe sẵn sàng tại Hub này</option>
                    ) : (
                      queueableHubVehicles.map((vehicle) => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.id} · Pin {vehicle.battery}%
                          {vehicle.battery <= 20 ? ' · Pin thấp, ưu tiên cao' : ''}
                        </option>
                      ))
                    )}
                  </select>
                  <p className="text-[10px] text-stone-500 mt-1">
                    Xác nhận xe đã kết nối/cắm sạc. Xe sẽ không cho thuê khi đang chờ hoặc đang sạc; pin ≤20% được ưu tiên.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={!selectedQueueVehicleId || selectedChargingHub.status === 'disconnected'}
                  className="px-4 py-2 rounded-xl bg-[#114B38] hover:bg-[#0D3B2C] disabled:bg-stone-300 text-white text-xs font-semibold"
                >
                  Xác nhận & xếp hàng
                </button>
              </form>

              {/* Cổng sạc của Hub đang chọn */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {chargingHubPorts.map((port) => {
                  const isFault = port.status === 'OutOfService';
                  const isCharging = port.status === 'Charging';
                  const isScheduled = port.status === 'Scheduled';
                  const isDisconnected = port.status === 'Disconnected';
                  const personalParking = Object.values(state.studentData || {})
                    .map((personal) => personal.privateParking)
                    .find((parking) =>
                      normalizeVehiclePlate(parking?.plate) === normalizeVehiclePlate(port.vehicleId)
                    );
                  const chargeTarget = port.targetBattery ?? personalParking?.targetBattery;
                  return (
                    <div
                      key={port.id}
                      className={`p-4 rounded-2xl border shadow-sm space-y-1.5 ${
                        isFault
                          ? 'bg-red-50/70 border-red-200'
                          : isDisconnected
                          ? 'bg-stone-100 border-stone-300'
                          : 'bg-white border-stone-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-base text-stone-900">{port.id}</span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isFault
                              ? 'bg-red-100 text-red-700'
                              : isDisconnected
                              ? 'bg-stone-200 text-stone-700'
                              : isCharging
                              ? 'bg-emerald-100 text-emerald-800'
                              : isScheduled
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {isFault
                            ? 'Ngừng phục vụ'
                            : isDisconnected
                            ? 'Mất kết nối'
                            : isCharging
                            ? 'Đang sạc'
                            : isScheduled
                            ? 'Đã lên lịch'
                            : 'Sẵn sàng'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-stone-800">
                        {port.vehicleId
                          ? `${port.vehicleId} · Pin ${port.battery}%${
                              isCharging && port.startBattery != null
                                ? ` (bắt đầu ${port.startBattery}%)`
                                : ''
                            }${
                              isCharging && chargeTarget != null
                                ? ` · Mục tiêu ${chargeTarget}%`
                                : ''
                            }`
                          : isFault
                          ? 'Lỗi cách điện · Đã cách ly'
                          : isDisconnected
                          ? 'Chưa thể xác minh trạng thái cổng'
                          : 'Chưa kết nối xe'}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {port.powerKw} kW · {port.estEnd || 'Có thể phân bổ'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hàng đợi & Điều chỉnh ưu tiên */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-stone-200">
                    <h3 className="font-bold text-sm text-stone-900">Hàng đợi & lịch sạc</h3>
                    <p className="text-[11px] text-stone-500">
                      Ưu tiên tự động theo công thức BR07 (Pin thấp + Độ gấp rời Hub + Thời gian chờ)
                    </p>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 text-stone-500 font-semibold">
                      <tr>
                        <th className="py-2.5 px-4">Phương tiện / Pin</th>
                        <th className="py-2.5 px-4">Hub</th>
                        <th className="py-2.5 px-4">Cần trước</th>
                        <th className="py-2.5 px-4">Ưu tiên</th>
                        <th className="py-2.5 px-4">Trạng thái</th>
                        <th className="py-2.5 px-4">Bắt đầu dự kiến</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {chargingHubQueue.map((q) => (
                        <tr key={q.id}>
                          <td className="py-3 px-4">
                            <div className="font-bold text-stone-900">
                              {q.vehicleId} · {q.battery}%
                            </div>
                            <div className="text-[10px] text-stone-500">{q.reason}</div>
                          </td>
                          <td className="py-3 px-4">
                            {selectedChargingHub.name}
                          </td>
                          <td className="py-3 px-4 font-mono">{q.readyBy}</td>
                          <td className="py-3 px-4 font-bold text-amber-700">
                            {q.priority === 1 ? '1 · Cao nhất' : q.priority}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded bg-stone-100 font-semibold">
                              {q.status === 'Queued' ? 'Xếp hàng' : 'Đã lên lịch'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono">{q.estStart}</td>
                        </tr>
                      ))}
                      {chargingHubQueue.length === 0 && (
                        <tr>
                          <td colSpan="6" className="py-6 px-4 text-center text-stone-500">
                            Hub này hiện không có yêu cầu sạc đang chờ hoặc đã lên lịch.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <form
                  onSubmit={handleOverridePriority}
                  className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm space-y-3"
                >
                  <h3 className="font-bold text-sm text-stone-900">Điều chỉnh ưu tiên</h3>
                  <p className="text-[11px] text-stone-500">
                    Thay đổi thủ công bắt buộc phải ghi nhận lý do vào nhật ký.
                  </p>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Phương tiện trong hàng đợi
                    </label>
                    <select
                      value={selectedOverrideVehicle}
                      onChange={(e) => setOverrideVehicle(e.target.value)}
                      disabled={chargingHubQueue.length === 0}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-semibold"
                    >
                      {chargingHubQueue.map((q) => (
                        <option key={q.id} value={q.vehicleId}>
                          {q.vehicleId} · Pin {q.battery}% (Ưu tiên {q.priority})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Lý do điều chỉnh (Bắt buộc)
                    </label>
                    <input
                      type="text"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={chargingHubQueue.length === 0}
                    className="w-full py-2.5 rounded-xl bg-[#114B38] text-white font-semibold text-xs"
                  >
                    Kiểm tra & lưu ưu tiên #1
                  </button>
                </form>
              </div>
            </>
          )}

          {/* =================================================================
              PHÂN HỆ 3: MÔ PHỎNG WHAT-IF (UC12 & UC13)
             ================================================================= */}
          {adminMenu === 'whatif' && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold text-stone-900">Mô phỏng What-if</h1>
                <p className="text-xs text-stone-500">
                  Chạy kịch bản 60 phút trên snapshot mạng lưới. Kết quả mô phỏng không tự thay đổi dữ liệu thật.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#E3F1EC] border border-[#B8DDD0] text-xs text-[#114B38] font-medium">
                ℹ️ UC12 · Mô phỏng theo từng phút trên bản sao dữ liệu; chỉ các đề xuất được xác nhận ở UC13 mới thay đổi vận hành.
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm space-y-3">
                  <h3 className="font-bold text-base text-stone-900">Thiết lập kịch bản</h3>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Kịch bản mẫu
                    </label>
                    <select
                      value={scenario}
                      onChange={(e) => setScenario(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-semibold"
                    >
                      <option value="metro_rush">Giờ cao điểm Ga Metro (Tàu cập ga)</option>
                      <option value="ktx_outage">Mất điện trạm sạc KTX khu A</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Nhu cầu tại {scenario === 'metro_rush' ? 'Metro ĐHQG' : 'KTX khu A'} (lượt / 30 phút)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={simDemand}
                      onChange={(e) => setSimDemand(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Tỷ lệ hỏng hóc giả định (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={simFailureRate}
                      onChange={(e) => setSimFailureRate(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-stone-300 text-xs font-bold"
                    />
                  </div>

                  <button
                    onClick={handleRunWhatIfSimulation}
                    className="w-full py-2.5 rounded-xl bg-[#114B38] hover:bg-[#0D3B2C] text-white font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 text-[#114B38]" />
                    <span>Bắt đầu mô phỏng</span>
                  </button>
                  <p className="text-[10px] text-stone-500">
                    Thời lượng 60 phút, bước 1 phút. Nhu cầu nhập theo 30 phút và được quy đổi cho toàn bộ thời lượng.
                  </p>
                  {simulationHistory.length > 0 && (
                    <div className="pt-2 border-t border-stone-200 space-y-1.5">
                      <div className="text-[11px] font-bold text-stone-700">Lịch sử mô phỏng</div>
                      {simulationHistory.slice(0, 5).map((record) => (
                        <button
                          key={record.simulationId}
                          type="button"
                          onClick={() => {
                            setSimulationResult(record);
                            setScenario(record.scenario);
                            setSimDemand(record.demandPer30Minutes);
                            setSimFailureRate(record.failureRate);
                            setSimTransferCount(record.dispatchRecommendation?.recommendedCount || 0);
                            setApplyCheck1(false);
                            setApplyCheck2(false);
                          }}
                          className="block w-full text-left px-2 py-1.5 rounded-lg hover:bg-stone-50 text-[10px] text-stone-600"
                        >
                          <span className="font-semibold">{record.simulationId}</span>
                          {' · '}
                          {record.scenario === 'metro_rush' ? 'Giờ cao điểm Metro' : 'Mất điện KTX A'}
                          {' · '}
                          {record.generatedAt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-2 space-y-4">
                  {!simulationResult ? (
                    <div className="bg-white rounded-2xl p-5 border border-dashed border-stone-300 text-sm text-stone-500">
                      Chọn kịch bản, nhập nhu cầu và tỷ lệ hỏng hóc, sau đó bắt đầu mô phỏng để xem kết quả trên toàn mạng lưới.
                    </div>
                  ) : (
                    <>
                      <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm space-y-3">
                        <div className="flex flex-wrap justify-between gap-2">
                          <div>
                            <h3 className="font-bold text-base text-stone-900">Kết quả mô phỏng mạng lưới</h3>
                            <p className="text-[10px] text-stone-500">
                              {simulationResult.simulationId} · Lần chạy #{simulationResult.runNumber} · {simulationResult.generatedAt}
                            </p>
                          </div>
                          <span className="text-[10px] text-stone-500">
                            Snapshot: {new Date(simulationResult.snapshotAt).toLocaleString('vi-VN')}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          {[
                            ['Nhu cầu', `${simulationResult.demandPerHour} lượt`],
                            ['Đáp ứng', `${simulationResult.servedDemand} lượt`],
                            ['Còn thiếu', `${simulationResult.unmetDemand} lượt`],
                            ['Hỏng dự kiến', `${simulationResult.totalFailures} xe`]
                          ].map(([label, value]) => (
                            <div key={label} className="p-3 rounded-xl bg-[#F4F7F5]">
                              <div className="text-[10px] text-stone-500">{label}</div>
                              <div className="text-lg font-bold text-stone-900">{value}</div>
                            </div>
                          ))}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-stone-50 text-stone-500">
                              <tr>
                                <th className="py-2 px-3">Hub</th>
                                <th className="py-2 px-3">Xe sẵn sàng: đầu → cuối</th>
                                <th className="py-2 px-3">Nhu cầu đáp ứng</th>
                                <th className="py-2 px-3">Hỏng</th>
                                <th className="py-2 px-3">Cổng sạc rảnh</th>
                                <th className="py-2 px-3">Cảnh báo</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {simulationResult.hubResults.map((hub) => (
                                <tr key={hub.hubId}>
                                  <td className="py-2.5 px-3 font-medium">{hub.name}</td>
                                  <td className="py-2.5 px-3">
                                    {hub.connected ? `${hub.initialAvailable} → ${hub.finalAvailable}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {hub.demand ? `${hub.served}/${hub.demand}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3">{hub.failures}</td>
                                  <td className="py-2.5 px-3">
                                    {hub.chargerFree}/{hub.chargerTotal}
                                    {hub.affectedChargingSessions > 0 && (
                                      <span className="block text-amber-700">
                                        {hub.affectedChargingSessions} phiên sạc bị ảnh hưởng
                                      </span>
                                    )}
                                    {hub.affectedChargingRequests > 0 && (
                                      <span className="block text-amber-700">
                                        {hub.affectedChargingRequests} lịch/yêu cầu sạc bị ảnh hưởng
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {hub.flags.length
                                      ? <span className="text-amber-700">{hub.flags.join(' · ')}</span>
                                      : <span className="text-emerald-700">Bình thường</span>}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <p className="text-[10px] text-stone-500">
                          Giả định: {simulationResult.durationMinutes} bước một phút; nhu cầu tập trung tại {simulationResult.hubResults.find((hub) => hub.hubId === simulationResult.targetHubId)?.name}; tỷ lệ hỏng {simulationResult.failureRate}%.
                          {simulationResult.scenario === 'ktx_outage' && ' Cổng sạc KTX khu A được xem là mất điện trong toàn bộ kịch bản; các phiên sạc và lịch chờ tại Hub này bị ảnh hưởng.'}
                        </p>
                      </div>

                      <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm space-y-3">
                        <div>
                          <h3 className="font-bold text-base text-stone-900">Đề xuất điều phối & sạc (UC13)</h3>
                          <p className="text-[10px] text-stone-500">
                            Chọn và điều chỉnh kế hoạch. Không có thay đổi vận hành cho đến khi xác nhận áp dụng.
                          </p>
                        </div>

                        {simulationResult.dispatchRecommendation ? (
                          <div className="p-3 rounded-xl bg-[#F4F7F5] space-y-2">
                            <label className="flex items-start gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={applyCheck1}
                                disabled={Boolean(simulationResult.appliedAt)}
                                onChange={(e) => setApplyCheck1(e.target.checked)}
                                className="mt-0.5 accent-[#114B38]"
                              />
                              <span>
                                <span className="font-bold text-stone-900">Điều phối xe để bù thiếu hụt</span>
                                <span className="block text-stone-600">
                                  Đề xuất: {simulationResult.dispatchRecommendation.sourceHubName} → {simulationResult.dispatchRecommendation.targetHubName}, tối đa {simulationResult.dispatchRecommendation.maxCount} xe.
                                </span>
                              </span>
                            </label>
                            <div className="flex items-center gap-2 pl-5 text-xs">
                              <label htmlFor="whatif-transfer-count">Số xe điều phối</label>
                              <input
                                id="whatif-transfer-count"
                                type="number"
                                min="1"
                                max={simulationResult.dispatchRecommendation.maxCount}
                                value={simTransferCount}
                                disabled={!applyCheck1 || Boolean(simulationResult.appliedAt)}
                                onChange={(e) => setSimTransferCount(Number(e.target.value))}
                                className="w-20 px-2 py-1 rounded-lg bg-white border border-stone-300"
                              />
                              <span className="text-stone-500">
                                Xe khả dụng: {simulationResult.dispatchRecommendation.vehicleIds.slice(0, simulationResult.dispatchRecommendation.maxCount).join(', ')}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <p className="p-3 rounded-xl bg-stone-50 text-xs text-stone-500">
                            Không có thiếu hụt có thể giải quyết bằng điều phối xe trong snapshot này.
                          </p>
                        )}

                        {simulationResult.chargingRecommendation.length > 0 ? (
                          <label className="flex items-start gap-2 p-3 rounded-xl bg-[#F4F7F5] text-xs">
                            <input
                              type="checkbox"
                              checked={applyCheck2}
                              disabled={Boolean(simulationResult.appliedAt)}
                              onChange={(e) => setApplyCheck2(e.target.checked)}
                              className="mt-0.5 accent-[#114B38]"
                            />
                            <span>
                              <span className="font-bold text-stone-900">
                                Đưa {simulationResult.chargingRecommendation.length} xe pin dưới 15% lên ưu tiên sạc
                              </span>
                              <span className="block text-stone-600">
                                {simulationResult.chargingRecommendation.map((vehicle) =>
                                  `${vehicle.vehicleId} (${vehicle.battery}%)`
                                ).join(', ')}
                              </span>
                            </span>
                          </label>
                        ) : (
                          <p className="p-3 rounded-xl bg-stone-50 text-xs text-stone-500">
                            Không có xe pin dưới 15% đủ điều kiện xếp ưu tiên sạc trong kịch bản này.
                          </p>
                        )}

                        {simulationIsStale && !simulationResult.appliedAt && (
                          <p className="text-xs text-amber-800 bg-amber-50 p-3 rounded-xl">
                            Snapshot hoặc tham số đã thay đổi. Chạy lại mô phỏng trước khi áp dụng đề xuất.
                          </p>
                        )}
                        {simulationResult.appliedAt && (
                          <div className="text-xs text-emerald-900 bg-emerald-50 p-3 rounded-xl space-y-2">
                            <p>Đã áp dụng kế hoạch từ {simulationResult.simulationId}.</p>
                            {linkedDispatchOrder && (
                              <div className="rounded-lg border border-emerald-200 bg-white/70 p-2 space-y-2">
                                <p>
                                  Lệnh {linkedDispatchOrder.id}: {linkedDispatchOrder.sourceName} → {linkedDispatchOrder.targetName} · {linkedDispatchOrder.count} xe ·{' '}
                                  {linkedDispatchOrder.status === 'Completed' ? 'đã đến nơi' : 'đang vận chuyển'}
                                </p>
                                {linkedDispatchOrder.status !== 'Completed' && (
                                  <button
                                    type="button"
                                    onClick={() => handleCompleteDispatchOrder(linkedDispatchOrder.id)}
                                    className="w-full py-2 rounded-lg bg-emerald-700 text-white font-semibold"
                                  >
                                    Xác nhận Hub đích đã nhận đủ {linkedDispatchOrder.count} xe
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          onClick={handleApplyWhatIfRecommendations}
                          disabled={
                            !applyCheck1 && !applyCheck2 ||
                            simulationIsStale ||
                            Boolean(simulationResult.appliedAt)
                          }
                          className="px-5 py-2.5 rounded-xl bg-[#114B38] hover:bg-[#0D3B2C] disabled:bg-stone-300 text-white font-semibold text-xs flex items-center gap-2 shadow"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Xác nhận áp dụng đề xuất</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          {/* =================================================================
              PHÂN HỆ 4: SỰ CỐ & BẢO TRÌ (UC14)
             ================================================================= */}
          {adminMenu === 'incidents' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-stone-900">Sự cố & Bảo trì</h1>
                  <p className="text-xs text-stone-500">
                    Theo dõi xử lý, cách ly thiết bị lỗi và xác minh an toàn trước khi đưa trở lại phục vụ (UC14).
                  </p>
                </div>
                <button
                  onClick={() => setShowNewIncidentModal(!showNewIncidentModal)}
                  className="px-4 py-2 rounded-xl bg-[#114B38] text-white text-xs font-semibold shadow"
                >
                  + Ghi nhận sự cố mới
                </button>
              </div>

              {showNewIncidentModal && (
                <form
                  onSubmit={handleCreateIncident}
                  className="bg-white p-4 rounded-2xl border-2 border-[#114B38] grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Mô tả sự cố</label>
                    <input
                      type="text"
                      placeholder="Mô tả sự cố cần ghi nhận"
                      value={newIncTitle}
                      onChange={(e) => setNewIncTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Hub</label>
                    <select
                      value={newIncHub}
                      onChange={(e) => {
                        setNewIncHub(e.target.value);
                        setNewIncAsset('');
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                    >
                      <option value="">Chọn Hub</option>
                      {state.hubs.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">
                      Mã thiết bị cách ly
                    </label>
                    <select
                      value={selectedIncidentAssetId}
                      onChange={(e) => setNewIncAsset(e.target.value)}
                      disabled={availableIncidentAssets.length === 0}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                    >
                      {availableIncidentAssets.length === 0 ? (
                        <option value="">
                          {newIncHub ? 'Không có thiết bị khả dụng ở Hub này' : 'Chọn Hub trước'}
                        </option>
                      ) : (
                        availableIncidentAssets.map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {asset.label}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!selectedIncidentAssetId}
                    className="py-2 px-4 rounded-xl bg-red-700 text-white font-semibold text-xs"
                  >
                    Tạo & Cách ly ngay
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Danh sách sự cố */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 text-stone-500 font-semibold border-b border-stone-200">
                      <tr>
                        <th className="py-3 px-4">Sự cố / Hub / Thiết bị</th>
                        <th className="py-3 px-4">Mức độ</th>
                        <th className="py-3 px-4">Phân công</th>
                        <th className="py-3 px-4">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {state.incidents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 px-4 text-center text-stone-500">
                            Chưa có sự cố nào được ghi nhận.
                          </td>
                        </tr>
                      ) : (
                        state.incidents.map((inc) => {
                          const isSelected = inc.id === selectedIncident?.id;
                          return (
                            <tr
                              key={inc.id}
                              onClick={() => setSelectedIncidentId(inc.id)}
                              className={`cursor-pointer transition ${
                                isSelected ? 'bg-[#E3F1EC]' : 'hover:bg-stone-50'
                              }`}
                            >
                              <td className="py-3 px-4">
                                <div className="font-bold text-stone-900">
                                  {inc.id} · {inc.title}
                                </div>
                                <div className="text-[11px] text-stone-500">
                                  {inc.hubName} · {inc.assetId}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                    inc.severity === 'Khẩn cấp'
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {inc.severity}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <div>{inc.assignee}</div>
                                <div className="text-[10px] text-stone-400">{inc.reportedAt}</div>
                              </td>
                              <td className="py-3 px-4 font-semibold">
                                <span
                                  className={
                                    inc.status === 'Đã khôi phục'
                                      ? 'text-emerald-700'
                                      : 'text-red-700'
                                  }
                                >
                                  {inc.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Chi tiết & Checklist kiểm tra phục hồi an toàn */}
                {selectedIncident && (
                  <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-stone-900">
                        {selectedIncident.id} · {selectedIncident.assetId}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">
                        {selectedIncident.status}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600">{selectedIncident.description}</p>

                    <div className="space-y-1.5 pt-2 border-t border-stone-200">
                      <div className="text-[11px] font-bold text-stone-800">
                        Dòng thời gian xử lý
                      </div>
                      {selectedIncident.timeline.map((tl, idx) => (
                        <div key={idx} className="text-[11px] text-stone-600 flex gap-2">
                          <span className="font-mono font-bold text-[#114B38]">{tl.time}</span>
                          <span>{tl.text}</span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-stone-200">
                      <div className="text-[11px] font-bold text-stone-800">
                        Kiểm tra trước khi khôi phục (Đạt 5/5)
                      </div>
                      {[
                        'Đã ngắt điện, khóa phân bổ thiết bị',
                        'Đã kiểm tra đầu nối và dây dẫn / cơ khí',
                        'Đo cách điện / thử tải đạt yêu cầu an toàn',
                        'Sạc thử và xác nhận dữ liệu telemetry ổn định',
                        'Người phụ trách ký xác minh phục hồi'
                      ].map((label, idx) => (
                        <label
                          key={idx}
                          className="flex items-center gap-2 text-xs text-stone-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedIncident.checks[idx]}
                            onChange={() => handleToggleSafetyCheck(idx)}
                            className="accent-[#114B38]"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>

                    <button
                      onClick={handleRecoverAsset}
                      disabled={
                        !selectedIncident.checks.every(Boolean) ||
                        selectedIncident.status === 'Đã khôi phục'
                      }
                      className={`w-full py-2.5 rounded-xl font-semibold text-xs transition ${
                        selectedIncident.checks.every(Boolean) &&
                        selectedIncident.status !== 'Đã khôi phục'
                          ? 'bg-[#114B38] hover:bg-[#0D3B2C] text-white shadow'
                          : 'bg-stone-200 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      {selectedIncident.status === 'Đã khôi phục'
                        ? 'Đã khôi phục phục vụ'
                        : selectedIncident.checks.every(Boolean)
                        ? 'Xác nhận khôi phục thiết bị (Available)'
                        : 'Khôi phục · Chưa đủ 5 điều kiện an toàn'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}