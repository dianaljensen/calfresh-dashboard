// Proves a native Excel line chart from the same writer the pages use.
// Exits non-zero if chartsheet's validator rejects the file.
const fs = require('fs');
const vm = require('vm');
const ExcelJS = require('exceljs');
const chartsheet = require('chartsheet');
const dl = require('../download.js');

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function assertValid(bytes, label) {
  const check = await chartsheet.validate(bytes);
  if (!check.valid) fail(label + ' failed validation:\n' + (check.errors || []).join('\n'));
  return check;
}

async function readBack(bytes) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes);
  return wb;
}

function cellText(cell) {
  const v = cell.value;
  if (v && typeof v === 'object' && v.text) return v.text;
  return v;
}

async function main() {
  const line = {
    title: 'Spike line',
    categoryHeader: 'Month',
    categories: ['2024-01', '2024-02', '2024-03'],
    series: [{ name: 'Persons', values: [10, null, 12], color: '#FB7906', format: 'count', axis: 'left' }],
    chartKind: 'line',
    sources: [{ name: 'CDSS Data Dashboard', url: 'https://www.cdss.ca.gov/inforesources/data-portal/research-and-data/calfresh-data-dashboard' }],
    elements: [{ element: 'All Participants — California', source: 'CDSS Data Dashboard', tab: 'Monthly', detail: 'CalFresh Persons' }],
    notes: ['Blank cells are months the chart leaves as a gap.'],
    selection: ['California']
  };
  const lineBytes = await dl.buildXlsx(line, { ExcelJS, chartsheet });
  await assertValid(lineBytes, 'line chart');
  const lineWb = await readBack(lineBytes);
  const data = lineWb.getWorksheet('Data');
  const sources = lineWb.getWorksheet('Sources');
  if (data.getCell('B2').value !== 10) fail('line B2 was ' + data.getCell('B2').value);
  if (data.getCell('B3').value != null) fail('line gap was not blank');
  if (data.getCell('B4').value !== 12) fail('line B4 was ' + data.getCell('B4').value);
  let credit = '';
  let source = '';
  sources.eachRow(row => {
    if (row.getCell(1).value === 'Credit') credit = String(cellText(row.getCell(2)) || '');
    if (row.getCell(1).value === 'Source') source = String(cellText(row.getCell(2)) || '');
  });
  if (!credit.includes('Diana Jensen')) fail('missing credit');
  if (source !== 'CDSS Data Dashboard') fail('source was ' + source);
  let header = '';
  let tab = '';
  sources.eachRow(row => {
    if (row.getCell(1).value === 'Data element') header = String(row.getCell(4).value || '');
    if (row.getCell(1).value === 'All Participants — California') tab = String(row.getCell(3).value || '');
  });
  if (header !== 'Column or calculation') fail('missing element table');
  if (tab !== 'Monthly') fail('tab was ' + tab);
  if (!lineWb.getWorksheet('Chart')) fail('missing Chart sheet');

  const stacked = {
    title: 'Spike stack',
    categoryHeader: 'Month',
    categories: ['Jan 2024'],
    series: [
      { name: 'Approved', values: [40], color: '#4BA5BA', format: 'percent', axis: 'left' },
      { name: 'Procedurally Denied', values: [60], color: '#FB7906', format: 'percent', axis: 'left' }
    ],
    chartKind: 'column',
    stacked: true,
    sources: [{ name: 'CF296', url: 'https://example.com/cf296', aclName: 'ACL 22-85', aclUrl: 'https://example.com/acl' }],
    columns: [],
    notes: ['100% mixes are stacked columns of the percents on screen.'],
    selection: ['Sacramento']
  };
  await assertValid(await dl.buildXlsx(stacked, { ExcelJS, chartsheet }), 'stacked mix');

  const bars = {
    title: 'Spike bars',
    categoryHeader: 'County',
    categories: ['Sacramento', 'Yolo'],
    series: [{ name: 'Change', values: [1.2, -0.4], color: '#4BA5BA', format: 'percent', axis: 'left' }],
    chartKind: 'column',
    sources: [{ name: 'CDSS CalFresh Data Dashboard, Monthly tab' }],
    columns: [],
    notes: ['The chart is the bars.'],
    selection: ['Counties']
  };
  await assertValid(await dl.buildXlsx(bars, { ExcelJS, chartsheet }), 'county bars');

  const callout = {
    title: 'Spike callout',
    noChart: true,
    categoryHeader: 'Item',
    categories: ['Applications disposed', 'Estimated dollars per month'],
    series: [{ name: 'California', values: [1000, 250], format: 'general', axis: 'left' }],
    sources: [{ name: 'CF296' }],
    columns: ['1% of applications disposed.'],
    notes: [],
    selection: ['California']
  };
  const callBytes = await dl.buildXlsx(callout, { ExcelJS, chartsheet });
  const callWb = await readBack(callBytes);
  if (callWb.getWorksheet('Data').getCell('B2').value !== 1000) fail('callout value');
  const callZip = await chartsheet.validate(callBytes);
  if (!callZip.valid) fail('callout package invalid:\n' + callZip.errors.join('\n'));

  const move = {
    title: 'Spike movement',
    categoryHeader: 'Month',
    categories: ['Jan 2024'],
    series: [
      { name: 'Approved', values: [10], color: '#4BA5BA', format: 'count', axis: 'left' },
      { name: 'Discontinuances', values: [-4], color: '#FB7906', format: 'count', axis: 'left' },
      { name: 'Net', values: [6], color: '#111111', format: 'net', axis: 'right' }
    ],
    chartKind: 'column',
    stacked: true,
    sources: [],
    columns: [],
    notes: ['Net is its own chart.'],
    selection: []
  };
  await assertValid(await dl.buildXlsx(move, { ExcelJS, chartsheet }), 'movement');

  const code = fs.readFileSync(require('path').join(__dirname, '../vendor/chartsheet.js'), 'utf8');
  const sandbox = { console, setTimeout, clearTimeout };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  if (!sandbox.chartsheet || typeof sandbox.chartsheet.addChart !== 'function' || typeof sandbox.chartsheet.validate !== 'function') {
    fail('browser bundle did not export chartsheet.addChart and validate');
  }
  const bundled = await sandbox.chartsheet.validate(lineBytes);
  if (!bundled.valid) fail('browser bundle rejected the line chart:\n' + bundled.errors.join('\n'));

  const excelCode = fs.readFileSync(require('path').join(__dirname, '../vendor/exceljs.min.js'), 'utf8');
  const excelSandbox = { console, setTimeout, clearTimeout, Buffer: sandbox.Buffer };
  excelSandbox.globalThis = excelSandbox;
  excelSandbox.window = excelSandbox;
  excelSandbox.self = excelSandbox;
  vm.createContext(excelSandbox);
  vm.runInContext(excelCode, excelSandbox);
  if (!excelSandbox.ExcelJS || typeof excelSandbox.ExcelJS.Workbook !== 'function') {
    fail('vendor/exceljs.min.js did not set ExcelJS.Workbook');
  }
  vm.runInContext(code, excelSandbox);
  const browserBytes = await dl.buildXlsx(line, {
    ExcelJS: excelSandbox.ExcelJS,
    chartsheet: excelSandbox.chartsheet
  });
  const browserCheck = await excelSandbox.chartsheet.validate(browserBytes);
  if (!browserCheck.valid) fail('browser engines rejected the line chart:\n' + browserCheck.errors.join('\n'));
  const browserWb = await readBack(browserBytes);
  if (browserWb.getWorksheet('Data').getCell('B2').value !== 10) fail('browser-engine value mismatch');

  console.log('spike ok');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
