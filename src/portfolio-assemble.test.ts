import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assemblePortfolio } from './portfolio-assemble';
import type { PortfolioRaw } from './queries/portfolio';
import type { WarrantiedVehicle } from './queries/vehicle-list';

const start = new Date('2025-12-04T00:00:00Z');
const end = new Date('2026-12-04T00:00:00Z');

function vehicle(assetnum: string, overrides: Partial<WarrantiedVehicle> = {}): WarrantiedVehicle {
  return {
    assetnum,
    vehicleNo: `GB${assetnum}`,
    description: 'MITSUBISHI FUSO',
    serialnum: '',
    pluspcustomer: 'C1',
    customerName: 'Customer One',
    agreement: 'AG1',
    salesType: 'PP',
    warrantyStart: new Date('2025-01-01T00:00:00Z'),
    warrantyEnd: new Date('2028-01-01T00:00:00Z'),
    vehicleModel: 'FEB21ER3SDEN C/C AMT',
    engineClass: 'E6',
    ...overrides,
  };
}

function raw(overrides: Partial<PortfolioRaw> = {}): PortfolioRaw {
  return {
    vehicles: [vehicle('V1'), vehicle('V2', { vehicleModel: 'FV70HJR4VDEA C/C', salesType: 'CM', engineClass: 'E5' })],
    downtime: [],
    counts: [],
    waits: [],
    workorders: [],
    woBilling: [],
    contractBilling: [],
    mileage: [],
    lastComebackCoded: new Date('2025-10-16T09:39:36Z'),
    ...overrides,
  };
}

test('every warrantied vehicle gets a row, classified by model and contract', () => {
  const report = assemblePortfolio(raw(), start, end);
  assert.equal(report.vehicles.length, 2);
  assert.equal(report.period.days, 365);
  const [v1, v2] = report.vehicles;
  assert.equal(v1.mainGroup, 'LDT 14ft');
  assert.equal(v1.contract, 'PP');
  assert.equal(v1.modelCode, 'FEB21ER3SDEN');
  assert.equal(v2.mainGroup, 'HDT FV');
  assert.equal(v2.euroClass, 'E5');
  assert.equal(v1.uptimePct, 100);
  assert.equal(v1.avgWaitHours, null);
  assert.deepEqual([v1.km, v1.kmPerYear, v1.kmPeriod, v1.costPerKm], [null, null, null, null]);
  assert.equal(v1.contractStart, '2025-01-01T00:00:00.000Z');
  assert.equal(report.dataNotes.lastComebackCoded, '2025-10-16T09:39:36.000Z');
});

test('downtime collapses same-day visits and becomes uptime', () => {
  const report = assemblePortfolio(raw({
    downtime: [
      // Mon 08:00 → Wed 08:00 (2 days, no weekend) — two WOs same visit
      { assetnum: 'V1', regDate: new Date('2026-03-02T08:00:00Z'), endDate: new Date('2026-03-04T08:00:00Z') },
      { assetnum: 'V1', regDate: new Date('2026-03-02T09:00:00Z'), endDate: new Date('2026-03-03T08:00:00Z') },
    ],
  }), start, end);
  const v1 = report.vehicles[0];
  assert.equal(v1.downtimeDays, 2);
  assert.equal(v1.uptimeDays, 363);
  assert.equal(v1.uptimePct, 99.45);
});

test('counts, waits, dedupe of services and visits', () => {
  const report = assemblePortfolio(raw({
    counts: [{ assetnum: 'V1', cbj: 2, breakdown: 1 }],
    waits: [{ assetnum: 'V1', avgHours: 1.26, tickets: 4 }],
    workorders: [
      { assetnum: 'V1', worktype: 'SERVICE', reportdate: null, actfinish: new Date('2026-01-10'), gb_mileagereading: '10060' },
      { assetnum: 'V1', worktype: 'SERVICE', reportdate: null, actfinish: new Date('2026-01-10'), gb_mileagereading: '10000' },
      { assetnum: 'V1', worktype: 'REPAIR', reportdate: null, actfinish: new Date('2026-02-10'), gb_mileagereading: '12000' },
      { assetnum: 'V1', worktype: 'REPAIR', reportdate: null, actfinish: new Date('2026-02-10'), gb_mileagereading: '12000' },
    ],
  }), start, end);
  const v1 = report.vehicles[0];
  assert.equal(v1.comebackJobs, 2);
  assert.equal(v1.breakdowns, 1);
  assert.equal(v1.avgWaitHours, 1.3);
  assert.equal(v1.waitTickets, 4);
  assert.equal(v1.services, 1);
  assert.equal(v1.visits, 2);
});

test('billing and cost per km match the vehicle report definitions', () => {
  const report = assemblePortfolio(raw({
    woBilling: [{ assetnum: 'V1', labor: 100.004, material: 200, misc: 50 }],
    contractBilling: [{ assetnum: 'V1', total: 1649.996 }],
    mileage: [
      { assetnum: 'V1', mileage: 10_000, reportdate: new Date('2026-01-01'), actfinish: new Date('2026-05-01') },
      { assetnum: 'V1', mileage: 99_999, reportdate: new Date('2026-02-01'), actfinish: new Date('2026-05-01') }, // typo: higher than a later reading
      { assetnum: 'V1', mileage: 20_000, reportdate: new Date('2026-04-11'), actfinish: new Date('2026-05-01') },
    ],
  }), start, end);
  const v1 = report.vehicles[0];
  assert.equal(v1.contractBilling, 1650);
  assert.equal(v1.chargeableBilling, 350);
  assert.equal(v1.totalCost, 2000);
  assert.equal(v1.km, 10_000);
  assert.equal(v1.kmPerYear, 36_500);
  assert.equal(v1.kmPeriod, 36_500);
  assert.equal(v1.costPerKm, 0.05);
});

test('same-visit readings do not expose a distance or a price', () => {
  const mileage = [1000, 1100].map((mileage, i) => ({ assetnum: 'V1', mileage, reportdate: null, actfinish: i ? end : start }));
  const [row] = assemblePortfolio(raw({ mileage }), start, end).vehicles;
  assert.deepEqual([row.km, row.kmPerYear, row.kmPeriod, row.costPerKm], [null, null, null, null]);
});
