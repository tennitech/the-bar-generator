const BAR_ASSET_WIDTH = '28rem';
const ROW_HEIGHT = '4.9rem';
const ROW_GAP = '1.45rem';
const ROW_COUNT = 10;
const ROW_STEP_PERCENT = 7.35;
const ROW_REFERENCE_VIEWPORT_HEIGHT = 822;
const MEASUREMENT_EPSILON = 0.5;
const HOVER_SPEED_FACTOR = 0;
const PRESS_SPEED_FACTOR = 0;
const EASE_RATE = 5.2;
const BRAKE_RATE = 28;
const DRAG_THRESHOLD = 8;
// Sample smoothing is independent of the bounded release spring.
const INERTIA_FRICTION = 2.8;
const INERTIA_CATCH_GRACE_MS = 180;
const INERTIA_CATCH_DISTANCE = 18;
const INERTIA_STOP_SPEED = 8;
const RELEASE_PROJECTION_SECONDS = 0.28;
const RELEASE_SPRING_FREQUENCY = 10;
const RELEASE_SPRING_DAMPING = 0.6;
const RELEASE_STOP_DISTANCE = 0.5;
const BASE_SPEEDS = [24, 28, 26, 30, 27, 29, 25, 28, 26, 30];
const AUTOPLAY_SPEED_FACTOR = 0.8;
// CSS-pixel viewport dimensions already incorporate browser/OS display scaling.
// DPR affects raster sharpness, never the composition's physical size twice.
const COMPOSITION_REFERENCE_WIDTH = 1440;
const COMPOSITION_REFERENCE_HEIGHT = 900;
// The removed pause button used rpi-marquee-motion. Do not carry its orphaned
// state into keyboard-only scrolling controls. New Space choices persist here.
const MARQUEE_MOTION_STORAGE_KEY = 'rpi-marquee-scroll-v2';

// Storage is optional (for example, in an embedded or private browsing context).
// An OS pause stays held for this visit until an intentional Resume, even if
// the OS setting changes back. It never overwrites an explicit saved choice.
function createMarqueeMotionPreference(getStorage, reduced = false) {
  let explicitlyPaused = false;
  try { explicitlyPaused = getStorage().getItem(MARQUEE_MOTION_STORAGE_KEY) === 'paused'; } catch (_) { /* Session-only fallback. */ }
  let reducedMotion = !!reduced;
  let systemHold = reducedMotion;
  return {
    get paused() { return explicitlyPaused || reducedMotion || systemHold; },
    get reduced() { return reducedMotion; },
    setReducedMotion(value) {
      reducedMotion = !!value;
      if (reducedMotion) systemHold = true;
    },
    setPaused(value) {
      if (!value && reducedMotion) return false;
      explicitlyPaused = !!value;
      if (!explicitlyPaused) systemHold = false;
      try { getStorage().setItem(MARQUEE_MOTION_STORAGE_KEY, explicitlyPaused ? 'paused' : 'running'); } catch (_) { /* Keep the current visit usable. */ }
      return true;
    },
    // A pause in another tab also stops this page. A remote Resume or storage
    // removal must not unexpectedly start a field the visitor left still.
    acceptStoredPause(value) { if (value === 'paused') explicitlyPaused = true; }
  };
}

const marqueeCatalogApi = typeof module !== 'undefined' && module.exports
  ? require('./utils/marqueeCatalog') : window.MarqueeCatalog;
const marqueeCatalog = marqueeCatalogApi.entries;
// Neighboring lanes use disjoint family palettes, independent of their drifting
// alignment. Each circular lane has at most seven distinct families, including
// its repeat seam. Group variants before partitioning so they cannot collide.
function createRowPatterns(entries) {
  const byStyle = new Map();
  entries.forEach(entry => {
    if (!byStyle.has(entry.value)) byStyle.set(entry.value, []);
    byStyle.get(entry.value).push(entry);
  });
  const families = [...byStyle.values()];
  if (families.length < 2) {
    throw new RangeError('Marquee rows need at least two distinct bar styles.');
  }
  // Two disjoint circular palettes each need at least two families. A smaller
  // catalog can only guarantee separation within a lane, not between lanes.
  const palettes = families.length >= 4
    ? [families.filter((_, index) => index % 2 === 0), families.filter((_, index) => index % 2 === 1)]
    : [families];
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  return Array.from({ length: ROW_COUNT }, (_, row) => {
    const palette = palettes[row % palettes.length];
    const slots = Math.min(7, palette.length);
    let stride = Math.min(5, palette.length - 1);
    while (gcd(stride, palette.length) !== 1) stride--;
    return Array.from({ length: slots }, (_, slot) => {
      const position = Math.floor(row / palettes.length) * slots + slot;
      const variants = palette[(position * stride) % palette.length];
      return variants[Math.floor(position / palette.length) % variants.length].path;
    });
  });
}
// Choose the small static sample set once. Resize and every animation frame reuse it.
const selectedMarqueeEntries = marqueeCatalogApi.selectEntries();
const rowPatterns = createRowPatterns(selectedMarqueeEntries);

function toAssetUrl(path) { return encodeURI(path); }

