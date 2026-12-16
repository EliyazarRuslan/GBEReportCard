import { WarrantiedVehicle, getWarrantiedVehicles, getFleetCustomers } from './queries/vehicle-list';
import { VehicleParameters, getVehicleParameters } from './queries/parameters';
import { MaintenanceData, getMaintenanceData } from './queries/maintenance';
import { ScheduleData, getScheduleData } from './queries/schedule';
import { EntitlementItem, getEntitlementData } from './queries/entitlement';
import { SpendingData, getSpendingData } from './queries/spending';
import { mapWithConcurrency, VEHICLE_REPORT_CONCURRENCY } from './concurrency';

export interface VehicleReport {
  vehicle: WarrantiedVehicle;
  period: { startDate: Date; endDate: Date };
  parameters: VehicleParameters;
  maintenance: MaintenanceData;
  schedule: ScheduleData;
  entitlements: EntitlementItem[];
  spending: SpendingData;
  generatedAt: Date;
}

export interface FleetReport {
  customer: string;
  customerName: string;
  vehicleCount: number;
  period: { startDate: Date; endDate: Date };
  vehicles: VehicleReport[];
  summary: FleetSummary;
  generatedAt: Date;
}

export interface FleetSummary {
  totalDowntimeDays: number;
  totalDowntimeHours: number;
  avgDowntimeDays: number;
  avgDowntimeHours: number;
  totalCBJ: number;
  totalBreakdown: number;
  totalServiceCount: number;
  totalVisitCount: number;
  totalContractBilling: number;
  totalLaborCost: number;
  totalMaterialCost: number;
  totalMiscCost: number;
  totalCost: number;
  avgCostPerKm: number | null;
  overdueVehicles: string[];
  worstDowntime: { assetnum: string; days: number; hours: number } | null;
  worstCBJ: { assetnum: string; count: number } | null;
}

/** Default reporting window length, in months. */
export const DEFAULT_PERIOD_MONTHS = 12;

/**
 * Get the default reporting period: the 12 months up to today.
 */
export function getDefaultPeriod(): { startDate: Date; endDate: Date } {
  // Use UTC midnight so the bounds line up with DB datetimes (which are
  // SGT wall-clock tagged as UTC) and render correctly via the UTC-based
  // formatDate helper.
  const now = new Date();
  const endDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const startDate = new Date(endDate);
  startDate.setUTCMonth(startDate.getUTCMonth() - DEFAULT_PERIOD_MONTHS);
  return { startDate, endDate };
}

/**
 * Build a complete report for a single vehicle.
 */
export async function buildVehicleReport(
  vehicle: WarrantiedVehicle,
  startDate: Date,
  endDate: Date
): Promise<VehicleReport> {
  console.log(`  Building report for ${vehicle.assetnum} (${vehicle.description})...`);

  const [parameters, maintenance, schedule, entitlements, spending] = await Promise.all([
    getVehicleParameters(vehicle.assetnum, startDate, endDate),
    getMaintenanceData(vehicle.assetnum, startDate, endDate),
    getScheduleData(vehicle.assetnum, endDate),
    getEntitlementData(vehicle.assetnum, startDate, endDate),
    getSpendingData(vehicle.assetnum, startDate, endDate),
  ]);

  return {
    vehicle,
    period: { startDate, endDate },
    parameters,
    maintenance,
    schedule,
    entitlements,
    spending,
    generatedAt: new Date(),
  };
}

function worstPerformers(vehicles: readonly VehicleReport[]) {
  const worstDowntime = vehicles.length > 0
    ? vehicles.reduce((worst, v) =>
        v.parameters.downtimeDays > (worst?.days ?? 0)
          ? { assetnum: v.vehicle.assetnum, days: v.parameters.downtimeDays, hours: v.parameters.downtimeHours }
          : worst,
        null as { assetnum: string; days: number; hours: number } | null
      )
    : null;

  const worstCBJ = vehicles.length > 0
    ? vehicles.reduce((worst, v) =>
        v.parameters.cbjCount > (worst?.count ?? 0)
          ? { assetnum: v.vehicle.assetnum, count: v.parameters.cbjCount }
          : worst,
        null as { assetnum: string; count: number } | null
      )
    : null;

  return { worstDowntime, worstCBJ };
}

/**
 * Build fleet summary from individual vehicle reports.
 */
