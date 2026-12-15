// Builds an .xlsx for one chart: a native Excel chart, the plotted values, and sources.
// ExcelJS writes the sheets. chartsheet adds the chart, because ExcelJS cannot.
// Loaded on the pages as a classic script. Node can require() it for the spike.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CalFreshDownload = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DASHBOARD_URL = 'https://www.cdss.ca.gov/inforesources/data-portal/research-and-data/calfresh-data-dashboard';
  const CF296_URL = 'https://www.cdss.ca.gov/inforesources/research-and-data/calfresh-data-tables/cf296';
  const CF296_ACL = 'https://www.cdss.ca.gov/Portals/9/Additional-Resources/Letters-and-Notices/ACLs/2022/22-85.pdf';
  const CF18_URL = 'https://www.cdss.ca.gov/inforesources/data-portal/research-and-data/calfresh-data-tables/cf-18';
  const CF18_ACL = 'https://www.cdss.ca.gov/portals/9/acl/2018/18-117.pdf';

  const DASH = 'CDSS Data Dashboard';
  const MONTHLY = {
    name: DASH,
    url: DASHBOARD_URL
  };
  const CF296 = {
    name: 'CF296: Applications, Expedited Service, and Recertifications',
    url: CF296_URL,
    aclName: 'ACL 22-85',
    aclUrl: CF296_ACL
  };
  const CF18 = {
    name: 'CF18: Recertification and Application Processing',
    url: CF18_URL,
    aclName: 'ACL 18-117',
    aclUrl: CF18_ACL
  };

  function sourceRow(element, source, tab, detail) {
    return { element: element, source: source, tab: tab || '', detail: detail || '' };
  }

  const PARTICIPATION_LAYERS = {
    'Children (under 18)': sourceRow('Children (under 18)', DASH, 'Annual', 'Children CalFresh July'),
    'Age 18–59': sourceRow('Age 18–59', DASH, 'Annual', 'Age 18 to 59 CalFresh July'),
    '60+': sourceRow('60+', DASH, 'Annual', 'Elderly CalFresh July'),
    'Also enrolled in Medi-Cal': sourceRow('Also enrolled in Medi-Cal', DASH, 'Point in Time (quarterly)', 'Dual Enrolled Persons in Medi-Cal and CalFresh. Published January, April, July, and October.'),
    'People in Child-Only Households': sourceRow('People in Child-Only Households', DASH, 'Monthly', 'Child Only Persons'),
    'College students': sourceRow('College students', DASH, 'Monthly', 'Caseload Total Student Count'),
    'Federal SNAP': sourceRow('Federal SNAP', DASH, 'Monthly', 'All Federal Persons'),
    'CFAP': sourceRow('CFAP', DASH, 'Monthly', 'All CFAP Persons'),
    'SNB': sourceRow('SNB', DASH, 'Monthly', 'Total SSI Persons in SNB Households. Already inside CalFresh Persons.'),
    'TNB': sourceRow('TNB', DASH, 'Monthly', 'Total SSI Persons in TNB Households. Not inside CalFresh Persons.'),
    'Unemployment rate': sourceRow('Unemployment rate', DASH, 'Monthly', 'Unemployment Monthly. EDD county unemployment, not seasonally adjusted.')
  };

  function issuedDetail(spec, stateFunded) {
    const extra = (spec.series || []).some(s => s.name === 'SNB' || s.name === 'TNB');
    const base = stateFunded ? 'State Issuances' : 'Total Issuances';
    return extra ? base + ' + EBT_SNB_dollars + EBT_TNB_dollars' : base;
  }

  function participationElements(spec) {
    return (spec.series || []).map(s => {
      if (s.name === '$ Issued') return sourceRow('$ Issued', DASH, 'Monthly', issuedDetail(spec, false));
      if (s.name === 'State-funded issuances (CFAP)') return sourceRow(s.name, DASH, 'Monthly', issuedDetail(spec, true));
      if (PARTICIPATION_LAYERS[s.name]) return PARTICIPATION_LAYERS[s.name];
      const group = s.dash && s.name !== 'California';
      return sourceRow(
        'All Participants — ' + s.name,
        DASH,
        'Monthly',
        group ? 'Sum of member counties’ CalFresh Persons' : 'CalFresh Persons'
      );
    });
  }

  function changeDetail(quarterly, grouped) {
    const window = quarterly
      ? 'CalFresh Persons versus three months earlier. Not a calendar-quarter average.'
      : 'CalFresh Persons versus 12 months earlier.';
    return grouped ? 'Population-weighted rate for the counties in the group. ' + window : window;
  }

  function yoyElements(spec) {
    const quarterly = /quarterly/i.test(spec.title || '');
    const element = quarterly ? 'Quarterly % change' : 'Annual % change';
    return (spec.series || []).map(s => sourceRow(
      element + ' — ' + s.name,
      DASH,
      'Monthly',
      changeDetail(quarterly, !!(s.dash && s.name !== 'California'))
    ));
  }

  function countyChangeElements(spec) {
    const quarterly = /quarterly/i.test(spec.title || '');
    return (spec.series || []).map(s => sourceRow(
      s.name,
      DASH,
      'Monthly',
      changeDetail(quarterly, !!s.columnOnly)
    ));
  }

  const MOVEMENT_DETAIL = {
    'Applications approved': 'Item 5.a, applications approved',
    'Other approvals': 'Item 5.e. Typically rescinded discontinuances, kept in the report month.',
    'Reinstated (prorated)': 'Item 5.d, reinstated, prorated',
    'ICT in': 'Item 5.c, incoming inter-county transfers only',
    'Discontinuances': 'Item 7, full discontinuances, including transfers out',
    'Net': 'Additions minus discontinuances'
  };

  function movementElements(spec) {
    return (spec.series || []).map(s => sourceRow(
      s.name,
      'CF296',
      '',
      MOVEMENT_DETAIL[s.name] || 'CF296 Part C, in the month it was reported'
    ));
  }

  function outcomesElements(spec) {
    const text = ((spec.subtitle || '') + ' ' + (spec.title || '')).toLowerCase();
    const student = text.indexOf('student') !== -1;
    const ssi = text.indexOf('ssi') !== -1;
    const source = student || ssi ? DASH : 'CF296';
    const tab = student || ssi ? 'Monthly' : '';
    const who = student ? 'college student applications disposed' : (ssi ? 'SSI household applications disposed' : 'applications disposed');
    return (spec.series || []).map(s => sourceRow(s.name, source, tab, 'Share of ' + who));
  }

  function timelinessElements(spec) {
    const text = ((spec.subtitle || '') + ' ' + (spec.title || '')).toLowerCase();
    if (text.indexOf('recert') !== -1) {
      return (spec.series || []).map(s => sourceRow(
        s.name, 'CF296', '',
        /bucket|day/i.test(s.name)
          ? 'Item 9.a.1 overdue-day buckets'
          : 'Item 10 overdue (county-caused) ÷ Item 9 disposed'
      ));
    }
    return (spec.series || []).map(s => sourceRow(
      s.name, 'CF296', '',
      /3 day|expedit/i.test(s.name)
        ? 'Expedited applications found entitled after 3 days, as a share of those found entitled'
        : 'Applications disposed after 30 days, as a share of applications disposed'
    ));
  }

  function daysElements(spec) {
    return (spec.series || []).map(s => {
      if (/ssi/i.test(s.name)) {
        return sourceRow(s.name, DASH, 'Monthly', 'Average Days to Dispose - SSI');
      }
      return sourceRow(
        s.name, 'CF18', '',
        'Weighted average days to approve initial applications. Earlier months use the Quarterly tab’s Average Days to Approve, held flat across that quarter.'
      );
    });
  }

  function qcElements(spec) {
    return (spec.series || []).map(s => sourceRow(s.name, DASH, 'Monthly', s.name));
  }

  const ISSUANCE_ROWS = {
    'All applications': sourceRow('All applications', DASH, 'Monthly', 'California issuance per household: Total Issuances ÷ CalFresh Households. If that month is missing, the latest month at or before it.'),
    'College student applications': sourceRow('College student applications', DASH, 'Monthly', 'California issuance per person: Total Issuances ÷ CalFresh Persons. If that month is missing, the latest month at or before it.'),
    'SSI household applications': sourceRow('SSI household applications', DASH, 'Monthly', 'Average Approved Benefit - SSI. If that month is missing, the latest month at or before it.')
  };

  function proceduralElements(spec) {
    const rows = [sourceRow('Procedural denials', 'CF296', '', '1% of applications disposed in the last month of the date range')];
    const seen = {};
    (spec.series || []).forEach(s => {
      if (ISSUANCE_ROWS[s.name] && !seen[s.name]) {
        seen[s.name] = true;
        rows.push(ISSUANCE_ROWS[s.name]);
      }
    });
    if (rows.length === 1) rows.push(ISSUANCE_ROWS['All applications']);
    return rows;
  }

  const FAMILIES = {
    participation: {
      sources: [MONTHLY],
      elements: participationElements,
      notes: [
        'Blank cells are months the chart leaves as a gap.',
        'A second chart is the right-axis series ($ Issued or unemployment) when that layer is on. Excel’s chart writer used here has no second axis.'
      ]
    },
    yoy: {
      sources: [MONTHLY],
      elements: yoyElements,
      notes: ['A region or county-size line is the population-weighted rate, not an average of county percentages.']
    },
    countyChange: {
      sources: [MONTHLY],
      elements: countyChangeElements,
      notes: [
        'One column is the county rate. A positive number is an increase and a negative number is a decrease.',
        'The California rate is a solid line. Each size-group or region rate is the same dashed line, on the same scale as the bars.',
        'The legend shows that dashed line once, as Aggregate rate (county size) or Aggregate rate (region). The group name is labeled at the start of each dashed line.',
        'Excel cannot draw the California county map. This is the same county table as the bars, including when the map is on screen.'
      ]
    },
    movement: {
      sources: [CF296],
      elements: movementElements,
      notes: [
        'Caseload movement counts certified cases from CF296. It is not the same as Total Participants.',
        'Other approvals are typically rescinded discontinuances. They offset the prior month’s discontinuances, and they stay in the month they were reported.',
        'ICT in is an inter-county transfer into this place (Item 5.c, incoming only). Transfers out are already inside discontinuances.',
        'Each figure is in the month it was reported. Net is its own chart so it is not stacked with the bands.'
      ]
    },
    outcomes: {
      sources: [CF296, MONTHLY],
      elements: outcomesElements,
      notes: [
        '100% mixes are stacked columns of the percents on screen.',
        'A starred 1–10 cell plotted as 5 is an estimate. The site marks those percents with ~.'
      ]
    },
    timeliness: {
      sources: [CF296],
      elements: timelinessElements,
      notes: ['Higher is later. There is no student or SSI timeliness series.']
    },
    days: {
      sources: [CF18, MONTHLY],
      elements: daysElements,
      notes: []
    },
    approvalBuckets: {
      sources: [CF18],
      elements: [
        sourceRow('Expedited approvals', 'CF18', '', 'Approvals by how many days they took, as a share of expedited approvals'),
        sourceRow('Non-expedited approvals', 'CF18', '', 'Approvals by how many days they took, as a share of non-expedited approvals')
      ],
      notes: []
    },
    outcomeBars: {
      sources: [CF296, MONTHLY],
      elements: outcomesElements,
      notes: ['On the site the group rate is a dashed line. Here it is a column named for that group.']
    },
    procedural: {
      sources: [CF296, MONTHLY],
      elements: proceduralElements,
      notes: ['One month of benefits. Some of those households may not have been eligible.']
    },
    churnDue: {
      sources: [CF18],
      elements: [
        sourceRow('No loss of benefits', 'CF18', '', 'Items 2 + 4 + 6a, as a share of households scheduled (Item 1)'),
        sourceRow('Late with loss', 'CF18', '', 'Item 6b, as a share of households scheduled (Item 1)'),
        sourceRow('Ineligible', 'CF18', '', 'Recertification or SAR 7 ineligible, as a share of households scheduled (Item 1)'),
        sourceRow('No renewal and no return within 4 months', 'CF18', '', 'Item 1 minus the other bands'),
        sourceRow('Reapplications', 'CF18', '', 'Items 9–16, as a share of households scheduled (Item 1)'),
        sourceRow('Combined', 'CF18', '', 'Recertification counts plus SAR 7 counts. A household is on one clock or the other.')
      ],
      notes: ['Do not impute 5 on a starred Item 1.']
    },
    churnReapp: {
      sources: [CF18],
      elements: [
        sourceRow('Eligible', 'CF18', '', 'Eligible reapplications, Items 9–16'),
        sourceRow('Ineligible', 'CF18', '', 'Ineligible reapplications, Items 9–16, including withdrawals')
      ],
      notes: []
    },
    churnTime: {
      sources: [CF18],
      elements: [
        sourceRow('Next month', 'CF18', '', 'Items 9–16 that came back the next month'),
        sourceRow('2 months', 'CF18', '', 'Items 9–16 that came back two months later'),
        sourceRow('3 months', 'CF18', '', 'Items 9–16 that came back three months later'),
        sourceRow('4 months', 'CF18', '', 'Items 9–16 that came back four months later')
      ],
      notes: ['The percent view is a share of those reapplications.']
    },
    churnLost: {
      sources: [CF18, MONTHLY],
      elements: [
        sourceRow('Late with loss', 'CF18', '', 'Item 6b households × Item 7 average days ÷ 30 × California issuance per household'),
        sourceRow('Eligible reapplications', 'CF18', '', 'Items 9, 11, 13, and 15 × 1–4 months of lag × California issuance per household'),
        sourceRow('California issuance per household', DASH, 'Monthly', 'Total Issuances ÷ CalFresh Households. If that month is missing, the latest month at or before it.')
      ],
      notes: ['Does not include the no-return band or ineligible reapplications.']
    },
    churnCounty: {
      sources: [CF18],
      elements: [
        sourceRow('No loss of benefits', 'CF18', '', 'Items 2 + 4 + 6a, as a share of households scheduled (Item 1)'),
        sourceRow('Late with loss', 'CF18', '', 'Item 6b, as a share of households scheduled (Item 1)'),
        sourceRow('Ineligible', 'CF18', '', 'Recertification or SAR 7 ineligible, as a share of households scheduled (Item 1)'),
        sourceRow('No renewal and no return within 4 months', 'CF18', '', 'Item 1 minus the other bands'),
        sourceRow('Reapplications', 'CF18', '', 'Items 9–16, as a share of households scheduled (Item 1)'),
        sourceRow('California and group rates', 'CF18', '', 'The California sort-by rate and each group’s combined sort-by rate are columns on the Data sheet.')
      ],
      notes: ['The chart is the stacked bars. Dashed reference lines on the site are those columns.']
    },
    whoApplied: {
      sources: [CF18],
      elements: [
        sourceRow('New / not recently on', 'CF18', '', 'Item 17 minus Item 18, as a share of applications disposed'),
        sourceRow('Other Recently On', 'CF18', '', 'Item 18 minus Item 19, as a share of applications disposed'),
        sourceRow('Recent SAR 7 Due', 'CF18', '', 'Households with a SAR 7 due in the prior four months, as a share of applications disposed'),
        sourceRow('Recent Recert Due', 'CF18', '', 'Households with a recertification due in the prior four months, as a share of applications disposed')
      ],
      notes: ['Do not impute 5 on a starred Item 17.']
    },
    qc: {
      sources: [MONTHLY],
      elements: qcElements,
      notes: [
        'Cumulative for the federal fiscal year. 19 PMC counties have their own rates. The other 39 share a pooled rate.',
        'Empty months are gaps. Neither rate is a fraud rate, and the two percents are not comparable.'
      ]
    }
  };

  const NUM_FMT = {
    count: '#,##0',
    percent: '0.0"%"',
    dollars: '"$"#,##0',
    days: '0.0',
    net: '+#,##0;-#,##0;0'
  };

  function colLetter(index) {
    let n = index + 1;
    let s = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function cssColorToHex(c) {
    if (!c) return '2C5985';
    if (Array.isArray(c)) return cssColorToHex(c[0]);
    const s = String(c).trim();
    const hex = s.match(/^#([0-9a-f]{6})/i);
    if (hex) return hex[1].toUpperCase();
    const short = s.match(/^#([0-9a-f]{3})$/i);
    if (short) return short[1].split('').map(ch => ch + ch).join('').toUpperCase();
    const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) {
      return [rgb[1], rgb[2], rgb[3]].map(n => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase();
    }
    return '2C5985';
  }

  function seriesFormat(ds, meta) {
    if (ds && ds._exportFormat) return ds._exportFormat;
    if (meta && meta.valueFormat) return meta.valueFormat;
    const kind = ds && (ds.valueKind || ds._valueKind);
    if (kind === 'percent') return 'percent';
    if (kind === 'dollars') return 'dollars';
    if (kind === 'days') return 'days';
    if (kind === 'net') return 'net';
    if (ds && ds.yAxisID === 'y1' && /unemployment/i.test(ds.label || '')) return 'percent';
    if (ds && ds.yAxisID === 'y1') return 'dollars';
    return 'count';
  }

  function yMaxFromChart(chart) {
    try {
      const y = chart && chart.options && chart.options.scales && chart.options.scales.y;
      if (y && y.max != null && Number.isFinite(Number(y.max))) return Number(y.max);
    } catch (err) { /* the axis has no fixed max */ }
    return null;
  }

  function axisFormat(formats) {
    const uniq = formats.filter((f, i) => formats.indexOf(f) === i);
    if (uniq.length === 1 && NUM_FMT[uniq[0]]) return NUM_FMT[uniq[0]];
    return 'General';
  }

  function slug(text) {
    return String(text || 'chart')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'chart';
  }

  function pageUrl() {
    let path = '/';
    if (typeof location !== 'undefined' && location.pathname) path = location.pathname;
    if (path === '/index.html') path = '/';
    return 'https://calfresh-data.djconsults.com' + (path === '/' ? '/' : path);
  }

  function refreshedLabel() {
    if (typeof DATA_REFRESHED_LABEL === 'string' && DATA_REFRESHED_LABEL) return DATA_REFRESHED_LABEL;
    return '';
  }

  function packFamily(meta) {
    const fam = FAMILIES[meta.family] || { sources: [], notes: [] };
    const notes = (meta.notes && meta.notes.length) ? meta.notes.slice() : (fam.notes || []).slice();
    (meta.extraNotes || []).forEach(note => {
      if (note && notes.indexOf(note) === -1) notes.push(note);
    });
    return {
      sources: (meta.sources && meta.sources.length) ? meta.sources : fam.sources,
      notes: notes
    };
  }

  function elementsFor(spec) {
    if (spec.elements && spec.elements.length) return spec.elements;
    const fam = FAMILIES[spec.family];
    if (!fam || !fam.elements) return [];
    return typeof fam.elements === 'function' ? fam.elements(spec) : fam.elements;
  }

  function shortSourceName(name) {
    const text = String(name || '');
    if (text === 'CF296' || text.indexOf('CF296') === 0) return 'CF296';
    if (text === 'CF18' || text.indexOf('CF18') === 0 || text.indexOf('CF 18') === 0) return 'CF18';
    if (text === DASH || text.indexOf('CDSS Data Dashboard') === 0) return 'CDSS Data Dashboard';
    return text;
  }

  function sourceNamesFor(spec) {
    const names = [];
    elementsFor(spec).forEach(el => {
      const name = shortSourceName(el && el.source);
      if (name && names.indexOf(name) === -1) names.push(name);
    });
    if (names.length) return names;
    (spec.sources || []).forEach(src => {
      const name = shortSourceName(src && src.name);
      if (name && names.indexOf(name) === -1) names.push(name);
    });
    return names;
  }

  function sourcesForSpec(spec) {
    const wanted = {};
    sourceNamesFor(spec).forEach(name => { wanted[name] = true; });
    const pool = spec.sources || [];
    const picked = pool.filter(src => wanted[shortSourceName(src && src.name)]);
    return picked.length ? picked : pool;
  }

  // One label at the first county of a group line. A line that runs across
  // every county, such as California, is not a subgroup.
  function groupPointLabel(series, groups) {
    if (!series || !series.asLine || !groups || !groups.length) return null;
    const values = series.values || [];
    const idx = [];
    values.forEach((v, i) => { if (typeof v === 'number' && Number.isFinite(v)) idx.push(i); });
    if (idx.length < 2 || idx.length >= groups.length) return null;
    const text = groups[idx[0]];
    if (!text) return null;
    return { index: idx[0], text: text };
  }

  // One group spanning every county ("All counties") is not a subgroup label.
  function groupLabelsFromDatasets(datasets, n) {
    const ds = (datasets || []).find(d => Array.isArray(d._groupRanges) && d._groupRanges.length);
    if (!ds || !n) return null;
    const names = new Array(n).fill('');
    ds._groupRanges.forEach(g => {
      const name = g && g.name ? String(g.name) : '';
      if (!name || name === 'All counties') return;
      const start = g.start | 0;
      const end = g.end | 0;
      for (let i = start; i <= end && i < n; i++) if (i >= 0) names[i] = name;
    });
    const unique = [];
    names.forEach(name => { if (name && unique.indexOf(name) === -1) unique.push(name); });
    return unique.length >= 2 ? names : null;
  }

  function specFromChart(chart, meta) {
    meta = meta || {};
    const labels = ((chart && chart.data && chart.data.labels) || []).map(l => l == null ? '' : String(l));
    const datasets = (chart && chart.data && chart.data.datasets) || [];
    const series = [];
    datasets.forEach((ds, i) => {
      let hidden = false;
      try {
        const m = chart.getDatasetMeta(i);
        hidden = !!(m && m.hidden);
      } catch (err) { hidden = false; }
      if (hidden || ds.hidden) return;
      const observed = Array.isArray(ds._exportObserved) ? ds._exportObserved : null;
      const sparse = !!(observed && observed.some(Boolean) && observed.some(flag => !flag));
      const values = (ds.data || []).map((v, idx) => {
        if (observed && !observed[idx]) return null;
        if (v == null || v === '') return null;
        const n = typeof v === 'number' ? v : Number(v);
        return Number.isFinite(n) ? n : null;
      });
      const format = seriesFormat(ds, meta);
      const nativeBar = !!(chart.config && chart.config.type === 'bar');
      const overlayLine = nativeBar && (ds.type === 'line' || ds._statewideLine);
      const columnOnly = nativeBar && !!ds._exportColumn && !overlayLine;
      series.push({
        name: ds.label || 'Series',
        values: values,
        color: '#' + cssColorToHex(ds.borderColor || ds.backgroundColor),
        format: format,
        axis: ds.yAxisID === 'y1' ? 'right' : 'left',
        columnOnly: !!columnOnly,
        asLine: overlayLine,
        dash: !!(ds.borderDash && ds.borderDash.length),
        legendName: ds._legendName || '',
        legendSkip: !!ds._pngLegendSkip,
        marker: sparse
      });
    });
    (meta.extraColumns || []).forEach(col => {
      series.push({
        name: col.name,
        values: col.values || [],
        format: col.format || 'count',
        axis: 'left',
        columnOnly: true,
        color: '#555555'
      });
    });
    const fam = packFamily(meta);
    const snapshot = datasets.some(ds => Array.isArray(ds._exportObserved));
    if (snapshot) {
      fam.notes = fam.notes.concat([
        'A series CDSS publishes quarterly or once a year lists only the month it was published. The months in between are blank, not additional readings.'
      ]);
    }
    const about = ((meta.subtitle || '') + ' ' + (meta.title || '')).toLowerCase();
    if (meta.family === 'outcomes' && about.indexOf('student') !== -1) {
      fam.notes = fam.notes.concat(['Pended applications are still in process and are not in this mix.']);
    }
    if (meta.family === 'outcomes' && series.some(s => s.name === 'Denied')) {
      fam.notes = fam.notes.concat(['A month shown as Denied has no ineligible and procedural split.']);
    }
    return {
      title: (meta.title || '').trim() || 'Chart',
      subtitle: (meta.subtitle || '').trim(),
      filename: meta.filename,
      selection: meta.selection || [],
      categoryHeader: meta.categoryHeader || 'Month',
      categories: labels,
      series: series,
      chartKind: meta.chartKind || 'line',
      stacked: !!meta.stacked,
      noChart: !!meta.noChart,
      sources: fam.sources,
      notes: fam.notes,
      pngNotes: (meta.pngNotes || []).filter(Boolean),
      chartNote: meta.chartNote || '',
      family: meta.family || '',
      groups: groupLabelsFromDatasets(datasets, labels.length),
      yMax: yMaxFromChart(chart),
      excelLabels: !!meta.excelLabels,
      legendDates: !!meta.legendDates
    };
  }

  function chartSpecsFor(spec) {
    if (spec.noChart) return [];
    const n = spec.categories.length;
    if (!n) return [];
    const lastRow = n + 1;
    const cats = "'Data'!$A$2:$A$" + lastRow;
    function specsFor(indexes, title, kind) {
      if (!indexes.length) return [];
      const formats = indexes.map(i => spec.series[i].format);
      const negative = indexes.some(i => (spec.series[i].values || []).some(v => typeof v === 'number' && v < 0));
      const type = kind === 'bar' ? 'bar' : (kind === 'area' ? 'area' : (kind === 'column' ? 'column' : 'line'));
      return [{
        type: type,
        title: title,
        sheet: 'Chart',
        categories: cats,
        categoryLabels: spec.categories.slice(),
        stacked: !!spec.stacked && kind !== 'line',
        horizontal: kind === 'bar',
        legend: indexes.length > 1 ? 'b' : false,
        numberFormat: axisFormat(formats),
        gapWidth: spec.stacked ? 40 : 70,
        overlap: null,
        yMin: negative ? null : 0,
        yMax: spec.yMax != null ? spec.yMax : null,
        tickLblPos: negative ? 'low' : 'nextTo',
        dataLabels: !!spec.excelLabels && n <= 8,
        width: 720,
        height: 360,
        series: indexes.map(i => ({
          name: spec.series[i].name,
          nameRef: "'Data'!$" + colLetter(i + 1) + '$1',
          ref: "'Data'!$" + colLetter(i + 1) + '$2:$' + colLetter(i + 1) + '$' + lastRow,
          values: spec.series[i].values,
          pointLabel: groupPointLabel(spec.series[i], spec.groups),
          color: spec.series[i].color,
          dash: !!spec.series[i].dash,
          legendName: spec.series[i].legendName || '',
          legendSkip: !!spec.series[i].legendSkip,
          marker: !!spec.series[i].marker,
          asLine: !!spec.series[i].asLine
        }))
      }];
    }
    const left = [];
    const right = [];
    spec.series.forEach((s, i) => {
      if (s.columnOnly) return;
      if (s.axis === 'right') right.push(i);
      else left.push(i);
    });
    const kind = spec.chartKind || 'line';
    const withSubtitle = title => spec.subtitle ? title + '\n' + spec.subtitle : title;
    const out = specsFor(left, withSubtitle(spec.title), kind);
    if (right.length) {
      const rightTitle = spec.title + ' — ' + right.map(i => spec.series[i].name).join(', ');
      out.push.apply(out, specsFor(right, withSubtitle(rightTitle), 'line'));
    }
    return out;
  }

  function writeSheet(wb, spec, chartNote) {
    const chart = wb.addWorksheet('Chart');
    const data = wb.addWorksheet('Data');
    const sources = wb.addWorksheet('Sources');

    chart.getCell('A1').value = spec.title;
    chart.getCell('A1').font = { name: 'Calibri', bold: true, size: 16, color: { argb: 'FF1F2430' } };
    chart.getColumn(1).width = 88;
    let noteRow = 2;
    if (spec.subtitle) {
      chart.getCell('A2').value = spec.subtitle;
      chart.getCell('A2').font = { name: 'Calibri', size: 12, color: { argb: 'FF6A6A6A' } };
      chart.getCell('A2').alignment = { wrapText: true };
      noteRow = 3;
    }
    const sheetNote = [chartNote, spec.chartNote].filter(Boolean).join(' ');
    if (sheetNote) {
      chart.getCell(noteRow, 1).value = sheetNote;
      chart.getCell(noteRow, 1).alignment = { wrapText: true };
    }

    const headers = [spec.categoryHeader || 'Month'].concat(spec.series.map(s => s.name));
    headers.forEach((h, i) => {
      const cell = data.getCell(1, i + 1);
      cell.value = h;
      cell.font = { bold: true };
    });
    spec.categories.forEach((label, r) => {
      const cell = data.getCell(r + 2, 1);
      cell.value = label;
      cell.numFmt = '@';
      spec.series.forEach((s, c) => {
        const valueCell = data.getCell(r + 2, c + 2);
        const v = s.values[r];
        if (v == null || !Number.isFinite(v)) valueCell.value = null;
        else {
          valueCell.value = v;
          if (NUM_FMT[s.format]) valueCell.numFmt = NUM_FMT[s.format];
        }
      });
    });
    data.getColumn(1).width = 28;
    for (let c = 0; c < spec.series.length; c++) data.getColumn(c + 2).width = 22;
    data.views = [{ state: 'frozen', ySplit: 1 }];

    let row = 1;
    function addLine(label, value) {
      sources.getCell(row, 1).value = label;
      sources.getCell(row, 1).font = { bold: true };
      sources.mergeCells(row, 2, row, 4);
      sources.getCell(row, 2).value = value;
      sources.getCell(row, 2).alignment = { wrapText: true };
      row += 1;
    }
    function addLink(label, text, url) {
      sources.getCell(row, 1).value = label;
      sources.getCell(row, 1).font = { bold: true };
      sources.mergeCells(row, 2, row, 4);
      const cell = sources.getCell(row, 2);
      cell.value = { text: text, hyperlink: url };
      cell.font = { color: { argb: 'FF2C5985' }, underline: true };
      row += 1;
    }
    addLine('Chart', spec.title);
    (spec.selection || []).forEach(line => addLine('Showing', line));
    sourcesForSpec(spec).forEach(src => {
      if (src.url) addLink('Source', src.name, src.url);
      else addLine('Source', src.name);
      if (src.aclUrl) addLink('How counties complete it', src.aclName, src.aclUrl);
    });
    const elements = elementsFor(spec);
    if (elements.length) {
      row += 1;
      ['Data element', 'Source', 'Tab', 'Column or calculation'].forEach((label, i) => {
        const cell = sources.getCell(row, i + 1);
        cell.value = label;
        cell.font = { name: 'Calibri', bold: true, color: { argb: 'FF1F2430' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F4F4' } };
      });
      row += 1;
      elements.forEach(item => {
        [item.element, item.source, item.tab, item.detail].forEach((value, i) => {
          const cell = sources.getCell(row, i + 1);
          cell.value = value || '';
          cell.alignment = { wrapText: true, vertical: 'top' };
        });
        row += 1;
      });
    }
    (spec.notes || []).forEach(line => addLine('Note', line));
    const refreshed = refreshedLabel();
    if (refreshed) addLine('Data sources last refreshed', refreshed);
    addLine('Credit', 'This Excel file was downloaded from the CalFresh Data Explorer by Diana Jensen.');
    const url = pageUrl();
    if (url) addLink('CalFresh Data Explorer', url, url);
    addLink('Diana Jensen', 'djconsults.com', 'https://www.djconsults.com');
    sources.getColumn(1).width = 42;
    sources.getColumn(2).width = 28;
    sources.getColumn(3).width = 16;
    sources.getColumn(4).width = 72;
    return { chart: chart, data: data, sources: sources };
  }

  async function buildXlsx(spec, engines) {
    const ExcelJS = engines.ExcelJS;
    const chartsheet = engines.chartsheet;
    const charts = chartSpecsFor(spec);
    async function workbookBuffer(note) {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'CalFresh Data Explorer';
      writeSheet(wb, spec, note);
      const raw = await wb.xlsx.writeBuffer();
      return raw;
    }
    let buffer = await workbookBuffer('');
    if (!charts.length || !chartsheet) return buffer;
    try {
      let charted = await chartsheet.addCharts(buffer, charts);
      const check = await chartsheet.validate(charted);
      if (!check.valid) {
        return workbookBuffer('A native chart could not be added for this layout. The Data sheet has every plotted value.');
      }
      // Place the charts under the title. addCharts anchors at its default cell;
      // re-add with explicit anchors so two charts do not sit on top of each other.
      return charted;
    } catch (err) {
      return workbookBuffer('A native chart could not be added for this layout. The Data sheet has every plotted value.');
    }
  }

  // chartsheet's default anchor stacks every chart at the same cell. Add them
  // one at a time with a row offset so a right-axis chart sits below the first.
  async function buildXlsxPlaced(spec, engines) {
    const ExcelJS = engines.ExcelJS;
    const chartsheet = engines.chartsheet;
    const charts = chartSpecsFor(spec).map((c, i) => {
      c.anchor = { col: 0, row: (spec.chartNote ? 4 : 3) + i * 22 };
      return c;
    });
    async function workbookBuffer(note) {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'CalFresh Data Explorer';
      const sheets = writeSheet(wb, spec, note);
      const creditRow = 3 + charts.length * 22 + 1;
      sheets.chart.getCell(creditRow, 1).value = {
        text: 'This Excel file was downloaded from the CalFresh Data Explorer by Diana Jensen',
        hyperlink: pageUrl() || 'https://www.djconsults.com'
      };
      sheets.chart.getCell(creditRow, 1).font = { color: { argb: 'FF2C5985' }, underline: true };
      return wb.xlsx.writeBuffer();
    }
    const buffer = await workbookBuffer('');
    if (!charts.length || !chartsheet) return buffer;
    try {
      const charted = await chartsheet.addCharts(buffer, charts);
      const check = await chartsheet.validate(charted);
      if (!check.valid) {
        return workbookBuffer('A native chart could not be added for this layout. The Data sheet has every plotted value.');
      }
      return charted;
    } catch (err) {
      return workbookBuffer('A native chart could not be added for this layout. The Data sheet has every plotted value.');
    }
  }

  function filenameFor(spec) {
    if (spec.filename) return spec.filename;
    return slug(spec.title);
  }

  let enginesPromise = null;
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const sel = 'script[data-download-src="' + src + '"]';
      const found = document.querySelector(sel);
      if (found && found.dataset.loaded === '1') { resolve(); return; }
      if (found) {
        found.addEventListener('load', () => resolve(), { once: true });
        found.addEventListener('error', () => reject(new Error('Could not load ' + src)), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.dataset.downloadSrc = src;
      s.onload = () => { s.dataset.loaded = '1'; resolve(); };
      s.onerror = () => reject(new Error('Could not load ' + src));
      document.head.appendChild(s);
    });
  }
  function hostGlobal() {
    if (typeof globalThis !== 'undefined') return globalThis;
    if (typeof window !== 'undefined') return window;
    return this;
  }
  function ensureEngines() {
    if (enginesPromise) return enginesPromise;
    enginesPromise = (async () => {
      try {
        const host = hostGlobal();
        if (!host.ExcelJS) await loadScript('vendor/exceljs.min.js');
        if (!host.chartsheet) await loadScript('vendor/chartsheet.js?v=20261215e');
        if (!host.ExcelJS || !host.chartsheet) throw new Error('Excel download did not load.');
        return { ExcelJS: host.ExcelJS, chartsheet: host.chartsheet };
      } catch (err) {
        enginesPromise = null;
        throw err;
      }
    })();
    return enginesPromise;
  }

  function triggerDownload(bytes, filename) {
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = filename + '.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const DOWNLOAD_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<path fill="currentColor" d="M12 3a1 1 0 0 1 1 1v8.59l2.3-2.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42l2.3 2.3V4a1 1 0 0 1 1-1z"/>' +
    '<path fill="currentColor" d="M5 18a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H6a1 1 0 0 1-1-1z"/>' +
    '</svg>';

  let menuDocBound = false;

  function closeDownloadMenus(except) {
    document.querySelectorAll('.chart-download.is-open').forEach(menu => {
      if (menu === except) return;
      menu.classList.remove('is-open');
      const btn = menu.querySelector('.chart-download-btn');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  }

  function bindDownloadMenus() {
    if (menuDocBound || typeof document === 'undefined') return;
    menuDocBound = true;
    document.addEventListener('click', event => {
      if (!event.target.closest('.chart-download')) closeDownloadMenus(null);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeDownloadMenus(null);
    });
  }

  function menuStatus(menu, text) {
    const status = menu && menu.querySelector('.chart-download-status');
    if (status) status.textContent = text || '';
  }

  function chartPlot(anchor) {
    if (!anchor) return null;
    const inside = anchor.closest('.chart-plot');
    if (inside) return inside;
    const root = anchor.closest('.brief-block, .card, aside') || anchor.parentElement;
    return root && root.querySelector('.chart-plot');
  }

  function mountFrame(anchor) {
    const plot = chartPlot(anchor);
    if (plot) return plot;
    const aside = anchor.closest('aside');
    if (aside) return aside;
    return anchor.parentElement || anchor;
  }

  function widestStackedFrame(anchor) {
    const plot = anchor.closest('[data-download-group]');
    if (!plot || plot.getAttribute('data-download-group-layout') !== 'stack') return null;
    const members = document.querySelectorAll('[data-download-group="' + plot.dataset.downloadGroup + '"]');
    let best = null;
    let bestW = 0;
    members.forEach(member => {
      const w = member.offsetWidth || 0;
      if (w >= bestW) { bestW = w; best = member; }
    });
    return best;
  }

  function captureFrame(anchor) {
    const plot = anchor.closest('.chart-plot');
    if (plot) return plot;
    const aside = anchor.closest('aside');
    if (aside) return aside;
    const id = anchor.getAttribute && anchor.getAttribute('aria-controls');
    const panel = id && document.getElementById(id);
    if (panel) return panel;
    return chartPlot(anchor) || anchor.parentElement || anchor;
  }

  function sourceLine(spec) {
    const names = sourceNamesFor(spec);
    if (!names.length) return '';
    if (names.length === 1) return 'Source: ' + names[0] + '.';
    return 'Sources: ' + names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] + '.';
  }

  function chartSourceLine(chart) {
    if (chart.source) return 'Source: ' + chart.source + '.';
    return sourceLine(chart.spec);
  }

  function pngFooter(spec, options) {
    options = options || {};
    const footer = document.createElement('div');
    footer.className = 'chart-png-footer';
    const charts = options.charts || [];
    if (charts.length > 1) {
      charts.forEach(chart => {
        const source = chartSourceLine(chart);
        if (!chart.title && !source) return;
        const line = document.createElement('p');
        line.textContent = (chart.title ? chart.title + '. ' : '') + source;
        footer.appendChild(line);
      });
    } else {
      const source = sourceLine(spec);
      if (source) {
        const line = document.createElement('p');
        line.textContent = source;
        footer.appendChild(line);
      }
    }
    const credit = document.createElement('p');
    const url = pageUrl();
    credit.appendChild(document.createTextNode(charts.length > 1 ? 'These charts came from the ' : 'This chart came from the '));
    const link = document.createElement('a');
    link.href = url || 'https://www.djconsults.com';
    link.textContent = 'CalFresh Data Explorer';
    credit.appendChild(link);
    footer.appendChild(credit);
    return footer;
  }

  function footerCharts(members, spec) {
    const charts = [];
    (members || []).forEach(member => {
      const menu = member.querySelector && member.querySelector('.chart-download');
      const memberSpec = (menu && menu._spec) || spec;
      const heading = member.getAttribute && member.getAttribute('data-download-heading');
      const titleEl = member.querySelector && member.querySelector('h2, h3, h4, .chart-plot-title');
      const title = (heading || (memberSpec && memberSpec.title) || (titleEl ? titleEl.textContent : '') || '').replace(/\s+/g, ' ').trim();
      const subtitle = ((memberSpec && memberSpec.subtitle) || '').replace(/\s+/g, ' ').trim();
      const source = member.getAttribute && member.getAttribute('data-png-source');
      if (!title && !(memberSpec && sourceNamesFor(memberSpec).length) && !source) return;
      const lineTitle = title && subtitle ? title + ' — ' + subtitle : (title || subtitle);
      charts.push({ title: lineTitle, spec: memberSpec, source: source || '' });
    });
    return charts;
  }

  function nearbySubtitle(anchor, frame) {
    const root = anchor.closest('.brief-block, .card') || anchor.parentElement;
    if (!root || frame.contains(anchor) && frame.querySelector('.caption, .brief-sentence')) return '';
    const sentence = root.querySelector(':scope > .brief-sentence');
    if (sentence && sentence.textContent.trim()) return sentence.textContent.trim();
    const cap = root.querySelector(':scope > .caption');
    if (cap && !frame.contains(cap)) return cap.textContent.trim();
    return '';
  }

  const PNG_STRIP = 'button, select, input, textarea, .info-tip, .chart-hover, .chart-download, .sr-only, .brief-handle, .brief-reset, .drill-toggle, .range-btn, .layer-toggle, [data-download-omit]';

  function chartBitmap(canvas) {
    const chart = (typeof Chart !== 'undefined' && Chart.getChart) ? Chart.getChart(canvas) : null;
    const prevRatio = chart ? chart.options.devicePixelRatio : null;
    const prevAnimation = chart ? chart.options.animation : null;
    let url = '';
    try {
      if (chart) {
        chart.options.animation = false;
        chart.options.devicePixelRatio = 3;
        chart.resize();
      }
      url = canvas.toDataURL('image/png');
    } catch (err) {
      url = '';
    }
    const box = { url: url, width: canvas.clientWidth, height: canvas.clientHeight };
    if (chart) {
      if (prevRatio == null) delete chart.options.devicePixelRatio;
      else chart.options.devicePixelRatio = prevRatio;
      chart.options.animation = prevAnimation;
      chart.resize();
    }
    return box;
  }

  function prepareClone(live, clone) {
    clone.hidden = false;
    clone.removeAttribute('hidden');
    clone.querySelectorAll('[hidden]').forEach(el => el.remove());
    const shots = [];
    live.querySelectorAll('canvas').forEach(canvas => {
      if (canvas.closest('[hidden]')) return;
      shots.push(chartBitmap(canvas));
    });
    clone.querySelectorAll(PNG_STRIP).forEach(el => {
      if (el.closest('.line-legend')) return;
      el.remove();
    });
    clone.querySelectorAll('.chart-holder, .chart-plot').forEach(el => {
      el.style.overflow = 'visible';
    });
    clone.querySelectorAll('[data-download-title]').forEach(el => {
      const text = el.getAttribute('data-download-title');
      if (!text) return;
      const metric = el.querySelector('.chart-plot-metric');
      if (metric) metric.textContent = text;
      else if (!el.classList.contains('chart-plot')) el.textContent = text;
    });
    let n = 0;
    clone.querySelectorAll('canvas').forEach(canvas => {
      const shot = shots[n] || { url: '', width: 0, height: 0 };
      n += 1;
      const img = document.createElement('img');
      img.className = 'chart-png-bitmap';
      img.alt = '';
      img.src = shot.url;
      if (shot.width) img.style.width = shot.width + 'px';
      if (shot.height) img.style.height = shot.height + 'px';
      const holder = canvas.parentElement;
      if (holder && shot.height) {
        holder.style.height = shot.height + 'px';
        holder.style.minHeight = shot.height + 'px';
      }
      canvas.replaceWith(img);
    });
  }

  const PNG_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function pngMonth(raw) {
    const match = String(raw || '').match(/^(\d{4})-(\d{2})/);
    if (!match) return String(raw || '');
    return PNG_MONTHS[Number(match[2]) - 1] + ' ' + match[1];
  }

  function categoriesAreMonths(labels) {
    return !!(labels && labels.length && /^\d{4}-\d{2}/.test(String(labels[0] || '')));
  }

  function lastPublished(ds) {
    const observed = Array.isArray(ds._exportObserved) ? ds._exportObserved : null;
    const data = ds.data || [];
    for (let i = data.length - 1; i >= 0; i--) {
      if (observed && !observed[i]) continue;
      const v = data[i];
      if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) continue;
      const n = typeof v === 'number' ? v : Number(v);
      if (!isFinite(n)) continue;
      return { value: n, index: i };
    }
    return null;
  }

  function legendSwatch(color, dashed, filled) {
    const swatch = document.createElement('span');
    swatch.className = 'chart-png-swatch' + (dashed ? ' is-dashed' : '') + (filled ? ' is-fill' : '');
    swatch.style.color = color;
    if (filled) swatch.style.background = color;
    return swatch;
  }

  function chartInFrame(frame) {
    const canvas = frame && frame.querySelector('canvas');
    return canvas && typeof Chart !== 'undefined' && Chart.getChart ? Chart.getChart(canvas) : null;
  }

  function labeledOnCanvas(chart) {
    return !!(chart && chart.options && chart.options.plugins && chart.options.plugins.stackBandLabels);
  }

  function lumpedDenialNote(frame) {
    const chart = chartInFrame(frame);
    if (!chart) return '';
    const denied = (chart.data.datasets || []).find(ds => ds && ds.label === 'Denied');
    if (!denied) return '';
    const shown = (denied.data || []).some(v => typeof v === 'number' && isFinite(v) && v > 0.05);
    if (!shown) return '';
    return 'A month labeled Denied has no ineligible and procedural split.';
  }

  function pngLegend(frame, spec) {
    const chart = chartInFrame(frame);
    if (!chart) return null;
    const labels = chart.data.labels || [];
    const months = categoriesAreMonths(labels);
    const barChart = chart.config.type === 'bar';
    const bandsLabeled = labeledOnCanvas(chart);
    const list = document.createElement('ul');
    list.className = 'chart-png-legend';
    let signed = false;
    const fills = [];
    const lines = [];
    chart.data.datasets.forEach((ds, i) => {
      let visible = true;
      try { visible = chart.isDatasetVisible(i); } catch (err) { visible = true; }
      if (!visible || ds._pngLegendSkip) return;
      const overlayLine = barChart && (ds.type === 'line' || ds._statewideLine);
      if (barChart && !overlayLine) {
        if (ds._bucketBars) signed = true;
        else if (typeof ds.backgroundColor === 'string') fills.push(ds);
        return;
      }
      if (bandsLabeled && ds.fill && !overlayLine) return;
      lines.push(ds);
    });
    function addItem(ds, filled) {
      const item = document.createElement('li');
      const color = '#' + cssColorToHex(ds.borderColor || ds.backgroundColor);
      const dashed = !!(ds.borderDash && ds.borderDash.length);
      item.appendChild(legendSwatch(color, dashed && !filled, filled));
      const name = document.createElement('span');
      let text = ds._legendName || ds.label || 'Series';
      if (spec && spec.legendDates && !filled) {
        const last = lastPublished(ds);
        if (last && months && last.index < labels.length - 1) {
          text += ' (' + pngMonth(labels[last.index]) + ')';
        }
      }
      name.textContent = text;
      item.appendChild(name);
      list.appendChild(item);
    }
    if (signed) {
      [['Decrease', '#b5533f'], ['Increase', '#4BA5BA']].forEach(pair => {
        const item = document.createElement('li');
        item.appendChild(legendSwatch(pair[1], false, true));
        const name = document.createElement('span');
        name.textContent = pair[0];
        item.appendChild(name);
        list.appendChild(item);
      });
    }
    fills.slice().reverse().forEach(ds => addItem(ds, true));
    lines.forEach(ds => addItem(ds, false));
    return list.childNodes.length ? list : null;
  }

  function pngNotesBlock(spec) {
    const notes = (spec && spec.pngNotes) || [];
    if (!notes.length) return null;
    const block = document.createElement('div');
    block.className = 'chart-png-notes';
    notes.forEach(text => {
      const p = document.createElement('p');
      p.textContent = text;
      block.appendChild(p);
    });
    return block;
  }

  function placeCaption(root, spec) {
    if (!root || !spec || !spec.subtitle) return;
    if (root.querySelector('.caption')) return;
    const title = root.querySelector('h2, h3, h4, .chart-png-title, .chart-plot-title');
    const p = document.createElement('p');
    p.className = 'caption';
    p.textContent = spec.subtitle;
    const head = title && title.closest('.chart-plot-head');
    if (head && head.parentNode) head.parentNode.insertBefore(p, head.nextSibling);
    else if (title && title.parentNode) title.parentNode.insertBefore(p, title.nextSibling);
    else root.insertBefore(p, root.firstChild);
  }

  function appendLegend(clone, frame, spec) {
    clone.querySelectorAll('.line-legend, .timeliness-legend, .qc-legend').forEach(el => el.remove());
    const legend = pngLegend(frame, spec);
    if (legend) clone.appendChild(legend);
    const notes = pngNotesBlock(spec);
    if (notes) clone.appendChild(notes);
    const lumped = lumpedDenialNote(frame);
    if (lumped) {
      const p = document.createElement('p');
      p.className = 'chart-png-notes';
      p.textContent = lumped;
      clone.appendChild(p);
    }
  }

  function buildSnapshot(anchor, spec, frameOverride) {
    const frame = frameOverride || captureFrame(anchor);
    const sheet = document.createElement('div');
    sheet.className = 'chart-png-sheet';
    const titleInFrame = frame.contains(anchor) && frame.querySelector('h2, h3, h4, .chart-plot-title');
    if (!titleInFrame) {
      const h = document.createElement('h2');
      h.className = 'chart-png-title';
      h.textContent = (spec.title || (anchor.textContent || '')).trim();
      sheet.appendChild(h);
      const subtitle = nearbySubtitle(anchor, frame);
      if (subtitle) {
        const p = document.createElement('p');
        p.className = 'caption';
        p.textContent = subtitle;
        sheet.appendChild(p);
      }
    }
    const clone = frame.cloneNode(true);
    prepareClone(frame, clone);
    placeCaption(clone, spec);
    appendLegend(clone, frame, spec);
    sheet.appendChild(clone);
    if (!sheet.querySelector('.caption')) placeCaption(sheet, spec);
    sheet.appendChild(pngFooter(spec));
    return sheet;
  }

  const DOWNLOAD_SETS = {
    'participation-top': { label: 'PNG image, total & change', layout: 'stack', min: 2 },
    'participation-all': { label: 'PNG image, all participation charts', layout: 'stack', min: 2 },
    'churn-due': {
      label: 'PNG image, all Recert / SAR 7 Outcomes charts',
      layout: 'stack',
      min: 1,
      revealHidden: true
    },
    timeliness: {
      label: 'PNG image, all timeliness charts',
      layout: 'stack',
      min: 2,
      revealHidden: true,
      widthFrom: '.timeliness-plots'
    }
  };

  function nextFrame() {
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  function setsFor(anchor) {
    const el = anchor && anchor.closest('[data-download-sets], [data-download-group]');
    if (!el) return [];
    const names = [];
    (el.dataset.downloadSets || '').split(/\s+/).forEach(name => {
      if (name && names.indexOf(name) === -1) names.push(name);
    });
    if (el.dataset.downloadGroup && names.indexOf(el.dataset.downloadGroup) === -1) names.push(el.dataset.downloadGroup);
    return names;
  }

  function membersOf(name) {
    return Array.from(document.querySelectorAll('[data-download-sets], [data-download-group]')).filter(el => {
      const sets = (el.dataset.downloadSets || '').split(/\s+/);
      return sets.indexOf(name) !== -1 || el.dataset.downloadGroup === name;
    });
  }

  function configFor(name) {
    if (DOWNLOAD_SETS[name]) return DOWNLOAD_SETS[name];
    const el = membersOf(name)[0];
    return {
      label: (el && el.getAttribute('data-download-group-label')) || 'PNG image, all columns',
      layout: (el && el.getAttribute('data-download-group-layout')) || 'row',
      min: 2,
      revealHidden: false
    };
  }

  function memberIsInView(el, revealHidden) {
    let node = el;
    while (node && node !== document.body) {
      if (node.hidden) {
        if (!revealHidden) return false;
      } else if (window.getComputedStyle(node).display === 'none') {
        return false;
      }
      node = node.parentElement;
    }
    return true;
  }

  function revealMembers(members) {
    const touched = [];
    members.forEach(member => {
      let node = member.parentElement;
      while (node && node !== document.body) {
        if (node.hidden && touched.indexOf(node) === -1) {
          touched.push(node);
          node.hidden = false;
        }
        node = node.parentElement;
      }
    });
    return () => touched.forEach(node => { node.hidden = true; });
  }

  function resizeMemberCharts(members) {
    members.forEach(member => {
      member.querySelectorAll('canvas').forEach(canvas => {
        const chart = (typeof Chart !== 'undefined' && Chart.getChart) ? Chart.getChart(canvas) : null;
        if (chart) chart.resize();
      });
    });
  }

  function sheetFromMembers(members, spec, layout) {
    const sheet = document.createElement('div');
    sheet.className = 'chart-png-sheet';
    const row = document.createElement('div');
    row.className = 'chart-png-columns';
    if (layout === 'stack') {
      row.style.display = 'flex';
      row.style.flexDirection = 'column';
      row.style.gap = '20px';
    } else {
      row.style.gridTemplateColumns = 'repeat(' + members.length + ', minmax(0, 1fr))';
    }
    members.forEach(member => {
      const clone = member.cloneNode(true);
      const heading = member.getAttribute('data-download-heading');
      if (heading) {
        const h = document.createElement('h3');
        h.className = 'chart-png-title';
        h.textContent = heading;
        clone.insertBefore(h, clone.firstChild);
      }
      prepareClone(member, clone);
      const menu = member.querySelector('.chart-download');
      const memberSpec = (menu && menu._spec) || spec;
      placeCaption(clone, memberSpec);
      appendLegend(clone, member, memberSpec);
      row.appendChild(clone);
    });
    sheet.appendChild(row);
    sheet.appendChild(pngFooter(spec, { charts: footerCharts(members, spec) }));
    return sheet;
  }

  function buildGroupSnapshot(anchor, spec) {
    const name = setsFor(anchor)[0];
    if (!name) return null;
    const cfg = configFor(name);
    const members = membersOf(name).filter(el => memberIsInView(el, !!cfg.revealHidden));
    const min = cfg.min == null ? 2 : cfg.min;
    if (members.length < min) return null;
    return sheetFromMembers(members, spec, cfg.layout);
  }

  function ensurePng() {
    if (hostGlobal().htmlToImage) return Promise.resolve(hostGlobal().htmlToImage);
    return loadScript('vendor/html-to-image.js?v=20261202').then(() => {
      if (!hostGlobal().htmlToImage) throw new Error('PNG download did not load.');
      return hostGlobal().htmlToImage;
    });
  }

  function triggerUrlDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function downloadCapturedGroup(capture, spec, menu) {
    const built = await capture();
    const sheet = built && built.sheet;
    if (!sheet) throw new Error('Nothing to download.');
    const width = (built && built.width) || sheet.offsetWidth || 900;
    const host = document.createElement('div');
    host.className = 'chart-png-host';
    host.style.cssText = 'position:fixed;left:-16000px;top:0;width:' + width + 'px;background:#fff;';
    host.appendChild(sheet);
    document.body.appendChild(host);
    try {
      const plots = Array.from(sheet.querySelectorAll('.chart-plot'));
      plots.forEach(plot => appendLegend(plot, plot, spec));
      if (!sheet.querySelector('.chart-png-footer')) {
        sheet.appendChild(pngFooter(spec, { charts: footerCharts(plots, spec) }));
      }
      sheet.querySelectorAll('canvas').forEach(canvas => {
        const shot = chartBitmap(canvas);
        const img = document.createElement('img');
        img.className = 'chart-png-bitmap';
        img.alt = '';
        img.src = shot.url;
        if (shot.width) img.style.width = shot.width + 'px';
        if (shot.height) img.style.height = shot.height + 'px';
        const holder = canvas.parentElement;
        if (holder && shot.height) {
          holder.style.height = shot.height + 'px';
          holder.style.minHeight = shot.height + 'px';
        }
        canvas.replaceWith(img);
      });
      const htmlToImage = await ensurePng();
      const dataUrl = await htmlToImage.toPng(sheet, {
        backgroundColor: '#ffffff',
        pixelRatio: 3,
        skipFonts: true,
        cacheBust: false
      });
      triggerUrlDownload(dataUrl, filenameFor(spec) + '.png');
      menuStatus(menu, '');
    } finally {
      host.remove();
      if (built.cleanup) built.cleanup();
    }
  }

  function groupPixelWidth(anchor, members, layout, cfg) {
    if (cfg && cfg.widthFrom && anchor) {
      const box = anchor.closest(cfg.widthFrom);
      if (box && box.offsetWidth) return box.offsetWidth;
    }
    if (layout !== 'stack' && anchor) {
      const grid = anchor.closest('.outcome-grid');
      if (grid && grid.offsetWidth) return grid.offsetWidth;
    }
    let best = 0;
    members.forEach(member => {
      const w = member.offsetWidth || 0;
      if (w > best) best = w;
    });
    if (best) return best;
    const frame = anchor && captureFrame(anchor);
    return (frame && frame.offsetWidth) || 900;
  }

  async function widenStackedMembers(members, width) {
    const stage = document.createElement('div');
    stage.setAttribute('aria-hidden', 'true');
    stage.style.cssText = 'position:fixed;left:-16000px;top:0;width:' + width + 'px;background:#fff;';
    const parked = [];
    members.forEach(member => {
      const current = member.getBoundingClientRect().width || member.offsetWidth || 0;
      if (!width || current >= width - 12) return;
      const holders = Array.from(member.querySelectorAll('.chart-holder')).map(holder => ({
        el: holder,
        height: holder.getBoundingClientRect().height || holder.offsetHeight || 0
      }));
      parked.push({ member: member, parent: member.parentNode, next: member.nextSibling, holders: holders });
    });
    if (!parked.length) return function () {};
    document.body.appendChild(stage);
    parked.forEach(item => {
      stage.appendChild(item.member);
      item.member.style.width = width + 'px';
      item.holders.forEach(holder => {
        if (!holder.height) return;
        holder.el.style.height = holder.height + 'px';
        holder.el.style.minHeight = holder.height + 'px';
      });
    });
    resizeMemberCharts(parked.map(item => item.member));
    await nextFrame();
    return function () {
      parked.forEach(item => {
        item.member.style.width = '';
        item.holders.forEach(holder => {
          holder.el.style.height = '';
          holder.el.style.minHeight = '';
        });
        if (item.parent) item.parent.insertBefore(item.member, item.next);
      });
      stage.remove();
      resizeMemberCharts(parked.map(item => item.member));
    };
  }

  async function downloadSet(name, spec, anchor, menu) {
    const cfg = configFor(name);
    const members = membersOf(name).filter(el => memberIsInView(el, !!cfg.revealHidden));
    if (!members.length) throw new Error('Nothing to download.');
    const restore = cfg.revealHidden ? revealMembers(members) : null;
    let restoreWidth = null;
    try {
      if (restore) {
        await nextFrame();
        resizeMemberCharts(members);
        await nextFrame();
      }
      if (cfg.layout === 'stack') {
        restoreWidth = await widenStackedMembers(members, groupPixelWidth(anchor, members, cfg.layout, cfg));
      }
      const sheet = sheetFromMembers(members, spec, cfg.layout);
      const width = groupPixelWidth(anchor, members, cfg.layout, cfg);
      const host = document.createElement('div');
      host.className = 'chart-png-host';
      host.style.width = width + 'px';
      host.appendChild(sheet);
      document.body.appendChild(host);
      try {
        const htmlToImage = await ensurePng();
        const dataUrl = await htmlToImage.toPng(sheet, {
          backgroundColor: '#ffffff',
          pixelRatio: 3,
          skipFonts: true,
          cacheBust: false
        });
        triggerUrlDownload(dataUrl, filenameFor(spec) + '.png');
        menuStatus(menu, '');
      } finally {
        host.remove();
      }
    } finally {
      if (restoreWidth) restoreWidth();
      if (restore) restore();
    }
  }

  async function downloadPng(spec, anchor, menu, options) {
    options = options || {};
    const sheet = options.group ? (buildGroupSnapshot(anchor, spec) || buildSnapshot(anchor, spec)) : buildSnapshot(anchor, spec, options.frame);
    const frame = options.group
      ? (anchor.closest('.outcome-grid') || widestStackedFrame(anchor) || captureFrame(anchor))
      : (options.frame || captureFrame(anchor));
    const width = (frame && frame.offsetWidth) || 560;
    const host = document.createElement('div');
    host.className = 'chart-png-host';
    host.style.width = width + 'px';
    host.appendChild(sheet);
    document.body.appendChild(host);
    try {
      const htmlToImage = await ensurePng();
      const dataUrl = await htmlToImage.toPng(sheet, {
        backgroundColor: '#ffffff',
        pixelRatio: 3,
        skipFonts: true,
        cacheBust: false
      });
      triggerUrlDownload(dataUrl, filenameFor(spec) + '.png');
      menuStatus(menu, '');
    } finally {
      host.remove();
    }
  }

  async function downloadSpec(spec, menu) {
    if (!spec) return;
    const button = menu && menu.querySelector('.chart-download-btn');
    if (button) button.disabled = true;
    menuStatus(menu, 'Preparing the Excel file…');
    try {
      const engines = await ensureEngines();
      const bytes = await buildXlsxPlaced(spec, engines);
      triggerDownload(bytes, filenameFor(spec));
      menuStatus(menu, '');
    } catch (err) {
      menuStatus(menu, 'Could not download.');
      if (typeof console !== 'undefined') console.error(err);
    } finally {
      if (button) button.disabled = false;
    }
  }

  function extraItems(menu) {
    const items = [];
    if (menu._groupCapture && menu._groupLabel) {
      items.push({ label: menu._groupLabel, capture: true });
    }
    setsFor(menu._anchor).forEach(name => {
      const cfg = configFor(name);
      const count = membersOf(name).filter(el => memberIsInView(el, !!cfg.revealHidden)).length;
      const min = cfg.min == null ? 2 : cfg.min;
      if (count >= min) items.push({ label: cfg.label, set: name });
    });
    return items;
  }

  function paintExtras(menu) {
    if (!menu || !menu._anchor) return;
    const box = menu.querySelector('.chart-download-extras');
    if (!box) return;
    box.innerHTML = '';
    extraItems(menu).forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chart-download-extra';
      btn.setAttribute('role', 'menuitem');
      btn.textContent = item.label;
      if (item.set) btn.setAttribute('data-set', item.set);
      if (item.capture) btn.setAttribute('data-capture', '1');
      box.appendChild(btn);
    });
  }

  function pin(anchor, spec, meta) {
    if (!anchor || typeof document === 'undefined') return;
    bindDownloadMenus();
    const frame = mountFrame(anchor);
    if (frame && getComputedStyle(frame).position === 'static') frame.style.position = 'relative';
    let menu = frame.querySelector(':scope > .chart-download');
    if (!menu) {
      menu = document.createElement('div');
      menu.className = 'chart-download';
      menu.innerHTML = '<button type="button" class="chart-download-btn" aria-haspopup="menu" aria-expanded="false">' +
        DOWNLOAD_ICON + '</button>' +
        '<div class="chart-download-menu" role="menu" hidden>' +
        '<button type="button" class="chart-download-excel" role="menuitem">Excel file</button>' +
        '<button type="button" class="chart-download-png" role="menuitem">PNG image</button>' +
        '<span class="chart-download-extras"></span>' +
        '</div>' +
        '<span class="chart-download-status" role="status"></span>';
      frame.appendChild(menu);
      const toggle = menu.querySelector('.chart-download-btn');
      toggle.addEventListener('click', event => {
        event.stopPropagation();
        const open = !menu.classList.contains('is-open');
        closeDownloadMenus(open ? menu : null);
        menu.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        menu.querySelector('.chart-download-menu').hidden = !open;
      });
      menu.querySelector('.chart-download-excel').addEventListener('click', () => {
        closeDownloadMenus(null);
        menu.querySelector('.chart-download-menu').hidden = true;
        downloadSpec(menu._spec, menu);
      });
      menu.querySelector('.chart-download-png').addEventListener('click', () => {
        closeDownloadMenus(null);
        menu.querySelector('.chart-download-menu').hidden = true;
        const button = menu.querySelector('.chart-download-btn');
        if (button) button.disabled = true;
        menuStatus(menu, 'Preparing the image…');
        downloadPng(menu._spec, menu._anchor, menu).catch(err => {
          menuStatus(menu, 'Could not download.');
          if (typeof console !== 'undefined') console.error(err);
        }).finally(() => {
          if (button) button.disabled = false;
        });
      });
      menu.addEventListener('click', event => {
        const extra = event.target.closest('.chart-download-extra');
        if (!extra || !menu.contains(extra)) return;
        closeDownloadMenus(null);
        menu.querySelector('.chart-download-menu').hidden = true;
        const button = menu.querySelector('.chart-download-btn');
        if (button) button.disabled = true;
        menuStatus(menu, 'Preparing the image…');
        const job = extra.hasAttribute('data-capture')
          ? downloadCapturedGroup(menu._groupCapture, menu._spec, menu)
          : downloadSet(extra.getAttribute('data-set'), menu._spec, menu._anchor, menu);
        job.catch(err => {
          menuStatus(menu, 'Could not download.');
          if (typeof console !== 'undefined') console.error(err);
        }).finally(() => {
          if (button) button.disabled = false;
        });
      });
    }
    menu._spec = spec;
    menu._anchor = anchor;
    menu._groupCapture = (meta && meta.groupCapture) || null;
    menu._groupLabel = (meta && meta.groupLabel) || '';
    const related = [menu];
    setsFor(anchor).forEach(name => {
      membersOf(name).forEach(member => {
        const other = member.querySelector('.chart-download');
        if (other && related.indexOf(other) === -1) related.push(other);
      });
    });
    related.forEach(paintExtras);
    const label = 'Download, ' + (spec.title || 'chart');
    menu.querySelector('.chart-download-btn').setAttribute('aria-label', label);
  }

  // The line under the title on the page. Excel draws it under the chart title.
  function captionFor(anchor) {
    if (!anchor || !anchor.closest) return '';
    const plot = anchor.closest('.chart-plot');
    let cap = plot ? plot.querySelector(':scope > .caption') : null;
    if (!cap) {
      const card = anchor.closest('.card, .brief-block');
      if (card) cap = card.querySelector(':scope > .caption');
    }
    if (!cap || cap.hidden) return '';
    return cap.textContent.replace(/\s+/g, ' ').trim();
  }

  function publish(anchor, chart, meta) {
    if (!chart) return;
    meta = meta || {};
    if (!String(meta.subtitle || '').trim()) {
      const caption = captionFor(anchor);
      const title = String(meta.title || '').replace(/\s+/g, ' ').trim();
      if (caption && title.indexOf(caption) === -1) {
        meta = Object.assign({}, meta, { subtitle: caption });
      }
    }
    const spec = specFromChart(chart, meta);
    if (meta && meta.filename) spec.filename = meta.filename;
    pin(anchor, spec, meta);
    return spec;
  }

  function publishTable(anchor, meta) {
    const fam = packFamily(meta || {});
    const spec = {
      title: (meta.title || 'Estimate').trim(),
      filename: meta.filename,
      selection: meta.selection || [],
      categoryHeader: meta.categoryHeader || 'Item',
      categories: meta.categories || [],
      series: meta.series || [],
      noChart: true,
      sources: fam.sources,
      notes: fam.notes,
      family: (meta && meta.family) || '',
      chartKind: 'line',
      stacked: false
    };
    pin(anchor, spec);
    return spec;
  }

  return {
    FAMILIES: FAMILIES,
    specFromChart: specFromChart,
    chartSpecsFor: chartSpecsFor,
    buildXlsx: buildXlsxPlaced,
    publish: publish,
    publishTable: publishTable,
    pin: pin,
    slug: slug
  };
});