function getMarqueeBarStyle(path) {
  const entry = marqueeCatalogApi.samples.find(item => item.path === path);
  if (entry) return entry;
  // Historical reference filenames remain recognized by external consumers.
  const name = String(path || '').split('/').pop() || '';
  const legacy = [['Triangle Grid', 'triangle-grid'], ['Point Connect', 'point-connect'],
    ['Ruler', 'ruler'], ['Ticker', 'ticker'], ['Grid', 'grid'], ['Lines', 'lines']];
  const match = legacy.find(([prefix]) => name.startsWith(`Style=${prefix}`));
  return marqueeCatalog.find(item => item.value === (match ? match[1] : 'solid'))
    || marqueeCatalog.find(item => item.value === 'solid');
}

function getGeneratorHref(style = 'solid', query = '') {
  const route = window.GeneratorRoutes && typeof window.GeneratorRoutes.buildGeneratorPath === 'function'
    ? window.GeneratorRoutes.buildGeneratorPath(style, window.location.pathname)
    : `generator/${style}/`;
  return query ? `${route}?${query}` : route;
}

function getViewportMetrics() {
  const visualViewport = window.visualViewport && window.visualViewport.scale === 1
    ? window.visualViewport
    : null;
  const width = visualViewport && Number.isFinite(visualViewport.width) && visualViewport.width > 0
    ? visualViewport.width
    : window.innerWidth;
  const height = visualViewport && Number.isFinite(visualViewport.height) && visualViewport.height > 0
    ? visualViewport.height
    : window.innerHeight;

  return { width, height };
}

function syncViewportHeightVar() {
  const { height } = getViewportMetrics();
  if (height > 0) {
    document.documentElement.style.setProperty('--viewport-height', `${Math.round(height)}px`);
  }
}

function resolveCssLengthToPx(value) {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value !== 'string') {
    return 0;
  }

  const trimmedValue = value.trim();
  const numericValue = Number.parseFloat(trimmedValue);
  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  if (trimmedValue.endsWith('rem')) {
    const rootFontSize = typeof window !== 'undefined'
      ? Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16
      : 16;
    return numericValue * rootFontSize;
  }

  return numericValue;
}

function computeRowTopPositions({ rowCount, rowStart, rowStep }) {
  return Array.from({ length: rowCount }, (_, index) => rowStart + (rowStep * index));
}

