const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../js/utils/parameterControls'), 'utf8');
function node(textContent = '') {
  return { textContent, dataset: {}, attrs: {}, children: [], listeners: {},
    setAttribute(name, value) { this.attrs[name] = value; },
    addEventListener(name, callback) { this.listeners[name] = callback; },
    appendChild(child) { this.children.push(child); } };
}
function fixture(style) {
  const header = { textContent: 'PARAMETERS', querySelector: () => null,
    replaceChildren(...children) { this.children = children; }, after() {} };
  const group = { dataset: { parameterActions: style }, querySelector: () => header, querySelectorAll: () => [] };
  const document = { hidden: false, addEventListener: jest.fn(), createElement: () => node(),
    querySelectorAll: selector => selector === '[data-parameter-actions]' ? [group] : [],
    querySelector: selector => selector.startsWith('[data-parameter-actions=') ? group : null };
  const scope = { matchMedia: () => ({ matches: false, addEventListener: jest.fn() }), addEventListener: jest.fn() };
  vm.runInNewContext(source, { window: scope, document });
  scope.ParameterControls.prepare(document);
  return { button: header.children[1].children[0], api: scope.ParameterControls };
}
// Derive the full set from the real controller rather than a hand-maintained list.
const capabilities = fixture('ticker').api;
const styles = Object.keys(capabilities.capabilities).filter(style => capabilities.supportsActions(style));
test.each(styles)('%s Randomize uses the decorative dimensional dice with its accessible action label', style => {
  const { button } = fixture(style);
  expect(button.type).toBe('button');
  expect(button.attrs['aria-label']).toBe(`Randomize ${style} parameters`);
  expect(button.children[1].textContent).toBe('Randomize');
  const glyph = button.children[0];
  expect(glyph.attrs['aria-hidden']).toBe('true');
  expect(glyph.innerHTML).toContain('data-control-icon="dice"');
  expect(glyph.innerHTML).toContain('class="parameter_action-icon"');
  expect(glyph.innerHTML).toContain('stroke="currentColor"');
  expect(glyph.innerHTML).toContain('aria-hidden="true" focusable="false"');
  expect(glyph.innerHTML).toContain('fill="var(--dice-surface, var(--surface-subtle))"');
  const dice = [...glyph.innerHTML.matchAll(/<g data-die-face="(back|front)">([\s\S]*?)(?=<g data-die-face=|<\/svg>)/g)];
  expect(dice.map(([, face]) => face)).toEqual(['back', 'front']);
  for (const [, , markup] of dice) {
    expect(markup.match(/<path /g)).toHaveLength(3);
    expect(markup).toMatch(/<path [^>]*fill="currentColor"/);
    expect(markup).toContain('<circle ');
  }
});


test('both rounded dice project equal-edged cubes from different views', () => {
  const svg = fixture('ticker').button.children[0].innerHTML;
  const outlines = [...svg.matchAll(/data-die-face="(?:back|front)">\s*<g transform="[^"]+">\s*<path d="([^"]+)"/g)]
    .map(([, outline]) => outline);
  expect(outlines).toHaveLength(2);
  expect(outlines[0]).not.toBe(outlines[1]);

  for (const outline of outlines) {
    // Each quadratic rounds a corner using the original vertex as its control.
    const corners = [...outline.matchAll(/Q(-?[\d.]+) (-?[\d.]+)/g)]
      .map(([, x, y]) => [Number(x), Number(y)]);
    expect(corners).toHaveLength(6);
    const edges = corners.slice(0, 3).map(([x, y], i) => [corners[i + 1][0] - x, corners[i + 1][1] - y]);

    // The two rows of an orthographic projection are orthogonal and equal in length.
    const widthSquared = edges.reduce((sum, [x]) => sum + x * x, 0);
    const heightSquared = edges.reduce((sum, [, y]) => sum + y * y, 0);
    const dot = edges.reduce((sum, [x, y]) => sum + x * y, 0);
    expect(widthSquared / heightSquared).toBeCloseTo(1, 2);
    expect(dot / widthSquared).toBeCloseTo(0, 2);
  }
});

test.each([0, 1])('native click activation (detail=%s) randomizes once and animates both faces without delaying the action', detail => {
  const { button, api } = fixture('ticker');
  const animate = () => jest.fn(() => ({ cancel: jest.fn(), finished: new Promise(() => {}) }));
  const back = { animate: animate() }, front = { animate: animate() };
  button.querySelector = selector => selector.includes('back') ? back : front;
  const randomize = jest.fn(); api.bindActions({ randomize });
  button.listeners.click({ detail, preventDefault() {} });
  expect(randomize).toHaveBeenCalledTimes(1); expect(randomize).toHaveBeenCalledWith('ticker');
  expect(back.animate).toHaveBeenCalledTimes(1); expect(front.animate).toHaveBeenCalledTimes(1);
  expect(randomize.mock.invocationCallOrder[0]).toBeLessThan(back.animate.mock.invocationCallOrder[0]);
  expect(button.attrs['aria-label']).toBe('Randomize ticker parameters');
});
