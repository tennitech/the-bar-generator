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
test.each(styles)('%s Randomize uses one outlined die and an accessible action label', style => {
  const { button } = fixture(style);
  expect(button.type).toBe('button');
  expect(button.attrs['aria-label']).toBe(`Randomize ${style} parameters`);
  expect(button.children[1].textContent).toBe('Randomize');
  const glyph = button.children[0];
  expect(glyph.attrs['aria-hidden']).toBe('true');
  expect(glyph.innerHTML).toContain('class="parameter_action-icon"');
  expect(glyph.innerHTML).toContain('aria-hidden="true" focusable="false"');
  expect(glyph.innerHTML.match(/<g data-die-face>/g)).toHaveLength(1);
  expect(glyph.innerHTML.match(/<circle /g)).toHaveLength(6);
  expect(glyph.innerHTML).toMatch(/<rect width="1" height="1" rx="\.18" fill="none" stroke="currentColor" stroke-width="\.08"/);
});

test.each([0, 1])('native click activation (detail=%s) randomizes once and animates the die without delaying the action', detail => {
  const { button, api } = fixture('ticker');
  const animate = () => jest.fn(() => ({ cancel: jest.fn(), finished: new Promise(() => {}) }));
  const die = { animate: animate(), querySelector: () => ({ innerHTML: '' }) };
  button.querySelector = () => die;
  const randomize = jest.fn(); api.bindActions({ randomize });
  button.listeners.click({ detail, preventDefault() {} });
  expect(randomize).toHaveBeenCalledTimes(1); expect(randomize).toHaveBeenCalledWith('ticker');
  expect(die.animate).toHaveBeenCalledTimes(1);
  expect(randomize.mock.invocationCallOrder[0]).toBeLessThan(die.animate.mock.invocationCallOrder[0]);
  expect(button.attrs['aria-label']).toBe('Randomize ticker parameters');
});


test('every rapid native click applies Randomize even while the die is in flight', () => {
  const { button, api } = fixture('ticker');
  const animate = () => jest.fn(() => ({ cancel: jest.fn(), finished: new Promise(() => {}) }));
  const die = { animate: animate(), querySelector: () => ({ innerHTML: '' }) };
  button.querySelector = () => die;
  const randomize = jest.fn();
  api.bindActions({ randomize });
  for (let click = 0; click < 12; click++) button.listeners.click({ preventDefault() {} });
  expect(randomize).toHaveBeenCalledTimes(12);
  expect(die.animate).toHaveBeenCalledTimes(1);
});