function getResponsiveMarqueeMetrics(viewportWidth, viewportHeight) {
  const scale = Math.max(1, Math.min(viewportWidth / COMPOSITION_REFERENCE_WIDTH,
    viewportHeight / COMPOSITION_REFERENCE_HEIGHT));
  const scaledRem = value => `${Number((parseFloat(value) * scale).toFixed(4))}rem`;
  return {
    assetWidth: scaledRem(BAR_ASSET_WIDTH),
    rowHeight: scaledRem(ROW_HEIGHT),
    rowGap: scaledRem(ROW_GAP),
    scale
  };
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function getRowStepPx(stageHeight, rowHeight = resolveCssLengthToPx(ROW_HEIGHT), tiltRadians = 17 * Math.PI / 180) {
  const referenceRowStep = (ROW_STEP_PERCENT / 100) * ROW_REFERENCE_VIEWPORT_HEIGHT;
  const responsiveRowStep = (ROW_STEP_PERCENT / 100) * stageHeight;
  // Tall screens get more lanes, not ever-growing gaps between fixed-size bars.
  // Keep the full native link targets separate after rotation. Extra height
  // belongs to the hitbox, never the artwork. Two screen pixels remain clear.
  return Math.max((rowHeight + 2) / Math.cos(tiltRadians),
    Math.min(rowHeight * 1.32, Math.max(referenceRowStep, responsiveRowStep)));
}

function wrap(value, length) {
  return ((value % length) + length) % length;
}

function createAssetElement(path) {
  const asset = document.createElement('a');
  const style = getMarqueeBarStyle(path);
  asset.className = 'bar_asset_wrap';
  asset.style.setProperty('--asset-width', 'var(--marquee-asset-width)');
  asset.href = getGeneratorHref(style.value, style.query);
  asset.dataset.barVariant = style.variant;
  asset.dataset.barStyle = style.value;
  asset.setAttribute('aria-label', `Open ${style.label} in the generator`);
  asset.draggable = false;
  asset.tabIndex = -1;
  asset.setAttribute('aria-hidden', 'true');

  const image = document.createElement('img');
  image.className = 'bar_asset';
  image.src = toAssetUrl(path);
  image.alt = '';
  image.loading = 'eager';
  image.decoding = 'async';
  image.draggable = false;
  image.dataset.assetPath = path;

  if (window.PageEntrance) window.PageEntrance.revealAsset(image);
  asset.append(image);
  return asset;
}

function syncRowTargetFactor(state) {
  state.targetFactor = state.isPressed
    ? PRESS_SPEED_FACTOR
    : state.isHovered || state.focusedAsset
      ? HOVER_SPEED_FACTOR
      : 1;
  // Keep a hovered link exactly still. Deliberate drag momentum is separate
  // from autoplay, so a release can coast even while the pointer stays here.
  if (state.isPressed || state.isHovered || state.focusedAsset) state.currentFactor = 0;
}

function advanceRowSpeed(currentFactor, targetFactor, dt) {
  const rate = targetFactor < currentFactor ? BRAKE_RATE : EASE_RATE;
  const ease = 1 - Math.exp(-rate * dt);
  return currentFactor + (targetFactor - currentFactor) * ease;
}

function setHoveredAsset(state, asset) {
  if (state.hoveredAsset === asset) {
    return;
  }

  if (state.hoveredAsset) {
    state.hoveredAsset.classList.remove('is-hovered');
  }

  state.hoveredAsset = asset;

  if (state.hoveredAsset) {
    state.hoveredAsset.classList.add('is-hovered');
  }
  state.onHoverChange?.(state, asset);
}

// A critically damped brightness response preserves value AND velocity when
// targets reverse. Unlike CSS transitions, a short reversal is not compressed
// into an even shorter new fade. No overshoot beyond the contrast endpoints.
function advanceFocusFade(motion, seconds, rate = 26) {
  seconds = Math.max(0, seconds);
  const offset = motion.value - motion.target;
  const coefficient = motion.velocity + rate * offset;
  const decay = Math.exp(-rate * Math.max(0, seconds));
  let value = motion.target + (offset + coefficient * seconds) * decay;
  let velocity = (motion.velocity - rate * coefficient * seconds) * decay;
  if (value < 0.2 || value > 1) { value = clamp(value, 0.2, 1); velocity = 0; }
  if (Math.abs(value - motion.target) < 0.0005 && Math.abs(velocity) < 0.01) {
    value = motion.target; velocity = 0;
  }
  return { value, velocity, target: motion.target };
}

function createMarqueeFocusFade(stage) {
  if (!stage.style?.setProperty || !window.requestAnimationFrame) return null;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const hover = window.matchMedia?.('(hover: hover) and (pointer: fine)');
  let field = { value: 1, velocity: 0, target: 1 };
  const highlights = new Map();
  let pointer = null, active = null, frame = 0, lastTime = 0;
  stage.dataset.focusFade = 'continuous';

  function render() {
    stage.style.setProperty('--marquee-focus-field', String(field.value));
    for (const [asset, motion] of highlights) {
      if (asset !== active && motion.value === field.value && motion.velocity === field.velocity) {
        asset.style.removeProperty('--marquee-focus-local');
        highlights.delete(asset);
      } else asset.style.setProperty('--marquee-focus-local', String(motion.value));
    }
  }
  function settle() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    field = { value: field.target, velocity: 0, target: field.target };
    for (const [asset, motion] of highlights) highlights.set(asset, { value: motion.target, velocity: 0, target: motion.target });
    render();
  }
  function tick(now) {
    frame = 0;
    if (document.hidden || reduced?.matches) { settle(); return; }
    const dt = Math.min(0.064, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    field = advanceFocusFade(field, dt, active ? 26 : 12);
    for (const [asset, motion] of highlights) highlights.set(asset, advanceFocusFade(motion, dt));
    render();
    if (field.value !== field.target || field.velocity || [...highlights.values()].some(m => m.value !== m.target || m.velocity)) {
      frame = window.requestAnimationFrame(tick);
    }
  }
  function sync() {
    const selected = stage.querySelector('.bar_asset_wrap:focus-visible')
      || (hover?.matches === false ? null : pointer);
    active = selected && stage.contains(selected) ? selected : null;
    field.target = active ? 0.2 : 1;
    for (const [asset, motion] of highlights) motion.target = asset === active ? 1 : field.target;
    if (active && (!highlights.has(active) || highlights.get(active).value < field.value)) {
      // Re-enter from the actual displayed (max) brightness, not a stale local
      // highlight hidden below the field during a recent gap.
      highlights.set(active, { value: field.value, velocity: field.velocity, target: 1 });
    }
    // The gap target is 1 immediately. No hold, debounce or delayed release.
    if (reduced?.matches || document.hidden) { settle(); return; }
    if (!frame) { lastTime = performance.now(); frame = window.requestAnimationFrame(tick); }
  }
  stage.addEventListener('focusin', sync);
  stage.addEventListener('focusout', sync);
  reduced?.addEventListener?.('change', sync);
  hover?.addEventListener?.('change', sync);
  document.addEventListener('visibilitychange', () => { if (document.hidden) settle(); });
  window.addEventListener('pagehide', settle);
  render();
  return { setPointer(asset) { pointer = asset; sync(); } };
}

// One focus owner keeps boundary events from an old row from clearing a newer
// hover. Opacity is applied to each complete link, never a clipped row.
function bindStageFocus(stage, rowStates) {
  let focusedRow = null;
  const fade = createMarqueeFocusFade(stage);
  const bindRow = state => {
    state.onHoverChange = (_, asset) => {
      if (asset) {
        focusedRow?.element.classList.remove('is-focus-row');
        focusedRow = state;
        state.element.classList.add('is-focus-row');
        stage.classList.add('has-bar-focus');
      } else if (focusedRow === state) {
        state.element.classList.remove('is-focus-row');
        stage.classList.remove('has-bar-focus');
        focusedRow = null;
      }
      fade?.setPointer(focusedRow?.hoveredAsset || null);
    };
  };
  rowStates.forEach(bindRow);
  return bindRow;
}

function setPressedAsset(state, asset) {
  if (state.pressedAsset === asset) {
    return;
  }

  if (state.pressedAsset) {
    state.pressedAsset.classList.remove('is-pressed');
  }

  state.pressedAsset = asset;

  if (state.pressedAsset) {
    state.pressedAsset.classList.add('is-pressed');
  }
}

// Work in the lane's own coordinates, not screen x: each row is rotated.
function projectLaneDelta(dx, dy, axis) {
  return dx * axis.x + dy * axis.y;
}

function sampleDragVelocity(previous, distance, seconds, maximum) {
  if (!(seconds > 0)) return previous;
  const instant = clamp(distance / seconds, -maximum, maximum);
  return previous + (instant - previous) * (1 - Math.exp(-seconds / 0.035));
}

// A deliberate hold should settle the lane, while small release/event delays
// should taper the throw instead of switching it off at one abrupt threshold.
function getReleaseVelocity(velocity, idleMilliseconds) {
  if (!Number.isFinite(velocity) || !Number.isFinite(idleMilliseconds)) return 0;
  const idle = Math.max(0, idleMilliseconds);
  if (idle >= 160) return 0;
  return velocity * Math.exp(-Math.max(0, idle - 35) / 45);
}

// Exact underdamped spring integration: launch at the measured hand velocity,
// overshoot a bounded projected resting point, then settle with a small recoil.
// Keeping offset across frames prevents frame-rate-dependent Euler wobble.
function advanceRowInertia(velocity, seconds, offset = -velocity * RELEASE_PROJECTION_SECONDS) {
  if (!(seconds > 0)) return { velocity, offset, distance: 0 };
  const decayRate = RELEASE_SPRING_FREQUENCY * RELEASE_SPRING_DAMPING;
  const frequency = RELEASE_SPRING_FREQUENCY * Math.sqrt(1 - RELEASE_SPRING_DAMPING ** 2);
  const decay = Math.exp(-decayRate * seconds);
  const cosine = Math.cos(frequency * seconds), sine = Math.sin(frequency * seconds);
  const nextOffset = decay * (offset * cosine + (velocity + decayRate * offset) / frequency * sine);
  const nextVelocity = decay * (velocity * cosine
    - (decayRate * velocity + RELEASE_SPRING_FREQUENCY ** 2 * offset) / frequency * sine);
  if (Math.abs(nextVelocity) < INERTIA_STOP_SPEED && Math.abs(nextOffset) < RELEASE_STOP_DISTANCE) {
    return { velocity: 0, offset: 0, distance: -offset };
  }
  return { velocity: nextVelocity, offset: nextOffset, distance: nextOffset - offset };
}

function resetRowInteraction(state) {
  const drag = state.drag;
  if (drag) state.suppressClick = true;
  state.drag = null;
  state.inertiaVelocity = 0;
  state.inertiaOffset = 0;
  state.inertiaOrigin = null;
  state.isPressed = false;
  state.isHovered = false;
  setPressedAsset(state, null);
  setHoveredAsset(state, null);
  state.element.classList.remove('is-dragging');
  syncRowTargetFactor(state);
  if (drag?.asset.hasPointerCapture(drag.pointerId)) {
    drag.asset.releasePointerCapture(drag.pointerId);
  }
}

function bindAssetInteractions(asset, state) {
  function catchMovingLane(event) {
    // Let a deliberate flick leave the hand. Release jitter and synthetic
    // boundary events must not cancel it; later movement to inspect a bar does.
    if ((state.inertiaVelocity || state.inertiaOffset) && state.inertiaOrigin && event.pointerType !== 'touch'
      && event.timeStamp - state.inertiaOrigin.time >= INERTIA_CATCH_GRACE_MS
      && Math.hypot(event.clientX - state.inertiaOrigin.x, event.clientY - state.inertiaOrigin.y) > INERTIA_CATCH_DISTANCE) {
      state.inertiaVelocity = 0;
      state.inertiaOffset = 0;
      state.inertiaOrigin = null;
    }
  }
  function hoverAsset(event) {
    if (event.pointerType === 'touch' || state.drag) return;
    catchMovingLane(event);
    state.isHovered = true;
    setHoveredAsset(state, asset);
    syncRowTargetFactor(state);
  }
  asset.addEventListener('pointerenter', hoverAsset);
  asset.addEventListener('focus', () => {
    state.focusedAsset = asset;
    state.inertiaVelocity = 0;
    state.inertiaOffset = 0;
    syncRowTargetFactor(state);
  });
  asset.addEventListener('blur', () => {
    if (state.focusedAsset === asset) state.focusedAsset = null;
    syncRowTargetFactor(state);
  });

  asset.addEventListener('pointerleave', () => {
    if (state.hoveredAsset === asset && !state.isPressed) {
      setHoveredAsset(state, null);
      state.isHovered = false;
      syncRowTargetFactor(state);
    }
  });

  asset.addEventListener('pointerdown', event => {
    if (event.isPrimary === false) return;
    // A fresh press must never inherit suppression from an earlier drag.
    state.suppressClick = false;
    // Keep auxiliary and modified native-link activation unchanged.
    if (event.button !== 0 || event.ctrlKey
      || event.metaKey || event.shiftKey || event.altKey || state.drag) return;
    state.inertiaVelocity = 0;
    state.inertiaOffset = 0;
    state.isHovered = event.pointerType !== 'touch';
    state.isPressed = true;
    setHoveredAsset(state, state.isHovered ? asset : null);
    setPressedAsset(state, asset);
    syncRowTargetFactor(state);
    const matrix = new DOMMatrixReadOnly(getComputedStyle(state.element).transform);
    const length = Math.hypot(matrix.a, matrix.b) || 1;
    state.drag = {
      asset, pointerId: event.pointerId, pointerType: event.pointerType,
      startX: event.clientX, startY: event.clientY,
      lastX: event.clientX, lastY: event.clientY, time: event.timeStamp,
      axis: { x: matrix.a / length, y: matrix.b / length },
      velocity: 0, moved: false
    };
    asset.setPointerCapture(event.pointerId);
  });

  asset.addEventListener('pointermove', event => {
    const drag = state.drag;
    // Focus/history restoration may not emit a fresh pointerenter for the
    // asset already under the pointer. Re-establish hover on its next move.
    if (!drag) { hoverAsset(event); return; }
    if (drag.asset !== asset || drag.pointerId !== event.pointerId) return;
    if (drag.pointerType === 'mouse' && event.buttons === 0) {
      resetRowInteraction(state);
      return;
    }
    const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      const along = projectLaneDelta(dx, dy, drag.axis);
      const across = projectLaneDelta(dx, dy, { x: -drag.axis.y, y: drag.axis.x });
      // Hand vertical touch gestures back to the browser, including pinch.
      if (drag.pointerType === 'touch' && Math.abs(across) > Math.abs(along)) {
        state.suppressClick = true;
        resetRowInteraction(state);
        return;
      }
      drag.moved = true;
      state.element.classList.add('is-dragging');
    }
    if (event.cancelable) event.preventDefault();
    const stepX = event.clientX - drag.lastX, stepY = event.clientY - drag.lastY;
    const delta = projectLaneDelta(stepX, stepY, drag.axis);
    const across = projectLaneDelta(stepX, stepY, { x: -drag.axis.y, y: drag.axis.x });
    const seconds = (event.timeStamp - drag.time) / 1000;
    // A hand leaving the lane sideways is still throwing it. Sampling those
    // near-zero along-lane deltas as braking erased the flick before release.
    // Let that velocity decay naturally instead; a stationary hold still
    // settles through the release guard, and cancellation never throws.
    drag.velocity = Math.abs(across) > Math.abs(delta) * 2
      ? drag.velocity * Math.exp(-INERTIA_FRICTION * (seconds > 0 ? seconds : 0))
      : sampleDragVelocity(drag.velocity, delta, seconds, state.slotWidth * 4);
    state.travel += delta * state.direction;
    drag.lastX = event.clientX; drag.lastY = event.clientY; drag.time = event.timeStamp;
    updateRowLayout(state);
  });

  function finishPress(event) {
    const drag = state.drag;
    if (!drag || drag.asset !== asset || drag.pointerId !== event.pointerId) return;
    const released = event.type === 'pointerup';
    state.suppressClick = drag.moved || !released;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const paused = document.documentElement?.dataset.marqueeMotionPaused === 'true';
    // A held release, cancellation, or any motion pause never throws.
    state.inertiaVelocity = released && drag.moved && !reduced && !paused
      ? getReleaseVelocity(drag.velocity, event.timeStamp - drag.time) : 0;
    state.inertiaOffset = -state.inertiaVelocity * RELEASE_PROJECTION_SECONDS;
    state.inertiaOrigin = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    state.drag = null;
    state.isPressed = false;
    state.element.classList.remove('is-dragging');
    setPressedAsset(state, null);
    const hit = released && drag.pointerType !== 'touch'
      ? document.elementFromPoint(event.clientX, event.clientY)?.closest('.bar_asset_wrap') : null;
    const hovered = hit && state.items.some(item => item.asset === hit) ? hit : null;
    state.isHovered = !!hovered;
    setHoveredAsset(state, hovered);
    syncRowTargetFactor(state);
    if (asset.hasPointerCapture(event.pointerId)) asset.releasePointerCapture(event.pointerId);
  }

  asset.addEventListener('pointerup', finishPress);
  asset.addEventListener('pointercancel', finishPress);
  asset.addEventListener('lostpointercapture', finishPress);
  // Prevent the anchor's own native ghost-image drag, not just image dragging.
  asset.addEventListener('dragstart', event => event.preventDefault());
  asset.addEventListener('click', event => {
    if (!state.suppressClick || event.detail === 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    state.suppressClick = false;
  }, true);
}

function createTrackItem(state, path, isMeasure = false) {
  const item = document.createElement('div');
  item.className = `marquee_item${isMeasure ? ' is-measure' : ''}`;
  item.style.setProperty('--asset-width', 'var(--marquee-asset-width)');
  item.style.setProperty('--row-gap', 'var(--marquee-row-gap)');

  const asset = createAssetElement(path);
  if (!isMeasure) {
    bindAssetInteractions(asset, state);
  }
  item.append(asset);

  return item;
}

// Wheel deltas already include the operating system's momentum. Apply them
// once, without sampling another throw or consuming vertical/pinch gestures.
function getHorizontalWheelDelta(event, pageWidth) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || !event.cancelable) return 0;
  const x = event.deltaX ?? 0, y = event.deltaY ?? 0;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
  const horizontal = event.shiftKey && !x ? y : Math.abs(x) > Math.abs(y) ? x : 0;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pageWidth : 1;
  return horizontal * unit;
}

