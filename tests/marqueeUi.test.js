const {
  updateRowLayout,
  advanceRowSpeed,
  syncRowTargetFactor,
  computeRowTopPositions,
  getMarqueeRowLayout,
  getMarqueeBarStyle,
  getResponsiveMarqueeMetrics,
  getRowStepPx
} = require('../js/marqueeUi.js');

describe('marquee row layout helpers', () => {
  test.each([
    ['Style=Default.svg', 'solid'],
    ['Style=Ruler CM.svg', 'ruler'],
    ['Style=Ticker Md.svg', 'ticker'],
    ['Style=Grid 1.svg', 'grid'],
    ['Style=Lines Md.svg', 'solid'],
    ['Style=Point Connect 2.svg', 'solid'],
    ['Style=Triangle Grid 1.svg', 'triangle-grid']
  ])('opens the matching generator for %s', (filename, expectedStyle) => {
    expect(getMarqueeBarStyle(`assets/bar references/${filename}`).value).toBe(expectedStyle);
  });

  test('keeps a constant vertical step across all computed rows', () => {
    const positions = computeRowTopPositions({
      rowCount: 4,
      rowStart: -51,
      rowStep: 60.417
    });

    expect(positions).toHaveLength(4);
    expect(positions[1] - positions[0]).toBeCloseTo(60.417, 3);
    expect(positions[2] - positions[1]).toBeCloseTo(60.417, 3);
    expect(positions[3] - positions[2]).toBeCloseTo(60.417, 3);
  });

  test('separates taller native targets in the rotated lane coordinate system', () => {
    expect(getRowStepPx(900, 78.4) * Math.cos(17 * Math.PI / 180)).toBeCloseTo(80.4, 3);
  });

  test('keeps targets separate on short stages too', () => {
    expect(getRowStepPx(419, 78.4) * Math.cos(17 * Math.PI / 180)).toBeCloseTo(80.4, 3);
  });

  test.each([[1440, 900, 1], [1920, 1080, 1.2], [3840, 2160, 2.4],
    [7680, 4320, 4.8], [5120, 1440, 1.6], [390, 844, 1]])(
    'sizes the complete composition continuously at %ix%i', (width, height, scale) => {
      const metrics = getResponsiveMarqueeMetrics(width, height);
      expect(metrics.scale).toBeCloseTo(scale);
      expect(parseFloat(metrics.assetWidth)).toBeCloseTo(28 * scale);
      expect(parseFloat(metrics.rowGap)).toBeCloseTo(1.45 * scale);
      expect(parseFloat(metrics.rowHeight)).toBeCloseTo(4.9 * scale);
    });

  test('does not jump at the former desktop breakpoint', () => {
    const before = getResponsiveMarqueeMetrics(1919, 1080);
    const after = getResponsiveMarqueeMetrics(1920, 1080);
    expect(parseFloat(after.assetWidth) - parseFloat(before.assetWidth)).toBeLessThan(0.01);
  });

  test('bounds vertical spacing by actual row size on tall and large screens', () => {
    expect(getRowStepPx(4000, 62)).toBeCloseTo(62 * 1.32);
    expect(getRowStepPx(5000, 150)).toBeCloseTo(150 * 1.32);
  });
});


describe('marquee hover motion and fixed per-load samples', () => {
  test('hover stops immediately and stays exactly still', () => {
    const state = { isHovered: true, isPressed: false, currentFactor: 1 };
    syncRowTargetFactor(state);
    expect(state.targetFactor).toBe(0);
    expect(state.currentFactor).toBe(0);
    expect(advanceRowSpeed(state.currentFactor, state.targetFactor, 1 / 60)).toBe(0);
  });

  test('press and release remain still while hovered; leaving resumes smoothly', () => {
    const state = { isHovered: true, isPressed: true, currentFactor: 0.7 };
    syncRowTargetFactor(state);
    expect(state.targetFactor).toBe(0);
    expect(state.currentFactor).toBe(0);
    state.isPressed = false;
    syncRowTargetFactor(state);
    expect(state.targetFactor).toBe(0);
    state.isHovered = false;
    syncRowTargetFactor(state);
    expect(state.targetFactor).toBe(1);
    const resumed = advanceRowSpeed(0, state.targetFactor, 0.2);
    expect(resumed).toBeGreaterThan(0.5);
    expect(resumed).toBeLessThan(1);
  });

  test('smooth resume is frame-rate independent', () => {
    const simulate = hz => Array.from({ length: hz / 2 }).reduce(
      speed => advanceRowSpeed(speed, 1, 1 / hz), 0);
    expect(simulate(60)).toBeCloseTo(simulate(120), 12);
    expect(simulate(120)).toBeCloseTo(simulate(240), 12);
  });
});


describe('lane-level marquee rendering', () => {
  test('updates one transform per row regardless of repeated bar count', () => {
    const write = jest.fn();
    const style = { set transform(value) { write(value); } };
    const state = { slotWidth: 100, patternSpan: 700, direction: -1, travel: 25,
      track: { style }, items: Array.from({ length: 23 }, () => ({ element: { style: Object.freeze({ left: '0px' }) } })) };
    updateRowLayout(state);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenLastCalledWith('translate3d(-725px, 0, 0)');
    updateRowLayout(state);
    expect(write).toHaveBeenCalledTimes(1);
    state.travel = 26;
    updateRowLayout(state);
    expect(write).toHaveBeenCalledTimes(2);
    expect(write).toHaveBeenLastCalledWith('translate3d(-726px, 0, 0)');
    state.travel = 726;
    updateRowLayout(state);
    expect(write).toHaveBeenCalledTimes(2);
    state.direction = 1;
    updateRowLayout(state);
    expect(write).toHaveBeenLastCalledWith('translate3d(-1374px, 0, 0)');
  });
});

test.each([[320, 568], [390, 844], [844, 390], [1440, 900], [5120, 1440], [7680, 4320]])(
  'covers opposite viewport corners with the fewest evenly centered lanes at %ix%i', (width, height) => {
    const tiltRadians = 17 * Math.PI / 180;
    const rowHeight = 78.4 * getResponsiveMarqueeMetrics(width, height).scale;
    const rowStep = getRowStepPx(height, rowHeight, tiltRadians);
    const { rowCount, rowStart } = getMarqueeRowLayout({ width, height, rowHeight, rowStep, tiltRadians });
    const topCenter = rowStart + rowHeight / 2;
    const bottomCenter = topCenter + (rowCount - 1) * rowStep;
    const cornerOffset = width / 2 * Math.tan(tiltRadians);
    expect(topCenter - rowStep / 2 + cornerOffset).toBeLessThanOrEqual(0);
    expect(bottomCenter + rowStep / 2 - cornerOffset).toBeGreaterThanOrEqual(height);
    expect((rowCount - 1) * rowStep).toBeLessThan(height + 2 * cornerOffset);
  });
