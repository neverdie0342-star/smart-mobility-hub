import { useState, useMemo } from 'react';
import { Bike, BatteryCharging, AlertTriangle, CheckCircle2, Sliders, Play, Zap, Wrench, Send, Layers, LogOut } from 'lucide-react';
import { WHAT_IF_HISTORY_KEY } from '../../data/initialState.js';
import { saveStateAtomically } from '../../services/localStorage.js';
import { runSmartChargingAllocation } from '../charging/chargingLogic.js';
import { getWhatIfSnapshotKey, runWhatIfSimulation } from '../simulation/whatIfSimulation.js';
import { normalizeVehiclePlate, getCurrentTimeStr } from '../../utils/formatters.js';

export default function AdminWebDashboard({ state, showToast, onLogout }) {
  const [adminMenu, setAdminMenu] = useState('overview'); // 'overview' | 'charging' | 'whatif' | 'incidents'
  const [selectedChargingHubId, setSelectedChargingHubId] = useState('ktx-a');

  // State cho Tạo lệnh điều phối
  const [dispatchSource, setDispatchSource] = useState('ktx-a');
  const [dispatchTarget, setDispatchTarget] = useState('metro');
  const [dispatchCount, setDispatchCount] = useState(4);

  // State cho Sạc thông minh ()
  const [overrideVehicle, setOverrideVehicle] = useState('EV-A14');
  const [overrideReason, setOverrideReason] = useState('Yêu cầu nhận xe sớm lúc 08:00');
  const [queueVehicleId, setQueueVehicleId] = useState('');

  // State cho Mô phỏng What-if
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

  // State cho Sự cố & Bảo trì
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

  // Tạo lệnh điều chuyển xe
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
            action: `Lệnh điều phối ${orderId} chuyển ${qty} xe từ ${src.name} → ${dst.name} (Đang vận chuyển)`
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

  // Xác nhận xe điều phối đã tới Hub đích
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
            action: `Hoàn tất lệnh ${orderId} — Đã bàn giao ${ord.count} xe vào ${ord.targetName}`
          },
          ...prev.auditLogs
        ].slice(0, 15)
      };
    });
    showToast(`Đã xác nhận nhận xe tại Hub đích cho lệnh ${orderId}!`, 'success');
  };

  // Điều chỉnh ưu tiên hàng đợi sạc (bắt buộc có lý do)
  const handleOverridePriority = (e) => {
    e.preventDefault();
    if (!overrideReason.trim()) {
      showToast('Bắt buộc nhập lý do khi can thiệp thủ công ưu tiên sạc ()!', 'error');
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
            action: `Đưa xe ${selectedOverrideVehicle} tại ${selectedChargingHub.name} lên ưu tiên #1 (Lý do: ${overrideReason})`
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
            action: `Xác nhận xe ${vehicle.id} (${vehicle.battery}% pin) đã kết nối tại ${hub.name}; thêm vào hàng đợi sạc`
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
          order.note === `từ ${simulationResult.simulationId}`
      )
    : null;

  // Apply the selected recommendations atomically against the simulated snapshot.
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
              note: `từ ${simulationResult.simulationId}`
            },
            ...next.redistributionOrders
          ]
        };
        appliedLogs.push({
          id: `LOG-${Date.now()}-WHATIF-DISPATCH`,
          time: getCurrentTimeStr(),
          actor: 'Mai Linh (Operator)',
          action: `${simulationResult.simulationId}: Điều phối ${simTransferCount} xe từ ${source.name} đến ${target.name}`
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
                reason: `${simulationResult.simulationId}: Pin dưới 15%`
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
                    ? `${simulationResult.simulationId}: Ưu tiên xe pin dưới 15%`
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
          action: `${simulationResult.simulationId}: Ưu tiên sạc ${simulationResult.chargingRecommendation.length} xe pin dưới 15%`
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
          (order) => order.note === `từ ${simulationResult.simulationId}`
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

  // Ghi nhận sự cố mới & tự động cách ly thiết bị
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
            action: `Báo cáo sự cố ${newId} (${newIncTitle}) -> Đã cách ly ${selectedIncidentAssetId}`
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

  // Tick checklist an toàn & Khôi phục thiết bị sau kiểm tra đạt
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
          action: `Xác minh an toàn & khôi phục thiết bị ${selectedIncident.assetId} (${selectedIncident.id})`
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
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold text-stone-600 hover:bg-stone-100 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>

        <div className="p-6 flex-1 space-y-6 overflow-y-auto">
          {/* =================================================================
              PHÂN HỆ 1: TỔNG QUAN VẬN HÀNH ()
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

                {/* Khối Tạo lệnh điều phối () */}
                <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-sm flex flex-col justify-between space-y-3">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-bold text-base text-stone-900">Tạo lệnh điều phối</h2>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                        Dispatch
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
              PHÂN HỆ 2: SẠC THÔNG MINH ()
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
              PHÂN HỆ 3: MÔ PHỎNG WHAT-IF ()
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
                ℹ️ Mô phỏng theo từng phút trên bản sao dữ liệu; chỉ các đề xuất được xác nhận mới thay đổi vận hành.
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
                          <h3 className="font-bold text-base text-stone-900">Đề xuất điều phối & sạc</h3>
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
              PHÂN HỆ 4: SỰ CỐ & BẢO TRÌ ()
             ================================================================= */}
          {adminMenu === 'incidents' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-stone-900">Sự cố & Bảo trì</h1>
                  <p className="text-xs text-stone-500">
                    Theo dõi xử lý, cách ly thiết bị lỗi và xác minh an toàn trước khi đưa trở lại phục vụ ().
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