// County one-pager. Uses the same participation, outcome, and churn numbers as the other views.
(function () {
  const BLOCKS = [
    { id: 'participation', label: 'Participation', title: 'Total CalFresh Participants' },
    { id: 'pct', label: 'Annual % change', title: 'Annual % Change in CalFresh Participants' },
    { id: 'outcomes', label: 'Application outcomes', title: 'Application outcomes' },
    { id: 'procedural', label: 'Procedural-denial impact', title: 'What is the impact of procedural denials?' },
    { id: 'timeliness', label: 'Timeliness', title: 'Timeliness' },
    { id: 'churn', label: 'Churn and lost benefits', title: 'Recertification and SAR 7 outcomes' }
  ];
  const COUNTY_REGIONS = {
    Alameda: 'Bay Area', 'Contra Costa': 'Bay Area', Marin: 'Bay Area', Napa: 'Bay Area',
    'San Francisco': 'Bay Area', 'San Mateo': 'Bay Area', 'Santa Clara': 'Bay Area', Solano: 'Bay Area', Sonoma: 'Bay Area',
    Monterey: 'Central Coast', 'San Benito': 'Central Coast', 'San Luis Obispo': 'Central Coast',
    'Santa Barbara': 'Central Coast', 'Santa Cruz': 'Central Coast', Ventura: 'Central Coast',
    Alpine: 'Central Sierra', Amador: 'Central Sierra', Calaveras: 'Central Sierra', Inyo: 'Central Sierra',
    Mariposa: 'Central Sierra', Mono: 'Central Sierra', Tuolumne: 'Central Sierra',
    Riverside: 'Inland Empire', 'San Bernardino': 'Inland Empire',
    'Los Angeles': 'Los Angeles',
    Butte: 'Northern', Colusa: 'Northern', 'Del Norte': 'Northern', Glenn: 'Northern', Humboldt: 'Northern',
    Lake: 'Northern', Lassen: 'Northern', Mendocino: 'Northern', Modoc: 'Northern', Nevada: 'Northern',
    Plumas: 'Northern', Shasta: 'Northern', Siskiyou: 'Northern', Sierra: 'Northern', Tehama: 'Northern', Trinity: 'Northern',
    Imperial: 'Other Southern CA', Orange: 'Other Southern CA', 'San Diego': 'Other Southern CA',
    'El Dorado': 'Sacramento Area', Placer: 'Sacramento Area', Sacramento: 'Sacramento Area',
    Sutter: 'Sacramento Area', Yolo: 'Sacramento Area', Yuba: 'Sacramento Area',
    Fresno: 'San Joaquin Valley', Kern: 'San Joaquin Valley', Kings: 'San Joaquin Valley', Madera: 'San Joaquin Valley',
    Merced: 'San Joaquin Valley', 'San Joaquin': 'San Joaquin Valley', Stanislaus: 'San Joaquin Valley', Tulare: 'San Joaquin Valley'
  };
  const EXTRA_COLORS = ['#2C5985', '#5B4B8A', '#2E6F62', '#8B5E3C', '#6B3D5A', '#C17B5C'];
  const LAYER_OPTS = [
    { id: 'age', label: 'Age groups' },
    { id: 'child_only', label: 'Child-only households' },
    { id: 'dual_medi_cal', label: 'Also enrolled in Medi-Cal' },
    { id: 'students', label: 'College students' },
    { id: 'cfap', label: 'CFAP (California only)' },
    { id: 'snb_tnb', label: 'SNB / TNB' }
  ];

  const state = {
    county: 'Statewide',
    start: 0,
    end: 0,
    churnMonth: null,
    order: BLOCKS.map(b => b.id),
    on: { participation: true, pct: true, outcomes: true, procedural: true, timeliness: false, churn: true },
    layers: { age: false, child_only: false, dual_medi_cal: false, students: false, cfap: false, snb_tnb: false },
    extraCounties: [],
    regionOnParticipation: false,
    regionOnPct: false,
    caseload: false,
    outcomesStudents: false,
    outcomesSsi: false,
    outcomesLineup: false,
    churnSplit: true
  };
  const charts = {};
  let dragId = null;

  function placeName(county) {
    return (county || state.county) === 'Statewide' ? 'California' : (county || state.county);
  }
  function monthAt(index) { return DATA.months[index]; }
  function rangeMonths() {
    const start = monthAt(state.start);
    const end = monthAt(state.end);
    return DATA.months.filter(m => m >= start && m <= end);
  }
  function shareOf(part, total) {
    if (part == null || total == null || total <= 0) return null;
    return 100 * part / total;
  }
  function personsAt(county, month) {
    const s = DATA.series[county];
    if (!s || s.persons[month] == null) return null;
    return s.persons[month];
  }
  function yoyAt(county, month) {
    const s = DATA.series[county];
    if (!s || s.yoy_pct[month] == null) return null;
    return s.yoy_pct[month];
  }
  function priorYearMonth(month) {
    const parts = String(month).split('-');
    return (Number(parts[0]) - 1) + '-' + parts[1];
  }
  function regionMembers(county) {
    const region = COUNTY_REGIONS[county];
    if (!region) return [];
    return (DATA.all_counties || []).filter(c => COUNTY_REGIONS[c] === region);
  }
  function regionPersons(county, month) {
    const members = regionMembers(county);
    if (!members.length) return null;
    let sum = 0;
    for (let i = 0; i < members.length; i++) {
      const v = personsAt(members[i], month);
      if (v == null) return null;
      sum += v;
    }
    return sum;
  }
  function regionYoy(county, month) {
    const members = regionMembers(county);
    const prior = priorYearMonth(month);
    let cur = 0, prev = 0;
    for (let i = 0; i < members.length; i++) {
      const a = personsAt(members[i], month);
      const b = personsAt(members[i], prior);
      if (a == null || b == null) return null;
      cur += a;
      prev += b;
    }
    if (!prev) return null;
    return (cur / prev - 1) * 100;
  }
  function heldSeries(lookup, months) {
    let last = null;
    const first = months[0];
    (DATA.months || []).forEach(m => {
      if (first && m < first) {
        const prior = lookup(m);
        if (prior != null) last = prior;
      }
    });
    return months.map(m => {
      const v = lookup(m);
      if (v != null) last = v;
      return last;
    });
  }
  function daysAt(county, month) {
    if (county === 'Statewide') {
      const statewideQ = DATA.days_series && DATA.days_series.Statewide
        ? DATA.days_series.Statewide.quarterlyDays[month]
        : null;
      return allAppsDaysForMembers(DATA.all_counties, month, DATA.days_series, statewideQ);
    }
    return allAppsDaysForCounty(county, month, DATA.days_series);
  }
  function labelInk(color) {
    return (color === '#C0C0C0' || color === '#C4D6E4' || color === '#F4A261') ? '#1f2430' : '#fff';
  }
  function overlayAt(key, county, month) {
    const layer = DATA.demographic_layers && DATA.demographic_layers.overlays[key];
    if (!layer || !layer.series[county]) return null;
    return layer.series[county][month];
  }
  function ageAt(county, month, field) {
    const series = DATA.demographic_layers && DATA.demographic_layers.age_bands.series[county];
    return series && series[month] ? series[month][field] : null;
  }

  function participationSentence() {
    const end = monthAt(state.end);
    const persons = personsAt(state.county, end);
    const yoy = yoyAt(state.county, end);
    const place = placeName();
    const when = formatMonthPlain(end);
    if (persons == null) return place + ' does not have a participation count for ' + when + '.';
    let text = 'In ' + when + ', ' + place + ' had ' + formatCountPlain(persons) + ' people on CalFresh';
    if (yoy == null) return text + '.';
    if (Math.abs(yoy) < 0.05) return text + ', about the same as a year earlier.';
    const dir = yoy > 0 ? 'more' : 'fewer';
    return text + ', ' + Math.abs(yoy).toFixed(1) + '% ' + dir + ' than a year earlier.';
  }
  function outcomesSentence() {
    const end = monthAt(state.end);
    const counts = allApplicationCounts(DATA.outcome_series[state.county], end);
    const shares = outcomeShares(counts, OUTCOME_STACK);
    const when = formatMonthPlain(end);
    const place = placeName();
    if (!shares || shares.procedural == null) {
      return 'A procedural-denial share is not available for ' + place + ' in ' + when + '.';
    }
    const approx = counts.estimated && counts.estimated.procedural ? '~' : '';
    return 'In ' + when + ', ' + approx + shares.procedural.toFixed(0) +
      '% of applications disposed in ' + place + ' were procedurally denied.';
  }
  function proceduralSentence() {
    const end = monthAt(state.end);
    const counts = allApplicationCounts(DATA.outcome_series[state.county], end);
    return proceduralImpactSentence(
      placeName(), end, 'all', counts && counts.disposed,
      counts && counts.estimated && Object.keys(counts.estimated).some(k => counts.estimated[k])
    );
  }
  function churnSentence() {
    const series = DATA.churn_series[state.county];
    const when = formatMonthPlain(state.churnMonth);
    if (state.churnSplit) {
      const recert = placeDueRow(series, 'recert', state.churnMonth);
      const sar7 = placeDueRow(series, 'sar7', state.churnMonth);
      const recertShare = recert ? shareOf(recert.noLoss, recert.scheduled) : null;
      const sarShare = sar7 ? shareOf(sar7.noLoss, sar7.scheduled) : null;
      if (recertShare == null && sarShare == null) {
        return 'Recertification and SAR 7 outcomes are not available for ' + placeName() + ' in ' + when + '.';
      }
      const bits = [];
      if (recertShare != null) bits.push(recertShare.toFixed(0) + '% of households scheduled for recertification kept benefits with no loss');
      if (sarShare != null) bits.push(sarShare.toFixed(0) + '% of households scheduled for a SAR 7 kept benefits with no loss');
      return 'In ' + when + ' in ' + placeName() + ', ' + bits.join(', and ') + '.';
    }
    const row = combinedDueRow(series, state.churnMonth);
    const share = row ? shareOf(row.noLoss, row.scheduled) : null;
    if (share == null) {
      return 'Recertification and SAR 7 outcomes are not available for ' + placeName() + ' in ' + when + '.';
    }
    const approx = row.estimated ? '~' : '';
    return 'Of households scheduled for a recertification or SAR 7 in ' + when + ', ' +
      approx + share.toFixed(0) + '% kept benefits with no loss.';
  }
  function lostSentence() {
    const series = DATA.churn_series[state.county];
    const recert = lostBenefitsForRow(placeDueRow(series, 'recert', state.churnMonth), state.churnMonth);
    const sar7 = lostBenefitsForRow(placeDueRow(series, 'sar7', state.churnMonth), state.churnMonth);
    const parts = [recert.total, sar7.total].filter(v => v != null);
    const when = formatMonthPlain(state.churnMonth);
    if (!parts.length) return 'An estimated lost-benefits total is not available for ' + when + '.';
    const total = parts.reduce((a, b) => a + b, 0);
    return 'Estimated lost benefits for households scheduled for recertification or a SAR 7 in ' + when +
      ': ' + formatMoneyPlain(total) +
      '. This includes benefits lost for households that completed a report late and had prorated benefits, and for households that successfully reapplied within the following four months.';
  }

  function suggest(el, text) {
    if (!el) return;
    el.dataset.suggested = text;
    if (el.dataset.custom === '1') {
      const reset = document.getElementById(el.id + 'Reset');
      if (reset) reset.hidden = false;
      return;
    }
    el.textContent = text;
    const reset = document.getElementById(el.id + 'Reset');
    if (reset) reset.hidden = true;
  }
  function bindEditable(el) {
    el.addEventListener('input', () => {
      const suggested = el.dataset.suggested || '';
      const custom = el.textContent.trim() !== suggested.trim();
      el.dataset.custom = custom ? '1' : '';
      const reset = document.getElementById(el.id + 'Reset');
      if (reset) reset.hidden = !custom;
      const isTitle = el.classList.contains('brief-block-title') || el.classList.contains('brief-plot-title');
      const root = el.closest('.brief-block') || el.parentElement;
      const btn = isTitle && root && (el.parentElement.querySelector('.chart-download') || root.querySelector('.chart-download'));
      if (btn && btn._spec) btn._spec.title = el.textContent.trim();
    });
    const reset = document.getElementById(el.id + 'Reset');
    if (reset) {
      reset.addEventListener('click', () => {
        el.dataset.custom = '';
        el.textContent = el.dataset.suggested || '';
        reset.hidden = true;
      });
    }
  }

  function hoverExternal(hover) {
    return function (context) {
      const tip = context.tooltip;
      if (!tip || tip.opacity === 0) {
        hover.classList.remove('is-active');
        return;
      }
      const title = (tip.title || []).join(' ');
      const lines = (tip.body || []).map(b => b.lines.join(' '));
      hover.innerHTML = '<div class="chart-hover-title">' + title + '</div>' +
        lines.map(line => '<div>' + line + '</div>').join('');
      hover.classList.add('is-active');
      const rect = context.chart.canvas.getBoundingClientRect();
      hover.style.left = Math.max(8, rect.left + tip.caretX - 20) + 'px';
      hover.style.top = Math.max(8, rect.top - hover.offsetHeight - 8) + 'px';
    };
  }

  function formatLastPoint(v, kind) {
    if (v == null || typeof v !== 'number' || isNaN(v)) return '';
    if (kind === 'count') return formatCountPlain(v);
    if (kind === 'pct') return v.toFixed(1) + '%';
    if (kind === 'days') return (Math.round(v * 10) / 10).toString();
    return String(v);
  }

  const lastPointPlugin = {
    id: 'briefLastPoint',
    afterDatasetsDraw(chart) {
      const cfg = chart.options.plugins && chart.options.plugins.briefLastPoint;
      if (!cfg) return;
      const { ctx, chartArea, scales } = chart;
      if (!chartArea) return;
      chart.data.datasets.forEach((ds, i) => {
        if (!chart.isDatasetVisible(i)) return;
        const data = ds.data || [];
        let last = -1;
        for (let n = data.length - 1; n >= 0; n--) {
          if (data[n] != null) { last = n; break; }
        }
        if (last < 0) return;
        const x = scales.x.getPixelForValue(last);
        const y = scales[ds.yAxisID || 'y'].getPixelForValue(data[last]);
        const text = formatLastPoint(data[last], cfg.format);
        ctx.save();
        ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
        ctx.fillStyle = ds.borderColor || '#1f2430';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, Math.min(x + 6, chartArea.right - 2), y);
        ctx.restore();
      });
    }
  };
  const stackLabelPlugin = {
    id: 'briefStackLabels',
    afterDatasetsDraw(chart) {
      const cfg = chart.options.plugins && chart.options.plugins.briefStackLabels;
      if (!cfg) return;
      const { ctx, chartArea, scales } = chart;
      if (!chartArea) return;
      const n = chart.data.labels.length;
      let idx = -1;
      for (let i = n - 1; i >= 0; i--) {
        if (chart.data.datasets.some(d => d.data[i] != null)) { idx = i; break; }
      }
      if (idx < 0) return;
      let posUp = 0;
      let posDown = 0;
      const outsideLabels = [];
      chart.data.datasets.forEach((ds, di) => {
        if (!chart.isDatasetVisible(di)) return;
        const v = ds.data[idx];
        if (v == null || v === 0) return;
        const from = v < 0 ? posDown : posUp;
        const to = from + v;
        if (v < 0) posDown = to;
        else posUp = to;
        const y0 = scales.y.getPixelForValue(from);
        const y1 = scales.y.getPixelForValue(to);
        const mid = (y0 + y1) / 2;
        const x = scales.x.getPixelForValue(idx);
        const bar = chart.getDatasetMeta(di).data[idx];
        const barWidth = bar && bar.width ? bar.width : 40;
        const name = ds.label || '';
        const shown = cfg.percent === false ? formatCountPlain(Math.abs(v)) : (Math.round(v) + '%');
        const outside = barWidth < 72 || Math.abs(y1 - y0) < 16;
        if (outside) {
          outsideLabels.push({
            text: name + ' ' + shown,
            x: x + barWidth / 2 + 6,
            y: mid
          });
          return;
        }
        ctx.save();
        ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
        ctx.fillStyle = labelInk(ds.backgroundColor);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, x, mid - 7);
        ctx.fillText(shown, x, mid + 7);
        ctx.restore();
      });
      outsideLabels.sort((a, b) => a.y - b.y);
      let prevY = -Infinity;
      outsideLabels.forEach(label => {
        if (label.y < prevY + 13) label.y = prevY + 13;
        prevY = label.y;
      });
      ctx.save();
      ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
      ctx.fillStyle = '#1f2430';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      outsideLabels.forEach(label => {
        ctx.fillText(label.text, Math.min(label.x, chart.width - 4), label.y);
      });
      ctx.restore();
    }
  };
  Chart.register(lastPointPlugin, stackLabelPlugin);

  function baseOptions(hover, y, extra) {
    extra = extra || {};
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { right: extra.rightPad == null ? 52 : extra.rightPad, top: 8 } },
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false, external: hoverExternal(hover) },
        briefLastPoint: extra.lastPoint || false,
        briefStackLabels: extra.stackLabels || false
      },
      scales: {
        x: { stacked: !!extra.stacked, grid: { display: false }, ticks: { maxRotation: extra.rotate || 0, autoSkip: true, maxTicksLimit: extra.maxTicks || 8 } },
        y: y
      }
    };
  }

  function destroyChart(id) {
    if (charts[id]) {
      charts[id].destroy();
      charts[id] = null;
    }
  }
  function destroyPrefix(prefix) {
    Object.keys(charts).forEach(id => {
      if (id.indexOf(prefix) === 0) destroyChart(id);
    });
  }

  function lineDataset(label, data, color, dashed) {
    return {
      label: label,
      data: data,
      borderColor: color,
      backgroundColor: color,
      borderDash: dashed ? [5, 3] : undefined,
      borderWidth: 2,
      pointRadius: 0,
      tension: 0.15,
      spanGaps: false,
      fill: false
    };
  }

  function paintLegend(host, items) {
    if (!host) return;
    if (!items || items.length < 2) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    host.hidden = false;
    host.innerHTML = items.map(item => {
      const cls = item.swatch ? 'swatch' : (item.dashed ? 'dashed' : '');
      return '<span style="color:' + item.color + '"><i class="' + cls + '"></i>' + item.label + '</span>';
    }).join('');
  }

  function makePlot(parent, id, short, lineup, titleText) {
    const plot = document.createElement('div');
    plot.className = 'chart-plot';
    let title = null;
    if (titleText) {
      title = document.createElement('h4');
      title.className = 'brief-plot-title';
      title.contentEditable = 'true';
      title.spellcheck = true;
      title.textContent = titleText;
      plot.appendChild(title);
      bindEditable(title);
    }
    const hover = document.createElement('div');
    hover.className = 'chart-hover';
    const hold = document.createElement('div');
    hold.className = 'chart-holder' + (short ? ' is-short' : '') + (lineup ? ' is-lineup' : '');
    const canvas = document.createElement('canvas');
    canvas.id = id;
    hold.appendChild(canvas);
    const legend = document.createElement('div');
    legend.className = 'brief-legend';
    legend.hidden = true;
    plot.appendChild(hover);
    plot.appendChild(hold);
    plot.appendChild(legend);
    parent.appendChild(plot);
    return { plot: plot, hover: hover, canvas: canvas, legend: legend, title: title };
  }

  function publishLine(anchor, chart, meta) {
    CalFreshDownload.publish(anchor, chart, meta);
  }

  function participationDatasets(months) {
    const datasets = [lineDataset(placeName(), months.map(m => personsAt(state.county, m)), '#FB7906', false)];
    const legend = [{ label: placeName(), color: '#FB7906' }];
    state.extraCounties.forEach((county, i) => {
      if (county === state.county) return;
      const color = EXTRA_COLORS[i % EXTRA_COLORS.length];
      datasets.push(lineDataset(placeName(county), months.map(m => personsAt(county, m)), color, false));
      legend.push({ label: placeName(county), color: color });
    });
    if (state.regionOnParticipation && state.county !== 'Statewide') {
      const region = COUNTY_REGIONS[state.county];
      datasets.push(lineDataset(region + ' region', months.map(m => regionPersons(state.county, m)), '#555', true));
      legend.push({ label: region + ' region', color: '#555', dashed: true });
    }
    if (state.layers.age) {
      [['children', 'Children (under 18)', '#c9a227'], ['a1859', 'Age 18–59', '#5b3a8e'], ['elderly', '60+', '#1f2430']].forEach(band => {
        datasets.push(lineDataset(band[1], heldSeries(m => ageAt(state.county, m, band[0]), months), band[2], false));
        legend.push({ label: band[1], color: band[2] });
      });
    }
    LAYER_OPTS.forEach(opt => {
      if (opt.id === 'age' || opt.id === 'cfap' || opt.id === 'snb_tnb' || !state.layers[opt.id]) return;
      const layer = DATA.demographic_layers.overlays[opt.id];
      if (!layer) return;
      const data = layer.cadence === 'quarterly'
        ? heldSeries(m => overlayAt(opt.id, state.county, m), months)
        : months.map(m => overlayAt(opt.id, state.county, m));
      const ds = lineDataset(layer.label, data, layer.color, false);
      if (layer.cadence === 'quarterly') ds.stepped = 'before';
      datasets.push(ds);
      legend.push({ label: layer.label, color: layer.color });
    });
    if (state.layers.cfap && state.county === 'Statewide') {
      datasets.push(lineDataset('CFAP', months.map(m => overlayAt('cfap_persons', 'Statewide', m)), '#2C5985', false));
      legend.push({ label: 'CFAP', color: '#2C5985' });
    }
    if (state.layers.snb_tnb) {
      datasets.push(lineDataset('SNB', months.map(m => overlayAt('snb', state.county, m)), '#6B3D5A', false));
      datasets.push(lineDataset('TNB', months.map(m => overlayAt('tnb', state.county, m)), '#C17B5C', false));
      legend.push({ label: 'SNB', color: '#6B3D5A' }, { label: 'TNB', color: '#C17B5C' });
    }
    return { datasets: datasets, legend: legend };
  }

  function renderParticipation(block) {
    const months = rangeMonths();
    const built = participationDatasets(months);
    const plot = block.querySelector('[data-plot="participation"]');
    destroyChart('participation');
    charts.participation = new Chart(plot.querySelector('canvas'), {
      type: 'line',
      data: { labels: months.map(formatMonthPlain), datasets: built.datasets },
      options: baseOptions(plot.querySelector('.chart-hover'), {
        min: 0, ticks: { callback: v => formatCountPlain(v) }
      }, { lastPoint: { format: 'count' } })
    });
    paintLegend(plot.querySelector('.brief-legend'), built.legend);
    publishLine(block.querySelector('.brief-block-title'), charts.participation, {
      family: 'participation',
      title: block.querySelector('.brief-block-title').textContent.trim(),
      filename: CalFreshDownload.slug(placeName() + '-participation'),
      selection: [placeName(), formatMonthPlain(monthAt(state.start)) + ' – ' + formatMonthPlain(monthAt(state.end))],
      chartKind: 'line',
      categoryHeader: 'Month'
    });
    const moveHost = block.querySelector('[data-plot="caseload"]');
    if (moveHost) moveHost.hidden = !state.caseload;
    if (state.caseload) renderCaseload(block, months);
    else destroyChart('caseload');
  }

  function renderCaseload(block, months) {
    const plot = block.querySelector('[data-plot="caseload"]');
    const bands = [
      { key: 'caseApproved', label: 'Approved', color: '#4BA5BA' },
      { key: 'rescinded', label: 'Other approvals', color: '#2E6F62' },
      { key: 'reinstated', label: 'Reinstated', color: '#6BA3C4' },
      { key: 'ict', label: 'ICT in', color: '#8B9AAB' }
    ];
    const rows = months.map(m => movementForCounty(state.county, m, DATA.outcome_series));
    const datasets = bands.map(b => ({
      label: b.label,
      data: rows.map(r => r ? r[b.key] : null),
      backgroundColor: b.color,
      borderColor: b.color,
      stack: 'add'
    }));
    datasets.push({
      label: 'Discontinuances',
      data: rows.map(r => r ? -r.exits : null),
      backgroundColor: '#FB7906',
      borderColor: '#FB7906',
      stack: 'exit'
    });
    destroyChart('caseload');
    charts.caseload = new Chart(plot.querySelector('canvas'), {
      type: 'bar',
      data: { labels: months.map(formatMonthPlain), datasets: datasets },
      options: baseOptions(plot.querySelector('.chart-hover'), {
        stacked: true, ticks: { callback: v => formatCountPlain(v) }
      }, { stacked: true, rightPad: 128, stackLabels: { percent: false } })
    });
    paintLegend(plot.querySelector('.brief-legend'), bands.concat([{ label: 'Discontinuances', color: '#FB7906' }]).map(b => ({
      label: b.label, color: b.color, swatch: true
    })));
    publishLine(plot.querySelector('.brief-plot-title') || block.querySelector('.brief-block-title'), charts.caseload, {
      family: 'movement',
      title: 'Caseload movement',
      filename: CalFreshDownload.slug(placeName() + '-caseload'),
      selection: [placeName(), formatMonthPlain(monthAt(state.start)) + ' – ' + formatMonthPlain(monthAt(state.end))],
      chartKind: 'column',
      stacked: true,
      categoryHeader: 'Month'
    });
  }

  function renderPct(block) {
    const months = rangeMonths();
    const datasets = [lineDataset(placeName(), months.map(m => yoyAt(state.county, m)), '#FB7906', false)];
    const legend = [{ label: placeName(), color: '#FB7906' }];
    if (state.county !== 'Statewide') {
      datasets.push(lineDataset('California', months.map(m => yoyAt('Statewide', m)), '#4a6678', true));
      legend.push({ label: 'California', color: '#4a6678', dashed: true });
    }
    state.extraCounties.forEach((county, i) => {
      if (county === state.county) return;
      const color = EXTRA_COLORS[i % EXTRA_COLORS.length];
      datasets.push(lineDataset(placeName(county), months.map(m => yoyAt(county, m)), color, false));
      legend.push({ label: placeName(county), color: color });
    });
    if (state.regionOnPct && state.county !== 'Statewide') {
      const region = COUNTY_REGIONS[state.county];
      datasets.push(lineDataset(region + ' region', months.map(m => regionYoy(state.county, m)), '#555', true));
      legend.push({ label: region + ' region', color: '#555', dashed: true });
    }
    const plot = block.querySelector('[data-plot="pct"]');
    destroyChart('pct');
    charts.pct = new Chart(plot.querySelector('canvas'), {
      type: 'line',
      data: { labels: months.map(formatMonthPlain), datasets: datasets },
      options: baseOptions(plot.querySelector('.chart-hover'), {
        beginAtZero: true, ticks: { callback: v => v + '%' }
      }, { lastPoint: { format: 'pct' } })
    });
    paintLegend(plot.querySelector('.brief-legend'), legend);
    publishLine(block.querySelector('.brief-block-title'), charts.pct, {
      family: 'yoy',
      title: block.querySelector('.brief-block-title').textContent.trim(),
      filename: CalFreshDownload.slug(placeName() + '-annual-change'),
      selection: [placeName() + (state.county === 'Statewide' ? '' : ' and California'), 'Annual change'],
      chartKind: 'line',
      valueFormat: 'percent',
      categoryHeader: 'Month'
    });
  }

  function studentRaw(county, month) {
    const s = DATA.student_series && DATA.student_series[county];
    if (!s) return null;
    const den = DATA.student_denial_series && DATA.student_denial_series[county];
    const keys = STUDENT_DENIAL_REASON_COLS.map(d => d.key);
    const raw = {
      approved: s.approved[month],
      denied: s.denied[month],
      pended: s.pended[month],
      estimated: estimatedFlagsFor(s, month, STUDENT_OUTCOME_PART_KEYS)
    };
    if (den) {
      keys.forEach(k => { raw[k] = den[k][month]; });
      const denFlags = estimatedFlagsFor(den, month, keys);
      keys.forEach(k => { if (denFlags[k]) raw.estimated[k] = true; });
    } else {
      keys.forEach(k => { raw[k] = null; });
    }
    return raw;
  }
  function ssiRaw(county, month) {
    const s = DATA.ssi_series && DATA.ssi_series[county];
    if (!s) return null;
    return {
      approved: s.approved[month],
      denied: s.denied[month],
      ineligible: s.ineligible[month],
      procedural: s.procedural[month],
      estimated: estimatedFlagsFor(s, month, SSI_RAW_KEYS)
    };
  }
  function outcomeMonths() {
    const start = monthAt(state.start);
    const end = monthAt(state.end);
    return (DATA.outcome_months || []).filter(m => m >= start && m <= end);
  }
  function drawOutcomeMix(chartId, canvas, hover, months, countsAt, stack, labeled) {
    const shares = months.map(m => outcomeShares(countsAt(m), stack));
    const datasets = stack.map(s => ({
      label: s.shortLabel || s.label,
      data: shares.map(row => row ? row[s.key] : null),
      backgroundColor: s.color,
      borderColor: s.color,
      borderWidth: 0,
      stack: 'mix'
    }));
    destroyChart(chartId);
    charts[chartId] = new Chart(canvas, {
      type: 'bar',
      data: { labels: months.map(formatMonthPlain), datasets: datasets },
      options: baseOptions(hover, {
        stacked: true, min: 0, max: 100, ticks: { callback: v => v + '%' }
      }, { stacked: true, rightPad: labeled ? 128 : 12, stackLabels: !!labeled })
    });
    return charts[chartId];
  }

  function renderOutcomes(block) {
    const months = outcomeMonths();
    const pops = [{ id: 'all', label: 'All applications', stack: OUTCOME_STACK, counts: m => allApplicationCounts(DATA.outcome_series[state.county], m) }];
    if (state.outcomesStudents) {
      pops.push({ id: 'students', label: 'College student applications', stack: STUDENT_OUTCOME_STACK, counts: m => studentHeadlineFromRaw(studentRaw(state.county, m)) });
    }
    if (state.outcomesSsi) {
      pops.push({ id: 'ssi', label: 'SSI household applications', stack: SSI_OUTCOME_STACK, counts: m => ssiHeadlineFromRaw(ssiRaw(state.county, m)) });
    }
    const host = block.querySelector('[data-outcomes-host]');
    host.innerHTML = '';
    host.className = pops.length > 1 ? 'brief-split' : '';
    destroyPrefix('outcomes');
    pops.forEach(pop => {
      const col = document.createElement('div');
      const plot = makePlot(col, 'outcomes-' + pop.id, false, false, pops.length > 1 ? pop.label : null);
      host.appendChild(col);
      const chart = drawOutcomeMix('outcomes-' + pop.id, plot.canvas, plot.hover, months, pop.counts, pop.stack, pops.length === 1);
      if (pops.length > 1) {
        paintLegend(plot.legend, pop.stack.map(s => ({
          label: s.shortLabel || s.label, color: s.color, swatch: true
        })));
      }
      publishLine(plot.title || block.querySelector('.brief-block-title'), chart, {
        family: 'outcomes',
        title: pop.label,
        filename: CalFreshDownload.slug(placeName() + '-' + pop.id + '-outcomes'),
        selection: [placeName() + ', ' + pop.label, formatMonthPlain(monthAt(state.start)) + ' – ' + formatMonthPlain(monthAt(state.end))],
        chartKind: 'column',
        stacked: true,
        valueFormat: 'percent',
        categoryHeader: 'Month'
      });
    });
    const lineupHost = block.querySelector('[data-plot="lineup"]');
    if (lineupHost) lineupHost.hidden = !state.outcomesLineup;
    if (state.outcomesLineup) renderLineup(block);
    else destroyChart('lineup');
    suggest(block.querySelector('.brief-sentence'), outcomesSentence());
  }

  function renderLineup(block) {
    const month = monthAt(state.end);
    const rows = [];
    const add = (county, kind) => {
      const counts = allApplicationCounts(DATA.outcome_series[county], month);
      const shares = outcomeShares(counts, OUTCOME_STACK);
      if (!shares) return;
      rows.push({ county: county, kind: kind, shares: shares });
    };
    add('Statewide', 'statewide');
    (DATA.all_counties || []).forEach(c => add(c, 'county'));
    const stateRow = rows.filter(r => r.kind === 'statewide');
    const countyRows = rows.filter(r => r.kind === 'county').sort((a, b) => b.shares.approved - a.shares.approved);
    const ordered = stateRow.concat(countyRows);
    const plot = block.querySelector('[data-plot="lineup"]');
    const datasets = OUTCOME_STACK.map(s => ({
      label: s.shortLabel || s.label,
      data: ordered.map(r => r.shares[s.key]),
      backgroundColor: s.color,
      borderColor: ordered.map(r => r.county === state.county ? '#1f2430' : s.color),
      borderWidth: ordered.map(r => r.county === state.county ? 2 : 0),
      stack: 'mix'
    }));
    destroyChart('lineup');
    charts.lineup = new Chart(plot.querySelector('canvas'), {
      type: 'bar',
      data: { labels: ordered.map(r => placeName(r.county)), datasets: datasets },
      options: baseOptions(plot.querySelector('.chart-hover'), {
        stacked: true, min: 0, max: 100, ticks: { callback: v => v + '%' }
      }, { stacked: true, rightPad: 8, rotate: 90, maxTicks: 60, stackLabels: false })
    });
    paintLegend(plot.querySelector('.brief-legend'), OUTCOME_STACK.map(s => ({
      label: s.shortLabel || s.label, color: s.color, swatch: true
    })));
    publishLine(plot.querySelector('.brief-plot-title') || block.querySelector('.brief-block-title'), charts.lineup, {
      family: 'outcomes',
      title: 'Application outcomes by county',
      filename: CalFreshDownload.slug(placeName() + '-outcomes-by-county'),
      selection: [formatMonthPlain(month), 'All applications'],
      chartKind: 'column',
      stacked: true,
      valueFormat: 'percent',
      categoryHeader: 'County'
    });
  }

  function renderProcedural(block) {
    suggest(block.querySelector('.brief-sentence'), proceduralSentence());
    const end = monthAt(state.end);
    const counts = allApplicationCounts(DATA.outcome_series[state.county], end);
    const impact = counts ? proceduralOnePercent(counts.disposed, end, 'all') : null;
    const shown = block.querySelector('.brief-sentence').textContent.trim();
    CalFreshDownload.publishTable(block.querySelector('.brief-block-title'), {
      family: 'procedural',
      title: block.querySelector('.brief-block-title').textContent.trim(),
      filename: CalFreshDownload.slug(placeName() + '-procedural-impact'),
      selection: [placeName(), formatMonthPlain(end), shown],
      categoryHeader: 'Item',
      categories: ['Applications disposed', '1% of those', 'Issuance used', 'Estimated dollars per month'],
      series: [{
        name: placeName(),
        format: 'general',
        values: [
          counts ? counts.disposed : null,
          impact ? impact.cases : null,
          impact && impact.benefit ? impact.benefit.value : null,
          impact ? impact.dollars : null
        ]
      }]
    });
  }

  function renderTimeliness(block) {
    const months = outcomeMonths();
    const late = months.map(m => {
      const row = timelinessForCounty(state.county, m, DATA.outcome_series);
      return row ? row.over30 : null;
    });
    const expedited = months.map(m => {
      const row = timelinessForCounty(state.county, m, DATA.outcome_series);
      return row ? row.esOver3 : null;
    });
    const days = months.map(m => {
      const row = daysAt(state.county, m);
      return row ? row.days : null;
    });
    const latePlot = block.querySelector('[data-plot="late"]');
    const daysPlot = block.querySelector('[data-plot="days"]');
    destroyChart('late');
    destroyChart('days');
    charts.late = new Chart(latePlot.querySelector('canvas'), {
      type: 'line',
      data: {
        labels: months.map(formatMonthPlain),
        datasets: [
          lineDataset('After 30 days', late, '#1F2430', false),
          lineDataset('After 3 days (expedited)', expedited, '#5B7C99', false)
        ]
      },
      options: baseOptions(latePlot.querySelector('.chart-hover'), {
        min: 0, ticks: { callback: v => v + '%' }
      }, { lastPoint: { format: 'pct' } })
    });
    paintLegend(latePlot.querySelector('.brief-legend'), [
      { label: 'After 30 days', color: '#1F2430' },
      { label: 'After 3 days (expedited)', color: '#5B7C99' }
    ]);
    charts.days = new Chart(daysPlot.querySelector('canvas'), {
      type: 'line',
      data: {
        labels: months.map(formatMonthPlain),
        datasets: [lineDataset('Average days to process', days, '#5B4B8A', false)]
      },
      options: baseOptions(daysPlot.querySelector('.chart-hover'), {
        min: 0, ticks: { callback: v => v }
      }, { lastPoint: { format: 'days' } })
    });
    publishLine(block.querySelector('[data-plot="late"] .brief-plot-title'), charts.late, {
      family: 'timeliness',
      title: 'Processed late',
      filename: CalFreshDownload.slug(placeName() + '-processed-late'),
      selection: [placeName(), formatMonthPlain(monthAt(state.start)) + ' – ' + formatMonthPlain(monthAt(state.end))],
      chartKind: 'line',
      valueFormat: 'percent',
      categoryHeader: 'Month'
    });
    publishLine(block.querySelector('[data-plot="days"] .brief-plot-title'), charts.days, {
      family: 'days',
      title: 'Average Days to Process',
      filename: CalFreshDownload.slug(placeName() + '-days'),
      selection: [placeName(), formatMonthPlain(monthAt(state.start)) + ' – ' + formatMonthPlain(monthAt(state.end))],
      chartKind: 'line',
      categoryHeader: 'Month'
    });
  }

  function drawDue(chartId, canvas, hover, row) {
    const stack = DATA.due_stack || [];
    const datasets = stack.map(s => ({
      label: s.shortLabel || s.label,
      data: [row ? shareOf(row[s.key], row.scheduled) : null],
      backgroundColor: s.color,
      borderColor: s.color,
      borderWidth: 0,
      stack: 'due'
    }));
    destroyChart(chartId);
    charts[chartId] = new Chart(canvas, {
      type: 'bar',
      data: { labels: [formatMonthPlain(state.churnMonth)], datasets: datasets },
      options: baseOptions(hover, {
        stacked: true, min: 0, max: 100, ticks: { callback: v => v + '%' }
      }, { stacked: true, rightPad: 128, stackLabels: true })
    });
    return charts[chartId];
  }

  function renderChurn(block) {
    const title = block.querySelector('.brief-block-title');
    title.textContent = state.churnSplit ? 'Recertification and SAR 7 outcomes' : 'Recertification and SAR 7 outcomes';
    if (title.dataset.custom !== '1') {
      title.dataset.suggested = title.textContent;
    }
    const host = block.querySelector('[data-churn-host]');
    host.innerHTML = '';
    destroyPrefix('churn');
    const series = DATA.churn_series[state.county];
    if (state.churnSplit) {
      host.className = 'brief-split';
      [
        { id: 'recert', label: 'Recertification', row: placeDueRow(series, 'recert', state.churnMonth) },
        { id: 'sar7', label: 'SAR 7', row: placeDueRow(series, 'sar7', state.churnMonth) }
      ].forEach(part => {
        const col = document.createElement('div');
        const plot = makePlot(col, 'churn-' + part.id, true, false, part.label);
        host.appendChild(col);
        const chart = drawDue('churn-' + part.id, plot.canvas, plot.hover, part.row);
        publishLine(plot.title, chart, {
          family: 'churnDue',
          title: part.label,
          filename: CalFreshDownload.slug(placeName() + '-' + part.id),
          selection: [placeName(), part.label, formatMonthPlain(state.churnMonth)],
          chartKind: 'column',
          stacked: true,
          valueFormat: 'percent',
          categoryHeader: 'Month'
        });
      });
    } else {
      host.className = '';
      const plot = makePlot(host, 'churn-combined', true, false);
      const chart = drawDue('churn-combined', plot.canvas, plot.hover, combinedDueRow(series, state.churnMonth));
      publishLine(title, chart, {
        family: 'churnDue',
        title: title.textContent.trim(),
        filename: CalFreshDownload.slug(placeName() + '-churn'),
        selection: [placeName(), 'Combined recertification and SAR 7', formatMonthPlain(state.churnMonth)],
        chartKind: 'column',
        stacked: true,
        valueFormat: 'percent',
        categoryHeader: 'Month'
      });
    }
    suggest(document.getElementById('churnSentence'), churnSentence());
    suggest(document.getElementById('lostSentence'), lostSentence());
    const recert = lostBenefitsForRow(placeDueRow(series, 'recert', state.churnMonth), state.churnMonth);
    const sar7 = lostBenefitsForRow(placeDueRow(series, 'sar7', state.churnMonth), state.churnMonth);
    CalFreshDownload.publishTable(document.getElementById('lostSentence'), {
      family: 'churnLost',
      title: 'Estimated Lost Benefits',
      filename: CalFreshDownload.slug(placeName() + '-lost-benefits'),
      selection: [placeName(), formatMonthPlain(state.churnMonth), document.getElementById('lostSentence').textContent.trim()],
      categoryHeader: 'Item',
      categories: ['Late with loss, households', 'Average days lost', 'Late with loss, dollars', 'Eligible reapplications, dollars', 'Total dollars'],
      series: [
        { name: 'Recertification', format: 'general', values: [recert.late ? recert.late.households : null, recert.late ? recert.late.days : null, recert.lateDollars, recert.reappDollars, recert.total] },
        { name: 'SAR 7', format: 'general', values: [sar7.late ? sar7.late.households : null, sar7.late ? sar7.late.days : null, sar7.lateDollars, sar7.reappDollars, sar7.total] }
      ]
    });
  }

  function addSentence(el, id) {
    const sentence = document.createElement('p');
    sentence.className = 'brief-sentence';
    sentence.id = id;
    sentence.contentEditable = 'true';
    sentence.spellcheck = true;
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'brief-reset';
    reset.id = id + 'Reset';
    reset.hidden = true;
    reset.textContent = 'Use the suggested sentence';
    el.appendChild(sentence);
    el.appendChild(reset);
    bindEditable(sentence);
  }

  function blockShell(def) {
    const el = document.createElement('section');
    el.className = 'brief-block';
    el.id = 'block-' + def.id;
    el.dataset.block = def.id;
    const bar = document.createElement('div');
    bar.className = 'brief-block-bar';
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'brief-handle';
    handle.setAttribute('aria-label', 'Drag to reorder ' + def.label);
    handle.textContent = '↕';
    const title = document.createElement('h3');
    title.className = 'brief-block-title';
    title.id = def.id + 'Title';
    title.contentEditable = 'true';
    title.spellcheck = true;
    title.textContent = def.title;
    bar.appendChild(handle);
    bar.appendChild(title);
    el.appendChild(bar);
    bindEditable(title);

    if (def.id === 'outcomes' || def.id === 'procedural' || def.id === 'churn') {
      addSentence(el, def.id === 'churn' ? 'churnSentence' : def.id + 'Sentence');
    }
    if (def.id === 'participation') {
      const plot = makePlot(el, 'participation-canvas', false, false);
      plot.plot.dataset.plot = 'participation';
      const move = document.createElement('div');
      move.dataset.plot = 'caseload';
      move.hidden = true;
      const movePlot = makePlot(move, 'caseload-canvas', false, false, 'Caseload movement');
      movePlot.plot.dataset.plot = 'caseload';
      el.appendChild(move);
    } else if (def.id === 'pct') {
      const plot = makePlot(el, 'pct-canvas', false, false);
      plot.plot.dataset.plot = 'pct';
    } else if (def.id === 'outcomes') {
      const host = document.createElement('div');
      host.dataset.outcomesHost = '1';
      el.appendChild(host);
      const lineup = document.createElement('div');
      lineup.dataset.plot = 'lineup';
      lineup.hidden = true;
      const lineupPlot = makePlot(lineup, 'lineup-canvas', false, true, 'Application outcomes by county');
      lineupPlot.plot.dataset.plot = 'lineup';
      el.appendChild(lineup);
    } else if (def.id === 'timeliness') {
      const late = document.createElement('div');
      const latePlot = makePlot(late, 'late-canvas', false, false, 'Processed late');
      latePlot.plot.dataset.plot = 'late';
      el.appendChild(late);
      const days = document.createElement('div');
      const daysPlot = makePlot(days, 'days-canvas', false, false, 'Average Days to Process');
      daysPlot.plot.dataset.plot = 'days';
      el.appendChild(days);
    } else if (def.id === 'churn') {
      const host = document.createElement('div');
      host.dataset.churnHost = '1';
      el.appendChild(host);
      addSentence(el, 'lostSentence');
    }
    if (def.id === 'procedural') {
      const note = document.createElement('p');
      note.className = 'brief-note';
      note.textContent = '1% is of applications disposed that month. This is one month of benefits, and some of those households may not have been eligible.';
      el.appendChild(note);
    }

    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragId = def.id;
      el.classList.add('is-dragging');
      handle.setPointerCapture(e.pointerId);
    });
    function moveDrag(e) {
      if (dragId !== def.id) return;
      el.style.pointerEvents = 'none';
      const over = document.elementFromPoint(e.clientX, e.clientY);
      el.style.pointerEvents = '';
      const target = over && over.closest('.brief-block');
      if (!target || target === el || target.hidden) return;
      const rect = target.getBoundingClientRect();
      const before = e.clientY < rect.top + rect.height / 2;
      const host = document.getElementById('briefBlocks');
      host.insertBefore(el, before ? target : target.nextSibling);
    }
    handle.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointermove', moveDrag);
    function endDrag() {
      if (dragId !== def.id) return;
      dragId = null;
      el.classList.remove('is-dragging');
      state.order = Array.from(document.querySelectorAll('#briefBlocks .brief-block')).map(node => node.dataset.block);
    }
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);
    window.addEventListener('pointerup', endDrag);
    return el;
  }

  function renderFooter() {
    const bits = [];
    if (state.on.participation || state.on.pct) {
      bits.push('<a href="https://www.cdss.ca.gov/inforesources/data-portal/research-and-data/calfresh-data-dashboard">CDSS CalFresh Data Dashboard</a>');
    }
    if (state.on.outcomes || state.on.procedural || state.on.timeliness || state.caseload) {
      bits.push('<a href="https://www.cdss.ca.gov/inforesources/research-and-data/calfresh-data-tables/cf296">CF296</a> (<a href="https://www.cdss.ca.gov/Portals/9/Additional-Resources/Letters-and-Notices/ACLs/2022/22-85.pdf">ACL 22-85</a>)');
    }
    if (state.on.churn || state.on.timeliness) {
      bits.push('<a href="https://www.cdss.ca.gov/inforesources/data-portal/research-and-data/calfresh-data-tables/cf-18">CF18</a> (<a href="https://www.cdss.ca.gov/portals/9/acl/2018/18-117.pdf">ACL 18-117</a>)');
    }
    const refreshed = typeof DATA_REFRESHED_LABEL === 'string' && DATA_REFRESHED_LABEL
      ? ' Data sources last refreshed ' + DATA_REFRESHED_LABEL + '.'
      : '';
    const path = location.pathname === '/index.html' ? '/' : location.pathname;
    const here = 'https://calfresh-data.djconsults.com' + (path === '/' ? '/' : path);
    document.getElementById('briefFooter').innerHTML =
      '<p>Sources: ' + (bits.join('; ') || 'CDSS') + '.' + refreshed + '</p>' +
      '<p>Designed by Diana Jensen. <a href="' + here + '">CalFresh Data Explorer</a>. <a href="https://www.djconsults.com">djconsults.com</a></p>';
  }

  function render() {
    document.getElementById('briefKicker').textContent = placeName();
    suggest(document.getElementById('briefHeadline'), participationSentence());
    state.order.forEach(id => {
      const block = document.getElementById('block-' + id);
      if (!block) return;
      block.hidden = !state.on[id];
      if (!state.on[id]) {
        destroyChart(id);
        destroyPrefix(id);
        if (id === 'participation') destroyChart('caseload');
        if (id === 'outcomes') { destroyPrefix('outcomes'); destroyChart('lineup'); }
        if (id === 'timeliness') { destroyChart('late'); destroyChart('days'); }
        if (id === 'churn') destroyPrefix('churn');
        return;
      }
      if (id === 'participation') renderParticipation(block);
      else if (id === 'pct') renderPct(block);
      else if (id === 'outcomes') renderOutcomes(block);
      else if (id === 'procedural') renderProcedural(block);
      else if (id === 'timeliness') renderTimeliness(block);
      else if (id === 'churn') renderChurn(block);
    });
    renderFooter();
  }

  function fillSelect(select, values, labelOf, selected) {
    select.replaceChildren();
    values.forEach(v => {
      const opt = document.createElement('option');
      opt.value = v;
      opt.textContent = labelOf(v);
      select.appendChild(opt);
    });
    select.value = selected;
  }

  function checkbox(label, checked, onChange) {
    const wrap = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    wrap.appendChild(input);
    wrap.appendChild(document.createTextNode(' ' + label));
    return wrap;
  }

  function fold(def, bodyBuilder) {
    const box = document.createElement('div');
    box.className = 'brief-fold';
    const head = document.createElement('div');
    head.className = 'brief-fold-head';
    head.appendChild(checkbox(def.label, state.on[def.id], on => {
      state.on[def.id] = on;
      render();
    }));
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'brief-fold-toggle';
    toggle.textContent = 'More charts';
    toggle.addEventListener('click', () => {
      box.classList.toggle('is-open');
      toggle.textContent = box.classList.contains('is-open') ? 'Hide options' : 'More charts';
    });
    head.appendChild(toggle);
    const body = document.createElement('div');
    body.className = 'brief-fold-body';
    bodyBuilder(body);
    box.appendChild(head);
    box.appendChild(body);
    return box;
  }

  function countyPicks(onChange) {
    const wrap = document.createElement('div');
    wrap.className = 'brief-county-picks';
    (DATA.all_counties || []).forEach(county => {
      const label = checkbox(county, state.extraCounties.indexOf(county) !== -1, on => {
        state.extraCounties = state.extraCounties.filter(c => c !== county);
        if (on) state.extraCounties.push(county);
        document.querySelectorAll('.brief-extra-county').forEach(input => {
          if (input.dataset.county === county) input.checked = on;
        });
        onChange();
        render();
      });
      const input = label.querySelector('input');
      input.className = 'brief-extra-county';
      input.dataset.county = county;
      wrap.appendChild(label);
    });
    return wrap;
  }

  function buildChecks() {
    const host = document.getElementById('briefChecks');
    host.replaceChildren();
    host.appendChild(fold(BLOCKS[0], body => {
      const layers = document.createElement('div');
      layers.className = 'brief-opt-row';
      LAYER_OPTS.forEach(opt => {
        layers.appendChild(checkbox(opt.label, state.layers[opt.id], on => {
          state.layers[opt.id] = on;
          render();
        }));
      });
      body.appendChild(layers);
      body.appendChild(checkbox('Add the regional rate', state.regionOnParticipation, on => {
        state.regionOnParticipation = on;
        render();
      }));
      body.appendChild(checkbox('Caseload movement', state.caseload, on => {
        state.caseload = on;
        render();
      }));
      const note = document.createElement('p');
      note.className = 'brief-note';
      note.textContent = 'Add other counties';
      body.appendChild(note);
      body.appendChild(countyPicks(() => {}));
    }));
    host.appendChild(fold(BLOCKS[1], body => {
      body.appendChild(checkbox('Add the regional rate', state.regionOnPct, on => {
        state.regionOnPct = on;
        render();
      }));
      const note = document.createElement('p');
      note.className = 'brief-note';
      note.textContent = 'Add other counties';
      body.appendChild(note);
      body.appendChild(countyPicks(() => {}));
    }));
    host.appendChild(fold(BLOCKS[2], body => {
      body.appendChild(checkbox('College student applications', state.outcomesStudents, on => {
        state.outcomesStudents = on;
        render();
      }));
      body.appendChild(checkbox('SSI household applications', state.outcomesSsi, on => {
        state.outcomesSsi = on;
        render();
      }));
      body.appendChild(checkbox('County lineup', state.outcomesLineup, on => {
        state.outcomesLineup = on;
        render();
      }));
    }));
    host.appendChild(fold(BLOCKS[3], body => {
      const note = document.createElement('p');
      note.className = 'brief-note';
      note.textContent = 'This block is the 1% estimate for the last month of the date range.';
      body.appendChild(note);
    }));
    host.appendChild(fold(BLOCKS[4], body => {
      const note = document.createElement('p');
      note.className = 'brief-note';
      note.textContent = 'Applications only: share decided after 30 days, after 3 days if expedited, and average days to process.';
      body.appendChild(note);
    }));
    host.appendChild(fold(BLOCKS[5], body => {
      body.appendChild(checkbox('Show recertification and SAR 7 side by side', state.churnSplit, on => {
        state.churnSplit = on;
        render();
      }));
    }));
  }

  function initDashboard() {
    const months = DATA.months || [];
    state.end = Math.max(months.length - 1, 0);
    for (let i = months.length - 1; i >= 0; i--) {
      const counts = allApplicationCounts(DATA.outcome_series.Statewide, months[i]);
      if (personsAt('Statewide', months[i]) != null && counts && counts.disposed > 0) {
        state.end = i;
        break;
      }
    }
    state.start = Math.max(state.end - 23, 0);
    state.churnMonth = DATA.churn_latest || (DATA.churn_months || [])[(DATA.churn_months || []).length - 1] || null;

    const county = document.getElementById('briefCounty');
    fillSelect(county, ['Statewide'].concat(DATA.all_counties || []), placeName, state.county);
    fillSelect(document.getElementById('briefStart'), months.map((_, i) => String(i)), i => formatMonthPlain(months[Number(i)]), String(state.start));
    fillSelect(document.getElementById('briefEnd'), months.map((_, i) => String(i)), i => formatMonthPlain(months[Number(i)]), String(state.end));
    fillSelect(
      document.getElementById('briefChurnMonth'),
      (DATA.churn_months || []).slice().reverse(),
      formatMonthPlain,
      state.churnMonth
    );

    buildChecks();
    const host = document.getElementById('briefBlocks');
    BLOCKS.forEach(def => host.appendChild(blockShell(def)));
    bindEditable(document.getElementById('briefHeadline'));

    const intro = document.getElementById('briefIntro');
    function introIsEmpty() {
      return !intro.textContent.replace(/\u00a0/g, ' ').trim();
    }
    intro.addEventListener('focus', () => {
      if (intro.dataset.empty !== '0') intro.textContent = '';
      intro.classList.remove('is-empty');
    });
    intro.addEventListener('blur', () => {
      const empty = introIsEmpty();
      intro.classList.toggle('is-empty', empty);
      intro.dataset.empty = empty ? '' : '0';
      if (empty) intro.textContent = '';
    });
    intro.textContent = '';
    intro.classList.add('is-empty');

    county.addEventListener('change', () => { state.county = county.value; render(); });
    document.getElementById('briefStart').addEventListener('change', (e) => {
      state.start = Number(e.target.value);
      if (state.start > state.end) state.end = state.start;
      document.getElementById('briefEnd').value = String(state.end);
      render();
    });
    document.getElementById('briefEnd').addEventListener('change', (e) => {
      state.end = Number(e.target.value);
      if (state.end < state.start) state.start = state.end;
      document.getElementById('briefStart').value = String(state.start);
      render();
    });
    document.getElementById('briefChurnMonth').addEventListener('change', (e) => {
      state.churnMonth = e.target.value;
      render();
    });
    document.getElementById('briefPrint').addEventListener('click', () => window.print());
    document.getElementById('briefControls').addEventListener('submit', (e) => e.preventDefault());
    render();
  }

  startLiveBriefDashboard(initDashboard);
})();