function bindRowWheel(state) {
  state.element.addEventListener('wheel', event => {
    if (state.drag || !state.slotWidth || !state.items.length) return;
    const delta = getHorizontalWheelDelta(event, window.innerWidth || state.slotWidth);
    if (!delta) return;
    event.preventDefault();
    state.inertiaVelocity = 0;
    state.inertiaOffset = 0;
    state.inertiaOrigin = null;
    state.currentFactor = 0;
    // Positive scroll deltas move content left, regardless of lane direction.
    state.travel -= delta * state.direction;
    updateRowLayout(state);
  }, { passive: false });
}

function createRow(index) {
  const row = document.createElement('div');
  row.className = `marquee_row ${index % 2 === 0 ? 'is-backward' : 'is-forward'}`;
  row.style.setProperty('--row-height', 'var(--marquee-row-height)');
  row.style.setProperty('--row-gap', 'var(--marquee-row-gap)');

  const track = document.createElement('div');
  track.className = 'marquee_track';
  row.append(track);

  const state = {
    element: row,
    track,
    pattern: rowPatterns[index % rowPatterns.length],
    direction: index % 2 === 0 ? -1 : 1,
    baseSpeed: BASE_SPEEDS[index % BASE_SPEEDS.length] * AUTOPLAY_SPEED_FACTOR,
    currentFactor: 1,
    targetFactor: 1,
    isHovered: false,
    isPressed: false,
    hoveredAsset: null,
    focusedAsset: null,
    pressedAsset: null,
    drag: null,
    inertiaVelocity: 0,
    inertiaOffset: 0,
    inertiaOrigin: null,
    suppressClick: false,
    rowWidth: 0,
    rowHeight: 0,
    slotWidth: 0,
    patternSpan: 0,
    travel: 0,
    initialOffset: Math.random(),
    items: [],
    measureItem: null
  };
  bindRowWheel(state);
  return state;
}

