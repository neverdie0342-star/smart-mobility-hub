import { getCurrentTimeStr } from '../../utils/formatters.js';

export function runSmartChargingAllocation(prev, selectedHubId = null) {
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

