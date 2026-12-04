import { NextRequest, NextResponse } from 'next/server';
import { getPortfolioReport } from '../../../src/portfolio-builder';
import { parsePeriodParams } from '../../../src/period-params';

export async function GET(request: NextRequest) {
  const period = parsePeriodParams(request.nextUrl.searchParams);
  if (!period.ok) return NextResponse.json({ error: period.error }, { status: 400 });

  try {
    const fresh = request.nextUrl.searchParams.get('fresh') === '1';
    const report = await getPortfolioReport(period.startDate, period.endDate, { fresh });
    return NextResponse.json(report);
  } catch (error) {
    console.error('Failed to build portfolio report:', error);
    return NextResponse.json({ error: 'Failed to build the portfolio report' }, { status: 500 });
  }
}
