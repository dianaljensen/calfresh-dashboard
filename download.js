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
    'Also enrolled in Medi-Cal': sourceRow('Also enrolled in Medi-Cal', DASH, 'Point in Time', 'Dual Enrolled Persons in Medi-Cal and CalFresh'),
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
    'Approved': 'Item 5.a, applications approved',
    'Other approvals': 'Item 5.e. Typically rescinded discontinuances, kept in the report month.',
    'Reinstated': 'Item 5.d, reinstated, prorated',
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
    if (text.indexOf('student') !== -1) {
      return (spec.series || []).map(s => sourceRow(
        s.name, DASH, 'Monthly',
        'Share of college student applications disposed. Pended applications are not in the mix.'
      ));
    }
    if (text.indexOf('ssi') !== -1) {
      return (spec.series || []).map(s => sourceRow(
        s.name, DASH, 'Monthly',
        'Share of SSI household applications disposed. Months without an ineligible and procedural split use Approved and Denied.'
      ));
    }
    return (spec.series || []).map(s => sourceRow(
      s.name, 'CF296', '', 'Share of applications disposed'
    ));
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
        'The chart is the bars. Dashed group rates and the California rate are columns on the Data sheet.',
        'Excel cannot draw the California county map. This is the same county table as the bars, including when the map is on screen.',
        'On the site, an increase is teal and a decrease is rust. This chart uses one color.'
      ]
    },
    movement: {
      sources: [CF296],
      elements: movementElements,
      notes: [
        'Each figure is in the month it was reported. Other approvals are not shifted onto the prior month.',
        'Net is its own chart so it is not stacked with the bands.'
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
        sourceRow('New / not recently on', 'CF18', '', 'Item 17, as a share of applications disposed'),
        sourceRow('Other Recently On', 'CF18', '', 'Item 17, as a share of applications disposed'),
        sourceRow('Recent SAR 7 Due', 'CF18', '', 'Item 17, as a share of applications disposed'),
        sourceRow('Recent Recert Due', 'CF18', '', 'Item 17, as a share of applications disposed')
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
    percent: '0.0',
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
    if (typeof location === 'undefined') return '';
    return location.origin + location.pathname;
  }

  function refreshedLabel() {
    if (typeof DATA_REFRESHED_LABEL === 'string' && DATA_REFRESHED_LABEL) return DATA_REFRESHED_LABEL;
    return '';
  }

  function packFamily(meta) {
    const fam = FAMILIES[meta.family] || { sources: [], notes: [] };
    return {
      sources: (meta.sources && meta.sources.length) ? meta.sources : fam.sources,
      notes: (meta.notes && meta.notes.length) ? meta.notes : (fam.notes || []).slice()
    };
  }

  function elementsFor(spec) {
    if (spec.elements && spec.elements.length) return spec.elements;
    const fam = FAMILIES[spec.family];
    if (!fam || !fam.elements) return [];
    return typeof fam.elements === 'function' ? fam.elements(spec) : fam.elements;
  }

  function specFromChart(chart, meta) {
    meta = meta || {};
    const labels = ((chart && chart.data && chart.data.labels) || []).map(l => l == null ? '' : String(l));
    const datasets = (chart && chart.data && chart.data.datasets) || [];
    const barLike = meta.chartKind === 'column' || meta.chartKind === 'bar';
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
      const columnOnly = barLike && (ds.type === 'line' || ds._statewideLine || ds._exportColumn);
      series.push({
        name: ds.label || 'Series',
        values: values,
        color: '#' + cssColorToHex(ds.borderColor || ds.backgroundColor),
        format: seriesFormat(ds, meta),
        axis: ds.yAxisID === 'y1' ? 'right' : 'left',
        columnOnly: !!columnOnly,
        dash: !!(ds.borderDash && ds.borderDash.length),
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
      family: meta.family || ''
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
        stacked: !!spec.stacked && kind !== 'line',
        horizontal: kind === 'bar',
        legend: indexes.length > 1 ? 'b' : false,
        numberFormat: axisFormat(formats),
        gapWidth: spec.stacked ? 40 : 70,
        yMin: negative ? null : 0,
        width: 720,
        height: 360,
        series: indexes.map(i => ({
          name: spec.series[i].name,
          nameRef: "'Data'!$" + colLetter(i + 1) + '$1',
          ref: "'Data'!$" + colLetter(i + 1) + '$2:$' + colLetter(i + 1) + '$' + lastRow,
          color: spec.series[i].color,
          dash: !!spec.series[i].dash,
          marker: !!spec.series[i].marker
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
      chart.getCell('A2').font = { size: 12, color: { argb: 'FF6A6A6A' } };
      chart.getCell('A2').alignment = { wrapText: true };
      noteRow = 3;
    }
    if (chartNote) {
      chart.getCell(noteRow, 1).value = chartNote;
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
    (spec.sources || []).forEach(src => {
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
    addLine('Credit', 'Prepared from the CalFresh Data Explorer by Diana Jensen.');
    const url = pageUrl();
    if (url) addLink('CalFresh Data Explorer', url, url);
    addLink('Diana Jensen', 'djconsults.com', 'https://www.djconsults.com');
    addLine('Please keep this credit', 'Please keep this credit if you share a chart based on this file.');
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
      c.anchor = { col: 0, row: 3 + i * 22 };
      return c;
    });
    async function workbookBuffer(note) {
      const wb = new ExcelJS.Workbook();
      wb.creator = 'CalFresh Data Explorer';
      const sheets = writeSheet(wb, spec, note);
      const creditRow = 3 + charts.length * 22 + 1;
      sheets.chart.getCell(creditRow, 1).value = {
        text: 'Prepared from the CalFresh Data Explorer by Diana Jensen',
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
        if (!host.chartsheet) await loadScript('vendor/chartsheet.js?v=20261201c');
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

  async function downloadSpec(spec, button) {
    if (!spec) return;
    if (button) button.disabled = true;
    let status = button && button.nextElementSibling;
    if (button && (!status || !status.classList.contains('chart-download-status'))) {
      status = document.createElement('span');
      status.className = 'chart-download-status';
      status.setAttribute('role', 'status');
      button.insertAdjacentElement('afterend', status);
    }
    if (status) status.textContent = 'Preparing the Excel file…';
    try {
      const engines = await ensureEngines();
      const bytes = await buildXlsxPlaced(spec, engines);
      triggerDownload(bytes, filenameFor(spec));
      if (status) status.textContent = '';
    } catch (err) {
      if (status) status.textContent = 'Could not download.';
      if (typeof console !== 'undefined') console.error(err);
    } finally {
      if (button) button.disabled = false;
    }
  }

  function pin(anchor, spec) {
    if (!anchor || typeof document === 'undefined') return;
    let btn = anchor.nextElementSibling;
    if (!btn || !btn.classList || !btn.classList.contains('chart-download')) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chart-download';
      btn.textContent = 'Download Excel';
      anchor.insertAdjacentElement('afterend', btn);
      btn.addEventListener('click', () => downloadSpec(btn._spec, btn));
    }
    btn._spec = spec;
    btn.setAttribute('aria-label', 'Download Excel, ' + (spec.title || 'chart'));
  }

  function publish(anchor, chart, meta) {
    if (!chart) return;
    const spec = specFromChart(chart, meta || {});
    if (meta && meta.filename) spec.filename = meta.filename;
    pin(anchor, spec);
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
