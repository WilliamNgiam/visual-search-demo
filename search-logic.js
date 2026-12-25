(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.VisualSearchLogic = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_CONFIG = {
    setSizes: [10, 20, 30],
    trialsPerSetSize: 15, // 8 target-present + 7 target-absent per array size
    practiceTrialsPerPhase: 2, // 1 target-present + 1 target-absent
    arenaWidth: 680,
    arenaHeight: 500,
    cols: 8,
    rows: 5,
    paddingX: 42,
    paddingY: 42,
    jitterX: 9,
    jitterY: 9,
    keyPresent: 'j',
    keyAbsent: 'f',
    fixationDurationMs: 500,
    trialTimeoutMs: 10000,
    feedbackErrorMs: 600,
    practiceFeedbackMs: 750,
    itiMs: 350,
    minValidRtMs: 150,
    colors: {
      blue: '#2563eb',
      red: '#dc2626',
      green: '#15803d',
    },
    phases: {
      pop_out: {
        id: 'pop_out',
        order: 1,
        label: 'Pop-out Search',
        shortLabel: 'Pop-out',
        description: 'Blue circle amongst green and red circles',
        distractorMode: 'red_green_circles',
      },
      feature: {
        id: 'feature',
        order: 2,
        label: 'Conjunction Search',
        shortLabel: 'Conjunction',
        description: 'Blue circle amongst blue squares, red circles, and red squares',
        distractorMode: 'conjunction',
      },
    },
  };

  function shuffle(items, rng) {
    const arr = items.slice();
    const rand = rng || Math.random;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function buildCandidateSlots(config) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const slots = [];
    const usableW = cfg.arenaWidth - cfg.paddingX * 2;
    const usableH = cfg.arenaHeight - cfg.paddingY * 2;
    const stepX = cfg.cols > 1 ? usableW / (cfg.cols - 1) : 0;
    const stepY = cfg.rows > 1 ? usableH / (cfg.rows - 1) : 0;
    const centerX = cfg.arenaWidth / 2;
    const centerY = cfg.arenaHeight / 2;

    for (let r = 0; r < cfg.rows; r++) {
      for (let c = 0; c < cfg.cols; c++) {
        const x = cfg.paddingX + c * stepX;
        const y = cfg.paddingY + r * stepY;
        const distFromCenter = Math.hypot(x - centerX, y - centerY);
        // Leave the central fixation area clear (38 slots in 8x5).
        if (distFromCenter < 55) {
          continue;
        }
        slots.push({ x, y, row: r, col: c });
      }
    }
    return slots;
  }

  function pickDistractors(phaseId, count, config, rng) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const phaseMeta = cfg.phases[phaseId];
    if (!phaseMeta) {
      throw new Error('Unknown phase: ' + phaseId);
    }

    const rand = rng || Math.random;
    const distractors = [];
    let numCircles = 0;
    let numSquares = 0;

    if (phaseMeta.distractorMode === 'conjunction') {
      // Non-target combinations of {blue, red} x {circle, square}
      const palette = shuffle(
        [
          { shape: 'square', color: 'blue' },
          { shape: 'circle', color: 'red' },
          { shape: 'square', color: 'red' },
        ],
        rand
      );
      for (let i = 0; i < count; i++) {
        const pair = palette[i % palette.length];
        if (pair.shape === 'circle') numCircles += 1;
        else numSquares += 1;
        distractors.push({
          shape: pair.shape,
          color: pair.color,
          isTarget: false,
        });
      }
      return {
        items: shuffle(distractors, rand),
        numCircles,
        numSquares,
      };
    }

    // Pop-out: green and red circles
    const half = Math.floor(count / 2);
    const extraToGreen = count % 2 === 1 ? rand() < 0.5 : false;
    const numGreen = half + (extraToGreen ? 1 : 0);
    const numRed = count - numGreen;
    numCircles = count;

    for (let i = 0; i < numGreen; i++) {
      distractors.push({
        shape: 'circle',
        color: 'green',
        isTarget: false,
      });
    }
    for (let i = 0; i < numRed; i++) {
      distractors.push({
        shape: 'circle',
        color: 'red',
        isTarget: false,
      });
    }

    return {
      items: shuffle(distractors, rand),
      numCircles,
      numSquares,
    };
  }

  function generateTrialSpec(options, config, rng) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const rand = rng || Math.random;
    const phaseId = options.phase;
    const setSize = options.setSize;
    const targetPresent = Boolean(options.targetPresent);
    const phaseMeta = cfg.phases[phaseId];

    if (!phaseMeta) {
      throw new Error('Unknown phase: ' + phaseId);
    }

    const slots = buildCandidateSlots(cfg);
    if (setSize > slots.length) {
      throw new Error(
        'Set size ' + setSize + ' exceeds available grid slots (' + slots.length + ').'
      );
    }

    const distractorCount = targetPresent ? setSize - 1 : setSize;
    const distractorResult = pickDistractors(phaseId, distractorCount, cfg, rand);
    const rawItems = distractorResult.items.slice();

    if (targetPresent) {
      rawItems.push({
        shape: 'circle',
        color: 'blue',
        isTarget: true,
      });
    }

    const shuffledItems = shuffle(rawItems, rand);
    const chosenSlots = shuffle(slots, rand).slice(0, setSize);

    let targetX = null;
    let targetY = null;
    const placedItems = shuffledItems.map(function (item, idx) {
      const slot = chosenSlots[idx];
      const dx = (rand() * 2 - 1) * cfg.jitterX;
      const dy = (rand() * 2 - 1) * cfg.jitterY;
      const x = Number((slot.x + dx).toFixed(1));
      const y = Number((slot.y + dy).toFixed(1));
      if (item.isTarget) {
        targetX = x;
        targetY = y;
      }
      return {
        shape: item.shape,
        color: item.color,
        hex: cfg.colors[item.color],
        isTarget: item.isTarget,
        x,
        y,
      };
    });

    return {
      phase: phaseId,
      phaseLabel: phaseMeta.label,
      phaseOrder: phaseMeta.order,
      distractorMode: phaseMeta.distractorMode,
      setSize,
      targetPresent,
      numCircles: distractorResult.numCircles,
      numSquares: distractorResult.numSquares,
      targetX,
      targetY,
      expectedKey: targetPresent ? cfg.keyPresent : cfg.keyAbsent,
      items: placedItems,
    };
  }

  function buildPhaseTrials(phaseId, config, rng) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const rand = rng || Math.random;
    const trialList = [];

    cfg.setSizes.forEach(function (setSize) {
      const presentCount = Math.ceil(cfg.trialsPerSetSize / 2);
      const absentCount = cfg.trialsPerSetSize - presentCount;
      for (let i = 0; i < presentCount; i++) {
        trialList.push({ setSize, targetPresent: true });
      }
      for (let i = 0; i < absentCount; i++) {
        trialList.push({ setSize, targetPresent: false });
      }
    });

    return shuffle(trialList, rand).map(function (entry, idx) {
      const spec = generateTrialSpec(
        {
          phase: phaseId,
          setSize: entry.setSize,
          targetPresent: entry.targetPresent,
        },
        cfg,
        rand
      );
      spec.taskPart = 'main';
      spec.trialInPhase = idx + 1;
      spec.totalInPhase = trialList.length;
      return spec;
    });
  }

  function buildPracticeTrials(phaseId, config, rng) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const rand = rng || Math.random;
    const specs = [
      { setSize: cfg.setSizes[0], targetPresent: true },
      { setSize: cfg.setSizes[1] || cfg.setSizes[0], targetPresent: false },
    ];
    const limited = specs.slice(0, Math.max(1, cfg.practiceTrialsPerPhase));

    return limited.map(function (entry, idx) {
      const spec = generateTrialSpec(
        {
          phase: phaseId,
          setSize: entry.setSize,
          targetPresent: entry.targetPresent,
        },
        cfg,
        rand
      );
      spec.taskPart = 'practice';
      spec.trialInPhase = idx + 1;
      spec.totalInPhase = limited.length;
      return spec;
    });
  }

  function renderShapeElement(item) {
    // Area-matched compact shapes (~710 px^2 each) centered at (item.x, item.y)
    if (item.shape === 'circle') {
      return (
        '<circle cx="' +
        item.x +
        '" cy="' +
        item.y +
        '" r="15" fill="' +
        item.hex +
        '" />'
      );
    }
    if (item.shape === 'square') {
      const side = 27;
      const x0 = Number((item.x - side / 2).toFixed(1));
      const y0 = Number((item.y - side / 2).toFixed(1));
      return (
        '<rect x="' +
        x0 +
        '" y="' +
        y0 +
        '" width="' +
        side +
        '" height="' +
        side +
        '" rx="2" fill="' +
        item.hex +
        '" />'
      );
    }
    if (item.shape === 'triangle') {
      const halfBase = 20;
      const height = 34;
      const topY = Number((item.y - height / 2).toFixed(1));
      const botY = Number((item.y + height / 2).toFixed(1));
      const leftX = Number((item.x - halfBase).toFixed(1));
      const rightX = Number((item.x + halfBase).toFixed(1));
      return (
        '<polygon points="' +
        item.x +
        ',' +
        topY +
        ' ' +
        rightX +
        ',' +
        botY +
        ' ' +
        leftX +
        ',' +
        botY +
        '" fill="' +
        item.hex +
        '" />'
      );
    }
    throw new Error('Unknown shape: ' + item.shape);
  }

  function renderSearchSVG(trialSpec, config) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const shapes = trialSpec.items.map(renderShapeElement).join('\n  ');
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      cfg.arenaWidth +
      ' ' +
      cfg.arenaHeight +
      '" role="img" aria-label="Visual search array with ' +
      trialSpec.setSize +
      ' items">\n  ' +
      shapes +
      '\n</svg>'
    );
  }

  function renderMiniPreviewSVG(phaseId, config) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const isPopOut = phaseId === 'pop_out';
    const items = isPopOut
      ? [
          { shape: 'circle', x: 120, y: 62, hex: cfg.colors.blue },
          { shape: 'circle', x: 46, y: 36, hex: cfg.colors.green },
          { shape: 'circle', x: 194, y: 38, hex: cfg.colors.red },
          { shape: 'circle', x: 54, y: 96, hex: cfg.colors.red },
          { shape: 'circle', x: 186, y: 94, hex: cfg.colors.green },
          { shape: 'circle', x: 120, y: 24, hex: cfg.colors.green },
          { shape: 'circle', x: 120, y: 104, hex: cfg.colors.red },
        ]
      : [
          { shape: 'circle', x: 120, y: 65, hex: cfg.colors.blue },
          { shape: 'square', x: 46, y: 36, hex: cfg.colors.blue },
          { shape: 'circle', x: 194, y: 38, hex: cfg.colors.red },
          { shape: 'square', x: 54, y: 96, hex: cfg.colors.red },
          { shape: 'square', x: 186, y: 96, hex: cfg.colors.blue },
          { shape: 'circle', x: 120, y: 24, hex: cfg.colors.red },
          { shape: 'square', x: 120, y: 104, hex: cfg.colors.red },
        ];
    const scaled = items
      .map(function (it) {
        if (it.shape === 'circle') {
          return '<circle cx="' + it.x + '" cy="' + it.y + '" r="10.5" fill="' + it.hex + '" />';
        }
        return (
          '<rect x="' +
          (it.x - 9.5) +
          '" y="' +
          (it.y - 9.5) +
          '" width="19" height="19" rx="1.5" fill="' +
          it.hex +
          '" />'
        );
      })
      .join('');
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 130" aria-hidden="true">' +
      scaled +
      '</svg>'
    );
  }

  function mean(values) {
    if (!values.length) return null;
    let sum = 0;
    for (let i = 0; i < values.length; i++) sum += values[i];
    return sum / values.length;
  }

  function stdDev(values) {
    if (values.length < 2) return null;
    const m = mean(values);
    let sq = 0;
    for (let i = 0; i < values.length; i++) {
      const diff = values[i] - m;
      sq += diff * diff;
    }
    return Math.sqrt(sq / (values.length - 1));
  }

  function computeOLS(points) {
    const n = points.length;
    if (n < 2) {
      return { n, slope: null, intercept: null, r2: null };
    }
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < n; i++) {
      sumX += points[i].x;
      sumY += points[i].y;
    }
    const meanX = sumX / n;
    const meanY = sumY / n;

    let sXX = 0;
    let sXY = 0;
    let sYY = 0;
    for (let i = 0; i < n; i++) {
      const dx = points[i].x - meanX;
      const dy = points[i].y - meanY;
      sXX += dx * dx;
      sXY += dx * dy;
      sYY += dy * dy;
    }
    if (sXX === 0) {
      return { n, slope: null, intercept: null, r2: null };
    }
    const slope = sXY / sXX;
    const intercept = meanY - slope * meanX;
    const r2 = sYY === 0 ? 1 : (sXY * sXY) / (sXX * sYY);
    return { n, slope, intercept, r2 };
  }

  function summarizeSubset(allRows, validRows, setSizes) {
    const points = validRows.map(function (r) {
      return { x: r.set_size, y: r.rt };
    });
    const regression = computeOLS(points);

    const bySetSize = setSizes.map(function (size) {
      const sizeAll = allRows.filter(function (r) {
        return r.set_size === size;
      });
      const sizeValid = validRows.filter(function (r) {
        return r.set_size === size;
      });
      const rts = sizeValid.map(function (r) {
        return r.rt;
      });
      const correctCount = sizeAll.filter(function (r) {
        return r.correct;
      }).length;
      const m = mean(rts);
      const sd = stdDev(rts);
      const sem = sd !== null && rts.length > 0 ? sd / Math.sqrt(rts.length) : null;
      return {
        setSize: size,
        totalN: sizeAll.length,
        validN: sizeValid.length,
        meanRt: m,
        sdRt: sd,
        semRt: sem,
        accuracy: sizeAll.length > 0 ? correctCount / sizeAll.length : null,
      };
    });

    const totalCorrect = allRows.filter(function (r) {
      return r.correct;
    }).length;

    return {
      totalN: allRows.length,
      validN: validRows.length,
      accuracy: allRows.length > 0 ? totalCorrect / allRows.length : null,
      regression,
      bySetSize,
    };
  }

  function summarizePhase(rows, phaseId, config) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    const phaseRows = rows.filter(function (r) {
      return r.task_part === 'main' && r.phase === phaseId;
    });
    const isValid = function (r) {
      return (
        r.correct === true &&
        r.timed_out !== true &&
        typeof r.rt === 'number' &&
        isFinite(r.rt) &&
        r.rt >= cfg.minValidRtMs
      );
    };

    const presentAll = phaseRows.filter(function (r) {
      return r.target_present === true;
    });
    const absentAll = phaseRows.filter(function (r) {
      return r.target_present === false;
    });

    return {
      phase: phaseId,
      label: cfg.phases[phaseId].label,
      shortLabel: cfg.phases[phaseId].shortLabel,
      description: cfg.phases[phaseId].description,
      overall: summarizeSubset(phaseRows, phaseRows.filter(isValid), cfg.setSizes),
      present: summarizeSubset(presentAll, presentAll.filter(isValid), cfg.setSizes),
      absent: summarizeSubset(absentAll, absentAll.filter(isValid), cfg.setSizes),
      excludedCount: phaseRows.length - phaseRows.filter(isValid).length,
    };
  }

  function summarizeResults(rows, config) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, config || {});
    return {
      pop_out: summarizePhase(rows, 'pop_out', cfg),
      feature: summarizePhase(rows, 'feature', cfg),
      setSizes: cfg.setSizes.slice(),
      minValidRtMs: cfg.minValidRtMs,
    };
  }

  return {
    DEFAULT_CONFIG,
    buildCandidateSlots,
    generateTrialSpec,
    buildPhaseTrials,
    buildPracticeTrials,
    renderSearchSVG,
    renderMiniPreviewSVG,
    computeOLS,
    summarizeResults,
  };
});
