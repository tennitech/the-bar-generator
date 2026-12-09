(function (root, factory) {
  const api = factory();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  root.loopingGifUtils = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const LOOPING_GIF_STYLE_SET = new Set(['ticker', 'waveform', 'wave-quantum', 'well-modes', 'rabi', 'triangle-grid']);
  // Uniform 20 ms GIF frames avoid alternating delays at the default cadence.
  const DEFAULT_CAPTURE_FPS = 50;
  const MIN_CAPTURE_FPS = 12;
  const MAX_CAPTURE_FPS = 50;
  const MIN_CAPTURE_FRAMES = 2;
  // Retain the existing capture budget; loops over 60 s use fewer samples/s.
  const MAX_CAPTURE_FRAMES = 3000;
  const MIN_GIF_FRAME_DELAY_MS = 20;
  // p5 still uses requestAnimationFrame; this ceiling avoids skipping fast displays.
  const DEFAULT_LIVE_RENDER_FPS = 1000;
  const MIN_LIVE_RENDER_FPS = 60;
  const MAX_LIVE_RENDER_FPS = 1000;
  const MAX_LIVE_FRAME_DELTA_MS = 1000 / 20;
  // Speeds are major-pattern recurrences per display second, not physical units.
  // Ticker has up to five minor ticks per recurrence.
  const LOOP_SPEED_LIMITS = Object.freeze({
    gradient: Object.freeze({ min: 0.02, max: 0.4, step: 0.001, default: 0.1 }),
    ticker: Object.freeze({ min: 0.08, max: 1.6, step: 0.001, default: 0.4 }),
    waveform: Object.freeze({ min: 0.06, max: 1.2, step: 0.001, default: 0.3 }),
    'triangle-grid': Object.freeze({ min: 0.05, max: 1, step: 0.001, default: 0.25 })
  });
  const DEFAULT_LOOP_SPEEDS = Object.freeze(Object.fromEntries(
    Object.entries(LOOP_SPEED_LIMITS).map(([style, limits]) => [style, limits.default])
  ));
  const DEFAULT_LOOP_REVERSE = {
    gradient: false,
    ticker: false,
    waveform: false
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function toPositiveNumber(value, fallback) {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) && numericValue > 0 ? numericValue : fallback;
  }

  function normalizeLoopingGifStyle(style) {
    return String(style || '').trim().toLowerCase();
  }

  function getLoopSpeedLimits(style) {
    return LOOP_SPEED_LIMITS[normalizeLoopingGifStyle(style)] || LOOP_SPEED_LIMITS.waveform;
  }

  function getDefaultLoopSpeed(style) {
    return getLoopSpeedLimits(style).default;
  }

  function normalizeLoopSpeed(style, value) {
    const limits = getLoopSpeedLimits(style);
    const valid = typeof value === 'number' || (typeof value === 'string'
      && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()));
    const numericValue = valid ? Number(value) : NaN;
    return Number.isFinite(numericValue)
      ? Math.round((clamp(numericValue, limits.min, limits.max) + Number.EPSILON) * 1000) / 1000 : limits.default;
  }

  // Share owners can migrate only these known legacy controls before strict
  // manifest validation. All other fields remain subject to their existing rules.
  function normalizeMotionSpeedControls(controls) {
    const normalized = { ...controls };
    for (const style of Object.keys(LOOP_SPEED_LIMITS)) {
      const id = `${style}-speed-slider`;
      if (Object.hasOwn(normalized, id)) normalized[id] = String(normalizeLoopSpeed(style, normalized[id]));
    }
    return normalized;
  }

  function normalizeLoopReverse(style, value) {
    const normalizedStyle = normalizeLoopingGifStyle(style);
    const fallback = DEFAULT_LOOP_REVERSE[normalizedStyle] === true;

    if (typeof value === 'string') {
      const normalizedValue = value.trim().toLowerCase();
      if (normalizedValue === 'true') {
        return true;
      }
      if (normalizedValue === 'false') {
        return false;
      }
      return fallback;
    }

    if (typeof value === 'boolean') {
      return value;
    }

    return fallback;
  }

  function getQuantumModel() {
    // Resolved at call time: the routed loader installs the model after this utility.
    return typeof quantumModel !== 'undefined' ? quantumModel : require('./quantumModel');
  }

  const isQuantumStudy = style => style === 'well-modes' || style === 'rabi';
  const studyPrefix = style => style === 'well-modes' ? 'well' : 'rabi';
  function getQuantumStudyModel() {
    return typeof quantumStudyModel !== 'undefined' ? quantumStudyModel : require('./quantumStudyModel');
  }

  function getLoopSpeed(style, values = {}) {
    const normalizedStyle = normalizeLoopingGifStyle(style);
    if (isQuantumStudy(normalizedStyle)) return getQuantumStudyModel().normalizeSpeed(values[`${studyPrefix(normalizedStyle)}Speed`] ?? 1) / getQuantumStudyModel().PERIOD_SECONDS;
    if (normalizedStyle === 'wave-quantum') return getQuantumModel().normalizeSpeed(values.quantumSpeed ?? 1) / getQuantumModel().PERIOD_SECONDS;
    if (normalizedStyle === 'triangle-grid') return normalizeLoopSpeed(normalizedStyle, values.triangleGridSpeed);
    if (normalizedStyle === 'ticker') {
      return normalizeLoopSpeed(normalizedStyle, values.tickerSpeed);
    }

    if (normalizedStyle === 'waveform' || normalizedStyle === 'gradient') {
      return normalizeLoopSpeed(normalizedStyle, values[`${normalizedStyle}Speed`]);
    }

    return getDefaultLoopSpeed(normalizedStyle);
  }

  function getLoopReverse(style, values = {}) {
    const normalizedStyle = normalizeLoopingGifStyle(style);
    if (!LOOPING_GIF_STYLE_SET.has(normalizedStyle)) return false;
    // Both translating patterns move toward increasing screen x by default.
    // Ticker subtracts its offset; Waveform subtracts temporal phase.
    const checked = normalizeLoopReverse(normalizedStyle, normalizedStyle === 'wave-quantum' ? values.quantumReverse : values[`${isQuantumStudy(normalizedStyle) ? studyPrefix(normalizedStyle) : normalizedStyle}Reverse`]);
    return normalizedStyle === 'ticker' ? !checked : checked;
  }

  function getFrameCountForPeriod(periodSeconds, fps) {
    const maxFrameCountForDelay = Math.max(
      2,
      Math.floor((Math.round(periodSeconds * 100) * 10) / MIN_GIF_FRAME_DELAY_MS)
    );
    const minFrameCount = Math.min(MIN_CAPTURE_FRAMES, maxFrameCountForDelay);
    const maxFrameCount = Math.min(MAX_CAPTURE_FRAMES, maxFrameCountForDelay);

    return clamp(
      // Match the encoded centisecond duration, including short/fast loops.
      Math.round(Math.round(periodSeconds * 100) * fps / 100),
      minFrameCount,
      maxFrameCount
    );
  }

  function getPreferredLiveRenderFps(value = DEFAULT_LIVE_RENDER_FPS) {
    const numericValue = Number(value);
    const fallback = DEFAULT_LIVE_RENDER_FPS;
    return clamp(
      Math.round(Number.isFinite(numericValue) ? numericValue : fallback),
      MIN_LIVE_RENDER_FPS,
      MAX_LIVE_RENDER_FPS
    );
  }

  function clampLiveAnimationDeltaMs(value) {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      return 0;
    }

    return Math.min(numericValue, MAX_LIVE_FRAME_DELTA_MS);
  }

  function advanceLiveLoopPhase(phase, style, values = {}, deltaMs = 0) {
    const normalizedStyle = normalizeLoopingGifStyle(style);
    if (!isLoopingGifEligibleStyle(normalizedStyle)) return 0;
    if (isQuantumStudy(normalizedStyle)) return getQuantumStudyModel().advancePhase(phase, deltaMs, {
      speed: values[`${studyPrefix(normalizedStyle)}Speed`] ?? 1, reverse: getLoopReverse(normalizedStyle, values)
    });
    if (normalizedStyle === 'wave-quantum') return getQuantumModel().advancePhase(phase, deltaMs, {
      speed: values.quantumSpeed ?? 1, reverse: getLoopReverse(normalizedStyle, values)
    });
    const subdivisions = normalizedStyle === 'ticker' ? Math.max(1, Number(values.tickerRatio) || 2) : 1;
    // Keep each frame below a quarter of the smallest repeating tick interval.
    // A delayed frame slows the preview instead of sampling an apparent reversal.
    const step = Math.min(getLoopSpeed(normalizedStyle, values)
      * clampLiveAnimationDeltaMs(deltaMs) / 1000, 0.25 / subdivisions);
    const direction = getLoopReverse(normalizedStyle, values) ? -1 : 1;
    const current = Number.isFinite(phase) ? phase : 0;
    return ((current + step * direction) % 1 + 1) % 1;
  }

  function isLoopingGifEligibleStyle(style) {
    return LOOPING_GIF_STYLE_SET.has(normalizeLoopingGifStyle(style));
  }

  function getLoopingGifFramePlan(style, values = {}, options = {}) {
    const normalizedStyle = normalizeLoopingGifStyle(style);
    if (!isLoopingGifEligibleStyle(normalizedStyle)) {
      return null;
    }

    const fps = clamp(
      Math.round(toPositiveNumber(options.fps, DEFAULT_CAPTURE_FPS)),
      MIN_CAPTURE_FPS,
      MAX_CAPTURE_FPS
    );
    const barWidth = toPositiveNumber(options.barWidth, 250);

    if (normalizedStyle === 'triangle-grid') {
      const periodSeconds = 1 / getLoopSpeed(normalizedStyle, values);
      // Both turns must land on exact frame positions. Sample [0, 1) so
      // GIF playback supplies the next zero without duplicating the seam.
      const frameCount = 2 * Math.floor(getFrameCountForPeriod(periodSeconds, fps) / 2);
      return { style: normalizedStyle, periodSeconds, frameCount,
        frameDelayMs: Math.round(periodSeconds * 1000 / frameCount), repeatWidth: 0,
        getLoopOffsetX: () => 0,
        getRowOffset: phase => 50 * (1 - Math.cos(2 * Math.PI * phase))
      };
    }

    if (isQuantumStudy(normalizedStyle)) {
      const model = getQuantumStudyModel(), prefix = studyPrefix(normalizedStyle);
      const periodSeconds = model.PERIOD_SECONDS / model.normalizeSpeed(values[`${prefix}Speed`] ?? 1);
      const frameCount = Math.max(2, Math.floor(Math.round(periodSeconds * 100) * fps / 100));
      const phase = model.normalizePhase(values[`${prefix}Phase`]);
      const direction = getLoopReverse(normalizedStyle, values) ? -1 : 1;
      return { style: normalizedStyle, frameCount, periodSeconds,
        frameDelayMs: Math.round(periodSeconds * 1000 / frameCount), repeatWidth: 0,
        getLoopOffsetX() { return 0; },
        getQuantumStudyPhase(progress) { return model.normalizePhase(phase + direction * progress); }
      };
    }

    if (normalizedStyle === 'wave-quantum') {
      const model = getQuantumModel();
      const speed = model.normalizeSpeed(values.quantumSpeed ?? 1);
      const periodSeconds = model.PERIOD_SECONDS / speed;
      // Preserve the display cycle; flooring keeps odd centiseconds above 20 ms/frame.
      // The encoder's independent duration/frame/memory guards still apply.
      const frameCount = Math.max(2, Math.floor(Math.round(periodSeconds * 100) * fps / 100));
      const phase = model.normalizePhase(values.quantumPhase);
      const direction = normalizeLoopReverse(normalizedStyle, values.quantumReverse) ? -1 : 1;
      return {
        style: normalizedStyle, frameCount, periodSeconds,
        frameDelayMs: Math.round(periodSeconds * 1000 / frameCount), repeatWidth: 0,
        getLoopOffsetX() { return 0; },
        getQuantumPhase(progress) { return model.normalizePhase(phase + direction * progress); }
      };
    }


    if (normalizedStyle === 'ticker') {
      const speed = getLoopSpeed(normalizedStyle, values);
      const direction = getLoopReverse(normalizedStyle, values) ? -1 : 1;
      // Use the same repeat pitch as the preview. Resolve it after the model loads.
      const tickerPitch = typeof getTickerRepeatWidth === 'function'
        ? getTickerRepeatWidth : require('./barPattern').getTickerRepeatWidth;
      const repeatWidth = tickerPitch(barWidth, values.tickerRepeats, values.tickerRatio);
      const periodSeconds = 1 / speed;
      const frameCount = getFrameCountForPeriod(periodSeconds, fps);

      return {
        style: normalizedStyle,
        frameCount,
        frameDelayMs: Math.round((periodSeconds * 1000) / frameCount),
        repeatWidth,
        periodSeconds,
        getLoopOffsetX(progress) {
          return repeatWidth * progress * direction;
        }
      };
    }

    const speed = getLoopSpeed(normalizedStyle, values);
    const direction = getLoopReverse(normalizedStyle, values) ? -1 : 1;
    if (normalizedStyle === 'waveform' && values.waveformScope && !options.carrierOnly) {
      const replaySeconds = Number(values.waveformScopeReplaySeconds) || 0;
      const playbackSeconds = Number(values.waveformScopePlaybackSeconds) || replaySeconds;
      if (!(replaySeconds > 0) || playbackSeconds < .1) throw new RangeError('Record a little more audio history before exporting a GIF, or export SVG/PNG.');
      const periodSeconds = playbackSeconds / (speed / .3);
      const frameCount = getFrameCountForPeriod(periodSeconds, fps);
      return { style: normalizedStyle, periodSeconds, frameCount,
        frameDelayMs: Math.round(periodSeconds * 1000 / frameCount),
        getLoopOffsetX: () => 0, getTimeSeconds: progress => replaySeconds * progress,
        scopeReplay: true };
    }
    const periodSeconds = 1 / speed;
    const frameCount = getFrameCountForPeriod(periodSeconds, fps);

    return {
      style: normalizedStyle,
      frameCount,
      frameDelayMs: Math.round((periodSeconds * 1000) / frameCount),
      periodSeconds,
      repeatWidth: 0,
      getLoopOffsetX() {
        return 0;
      },
      getTimeSeconds(progress) {
        return periodSeconds * progress * direction;
      }
    };
  }

  function getRingGifExportPolicy(values = {}, options = {}) {
    const model = getQuantumModel();
    const periodSeconds = model.PERIOD_SECONDS / model.normalizeSpeed(values.quantumSpeed ?? 1);
    const size = options.size === 'standard' || options.size === 'medium' ? options.size : 'large';
    const note = periodSeconds > 60 && options.composition !== 'bar' && size !== 'standard'
      ? 'Choose Smaller file for a full-logo loop longer than one minute.' : '';
    return { periodSeconds, supported: periodSeconds <= 120, requestedSize: size, size, note };
  }

  function getLoopingAnimationState(style, values = {}, options = {}) {
    const normalizedStyle = normalizeLoopingGifStyle(style);
    const framePlan = getLoopingGifFramePlan(normalizedStyle, values, { ...options, carrierOnly: true });
    if (!framePlan) {
      return null;
    }

    const elapsedSeconds = Math.max(0, Number(options.elapsedSeconds) || 0);
    if (isQuantumStudy(normalizedStyle)) return { ...framePlan,
      [`${studyPrefix(normalizedStyle)}Phase`]: Number.isFinite(options.phase)
        ? getQuantumStudyModel().normalizePhase(options.phase) : framePlan.getQuantumStudyPhase(elapsedSeconds / framePlan.periodSeconds)
    };
    if (normalizedStyle === 'wave-quantum') return {
      ...framePlan, quantumPhase: Number.isFinite(options.phase)
        ? getQuantumModel().normalizePhase(options.phase) : framePlan.getQuantumPhase(elapsedSeconds / framePlan.periodSeconds)
    };
    const periodSeconds = Math.max(0.0001, Number(framePlan.periodSeconds) || 1);
    const direction = getLoopReverse(normalizedStyle, values) ? -1 : 1;
    const cycles = Number.isFinite(options.phase) ? options.phase * direction : elapsedSeconds / periodSeconds;
    const progress = ((cycles % 1) + 1) % 1;

    return {
      ...framePlan,
      progress,
      loopOffsetX: typeof framePlan.getLoopOffsetX === 'function'
        ? framePlan.getLoopOffsetX(progress)
        : 0,
      timeSeconds: typeof framePlan.getTimeSeconds === 'function'
        ? framePlan.getTimeSeconds(progress)
        : periodSeconds * progress
    };
  }

  return {
    advanceLiveLoopPhase,
    DEFAULT_CAPTURE_FPS,
    DEFAULT_LIVE_RENDER_FPS,
    MIN_GIF_FRAME_DELAY_MS,
    DEFAULT_LOOP_SPEEDS,
    DEFAULT_LOOP_REVERSE,
    LOOPING_GIF_STYLE_SET,
    LOOP_SPEED_LIMITS,
    getLoopSpeedLimits,
    clampLiveAnimationDeltaMs,
    getDefaultLoopSpeed,
    getPreferredLiveRenderFps,
    getLoopReverse,
    getLoopSpeed,
    getLoopingAnimationState,
    normalizeLoopingGifStyle,
    normalizeLoopReverse,
    normalizeLoopSpeed,
    normalizeMotionSpeedControls,
    isLoopingGifEligibleStyle,
    getLoopingGifFramePlan,
    getRingGifExportPolicy
  };
});
