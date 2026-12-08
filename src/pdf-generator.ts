import fs from 'fs';
import path from 'path';
import Handlebars from 'handlebars';
import puppeteer from 'puppeteer';
import { VehicleReport, FleetReport } from './aggregator';
import { config } from './config';
import { buildVehicleView } from './pdf/vehicle-view';
import { buildFleetView } from './pdf/fleet-view';

const TEMPLATE_DIR = path.resolve(process.cwd(), 'src/templates');
const FONT_FILES = [
  { family: 'Inter Variable', file: '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2' },
  { family: 'Fraunces Variable', file: '@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2' },
] as const;
const BRASS = '#b08d57';

interface ReportAssets {
  css: string;
  fontCss: string;
  logo: string;
}

let assets: ReportAssets | null = null;

/**
 * Fonts are inlined so PDFs render identically with no network access.
 * A missing font file (e.g. dependencies not installed on the server) must
 * not fail the report: the stylesheet falls back to system fonts.
 */
function fontFaceCss(): string {
  return FONT_FILES.flatMap(({ family, file }) => {
    const fontPath = path.resolve(process.cwd(), 'node_modules', file);
    try {
      const data = fs.readFileSync(fontPath).toString('base64');
      return [`@font-face{font-family:'${family}';font-style:normal;font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${data}) format('woff2');}`];
    } catch (error) {
      console.warn(`PDF font ${family} not found at ${fontPath}; using system font. Run npm install.`, error);
      return [];
    }
  }).join('\n');
}

/** Bell mark only (the wordmark is set in type beside it), in the report's brass. */
function logoSvg(): string {
  return fs.readFileSync(path.resolve(process.cwd(), 'public/goldbell-logo.svg'), 'utf-8')
    .replace(/<text[\s\S]*?<\/text>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/viewBox="0 0 120 140"/, 'viewBox="0 0 120 110"')
    .replace(/ width="120" height="140"/, '')
    .replace(/#C8A951/gi, BRASS);
}

function loadAssets(): ReportAssets {
  if (!assets || process.env.NODE_ENV !== 'production') {
    assets = { css: fs.readFileSync(path.join(TEMPLATE_DIR, 'report.css'), 'utf-8'), fontCss: fontFaceCss(), logo: logoSvg() };
  }
  return assets;
}

function compile(name: string): Handlebars.TemplateDelegate {
  return Handlebars.compile(fs.readFileSync(path.join(TEMPLATE_DIR, name), 'utf-8'), { strict: false });
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function footerTemplate(label: string): string {
  return `<div style="width:100%;padding:0 14mm;display:flex;justify-content:space-between;font-family:Arial,sans-serif;font-size:6.5pt;color:#968d80;">
    <span>${escapeHtml(label)}</span>
    <span>Confidential · Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
  </div>`;
}

async function htmlToPdf(html: string, outputPath: string, footerLabel: string): Promise<string> {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: footerTemplate(footerLabel),
      margin: { top: '12mm', right: '14mm', bottom: '14mm', left: '14mm' },
    });
    return outputPath;
  } finally {
    await browser.close();
  }
}

/** Render the vehicle report card to HTML (exposed for previews and tests). */
export function renderVehicleReportHtml(report: VehicleReport): string {
  return compile('vehicle-report.hbs')({ ...buildVehicleView(report), ...loadAssets() });
}

/** Render the fleet report card to HTML (exposed for previews and tests). */
export function renderFleetReportHtml(report: FleetReport): string {
  return compile('fleet-report.hbs')({ ...buildFleetView(report), ...loadAssets() });
}

/**
 * Generate PDF for a single vehicle report.
 */
export async function generateVehicleReportPdf(report: VehicleReport): Promise<string> {
  const html = renderVehicleReportHtml(report);

  // Ensure output directory exists
  fs.mkdirSync(config.outputDir, { recursive: true });

  const filename = `vehicle-report-${report.vehicle.assetnum}-${formatFilenameDate(report.period.endDate)}.pdf`;
  const outputPath = path.join(config.outputDir, filename);

  await htmlToPdf(html, outputPath, `${report.vehicle.vehicleNo || report.vehicle.assetnum} · Vehicle report card`);
  console.log(`  PDF generated: ${outputPath}`);
  return outputPath;
}

/**
 * Generate PDF for a fleet report.
 */
export async function generateFleetReportPdf(report: FleetReport): Promise<string> {
  const html = renderFleetReportHtml(report);

  fs.mkdirSync(config.outputDir, { recursive: true });

  const filename = `fleet-report-${report.customer}-${formatFilenameDate(report.period.endDate)}.pdf`;
  const outputPath = path.join(config.outputDir, filename);

  await htmlToPdf(html, outputPath, `${report.customerName || report.customer} · Fleet report card`);
  console.log(`  PDF generated: ${outputPath}`);
  return outputPath;
}

function formatFilenameDate(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
}
