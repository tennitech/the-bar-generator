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
  expect(glyph.innerHTML).toContain('aria-hidden="true" focusable="false"');
  expect(glyph.innerHTML).toContain('fill="var(--dice-surface, var(--surface-subtle))"');
  const dice = [...glyph.innerHTML.matchAll(/<g data-die-face="(back|front)">([\s\S]*?)(?=<g data-die-face=|<\/svg>)/g)];
  expect(dice.map(([, face]) => face)).toEqual(['back', 'front']);
  for (const [, , markup] of dice) {
    const shades = [...markup.matchAll(/<rect x="\.065" [^>]*fill="currentColor" fill-opacity="([^"]+)"/g)];
    const [top, left, right] = shades.map(([, shade]) => Number(shade));
    expect(shades).toHaveLength(6);
    expect((markup.match(/data-die-plane="\d" display="none"/g) || []).length).toBe(3);
    expect(top).toBeLessThan(1);
    expect(top).toBeGreaterThan(.85);
    expect(left).toBe(top);
    expect(right).toBeLessThan(top);
    expect(right).toBeGreaterThan(.8);
    expect(markup).toContain('<circle ');
  }
});


test('the compact icon starts with one outlined six-pip face', () => {
  const svg = fixture('ticker').button.children[0].innerHTML;
  const [, pips] = svg.match(/data-die-flat-pips fill="currentColor">([\s\S]*?)<\/g>/);
  expect(pips.match(/<circle /g)).toHaveLength(6);
  expect(svg).toMatch(/<rect width="1" height="1" rx="\.18" fill="none" stroke="currentColor" stroke-width="\.08"/);
  expect((svg.match(/data-die-flat display="none"/g) || [])).toHaveLength(1);
});

test('the upright front die and turned rear die share exact isometric face geometry', () => {
  const svg = fixture('ticker').button.children[0].innerHTML;
  const dice = [...svg.matchAll(/data-die-face="(?:back|front)">\s*<g transform="translate\(([\d.]+) ([\d.]+)\)([^"]*)" data-die-values="[^"]+">([\s\S]*?)(?=<g data-die-face=|<\/svg>)/g)];
  expect(dice).toHaveLength(2);
  const [[, rearX, rearY, rearTurn, rearMarkup], [, frontX, frontY, frontTurn, frontMarkup]] = dice;
  expect(Number(frontX)).toBeLessThan(Number(rearX));
  expect(Number(frontY)).toBeGreaterThan(Number(rearY));
  expect(rearTurn).toMatch(/^ rotate\(-?[1-9]\d*\)$/);
  expect(frontTurn).toBe('');

  const getVisiblePlanes = markup => [...markup.matchAll(/data-die-plane="\d" transform="matrix\(([^)]+)\)"/g)]
    .map(([, transform]) => transform.split(' ').map(Number));
  const planes = getVisiblePlanes(frontMarkup);
  expect(planes).toHaveLength(3);
  expect(getVisiblePlanes(rearMarkup)).toEqual(planes);
  const edge = Math.hypot(...planes[0].slice(0, 2));
  for (const [ux, uy, vx, vy] of planes) {
    expect(Math.hypot(ux, uy)).toBeCloseTo(edge, 9);
    expect(Math.hypot(vx, vy)).toBeCloseTo(edge, 9);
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


test('every rapid native click applies Randomize even while the dice are in flight', () => {
  const { button, api } = fixture('ticker');
  const animate = () => jest.fn(() => ({ cancel: jest.fn(), finished: new Promise(() => {}) }));
  const back = { animate: animate() }, front = { animate: animate() };
  button.querySelector = selector => selector.includes('back') ? back : front;
  const randomize = jest.fn();
  api.bindActions({ randomize });
  for (let click = 0; click < 12; click++) button.listeners.click({ preventDefault() {} });
  expect(randomize).toHaveBeenCalledTimes(12);
  expect(back.animate).toHaveBeenCalledTimes(1);
  expect(front.animate).toHaveBeenCalledTimes(1);
});
