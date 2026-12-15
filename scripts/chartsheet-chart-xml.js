// Chart part for chartsheet, restyled for the CalFresh dashboard.
// Copied over node_modules/chartsheet/src/chart-xml.js before the browser
// bundle is rebuilt (see README). Calibri, no line markers, a light grid,
// and no chart border — closer to the charts on the page than Excel's defaults.
'use strict'

const { NS, escapeXml } = require('./package')

const CAT_AX = '111111111'
const VAL_AX = '222222222'
const SER_AX = '333333333'

const TYPES = new Set([
  'bar', 'column', 'line', 'pie', 'doughnut', 'area', 'scatter', 'radar',
])

const INK = '1F2430'
const MUTED = '6A6A6A'
const GRID = 'F0F0F0'
const AXIS = 'E2E4E9'

function latin (size, color, bold) {
  const b = bold ? ' b="1"' : ''
  return `sz="${size}"${b}><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="Calibri"/>`
}

function titleParagraph (line, subtitle) {
  const size = subtitle ? 1100 : 1600
  const color = subtitle ? MUTED : INK
  const props = latin(size, color, !subtitle)
  return `<a:p><a:pPr><a:defRPr ${props}</a:defRPr></a:pPr>` +
    `<a:r><a:rPr lang="en-US" ${props}</a:rPr><a:t>${escapeXml(line)}</a:t></a:r></a:p>`
}

// A newline in the title is a second line under it (the on-screen caption).
const richText = (tag, text) => {
  if (text == null || text === '') return ''
  const lines = String(text).split('\n')
  const paras = lines.map((line, i) => titleParagraph(line, lines.length > 1 && i > 0)).join('')
  return `<c:${tag}><c:tx><c:rich><a:bodyPr/><a:lstStyle/>${paras}` +
    `</c:rich></c:tx><c:overlay val="0"/></c:${tag}>`
}

const AXIS_TX =
  '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr ' +
  latin(900, MUTED, false) + '</a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>'

function hexColor (colour) {
  return String(colour || '2C5985').replace('#', '').toUpperCase()
}

function seriesShape (series, spec) {
  const hex = hexColor(series.colour || series.color)
  if (spec.type === 'line') {
    const dash = series.dash ? '<a:prstDash val="dash"/>' : ''
    const fill = `<a:solidFill><a:srgbClr val="${hex}"/></a:solidFill>`
    const marker = series.marker
      ? `<c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr>${fill}<a:ln w="9525">${fill}</a:ln></c:spPr></c:marker>`
      : '<c:marker><c:symbol val="none"/></c:marker>'
    return `<c:spPr><a:ln w="19050">${fill}${dash}</a:ln></c:spPr>` + marker
  }
  return `<c:spPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr>`
}

const dataLabels = spec => !spec.dataLabels ? '' :
  '<c:dLbls>' +
  `<c:numFmt formatCode="${escapeXml(spec.numberFormat || 'General')}" sourceLinked="0"/>` +
  '<c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/>' +
  '<c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>'

function strCache (values) {
  const list = values || []
  const pts = list.map((v, i) => (v == null || v === '') ? ''
    : `<c:pt idx="${i}"><c:v>${escapeXml(String(v))}</c:v></c:pt>`).join('')
  return `<c:strCache><c:ptCount val="${list.length}"/>${pts}</c:strCache>`
}

function numCache (values, format) {
  const list = values || []
  const pts = list.map((v, i) => (typeof v === 'number' && Number.isFinite(v))
    ? `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>` : '').join('')
  return `<c:numCache><c:formatCode>${escapeXml(format || 'General')}</c:formatCode>` +
    `<c:ptCount val="${list.length}"/>${pts}</c:numCache>`
}

const seriesName = series => {
  if (series.legendName) return `<c:tx><c:v>${escapeXml(series.legendName)}</c:v></c:tx>`
  if (series.nameRef) {
    const cache = series.name ? strCache([series.name]) : ''
    return `<c:tx><c:strRef><c:f>${escapeXml(series.nameRef)}</c:f>${cache}</c:strRef></c:tx>`
  }
  return series.name ? `<c:tx><c:v>${escapeXml(series.name)}</c:v></c:tx>` : ''
}

function renderSeries (series, index, spec) {
  const head = `<c:ser><c:idx val="${index}"/><c:order val="${index}"/>` +
    seriesName(series) + seriesShape(series, spec)

  if (spec.type === 'scatter') {
    return head +
      `<c:xVal><c:numRef><c:f>${escapeXml(series.xRef || spec.categories)}</c:f></c:numRef></c:xVal>` +
      `<c:yVal><c:numRef><c:f>${escapeXml(series.ref)}</c:f></c:numRef></c:yVal>` +
      '<c:smooth val="0"/></c:ser>'
  }

  const categories = categoryXml(spec)
  const labels = series.pointLabel ? pointLabelXml(series) : dataLabels(spec)
  const tail = spec.type === 'line' ? '<c:smooth val="0"/>' : ''
  const cache = Array.isArray(series.values) ? numCache(series.values, spec.numberFormat) : ''
  return head + labels + categories +
    `<c:val><c:numRef><c:f>${escapeXml(series.ref)}</c:f>${cache}</c:numRef></c:val>` + tail + '</c:ser>'
}