function updateRowLayout(state) {
  if (!state.slotWidth || !state.patternSpan || !state.items.length) {
    return;
  }

  const phase = wrap(state.travel, state.patternSpan);
  const startX = state.direction < 0
    ? -state.patternSpan - phase
    : -(2 * state.patternSpan) + phase;

  // Move one shared lane instead of rewriting every repeated bar each frame.
  // Static slot positions are assigned only when the layout changes.
  if (state.renderedX !== startX) {
    state.track.style.transform = `translate3d(${startX}px, 0, 0)`;
    state.renderedX = startX;
  }
}

function ensureRowItems(state) {
  if (!state.slotWidth || !state.rowWidth) {
    return;
  }

  const requiredCount = Math.max(
    (state.pattern.length * 3) + 2,
    Math.ceil(state.rowWidth / state.slotWidth) + (state.pattern.length * 2)
  );

  while (state.items.length < requiredCount) {
    const patternIndex = state.items.length % state.pattern.length;
    const itemElement = createTrackItem(state, state.pattern[patternIndex]);
    const asset = itemElement.querySelector('.bar_asset_wrap');
    state.track.append(itemElement);
    state.items.push({ element: itemElement, asset });
  }

  while (state.items.length > requiredCount) {
    const removed = state.items.pop();
    if (state.hoveredAsset === removed.asset) {
      setHoveredAsset(state, null);
      state.isHovered = false;
    }
    if (state.pressedAsset === removed.asset) {
      state.pressedAsset = null;
      state.isPressed = false;
    }
    if (state.focusedAsset === removed.asset) state.focusedAsset = null;
    removed.element.remove();
  }

  state.track.style.width = `${state.items.length * state.slotWidth}px`;
  state.items.forEach((itemState, index) => {
    itemState.element.style.left = `${index * state.slotWidth}px`;
  });
  syncRowTargetFactor(state);
  updateRowLayout(state);
}

