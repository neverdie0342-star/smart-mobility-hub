import { INITIAL_STATE, STORAGE_KEY, createPersonalData } from '../data/initialState.js';

export function loadStateFromStorage() {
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
  } catch {
    return INITIAL_STATE;
  }
}

export function saveStateAtomically(updaterFn) {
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