// One custom label on the first point of a group line.
function pointLabelXml (series) {
  const label = series.pointLabel
  if (!label || label.text == null) return ''
  const run = 'sz="900"><a:solidFill><a:srgbClr val="1F2430"/></a:solidFill><a:latin typeface="Calibri"/>'
  return '<c:dLbls>' +
    `<c:dLbl><c:idx val="${label.index}"/>` +
    '<c:layout><c:manualLayout><c:xMode val="factor"/><c:yMode val="factor"/>' +
    '<c:x val="0.045"/><c:y val="-0.07"/></c:manualLayout></c:layout>' +
    '<c:tx><c:rich><a:bodyPr/><a:lstStyle/>' +
    `<a:p><a:pPr><a:defRPr ${run}</a:defRPr></a:pPr>` +
    `<a:r><a:rPr lang="en-US" ${run}</a:rPr><a:t>${escapeXml(label.text)}</a:t></a:r></a:p>` +
    '</c:rich></c:tx>' +
    '<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr>' +
    '<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/>' +
    '<c:showSerName val="0"/><c:showPercent val="0"/>' +
    '<c:dLblPos val="t"/></c:dLbl>' +
    '<c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/>' +
    '<c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/>' +
    '</c:dLbls>'
}

function categoryXml (spec) {
  if (!spec.categories) return ''
  const cache = Array.isArray(spec.categoryLabels) ? strCache(spec.categoryLabels) : ''
  return `<c:cat><c:strRef><c:f>${escapeXml(spec.categories)}</c:f>${cache}</c:strRef></c:cat>`
}

const categoryAxis = spec => {
  // nextTo sits on the axis. When the axis is the zero line, that covers
  // negative values. low parks the labels under the plot instead.
  const lblPos = spec.tickLblPos === 'low' ? 'low' : 'nextTo'
  return `<c:catAx><c:axId val="${CAT_AX}"/><c:scaling><c:orientation val="minMax"/></c:scaling>` +
  `<c:delete val="0"/><c:axPos val="b"/>${richText('title', spec.xTitle)}` +
  `<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="${lblPos}"/>` +
  `<c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="${AXIS}"/></a:solidFill></a:ln></c:spPr>` +
  AXIS_TX +
  `<c:crossAx val="${VAL_AX}"/><c:crosses val="min"/><c:auto val="1"/>` +
  '<c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>'
}

const valueAxis = (spec, axId = VAL_AX, crossAx = CAT_AX) => {
  const min = spec.yMin === 0 ? '<c:min val="0"/>' : ''
  const max = spec.yMax != null ? `<c:max val="${spec.yMax}"/>` : ''
  const between = spec.type === 'line' ? 'midCat' : 'between'
  const grid = spec.gridlines === false ? '' :
    '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="' + GRID +
    '"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>'
  return `<c:valAx><c:axId val="${axId}"/><c:scaling><c:orientation val="minMax"/>${min}${max}</c:scaling>` +
    `<c:delete val="0"/><c:axPos val="l"/>` + grid +
    richText('title', spec.yTitle) +
    `<c:numFmt formatCode="${escapeXml(spec.numberFormat || 'General')}" sourceLinked="0"/>` +
    '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
    `<c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="${AXIS}"/></a:solidFill></a:ln></c:spPr>` +
    AXIS_TX +
    `<c:crossAx val="${crossAx}"/><c:crosses val="autoZero"/><c:crossBetween val="${between}"/></c:valAx>`
}

const scatterAxes = spec =>
  `<c:valAx><c:axId val="${CAT_AX}"/><c:scaling><c:orientation val="minMax"/></c:scaling>` +
  `<c:delete val="0"/><c:axPos val="b"/>${richText('title', spec.xTitle)}` +
  '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
  AXIS_TX +
  `<c:crossAx val="${VAL_AX}"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:valAx>` +
  valueAxis(spec)

