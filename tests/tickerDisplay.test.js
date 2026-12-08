const {
  applyTickerWidthRatioBounds,
  getTickerWidthRatioMax,
  getTickerBottomSpan,
  setTickerWidthRatioDisplayValue
} = require('../js/utils/tickerDisplay');

describe('Ticker Bottom Span', () => {
  test('updates the display label text from slider value', () => {
    const slider = { value: '5' };
    const display = { textContent: '' };

    setTickerWidthRatioDisplayValue(slider, display);

    expect(display.textContent).toBe('3');
    expect(['1', '2', '3', '4', '5'].map(getTickerBottomSpan)).toEqual([1, 1.5, 2, 2.5, 3]);
  });

  test('does nothing when elements are missing', () => {
    expect(() => setTickerWidthRatioDisplayValue(null, null)).not.toThrow();
  });

  test('reserves one top tick width between bottom ticks at every maximum', () => {
    expect(getTickerWidthRatioMax(1)).toBe(1);
    expect(getTickerWidthRatioMax(2)).toBe(3);
    expect(getTickerWidthRatioMax(3)).toBe(5);
    expect(getTickerWidthRatioMax(4)).toBe(7);
    expect(getTickerWidthRatioMax(5)).toBe(9);
  });

  test('updates the slider max and clamps invalid width ratios', () => {
    const countRatio = { value: '1' };
    const widthRatio = { max: '5', value: '5' };

    applyTickerWidthRatioBounds(countRatio, widthRatio);

    expect(widthRatio.max).toBe('1');
    expect(widthRatio.value).toBe('1');
    expect(widthRatio.disabled).toBe(true);

    countRatio.value = '5';
    applyTickerWidthRatioBounds(countRatio, widthRatio);

    expect(widthRatio.max).toBe('9');
    expect(widthRatio.value).toBe('1');
    expect(widthRatio.disabled).toBe(false);
  });
});