function syncRowMeasurements(rowStates) {
  rowStates.forEach(state => {
    if (!state.measureItem) {
      state.measureItem = createTrackItem(state, state.pattern[0], true);
      state.track.append(state.measureItem);
    }

    const nextRowWidth = state.element.offsetWidth;
    const nextRowHeight = state.element.offsetHeight;
    const nextSlotWidth = state.measureItem.offsetWidth;

    if (!nextRowWidth || !nextRowHeight || !nextSlotWidth) {
      return;
    }

    const rowChanged = Math.abs(nextRowWidth - state.rowWidth) >= MEASUREMENT_EPSILON;
    const rowHeightChanged = Math.abs(nextRowHeight - state.rowHeight) >= MEASUREMENT_EPSILON;
    const slotChanged = Math.abs(nextSlotWidth - state.slotWidth) >= MEASUREMENT_EPSILON;

    if (!rowChanged && !rowHeightChanged && !slotChanged) {
      return;
    }

    if (state.drag || state.inertiaVelocity) resetRowInteraction(state);
    const previousSlotWidth = state.slotWidth;
    state.rowWidth = nextRowWidth;
    state.rowHeight = nextRowHeight;
    state.slotWidth = nextSlotWidth;
    state.patternSpan = state.slotWidth * state.pattern.length;
    state.travel = previousSlotWidth > 0
      ? (state.travel / previousSlotWidth) * nextSlotWidth
      : state.initialOffset * state.patternSpan;

    ensureRowItems(state);
    updateRowLayout(state);
  });
}