function plotArea (spec) {
  const series = spec.series.map((s, i) => renderSeries(s, i, spec)).join('')
  const axisIds = `<c:axId val="${CAT_AX}"/><c:axId val="${VAL_AX}"/>`

  switch (spec.type) {
    case 'pie':
      return `<c:pieChart><c:varyColors val="0"/>${series}${dataLabels(spec)}` +
        '<c:firstSliceAng val="0"/></c:pieChart>'

    case 'doughnut':
      return `<c:doughnutChart><c:varyColors val="0"/>${series}${dataLabels(spec)}` +
        '<c:firstSliceAng val="0"/><c:holeSize val="50"/></c:doughnutChart>'

    case 'line':
      return `<c:lineChart><c:grouping val="${spec.stacked ? 'stacked' : 'standard'}"/>` +
        `<c:varyColors val="0"/>${series}${axisIds}</c:lineChart>` +
        categoryAxis(spec) + valueAxis(spec)

    case 'area':
      return `<c:areaChart><c:grouping val="${spec.stacked ? 'stacked' : 'standard'}"/>` +
        `<c:varyColors val="0"/>${series}${axisIds}</c:areaChart>` +
        categoryAxis(spec) + valueAxis(spec)

    case 'scatter':
      return '<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>' +
        `${series}${axisIds}</c:scatterChart>` + scatterAxes(spec)

    case 'radar':
      return '<c:radarChart><c:radarStyle val="marker"/><c:varyColors val="0"/>' +
        `${series}${axisIds}</c:radarChart>` + categoryAxis(spec) + valueAxis(spec)

    default: {
      const horizontal = spec.type === 'bar' && spec.horizontal !== false && spec.horizontal
      const lines = []
      const bars = []
      spec.series.forEach((s, i) => (s.asLine ? lines : bars).push({ s, i }))
      const barSeries = bars.map(({ s, i }) => renderSeries(s, i, spec)).join('')
      const lineSeries = lines.map(({ s, i }) => renderSeries(s, i, { ...spec, type: 'line' })).join('')
      const overlap = spec.stacked || spec.overlap
        ? `<c:overlap val="${spec.overlap || 100}"/>` : ''
      const barChart = bars.length
        ? `<c:barChart><c:barDir val="${horizontal ? 'bar' : 'col'}"/>` +
          `<c:grouping val="${spec.stacked ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>` +
          `${barSeries}<c:gapWidth val="${spec.gapWidth == null ? 70 : spec.gapWidth}"/>` +
          overlap + axisIds + '</c:barChart>'
        : ''
      const lineChart = lines.length
        ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${lineSeries}${axisIds}</c:lineChart>`
        : ''
      return barChart + lineChart + categoryAxis(spec) + valueAxis(spec)
    }
  }
}

function validateSpec (spec) {
  if (!spec || typeof spec !== 'object') throw new Error('a chart spec object is required')
  const type = spec.type || 'bar'
  if (!TYPES.has(type)) {
    throw new Error(`unknown chart type "${type}" (expected one of: ${[...TYPES].join(', ')})`)
  }
  if (!Array.isArray(spec.series) || spec.series.length === 0) {
    throw new Error('chart spec needs at least one entry in series')
  }
  spec.series.forEach((s, i) => {
    if (!s || typeof s.ref !== 'string' || !s.ref) {
      throw new Error(`series[${i}] needs a ref, e.g. "'Sheet1'!$B$2:$B$10"`)
    }
  })
  if (type === 'scatter' && !spec.categories && !spec.series.every(s => s.xRef)) {
    throw new Error('a scatter chart needs categories or an xRef on every series')
  }
  return { ...spec, type: type === 'column' ? 'bar' : type }
}

function legendXml (spec) {
  if (spec.legend === false) return ''
  const pos = typeof spec.legend === 'string' ? spec.legend : 'b'
  const hidden = (spec.series || []).map((series, i) => series.legendSkip
    ? `<c:legendEntry><c:idx val="${i}"/><c:delete val="1"/></c:legendEntry>`
    : '').join('')
  // A text style on the legend makes Excel drop hidden entries. The default
  // legend font is already Calibri.
  return `<c:legend><c:legendPos val="${pos}"/>${hidden}<c:overlay val="0"/></c:legend>`
}

function chartXml (rawSpec) {
  const spec = validateSpec(rawSpec)
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    `<c:chartSpace xmlns:c="${NS.chart}" xmlns:a="${NS.main}" xmlns:r="${NS.rel}">` +
    '<c:date1904 val="0"/><c:lang val="en-US"/><c:roundedCorners val="0"/>' +
    `<c:chart>${richText('title', spec.title)}` +
    `<c:autoTitleDeleted val="${spec.title ? 0 : 1}"/>` +
    `<c:plotArea><c:layout/>${plotArea(spec)}` +
    '<c:spPr><a:ln><a:noFill/></a:ln></c:spPr></c:plotArea>' +
    legendXml(spec) +
    '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' +
    '<c:spPr><a:ln><a:noFill/></a:ln></c:spPr></c:chartSpace>'
}

module.exports = { chartXml, validateSpec, TYPES, CAT_AX, VAL_AX, SER_AX }
