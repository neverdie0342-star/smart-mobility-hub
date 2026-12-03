export const normalizeVehiclePlate = (plate) => String(plate || '').trim().toUpperCase();

export function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function getCurrentTimeStr() {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

// ============================================================================
// 3. MAIN APPLICATION COMPONENT
// ============================================================================
