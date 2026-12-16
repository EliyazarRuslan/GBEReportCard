import type { VehicleKpi } from './types';

let seq = 0;

/** Build a VehicleKpi for tests; every field can be overridden. */
export function kpi(overrides: Partial<VehicleKpi> = {}): VehicleKpi {
  seq += 1;
  return {
    assetnum: `A${seq}`,
    vehicleNo: `GBA${seq}X`,
    description: 'MITSUBISHI CANTER',
    customer: 'C1',
    customerName: 'Customer One',
    agreement: 'AG1',
    contract: 'PP',
    contractStart: '2025-01-01T00:00:00.000Z',
    contractEnd: '2028-01-01T00:00:00.000Z',
    modelCode: 'FEB21',
    mainGroup: 'LDT 14ft',
    euroClass: 'E6',
    downtimeDays: 0,
    uptimeDays: 365,
    uptimePct: 100,
    comebackJobs: 0,
    breakdowns: 0,
    avgWaitHours: null,
    waitTickets: 0,
    services: 0,
    visits: 0,
    contractBilling: 0,
    chargeableBilling: 0,
    totalCost: 0,
    km: null,
    kmPeriod: null,
    kmPerYear: null,
    costPerKm: null,
    ...overrides,
  };
}
