/** Main vehicle groups from the Customer Report Card grouping sheet, in display order. */
export type MainGroup =
  | 'LDT 10ft'
  | 'LDT 14ft'
  | 'MDT'
  | 'HDT Prime Mover'
  | 'HDT FV'
  | 'Rosa Bus'
  | 'Other';

/** Maximo gb_salestype codes: CM = MCP, CT = CMP, PP = PMP. */
export type ContractCode = 'CM' | 'CT' | 'PP';

export type EuroClass = 'E4' | 'E5' | 'E6' | '';

/**
 * One vehicle's performance over the report period — one row of
 * "1. List of Vehicles with Performance Indicators".
 * Dates are ISO strings (the API serializes them).
 */
export interface VehicleKpi {
  assetnum: string;
  vehicleNo: string;
  description: string;
  customer: string;
  customerName: string;
  agreement: string;
  contract: ContractCode | '';
  contractStart: string | null;
  contractEnd: string | null;
  modelCode: string;
  mainGroup: MainGroup;
  euroClass: EuroClass;
  /** Workshop downtime in working days (Sun/PH = 1, Sat = 0.5 deducted). */
  downtimeDays: number;
  /** Period days less downtime days. */
  uptimeDays: number;
  uptimePct: number;
  comebackJobs: number;
  breakdowns: number;
  /** Mean queue wait (ticket created → CSA attended) in hours; null when no tickets. */
  avgWaitHours: number | null;
  waitTickets: number;
  services: number;
  visits: number;
  contractBilling: number;
  /** WO billing invoiced to the customer: labour + material + misc. */
  chargeableBilling: number;
  /** Contract billing + chargeable billing. */
  totalCost: number;
  /** Raw odometer delta. All distances are null without two distinct visits at least a day apart. */
  km: number | null;
  /** Annualised distance, rounded to whole kilometres. */
  kmPerYear: number | null;
  /** Full-precision estimated period distance used for cost/km. */
  kmPeriod: number | null;
  costPerKm: number | null;
}

export interface PortfolioReport {
  period: { startDate: string; endDate: string; days: number };
  vehicles: VehicleKpi[];
  dataNotes: {
    /** Latest confirmed comeback site-wide; before the period start means comebacks are not being confirmed. */
    lastComebackCoded: string | null;
  };
  generatedAt: string;
}