export function buildFleetSummary(vehicles: VehicleReport[]): FleetSummary {
  const totalDowntimeDays = vehicles.reduce((s, v) => s + v.parameters.downtimeDays, 0);
  const totalDowntimeHours = vehicles.reduce((s, v) => s + v.parameters.downtimeHours, 0);
  const totalCBJ = vehicles.reduce((s, v) => s + v.parameters.cbjCount, 0);
  const totalBreakdown = vehicles.reduce((s, v) => s + v.parameters.breakdownCount, 0);
  const totalServiceCount = vehicles.reduce((s, v) => s + v.maintenance.serviceCount, 0);
  const totalVisitCount = vehicles.reduce((s, v) => s + v.maintenance.visitCount, 0);
  const totalContractBilling = vehicles.reduce((s, v) => s + v.spending.contractBilling, 0);
  const totalLaborCost = vehicles.reduce((s, v) => s + v.spending.laborCost, 0);
  const totalMaterialCost = vehicles.reduce((s, v) => s + v.spending.materialCost, 0);
  const totalMiscCost = vehicles.reduce((s, v) => s + v.spending.miscCost, 0);
  const totalCost = totalContractBilling + totalLaborCost + totalMaterialCost + totalMiscCost;

  // Customer fleet reports average individual prices with usable extrapolations.
  const validCostPerKm = vehicles.filter(v => v.spending.costPerKm !== null);
  const avgCostPerKm = validCostPerKm.length > 0
    ? Math.round(validCostPerKm.reduce((s, v) => s + v.spending.costPerKm!, 0) / validCostPerKm.length * 100) / 100
    : null;

  // Overdue vehicles
  const overdueVehicles = vehicles
    .filter(v => v.schedule.serviceOverdue)
    .map(v => v.vehicle.assetnum);

  return {
    totalDowntimeDays: Math.round(totalDowntimeDays * 10) / 10,
    totalDowntimeHours,
    avgDowntimeDays: vehicles.length > 0 ? Math.round(totalDowntimeDays / vehicles.length) : 0,
    avgDowntimeHours: vehicles.length > 0 ? Math.round(totalDowntimeHours / vehicles.length) : 0,
    totalCBJ,
    totalBreakdown,
    totalServiceCount,
    totalVisitCount,
    totalContractBilling: Math.round(totalContractBilling * 100) / 100,
    totalLaborCost: Math.round(totalLaborCost * 100) / 100,
    totalMaterialCost: Math.round(totalMaterialCost * 100) / 100,
    totalMiscCost: Math.round(totalMiscCost * 100) / 100,
    totalCost: Math.round(totalCost * 100) / 100,
    avgCostPerKm,
    overdueVehicles,
    ...worstPerformers(vehicles),
  };
}

/**
 * Build all vehicle reports for all warrantied vehicles.
 */
export async function buildAllVehicleReports(
  startDate?: Date,
  endDate?: Date
): Promise<VehicleReport[]> {
  const period = startDate && endDate ? { startDate, endDate } : getDefaultPeriod();
  const vehicles = await getWarrantiedVehicles();
  console.log(`Found ${vehicles.length} warrantied vehicles`);

  return buildVehicleReports(vehicles, period.startDate, period.endDate);
}

/**
 * Build reports for a list of vehicles with bounded concurrency.
 */
export function buildVehicleReports(
  vehicles: readonly WarrantiedVehicle[],
  startDate: Date,
  endDate: Date
): Promise<VehicleReport[]> {
  return mapWithConcurrency(vehicles, VEHICLE_REPORT_CONCURRENCY, vehicle =>
    buildVehicleReport(vehicle, startDate, endDate)
  );
}

/**
 * Build one customer's fleet report from that customer's vehicles.
 * `customerVehicles` must be non-empty.
 */
export async function buildCustomerFleetReport(
  customer: string,
  customerName: string,
  customerVehicles: readonly WarrantiedVehicle[],
  startDate: Date,
  endDate: Date
): Promise<FleetReport> {
  const vehicleReports = await buildVehicleReports(customerVehicles, startDate, endDate);
  return {
    customer,
    customerName,
    vehicleCount: customerVehicles.length,
    period: { startDate, endDate },
    vehicles: vehicleReports,
    summary: buildFleetSummary(vehicleReports),
    generatedAt: new Date(),
  };
}

/**
 * Build fleet reports for all multi-vehicle customers.
 */
export async function buildFleetReports(
  startDate?: Date,
  endDate?: Date
): Promise<FleetReport[]> {
  const period = startDate && endDate ? { startDate, endDate } : getDefaultPeriod();
  const fleetCustomers = await getFleetCustomers();
  console.log(`Found ${fleetCustomers.length} fleet customers`);

  const vehicles = await getWarrantiedVehicles();

  // One customer at a time; vehicles within a customer run concurrently.
  return mapWithConcurrency(fleetCustomers, 1, fc => {
    console.log(`Building fleet report for ${fc.pluspcustomer} (${fc.customerName})...`);
    const customerVehicles = vehicles.filter(v => v.pluspcustomer === fc.pluspcustomer);
    return buildCustomerFleetReport(
      fc.pluspcustomer, fc.customerName, customerVehicles, period.startDate, period.endDate
    );
  });
}
