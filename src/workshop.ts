export const VISIT_KM_WINDOW = 100;

export interface PeriodWorkOrder {
  worktype: string;
  reportdate: Date | null;
  actfinish: Date | null;
  gb_mileagereading: string | null;
}

/** Input is already restricted to eligible workshop orders for one vehicle. */
export function countVisits(orders: readonly PeriodWorkOrder[]): number {
  const readings: number[] = [];
  const recordedDays = new Set<string>();
  const missingDays = new Set<string>();
  let visits = 0;
  for (const order of orders) {
    const day = (order.reportdate ?? order.actfinish)?.toISOString().split('T')[0];
    const km = Number(order.gb_mileagereading);
    if (Number.isFinite(km) && km > 0) {
      readings.push(km);
      if (day) recordedDays.add(day);
    } else if (day) {
      missingDays.add(day);
    } else {
      visits++;
    }
  }
  for (const day of missingDays) {
    if (!recordedDays.has(day)) visits++;
  }
  let anchor = -Infinity;
  for (const km of readings.sort((a, b) => a - b)) {
    if (km - anchor <= VISIT_KM_WINDOW) continue;
    anchor = km;
    visits++;
  }
  return visits;
}

function lastFinishDate(orders: readonly PeriodWorkOrder[]): Date | null {
  let last: Date | null = null;
  for (const { actfinish } of orders) {
    if (actfinish && (!last || actfinish > last)) last = actfinish;
  }
  return last;
}

export function summarizeVisits(orders: readonly PeriodWorkOrder[]) {
  const services = orders.filter(order => order.worktype === 'SERVICE');
  const visitCount = countVisits(orders);
  return {
    visitCount,
    lastVisitDate: lastFinishDate(orders),
    // One mileage cluster can absorb several otherwise distinct service days.
    serviceCount: Math.min(visitCount, countVisits(services)),
    lastServiceDate: lastFinishDate(services),
  };
}
