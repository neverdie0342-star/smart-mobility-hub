export function getWhatIfSnapshotKey(state) {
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

export function getWhatIfVehicleHash(vehicleId) {
  return String(vehicleId).split('').reduce(
    (hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0,
    2166136261
  );
}

export function runWhatIfSimulation(state, { scenario, demandPer30Minutes, failureRate }) {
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