function getMarqueeRowLayout({ width, height, rowHeight, rowStep, tiltRadians }) {
  // Project the opposite viewport corners onto the vertical axis at the center
  // of the rotated lanes. Each row covers one pitch, including its hit padding.
  const span = height + width * Math.abs(Math.tan(tiltRadians));
  const rowCount = Math.max(1, Math.ceil(span / rowStep));
  const rowStart = (height - rowHeight - (rowCount - 1) * rowStep) / 2;
  return { rowCount, rowStart };
}

function syncRowVerticalLayout(rowStates, stage, bindRowFocus) {
  if (!stage || !rowStates.length) {
    return;
  }

  const { width, height } = stage.getBoundingClientRect();
  const tiltRadians = parseFloat(getComputedStyle(stage).getPropertyValue('--marquee-tilt')) * Math.PI / 180;
  const rowHeight = rowStates[0].element.offsetHeight;
  const rowStep = getRowStepPx(height, rowHeight, tiltRadians);
  const { rowCount: neededRows, rowStart } = getMarqueeRowLayout({ width, height, rowHeight, rowStep, tiltRadians });
  while (rowStates.length < neededRows) {
    const state = createRow(rowStates.length);
    bindRowFocus(state);
    rowStates.push(state);
    stage.append(state.element);
  }
  while (rowStates.length > neededRows) {
    const removed = rowStates.pop();
    resetRowInteraction(removed);
    removed.element.remove();
  }
  syncRowMeasurements(rowStates);
  const rowPositions = computeRowTopPositions({
    rowCount: rowStates.length,
    rowStart,
    rowStep
  });

  rowStates.forEach((state, index) => {
    state.element.style.top = `${rowPositions[index]}px`;
    // Adjacent rotated lanes meet halfway through their invisible spacing.
    state.element.style.setProperty('--marquee-hit-padding',
      `${Math.max(0, (rowStep * Math.cos(tiltRadians) - state.element.offsetHeight) / 2) + 0.5}px`);
  });
}

function syncMarqueeSizing(root) {
  const { width: viewportWidth, height: viewportHeight } = getViewportMetrics();
  const metrics = getResponsiveMarqueeMetrics(viewportWidth, viewportHeight);

  root.style.setProperty('--marquee-asset-width', metrics.assetWidth);
  root.style.setProperty('--marquee-row-height', metrics.rowHeight);
  root.style.setProperty('--marquee-row-gap', metrics.rowGap);
  root.style.setProperty('--composition-scale', String(metrics.scale));
}

function bindMarqueeMotionShortcut(target, toggle) {
  target.addEventListener('keydown', event => {
    if ((event.code !== 'Space' && event.key !== ' ') || event.repeat || event.defaultPrevented
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || event.target?.closest?.('input, textarea, select, button, summary, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="dialog"]')) return;
    event.preventDefault();
    toggle();
  });
}

