(function () {
  'use strict';

  const Logic = window.VisualSearchLogic;
  if (!Logic) {
    throw new Error('VisualSearchLogic failed to load. Check search-logic.js.');
  }

  const CONFIG = Object.assign({}, Logic.DEFAULT_CONFIG);
  const KEY_PRESENT = CONFIG.keyPresent.toLowerCase();
  const KEY_ABSENT = CONFIG.keyAbsent.toLowerCase();
  const KEY_PRESENT_LABEL = KEY_PRESENT.toUpperCase();
  const KEY_ABSENT_LABEL = KEY_ABSENT.toUpperCase();

  const TOTAL_MAIN_TRIALS =
    CONFIG.setSizes.length * CONFIG.trialsPerSetSize * 2;
  let completedMainTrials = 0;

  const jsPsych = initJsPsych({
    show_progress_bar: true,
    auto_update_progress_bar: false,
    message_progress_bar: 'Experiment Progress',
  });

  function setProgress(fraction) {
    const clamped = Math.max(0, Math.min(1, fraction));
    if (jsPsych.progressBar) {
      jsPsych.progressBar.progress = clamped;
    }
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMs(val, decimals) {
    if (val === null || val === undefined || !isFinite(val)) return '—';
    return val.toFixed(decimals === undefined ? 1 : decimals);
  }

  function formatPct(val) {
    if (val === null || val === undefined || !isFinite(val)) return '—';
    return (val * 100).toFixed(1) + '%';
  }

  function formatSignedSlope(val) {
    if (val === null || val === undefined || !isFinite(val)) return '—';
    const sign = val > 0 ? '+' : '';
    return sign + val.toFixed(1);
  }

  function buildStageHeader(trialSpec) {
    const isPractice = trialSpec.taskPart === 'practice';
    const pillClass = isPractice ? 'vs-stage-pill practice' : 'vs-stage-pill';
    const labelText = isPractice
      ? 'Practice · ' + trialSpec.phaseLabel
      : 'Phase ' + trialSpec.phaseOrder + ' · ' + trialSpec.phaseLabel;
    return (
      '<div class="vs-stage-header">' +
      '<span class="' +
      pillClass +
      '">' +
      escapeHtml(labelText) +
      '</span>' +
      '<span>Trial ' +
      trialSpec.trialInPhase +
      ' of ' +
      trialSpec.totalInPhase +
      '</span>' +
      '</div>'
    );
  }

  function buildStageFooter() {
    return (
      '<div class="vs-stage-footer">' +
      '<span class="vs-footer-key"><span class="vs-kbd vs-kbd-sm">' +
      KEY_ABSENT_LABEL +
      '</span> Target Absent</span>' +
      '<span class="vs-footer-key"><span class="vs-kbd vs-kbd-sm">' +
      KEY_PRESENT_LABEL +
      '</span> Target Present (Blue Circle)</span>' +
      '</div>'
    );
  }

  function buildKeyLegendHtml() {
    return (
      '<div class="vs-key-row">' +
      '<div class="vs-key-card">' +
      '<span class="vs-kbd">' +
      KEY_ABSENT_LABEL +
      '</span>' +
      '<div class="vs-key-label">' +
      '<strong>Absent</strong>' +
      '<span>No blue circle on screen</span>' +
      '</div>' +
      '</div>' +
      '<div class="vs-key-card">' +
      '<span class="vs-kbd">' +
      KEY_PRESENT_LABEL +
      '</span>' +
      '<div class="vs-key-label">' +
      '<strong>Present</strong>' +
      '<span>A blue circle is on screen</span>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function makeWelcomeTrial() {
    const popOutPreview = Logic.renderMiniPreviewSVG('pop_out', CONFIG);
    const featurePreview = Logic.renderMiniPreviewSVG('feature', CONFIG);
    const trialsPerPhase = CONFIG.setSizes.length * CONFIG.trialsPerSetSize;

    return {
      type: jsPsychHtmlButtonResponse,
      stimulus:
        '<div class="vs-card">' +
        '<span class="vs-badge neutral">Visual Search Experiment</span>' +
        '<h1 class="vs-title">Pop-out vs. Conjunction Search</h1>' +
        '<p class="vs-subtitle">' +
        'Your task is to decide as quickly and accurately as possible whether a ' +
        '<strong>blue circle</strong> is present in each display. The target stays the same ' +
        'across both phases.' +
        '</p>' +
        '<div class="vs-phase-grid">' +
        '<div class="vs-phase-box">' +
        '<h3>Phase 1: Pop-out Search</h3>' +
        '<p>Blue circle amongst green and red circles.</p>' +
        '<div class="vs-mini-preview">' +
        popOutPreview +
        '</div>' +
        '</div>' +
        '<div class="vs-phase-box">' +
        '<h3>Phase 2: Conjunction Search</h3>' +
        '<p>Blue circle amongst blue and red circles and squares.</p>' +
        '<div class="vs-mini-preview">' +
        featurePreview +
        '</div>' +
        '</div>' +
        '</div>' +
        '<h2 class="vs-section-heading">Response Keys</h2>' +
        buildKeyLegendHtml() +
        '<div class="vs-meta-strip">' +
        '<span><strong>Array sizes:</strong> ' +
        CONFIG.setSizes.join(', ') +
        ' items</span>' +
        '<span><strong>Trials:</strong> ' +
        CONFIG.trialsPerSetSize +
        ' per array size (' +
        trialsPerPhase +
        ' per phase)</span>' +
        '<span><strong>Output:</strong> Search slopes (ms/item)</span>' +
        '</div>' +
        '</div>',
      choices: ['Continue to Phase 1'],
      on_start: function () {
        setProgress(0);
      },
    };
  }

  function makePhaseIntroTrial(phaseId) {
    const meta = CONFIG.phases[phaseId];
    const isPhase2 = meta.order === 2;
    const badgeClass = isPhase2 ? 'vs-badge phase2' : 'vs-badge';
    const preview = Logic.renderMiniPreviewSVG(phaseId, CONFIG);
    const trialsPerPhase = CONFIG.setSizes.length * CONFIG.trialsPerSetSize;
    const distractorText = isPhase2
      ? '<strong>blue squares</strong>, <strong>red circles</strong>, and <strong>red squares</strong>'
      : '<strong>green circles</strong> and <strong>red circles</strong>';

    return {
      type: jsPsychHtmlButtonResponse,
      stimulus:
        '<div class="vs-card">' +
        '<span class="' +
        badgeClass +
        '">Phase ' +
        meta.order +
        ' of 2</span>' +
        '<h1 class="vs-title">' +
        escapeHtml(meta.label) +
        '</h1>' +
        '<p class="vs-subtitle">' +
        (isPhase2
          ? 'Great work completing Phase 1! In this second phase, distractors share features with the target, so look for the <strong>blue circle</strong> among ' +
            distractorText +
            '.'
          : 'Search for the <strong>blue circle</strong> among ' +
            distractorText +
            '.') +
        '</p>' +
        '<div class="vs-mini-preview" style="max-width: 320px; margin: 18px auto;">' +
        preview +
        '</div>' +
        buildKeyLegendHtml() +
        '<div class="vs-meta-strip">' +
        '<span><strong>Warm-up:</strong> ' +
        CONFIG.practiceTrialsPerPhase +
        ' practice trials (with feedback)</span>' +
        '<span><strong>Main block:</strong> ' +
        trialsPerPhase +
        ' trials (~50% target present)</span>' +
        '</div>' +
        '</div>',
      choices: ['Start ' + meta.label],
    };
  }

  function makePracticeEndTrial(phaseId) {
    const meta = CONFIG.phases[phaseId];
    const trialsPerPhase = CONFIG.setSizes.length * CONFIG.trialsPerSetSize;
    return {
      type: jsPsychHtmlButtonResponse,
      stimulus:
        '<div class="vs-card">' +
        '<span class="vs-badge neutral">Practice Complete</span>' +
        '<h1 class="vs-title">Ready for ' +
        escapeHtml(meta.label) +
        '</h1>' +
        '<p class="vs-subtitle">' +
        'Now you will complete <strong>' +
        trialsPerPhase +
        ' recorded trials</strong>. Respond as quickly and accurately as you can using ' +
        '<strong>' +
        KEY_ABSENT_LABEL +
        '</strong> (absent) and <strong>' +
        KEY_PRESENT_LABEL +
        '</strong> (present).' +
        '</p>' +
        buildKeyLegendHtml() +
        '</div>',
      choices: ['Begin Recorded Trials'],
    };
  }

  function makeSearchTrialUnit(trialSpec) {
    const header = buildStageHeader(trialSpec);
    const footer = buildStageFooter();
    const isPractice = trialSpec.taskPart === 'practice';

    const fixation = {
      type: jsPsychHtmlKeyboardResponse,
      stimulus:
        '<div class="vs-stage">' +
        header +
        '<div class="vs-arena-frame"><div class="vs-fixation">+</div></div>' +
        footer +
        '</div>',
      choices: 'NO_KEYS',
      trial_duration: CONFIG.fixationDurationMs,
      data: { trial_element: 'fixation' },
    };

    const search = {
      type: jsPsychHtmlKeyboardResponse,
      stimulus:
        '<div class="vs-stage">' +
        header +
        '<div class="vs-arena-frame">' +
        Logic.renderSearchSVG(trialSpec, CONFIG) +
        '</div>' +
        footer +
        '</div>',
      choices: [KEY_ABSENT, KEY_PRESENT],
      trial_duration: CONFIG.trialTimeoutMs,
      data: {
        trial_element: 'search',
        task_part: trialSpec.taskPart,
        phase: trialSpec.phase,
        phase_label: trialSpec.phaseLabel,
        phase_order: trialSpec.phaseOrder,
        trial_in_phase: trialSpec.trialInPhase,
        set_size: trialSpec.setSize,
        target_present: trialSpec.targetPresent,
        distractor_mode: trialSpec.distractorMode,
        num_circles: trialSpec.numCircles,
        num_squares: trialSpec.numSquares,
        target_x: trialSpec.targetX,
        target_y: trialSpec.targetY,
        expected_key: trialSpec.expectedKey,
      },
      on_finish: function (data) {
        const timedOut = data.response === null;
        data.timed_out = timedOut;
        data.correct = !timedOut && data.response.toLowerCase() === trialSpec.expectedKey;
        if (!isPractice) {
          completedMainTrials += 1;
          setProgress(completedMainTrials / TOTAL_MAIN_TRIALS);
        }
      },
    };

    const feedback = {
      type: jsPsychHtmlKeyboardResponse,
      stimulus: function () {
        const last = jsPsych.data.get().last(1).values()[0];
        if (!isPractice && last.correct) {
          return (
            '<div class="vs-stage">' +
            header +
            '<div class="vs-arena-frame"></div>' +
            footer +
            '</div>'
          );
        }
        const statusText = last.timed_out
          ? 'Too Slow'
          : last.correct
          ? 'Correct'
          : 'Incorrect';
        const statusClass = last.correct ? 'ok' : 'err';
        const detail =
          'Target was ' +
          (trialSpec.targetPresent ? 'present' : 'absent') +
          (typeof last.rt === 'number' && !last.timed_out
            ? ' · ' + Math.round(last.rt) + ' ms'
            : '');

        return (
          '<div class="vs-stage">' +
          header +
          '<div class="vs-arena-frame">' +
          '<div class="vs-feedback-box ' +
          statusClass +
          '">' +
          '<div class="vs-feedback-title">' +
          statusText +
          '</div>' +
          '<div class="vs-feedback-detail">' +
          detail +
          '</div>' +
          '</div>' +
          '</div>' +
          footer +
          '</div>'
        );
      },
      choices: 'NO_KEYS',
      trial_duration: function () {
        const last = jsPsych.data.get().last(1).values()[0];
        if (isPractice) return CONFIG.practiceFeedbackMs;
        return last.correct ? CONFIG.itiMs : CONFIG.feedbackErrorMs;
      },
      data: { trial_element: 'feedback' },
    };

    return {
      timeline: [fixation, search, feedback],
    };
  }

  function renderSlopeChartSVG(summary) {
    const W = 760;
    const H = 310;
    const pad = { top: 26, right: 32, bottom: 52, left: 68 };
    const plotW = W - pad.left - pad.right;
    const plotH = H - pad.top - pad.bottom;

    const sizes = summary.setSizes;
    const step = sizes.length > 1 ? sizes[1] - sizes[0] : 10;
    const minX = sizes[0] - step * 0.35;
    const maxX = sizes[sizes.length - 1] + step * 0.35;

    const allPoints = [];
    ['pop_out', 'feature'].forEach(function (phaseId) {
      ['present', 'absent'].forEach(function (cond) {
        summary[phaseId][cond].bySetSize.forEach(function (d) {
          if (d.meanRt !== null) {
            const sem = d.semRt || 0;
            allPoints.push(d.meanRt - sem);
            allPoints.push(d.meanRt + sem);
          }
        });
      });
    });

    const dataMinY = allPoints.length ? Math.min.apply(null, allPoints) : 300;
    const dataMaxY = allPoints.length ? Math.max.apply(null, allPoints) : 900;
    const rawMin = Math.max(0, Math.floor((dataMinY - 60) / 100) * 100);
    const rawMax = Math.max(rawMin + 200, Math.ceil((dataMaxY + 60) / 100) * 100);

    const xScale = function (x) {
      return pad.left + ((x - minX) / (maxX - minX)) * plotW;
    };
    const yScale = function (y) {
      return pad.top + plotH - ((y - rawMin) / (rawMax - rawMin)) * plotH;
    };

    const parts = [];

    // Gridlines and Y ticks
    const tickCount = 5;
    for (let i = 0; i <= tickCount; i++) {
      const yVal = rawMin + ((rawMax - rawMin) * i) / tickCount;
      const py = yScale(yVal);
      parts.push(
        '<line x1="' +
          pad.left +
          '" y1="' +
          py.toFixed(1) +
          '" x2="' +
          (W - pad.right) +
          '" y2="' +
          py.toFixed(1) +
          '" stroke="#e2e8f0" stroke-width="1" />'
      );
      parts.push(
        '<text x="' +
          (pad.left - 10) +
          '" y="' +
          (py + 4).toFixed(1) +
          '" text-anchor="end" font-size="12" fill="#475569">' +
          Math.round(yVal) +
          '</text>'
      );
    }

    // X ticks
    sizes.forEach(function (size) {
      const px = xScale(size);
      parts.push(
        '<line x1="' +
          px.toFixed(1) +
          '" y1="' +
          (pad.top + plotH) +
          '" x2="' +
          px.toFixed(1) +
          '" y2="' +
          (pad.top + plotH + 6) +
          '" stroke="#94a3b8" stroke-width="1.2" />'
      );
      parts.push(
        '<text x="' +
          px.toFixed(1) +
          '" y="' +
          (pad.top + plotH + 24) +
          '" text-anchor="middle" font-size="12.5" font-weight="600" fill="#334155">' +
          size +
          ' items</text>'
      );
    });

    // Axes
    parts.push(
      '<line x1="' +
        pad.left +
        '" y1="' +
        pad.top +
        '" x2="' +
        pad.left +
        '" y2="' +
        (pad.top + plotH) +
        '" stroke="#94a3b8" stroke-width="1.4" />'
    );
    parts.push(
      '<line x1="' +
        pad.left +
        '" y1="' +
        (pad.top + plotH) +
        '" x2="' +
        (W - pad.right) +
        '" y2="' +
        (pad.top + plotH) +
        '" stroke="#94a3b8" stroke-width="1.4" />'
    );

    // Axis labels
    parts.push(
      '<text x="' +
        (pad.left + plotW / 2) +
        '" y="' +
        (H - 8) +
        '" text-anchor="middle" font-size="13" font-weight="600" fill="#334155">Array Size (Number of Items)</text>'
    );
    parts.push(
      '<text transform="rotate(-90)" x="' +
        -(pad.top + plotH / 2) +
        '" y="18" text-anchor="middle" font-size="13" font-weight="600" fill="#334155">Mean Response Time (ms)</text>'
    );

    const series = [
      { phase: 'pop_out', cond: 'present', color: '#2563eb', dash: '', offsetX: -step * 0.045 },
      { phase: 'pop_out', cond: 'absent', color: '#2563eb', dash: '6,5', offsetX: -step * 0.015 },
      { phase: 'feature', cond: 'present', color: '#7c3aed', dash: '', offsetX: step * 0.015 },
      { phase: 'feature', cond: 'absent', color: '#7c3aed', dash: '6,5', offsetX: step * 0.045 },
    ];

    series.forEach(function (s) {
      const subset = summary[s.phase][s.cond];
      const reg = subset.regression;

      // OLS regression line across [sizes[0], sizes[last]]
      if (reg.slope !== null && reg.intercept !== null) {
        const x1 = sizes[0];
        const x2 = sizes[sizes.length - 1];
        const y1 = reg.intercept + reg.slope * x1;
        const y2 = reg.intercept + reg.slope * x2;
        parts.push(
          '<line x1="' +
            xScale(x1).toFixed(1) +
            '" y1="' +
            yScale(y1).toFixed(1) +
            '" x2="' +
            xScale(x2).toFixed(1) +
            '" y2="' +
            yScale(y2).toFixed(1) +
            '" stroke="' +
            s.color +
            '" stroke-width="2.2" opacity="0.65"' +
            (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') +
            ' />'
        );
      }

      // Error bars & mean markers
      subset.bySetSize.forEach(function (d) {
        if (d.meanRt === null) return;
        const px = xScale(d.setSize + s.offsetX);
        const py = yScale(d.meanRt);
        if (d.semRt !== null && d.semRt > 0) {
          const yTop = yScale(d.meanRt + d.semRt);
          const yBot = yScale(d.meanRt - d.semRt);
          parts.push(
            '<line x1="' +
              px.toFixed(1) +
              '" y1="' +
              yTop.toFixed(1) +
              '" x2="' +
              px.toFixed(1) +
              '" y2="' +
              yBot.toFixed(1) +
              '" stroke="' +
              s.color +
              '" stroke-width="1.4" opacity="0.7" />'
          );
          parts.push(
            '<line x1="' +
              (px - 4).toFixed(1) +
              '" y1="' +
              yTop.toFixed(1) +
              '" x2="' +
              (px + 4).toFixed(1) +
              '" y2="' +
              yTop.toFixed(1) +
              '" stroke="' +
              s.color +
              '" stroke-width="1.4" opacity="0.7" />'
          );
          parts.push(
            '<line x1="' +
              (px - 4).toFixed(1) +
              '" y1="' +
              yBot.toFixed(1) +
              '" x2="' +
              (px + 4).toFixed(1) +
              '" y2="' +
              yBot.toFixed(1) +
              '" stroke="' +
              s.color +
              '" stroke-width="1.4" opacity="0.7" />'
          );
        }
        parts.push(
          '<circle cx="' +
            px.toFixed(1) +
            '" cy="' +
            py.toFixed(1) +
            '" r="4.8" fill="' +
            (s.cond === 'present' ? s.color : '#ffffff') +
            '" stroke="' +
            s.color +
            '" stroke-width="2" />'
        );
      });
    });

    return (
      '<svg class="vs-chart-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="Mean RT versus array size plot for Pop-out and Conjunction Search">' +
      parts.join('') +
      '</svg>'
    );
  }

  function buildInterpretation(summary) {
    const p1 = summary.pop_out.overall.regression.slope;
    const p2 = summary.feature.overall.regression.slope;
    if (p1 === null || p2 === null) {
      return 'Not enough valid trials were recorded to compare search slopes across both phases.';
    }
    const diff = p2 - p1;
    if (diff > 5) {
      return (
        'Your Conjunction Search slope (' +
        formatSignedSlope(p2) +
        ' ms/item) was <strong>' +
        diff.toFixed(1) +
        ' ms/item steeper</strong> than your Pop-out Search slope (' +
        formatSignedSlope(p1) +
        ' ms/item). This matches the classic visual search pattern: the unique blue circle pops out efficiently among green and red circles, whereas searching for a conjunction of blue + circle amongst blue and red circles and squares requires more serial inspection as array size grows.'
      );
    }
    if (Math.abs(diff) <= 5) {
      return (
        'Both phases had fairly similar search slopes (Pop-out: ' +
        formatSignedSlope(p1) +
        ' ms/item; Conjunction: ' +
        formatSignedSlope(p2) +
        ' ms/item). With ' +
        CONFIG.trialsPerSetSize +
        ' trials per array size, individual estimates can vary.'
      );
    }
    return (
      'In this session, your Pop-out Search slope (' +
      formatSignedSlope(p1) +
      ' ms/item) was steeper than your Conjunction Search slope (' +
      formatSignedSlope(p2) +
      ' ms/item). Because each phase includes ' +
      CONFIG.trialsPerSetSize +
      ' trials per array size (and Phase 2 follows Phase 1, allowing practice effects), single-run estimates can fluctuate.'
    );
  }

  function buildTableRows(summary) {
    const rows = [];
    ['pop_out', 'feature'].forEach(function (phaseId) {
      const p = summary[phaseId];
      ['present', 'absent'].forEach(function (cond) {
        const condLabel = cond === 'present' ? 'Target Present' : 'Target Absent';
        p[cond].bySetSize.forEach(function (d) {
          rows.push(
            '<tr>' +
              '<td>' +
              escapeHtml(p.label) +
              '</td>' +
              '<td>' +
              condLabel +
              '</td>' +
              '<td class="num">' +
              d.setSize +
              '</td>' +
              '<td class="num">' +
              d.validN +
              '/' +
              d.totalN +
              '</td>' +
              '<td class="num">' +
              formatMs(d.meanRt, 0) +
              '</td>' +
              '<td class="num">' +
              formatMs(d.sdRt, 0) +
              '</td>' +
              '<td class="num">' +
              formatPct(d.accuracy) +
              '</td>' +
              '</tr>'
          );
        });
      });
    });
    return rows.join('');
  }

  function buildResultsHtml(summary, rawCsv) {
    const p1 = summary.pop_out;
    const p2 = summary.feature;
    return (
      '<div class="vs-card vs-card-wide">' +
      '<span class="vs-badge neutral">Experiment Complete</span>' +
      '<h1 class="vs-title">Approximate Search Slopes</h1>' +
      '<p class="vs-subtitle">' +
      'Estimated via ordinary least squares (OLS) regression of correct response time (ms) on array size (' +
      CONFIG.setSizes.join(', ') +
      ' items).' +
      '</p>' +
      '<div class="vs-kpi-grid">' +
      '<div class="vs-kpi-card">' +
      '<div class="vs-kpi-label">Phase 1 · Pop-out Search</div>' +
      '<div class="vs-kpi-value">' +
      formatSignedSlope(p1.overall.regression.slope) +
      '<span class="vs-kpi-unit">ms/item</span></div>' +
      '<div class="vs-kpi-sub">' +
      '<span>Target Present: <strong>' +
      formatSignedSlope(p1.present.regression.slope) +
      ' ms/item</strong> (R² = ' +
      formatMs(p1.present.regression.r2, 2) +
      ')</span>' +
      '<span>Target Absent: <strong>' +
      formatSignedSlope(p1.absent.regression.slope) +
      ' ms/item</strong> (R² = ' +
      formatMs(p1.absent.regression.r2, 2) +
      ')</span>' +
      '<span>Overall Accuracy: <strong>' +
      formatPct(p1.overall.accuracy) +
      '</strong> (' +
      p1.overall.validN +
      '/' +
      p1.overall.totalN +
      ' valid trials)</span>' +
      '</div>' +
      '</div>' +
      '<div class="vs-kpi-card phase2">' +
      '<div class="vs-kpi-label">Phase 2 · Conjunction Search</div>' +
      '<div class="vs-kpi-value">' +
      formatSignedSlope(p2.overall.regression.slope) +
      '<span class="vs-kpi-unit">ms/item</span></div>' +
      '<div class="vs-kpi-sub">' +
      '<span>Target Present: <strong>' +
      formatSignedSlope(p2.present.regression.slope) +
      ' ms/item</strong> (R² = ' +
      formatMs(p2.present.regression.r2, 2) +
      ')</span>' +
      '<span>Target Absent: <strong>' +
      formatSignedSlope(p2.absent.regression.slope) +
      ' ms/item</strong> (R² = ' +
      formatMs(p2.absent.regression.r2, 2) +
      ')</span>' +
      '<span>Overall Accuracy: <strong>' +
      formatPct(p2.overall.accuracy) +
      '</strong> (' +
      p2.overall.validN +
      '/' +
      p2.overall.totalN +
      ' valid trials)</span>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="vs-interpretation">' +
      buildInterpretation(summary) +
      '</div>' +
      '<div class="vs-chart-card">' +
      '<div class="vs-chart-header">' +
      '<h3>Mean Response Time by Array Size</h3>' +
      '<div class="vs-legend">' +
      '<span class="vs-legend-item"><span class="vs-legend-line"></span> Pop-out Present</span>' +
      '<span class="vs-legend-item"><span class="vs-legend-line dashed"></span> Pop-out Absent</span>' +
      '<span class="vs-legend-item"><span class="vs-legend-line phase2"></span> Conjunction Present</span>' +
      '<span class="vs-legend-item"><span class="vs-legend-line phase2 dashed"></span> Conjunction Absent</span>' +
      '</div>' +
      '</div>' +
      renderSlopeChartSVG(summary) +
      '<p class="vs-note">Error bars show ±1 standard error of the mean (SEM). Filled circles = Target Present; hollow circles = Target Absent.</p>' +
      '</div>' +
      '<div class="vs-table-wrap">' +
      '<table class="vs-table">' +
      '<thead><tr>' +
      '<th>Phase</th>' +
      '<th>Condition</th>' +
      '<th class="num">Array Size</th>' +
      '<th class="num">Valid / Total</th>' +
      '<th class="num">Mean RT (ms)</th>' +
      '<th class="num">SD (ms)</th>' +
      '<th class="num">Accuracy</th>' +
      '</tr></thead>' +
      '<tbody>' +
      buildTableRows(summary) +
      '</tbody>' +
      '</table>' +
      '</div>' +
      '<p class="vs-note">' +
      'Slope calculations exclude practice trials, incorrect responses, timeouts (&gt; ' +
      CONFIG.trialTimeoutMs / 1000 +
      ' s), and anticipatory responses (&lt; ' +
      CONFIG.minValidRtMs +
      ' ms). Excluded main trials — Pop-out: ' +
      p1.excludedCount +
      ', Conjunction: ' +
      p2.excludedCount +
      '.' +
      '</p>' +
      '<div class="vs-btn-row">' +
      '<button type="button" class="vs-btn" id="vs-download-csv">Download CSV Data</button>' +
      '<button type="button" class="vs-btn vs-btn-secondary" id="vs-toggle-raw">View Raw CSV</button>' +
      '<button type="button" class="vs-btn vs-btn-secondary vs-btn-space-left" id="vs-restart">Run Again</button>' +
      '</div>' +
      '<pre class="vs-raw-panel" id="vs-raw-panel">' +
      escapeHtml(rawCsv) +
      '</pre>' +
      '</div>'
    );
  }

  function makeResultsTrial() {
    return {
      type: jsPsychHtmlKeyboardResponse,
      stimulus: function () {
        const searchRows = jsPsych.data
          .get()
          .filter({ trial_element: 'search', task_part: 'main' })
          .values();
        const summary = Logic.summarizeResults(searchRows, CONFIG);
        const csv = jsPsych.data
          .get()
          .filter({ trial_element: 'search' })
          .csv();
        return buildResultsHtml(summary, csv);
      },
      choices: 'NO_KEYS',
      on_start: function () {
        setProgress(1);
      },
      on_load: function () {
        const downloadBtn = document.getElementById('vs-download-csv');
        const toggleBtn = document.getElementById('vs-toggle-raw');
        const rawPanel = document.getElementById('vs-raw-panel');
        const restartBtn = document.getElementById('vs-restart');

        if (downloadBtn) {
          downloadBtn.addEventListener('click', function () {
            const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
            jsPsych.data
              .get()
              .filter({ trial_element: 'search' })
              .localSave('csv', 'visual-search-' + stamp + '.csv');
          });
        }
        if (toggleBtn && rawPanel) {
          toggleBtn.addEventListener('click', function () {
            const open = rawPanel.classList.toggle('open');
            toggleBtn.textContent = open ? 'Hide Raw CSV' : 'View Raw CSV';
          });
        }
        if (restartBtn) {
          restartBtn.addEventListener('click', function () {
            window.location.reload();
          });
        }
      },
    };
  }

  // Assemble timeline: Welcome -> Phase 1 (Pop-out) -> Phase 2 (Feature) -> Results
  const timeline = [];
  timeline.push(makeWelcomeTrial());

  ['pop_out', 'feature'].forEach(function (phaseId) {
    timeline.push(makePhaseIntroTrial(phaseId));
    Logic.buildPracticeTrials(phaseId, CONFIG).forEach(function (spec) {
      timeline.push(makeSearchTrialUnit(spec));
    });
    timeline.push(makePracticeEndTrial(phaseId));
    Logic.buildPhaseTrials(phaseId, CONFIG).forEach(function (spec) {
      timeline.push(makeSearchTrialUnit(spec));
    });
  });

  timeline.push(makeResultsTrial());

  jsPsych.run(timeline);
})();
