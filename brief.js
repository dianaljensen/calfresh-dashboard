// County one-pager. Uses the same participation, outcome, and churn numbers as the other views.
(function () {
  const BLOCKS = [
    { id: 'participation', label: 'Participation', title: 'Total CalFresh Participants' },
    { id: 'pct', label: 'Annual % change', title: 'Annual % Change in CalFresh Participants' },
    { id: 'outcomes', label: 'Application outcomes', title: 'Application outcomes' },
    { id: 'procedural', label: 'Procedural-denial impact', title: 'What is the impact of procedural denials?' },
    { id: 'churn', label: 'Churn and lost benefits', title: 'Recertification and SAR 7 outcomes' }
  ];

  const state = {
    county: 'Statewide',
    start: 0,
    end: 0,
    churnMonth: null,
    order: BLOCKS.map(b => b.id),
    on: { participation: true, pct: true, outcomes: true, procedural: true, churn: true }
  };
  const charts = {};
  let dragId = null;

  function placeName(county) {
    return (county || state.county) === 'Statewide' ? 'California' : (county || state.county);
  }
  function monthAt(index) {
    return DATA.months[index];
  }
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
      placeName(),
      end,
      'all',
      counts && counts.disposed,
      counts && counts.estimated && Object.keys(counts.estimated).some(k => counts.estimated[k])
    );
  }
  function churnSentence() {
    const row = combinedDueRow(DATA.churn_series[state.county], state.churnMonth);
    const when = formatMonthPlain(state.churnMonth);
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
    return 'Estimated lost benefits for households scheduled in ' + when + ': ' + formatMoneyPlain(total) +
      '. That is late with loss plus eligible reapplications, for recertification and SAR 7 combined.';
  }

  function suggest(el, text) {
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
      const isTitle = el.classList.contains('brief-block-title');
      const root = el.closest('.brief-block') || el.parentElement;
      const btn = isTitle && root && root.querySelector('.chart-download');
      if (btn && btn._spec) btn._spec.title = el.textContent.trim();
    });
    const reset = document.getElementById(el.id + 'Reset');
    if (reset) {
      reset.addEventListener('click', () => {
        el.dataset.custom = '';
        el.textContent = el.dataset.suggested || '';
        reset.hidden = true;
        if (el.classList.contains('brief-block-title')) {
          const root = el.closest('.brief-block') || el.parentElement;
          const btn = root && root.querySelector('.chart-download');
          if (btn && btn._spec) btn._spec.title = el.textContent.trim();
        }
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

  function baseOptions(hover, y) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false, external: hoverExternal(hover) }
      },
      scales: {
        x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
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

  function renderParticipation(block) {
    const months = rangeMonths();
    const labels = months.map(formatMonthPlain);
    const hover = block.querySelector('.chart-hover');
    destroyChart('participation');
    charts.participation = new Chart(block.querySelector('canvas'), {
      type: 'line',
      data: {
        labels: labels,
        datasets: [lineDataset(placeName(), months.map(m => personsAt(state.county, m)), '#FB7906', false)]
      },
      options: baseOptions(hover, { min: 0, ticks: { callback: v => formatCountPlain(v) } })
    });
    CalFreshDownload.publish(block.querySelector('.brief-block-title'), charts.participation, {
      family: 'participation',
      title: block.querySelector('.brief-block-title').textContent.trim(),
      filename: CalFreshDownload.slug(placeName() + '-participation'),
      selection: [placeName(), formatMonthPlain(monthAt(state.start)) + ' – ' + formatMonthPlain(monthAt(state.end))],
      chartKind: 'line',
      categoryHeader: 'Month'
    });
  }

  function renderPct(block) {
    const months = rangeMonths();
    const labels = months.map(formatMonthPlain);
    const datasets = [lineDataset(placeName(), months.map(m => yoyAt(state.county, m)), '#FB7906', false)];
    if (state.county !== 'Statewide') {
      datasets.push(lineDataset('California', months.map(m => yoyAt('Statewide', m)), '#4a6678', true));
    }
    const hover = block.querySelector('.chart-hover');
    destroyChart('pct');
    charts.pct = new Chart(block.querySelector('canvas'), {
      type: 'line',
      data: { labels: labels, datasets: datasets },
      options: baseOptions(hover, {
        beginAtZero: true,
        ticks: { callback: v => v + '%' }
      })
    });
    CalFreshDownload.publish(block.querySelector('.brief-block-title'), charts.pct, {
      family: 'yoy',
      title: block.querySelector('.brief-block-title').textContent.trim(),
      filename: CalFreshDownload.slug(placeName() + '-annual-change'),
      selection: [placeName() + (state.county === 'Statewide' ? '' : ' and California'), 'Annual change'],
      chartKind: 'line',
      valueFormat: 'percent',
      categoryHeader: 'Month'
    });
  }

  function renderOutcomes(block) {
    const start = monthAt(state.start);
    const end = monthAt(state.end);
    const months = (DATA.outcome_months || []).filter(m => m >= start && m <= end);
    const labels = months.map(formatMonthPlain);
    const shares = months.map(m => outcomeShares(allApplicationCounts(DATA.outcome_series[state.county], m), OUTCOME_STACK));
    const datasets = OUTCOME_STACK.map(s => ({
      label: s.label,
      data: shares.map(row => row ? row[s.key] : null),
      backgroundColor: s.color,
      borderColor: s.color,
      borderWidth: 0
    }));
    const hover = block.querySelector('.chart-hover');
    destroyChart('outcomes');
    const options = baseOptions(hover, { stacked: true, min: 0, max: 100, ticks: { callback: v => v + '%' } });
    options.scales.x.stacked = true;
    charts.outcomes = new Chart(block.querySelector('canvas'), {
      type: 'bar',
      data: { labels: labels, datasets: datasets },
      options: options
    });
    CalFreshDownload.publish(block.querySelector('.brief-block-title'), charts.outcomes, {
      family: 'outcomes',
      title: block.querySelector('.brief-block-title').textContent.trim(),
      filename: CalFreshDownload.slug(placeName() + '-application-outcomes'),
      selection: [placeName() + ', all applications', formatMonthPlain(start) + ' – ' + formatMonthPlain(end)],
      chartKind: 'column',
      stacked: true,
      valueFormat: 'percent',
      categoryHeader: 'Month'
    });
    suggest(block.querySelector('.brief-sentence'), outcomesSentence());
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

  function renderChurn(block) {
    const row = combinedDueRow(DATA.churn_series[state.county], state.churnMonth);
    const stack = DATA.due_stack || [];
    const labels = [formatMonthPlain(state.churnMonth)];
    const datasets = stack.map(s => ({
      label: s.label,
      data: [row ? shareOf(row[s.key], row.scheduled) : null],
      backgroundColor: s.color,
      borderColor: s.color,
      borderWidth: 0
    }));
    const hover = block.querySelector('.chart-hover');
    destroyChart('churn');
    const options = baseOptions(hover, { stacked: true, min: 0, max: 100, ticks: { callback: v => v + '%' } });
    options.scales.x.stacked = true;
    charts.churn = new Chart(block.querySelector('canvas'), {
      type: 'bar',
      data: { labels: labels, datasets: datasets },
      options: options
    });
    suggest(document.getElementById('churnSentence'), churnSentence());
    suggest(document.getElementById('lostSentence'), lostSentence());
    CalFreshDownload.publish(block.querySelector('.brief-block-title'), charts.churn, {
      family: 'churnDue',
      title: block.querySelector('.brief-block-title').textContent.trim(),
      filename: CalFreshDownload.slug(placeName() + '-churn'),
      selection: [placeName(), 'Combined recertification and SAR 7', formatMonthPlain(state.churnMonth)],
      chartKind: 'column',
      stacked: true,
      valueFormat: 'percent',
      categoryHeader: 'Month'
    });
    const series = DATA.churn_series[state.county];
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
        {
          name: 'Recertification',
          format: 'general',
          values: [
            recert.late ? recert.late.households : null,
            recert.late ? recert.late.days : null,
            recert.lateDollars, recert.reappDollars, recert.total
          ]
        },
        {
          name: 'SAR 7',
          format: 'general',
          values: [
            sar7.late ? sar7.late.households : null,
            sar7.late ? sar7.late.days : null,
            sar7.lateDollars, sar7.reappDollars, sar7.total
          ]
        }
      ]
    });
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
    handle.draggable = true;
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
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'brief-reset';
    reset.id = def.id + 'SentenceReset';
    reset.hidden = true;
    reset.textContent = 'Use the suggested sentence';
    if (def.id !== 'participation' && def.id !== 'pct') {
      const sentence = document.createElement('p');
      sentence.className = 'brief-sentence';
      sentence.id = def.id === 'churn' ? 'churnSentence' : def.id + 'Sentence';
      sentence.contentEditable = 'true';
      sentence.spellcheck = true;
      el.appendChild(sentence);
      el.appendChild(reset);
      bindEditable(sentence);
    }
    if (def.id !== 'procedural') {
      const plot = document.createElement('div');
      plot.className = 'chart-plot';
      const hover = document.createElement('div');
      hover.className = 'chart-hover';
      hover.setAttribute('aria-live', 'polite');
      const hold = document.createElement('div');
      hold.className = 'chart-holder' + (def.id === 'churn' ? ' is-short' : '');
      hold.appendChild(document.createElement('canvas'));
      plot.appendChild(hover);
      plot.appendChild(hold);
      el.appendChild(plot);
    }
    if (def.id === 'churn') {
      const lost = document.createElement('p');
      lost.className = 'brief-sentence';
      lost.id = 'lostSentence';
      lost.contentEditable = 'true';
      lost.spellcheck = true;
      el.appendChild(lost);
      const lostReset = document.createElement('button');
      lostReset.type = 'button';
      lostReset.className = 'brief-reset';
      lostReset.id = 'lostSentenceReset';
      lostReset.hidden = true;
      lostReset.textContent = 'Use the suggested sentence';
      el.appendChild(lostReset);
      bindEditable(lost);
    }
    if (def.id === 'procedural') {
      const note = document.createElement('p');
      note.className = 'brief-note';
      note.textContent = '1% is of applications disposed that month. This is one month of benefits, and some of those households may not have been eligible.';
      el.appendChild(note);
    }
    bindEditable(title);
    handle.addEventListener('dragstart', (e) => {
      dragId = def.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', def.id);
    });
    handle.addEventListener('dragend', () => { dragId = null; });
    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      const from = e.dataTransfer.getData('text/plain') || dragId;
      if (!from || from === def.id) return;
      const order = state.order.filter(id => id !== from);
      const idx = order.indexOf(def.id);
      order.splice(idx, 0, from);
      state.order = order;
      const host = document.getElementById('briefBlocks');
      state.order.forEach(id => {
        const node = document.getElementById('block-' + id);
        if (node) host.appendChild(node);
      });
    });
    return el;
  }

  function renderFooter() {
    const bits = [];
    if (state.on.participation || state.on.pct) {
      bits.push('<a href="https://www.cdss.ca.gov/inforesources/data-portal/research-and-data/calfresh-data-dashboard">CDSS CalFresh Data Dashboard</a>');
    }
    if (state.on.outcomes || state.on.procedural) {
      bits.push('<a href="https://www.cdss.ca.gov/inforesources/research-and-data/calfresh-data-tables/cf296">CF296</a> (<a href="https://www.cdss.ca.gov/Portals/9/Additional-Resources/Letters-and-Notices/ACLs/2022/22-85.pdf">ACL 22-85</a>)');
    }
    if (state.on.churn) {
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
    BLOCKS.forEach(def => {
      const block = document.getElementById('block-' + def.id);
      block.hidden = !state.on[def.id];
      if (!state.on[def.id]) {
        destroyChart(def.id);
        return;
      }
      if (def.id === 'participation') renderParticipation(block);
      else if (def.id === 'pct') renderPct(block);
      else if (def.id === 'outcomes') renderOutcomes(block);
      else if (def.id === 'procedural') renderProcedural(block);
      else if (def.id === 'churn') renderChurn(block);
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

    const checks = document.getElementById('briefChecks');
    BLOCKS.forEach(def => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = true;
      input.addEventListener('change', () => {
        state.on[def.id] = input.checked;
        render();
      });
      label.appendChild(input);
      label.appendChild(document.createTextNode(' ' + def.label));
      checks.appendChild(label);
    });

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