function initMarqueeScene() {
  const stage = document.querySelector('[data-marquee-stage]');
  const root = document.documentElement;
  if (!stage) {
    return;
  }

  const reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const motion = createMarqueeMotionPreference(() => window.localStorage, reducedMotion?.matches);
  const motionDescription = document.getElementById('marquee-motion-description');

  const rowStates = Array.from({ length: ROW_COUNT }, (_, index) => createRow(index));
  rowStates.forEach(state => stage.append(state.element));
  const bindRowFocus = bindStageFocus(stage, rowStates);
  const cancelInteractions = () => rowStates.forEach(resetRowInteraction);
  stage.addEventListener('pointerdown', event => {
    if (event.isPrimary === false) cancelInteractions();
    else if (event.pointerType === 'touch') rowStates.forEach(state => {
      state.isHovered = false;
      setHoveredAsset(state, null);
      syncRowTargetFactor(state);
    });
  }, true);
  window.addEventListener('blur', cancelInteractions);

  function syncLayout() {
    syncViewportHeightVar();
    syncMarqueeSizing(root);
    syncRowVerticalLayout(rowStates, stage, bindRowFocus);
  }
  syncLayout();

  let resizeFrame = 0;
  function handleResize() {
    if (resizeFrame) {
      window.cancelAnimationFrame(resizeFrame);
    }

    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      syncLayout();
    });
  }

  window.addEventListener('resize', handleResize);
  document.fonts?.ready.then(handleResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleResize, { passive: true });
    window.visualViewport.addEventListener('scroll', handleResize, { passive: true });
  }

  let animationFrame = 0;
  let lastTime = performance.now();
  function animateRows(now) {
    animationFrame = 0;
    // A browser can update matches before delivering its change event.
    // Latch that pause immediately, including the accessible status.
    if (reducedMotion?.matches && !motion.reduced) syncMotionPreference();
    if (document.hidden || motion.paused) return;
    const dt = Math.min(0.04, (now - lastTime) / 1000);
    lastTime = now;
    if (window.PageEntrance?.isHoldingArtwork?.() || document.body.classList.contains('has-logo-animation')) {
      animationFrame = window.requestAnimationFrame(animateRows);
      return;
    }

    const viewport = getViewportMetrics();
    const speedScale = getResponsiveMarqueeMetrics(viewport.width, viewport.height).scale;
    rowStates.forEach(state => {
      if (!state.slotWidth || !state.items.length) {
        return;
      }

      if (state.drag) return;
      if (state.inertiaVelocity || state.inertiaOffset) {
        const inertia = advanceRowInertia(state.inertiaVelocity, dt, state.inertiaOffset);
        state.inertiaOffset = inertia.offset;
        state.inertiaVelocity = inertia.velocity;
        state.travel += inertia.distance * state.direction;
      } else {
        state.currentFactor = advanceRowSpeed(state.currentFactor, state.targetFactor, dt);
        state.travel += state.baseSpeed * state.currentFactor * dt * speedScale;
      }
      updateRowLayout(state);
    });

    animationFrame = window.requestAnimationFrame(animateRows);
  }

  function syncMotionPreference() {
    motion.setReducedMotion(reducedMotion?.matches);
    root.dataset.marqueeMotionPaused = String(motion.paused);
    if (motionDescription) motionDescription.textContent = motion.reduced
      ? 'Motion is paused by your device’s reduced motion setting. Dragging still works.'
      : motion.paused ? 'Scrolling is paused. Press Space to resume. Dragging still works.'
        : 'Scrolling is running. Press Space to pause. Dragging still works while paused.';
    // Scrolling pause holds the lanes below. It must not suppress a fresh
    // entrance or interactive opacity feedback; reduced motion still does.
    if (motion.reduced) window.PageEntrance?.cancel?.();
    handleResize();
    if (document.hidden || motion.paused) {
      if (document.hidden) cancelInteractions();
      else rowStates.forEach(state => {
        state.inertiaVelocity = 0;
        state.inertiaOffset = 0;
        state.currentFactor = 0;
      });
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      return;
    }
    if (!animationFrame) {
      lastTime = performance.now();
      animationFrame = window.requestAnimationFrame(animateRows);
    }
  }

  bindMarqueeMotionShortcut(document, () => {
    motion.setReducedMotion(reducedMotion?.matches);
    motion.setPaused(!motion.paused);
    syncMotionPreference();
  });
  window.addEventListener('storage', event => {
    if (event.key !== MARQUEE_MOTION_STORAGE_KEY || event.newValue !== 'paused') return;
    motion.acceptStoredPause(event.newValue);
    syncMotionPreference();
  });

  if (reducedMotion) {
    if (typeof reducedMotion.addEventListener === 'function') {
      reducedMotion.addEventListener('change', syncMotionPreference);
    } else if (typeof reducedMotion.addListener === 'function') {
      reducedMotion.addListener(syncMotionPreference);
    }
  }
  document.addEventListener('visibilitychange', syncMotionPreference);
  window.addEventListener('pagehide', () => {
    cancelInteractions();
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  });
  window.addEventListener('pageshow', () => {
    // A restored back/forward page may have missed a pause saved elsewhere.
    try { motion.acceptStoredPause(window.localStorage.getItem(MARQUEE_MOTION_STORAGE_KEY)); } catch (_) { /* Retain this visit’s preference. */ }
    syncMotionPreference();
  });
  syncMotionPreference();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MARQUEE_MOTION_STORAGE_KEY,
    createMarqueeMotionPreference,
    bindMarqueeMotionShortcut,
    updateRowLayout,
    advanceRowSpeed,
    projectLaneDelta,
    sampleDragVelocity,
    getReleaseVelocity,
    advanceRowInertia,
    bindAssetInteractions,
    getHorizontalWheelDelta,
    bindRowWheel,
    bindStageFocus,
    advanceFocusFade,
    createMarqueeFocusFade,
    resetRowInteraction,
    createRowPatterns,
    syncRowTargetFactor,
    computeRowTopPositions,
    getMarqueeRowLayout,
    getMarqueeBarStyle,
    getResponsiveMarqueeMetrics,
    getRowStepPx,
    resolveCssLengthToPx
  };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  syncViewportHeightVar();
  initMarqueeScene();
}
