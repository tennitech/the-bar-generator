const vm = require('node:vm');
const fs = require('node:fs');
function fixture(reduce = false, random = () => 0.5) {
  const media = { matches: reduce, addEventListener: jest.fn() };
  const document = { hidden: false, addEventListener: jest.fn() };
  const scope = { matchMedia: () => media, addEventListener: jest.fn(),
    getComputedStyle: jest.fn(target => ({ transform: target.liveTransform || 'none' })) };
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/utils/parameterControls'), 'utf8'), { window: scope, document, Math: Object.assign(Object.create(Math), { random }) });
  const animations = [];
  function target(name) {
    const node = { name };
    node.animate = jest.fn((frames, options) => {
      const animation = { target: node, frames, options, cancel: jest.fn() };
      animation.finished = new Promise(resolve => { animation.finish = resolve; });
      animations.push(animation); return animation;
    });
    return node;
  }
  const back = target('back'), front = target('front'), label = target('label'), root = target('root');
  back.firstElementChild = { dataset: { dieValues: '1 3 2' } };
  front.firstElementChild = { dataset: { dieValues: '1 4 2' } };
  const button = { querySelectorAll: () => [back, front], querySelector: jest.fn(selector => ({ '[data-die-face="back"]': back,
    '[data-die-face="front"]': front, '.parameter_action-label': label, '.parameter_action-icon': root })[selector]) };
  return { api: scope.ParameterControls, button, back, front, label, root, animations, media, document, scope };
}

test.each([0, 0.5, 0.999999])('the dice hop, shake and settle back in place (%s)', sample => {
  const f = fixture(false, () => sample);
  f.api.feedback(f.button, 'randomize');
  expect(f.animations.map(animation => animation.target)).toEqual([f.back, f.front]);
  f.animations.forEach(({ frames, options }, index) => {
    const direction = index === 0 ? 1 : -1;
    const poses = frames.map(({ transform }) => transform
      .match(/translate\(([-.\d]+)px, ([-.\d]+)px\) rotate\(([-.\d]+)deg\)/).slice(1).map(Number));
    expect(poses[0]).toEqual([0, 0, 0]);
    expect(poses.at(-1)).toEqual(poses[0]);
    expect(poses[1][1]).toBeLessThanOrEqual(-2.6);
    expect(poses[1][1]).toBeGreaterThanOrEqual(-3.2);
    expect(poses.slice(1, -1).map(([x, , angle]) => [Math.sign(x), Math.sign(angle)]))
      .toEqual([[direction, direction], [-direction, -direction], [direction, direction], [-direction, -direction]]);
    expect(options.duration).toBeGreaterThanOrEqual(360);
    expect(options.duration).toBeLessThanOrEqual(425);
  });
});

test('each activation samples a fresh bounded response for each face', () => {
  let index = 0;
  const random = jest.fn(() => ((index++ * 7) % 19) / 19);
  const f = fixture(false, random);
  f.api.feedback(f.button, 'randomize'); f.api.feedback(f.button, 'randomize');
  expect(f.animations[0].frames).not.toEqual(f.animations[2].frames);
  expect(f.animations[1].frames).not.toEqual(f.animations[3].frames);
  expect(f.animations[0].options.duration).not.toBe(f.animations[2].options.duration);
  const before = random.mock.calls.length;
  f.media.matches = true; f.api.feedback(f.button, 'randomize');
  expect(random).toHaveBeenCalledTimes(before + 2);
});

test('rapid activations replace both face animations and continue from their individual displayed poses', () => {
  const f = fixture(); f.api.feedback(f.button, 'randomize');
  f.back.liveTransform = 'matrix(1, 0.1, -0.1, 1, 0, -0.4)';
  f.front.liveTransform = 'matrix(1, -0.1, 0.1, 1, 0, 0.3)';
  for (let i = 0; i < 9; i++) f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(20);
  for (const old of f.animations.slice(0, -2)) expect(old.cancel).toHaveBeenCalledTimes(1);
  expect(f.animations[2].frames[0].transform).toBe(f.back.liveTransform);
  expect(f.animations[3].frames[0].transform).toBe(f.front.liveTransform);
  f.api.cancelFeedback();
  for (const latest of f.animations.slice(-2)) expect(latest.cancel).toHaveBeenCalledTimes(1);
  expect(f.media.addEventListener).toHaveBeenCalledTimes(1);
});

test('late completion of replaced animations cannot remove the currently active pair', async () => {
  const f = fixture(); f.api.feedback(f.button, 'randomize');
  const old = [...f.animations]; f.api.feedback(f.button, 'randomize');
  old.forEach(animation => animation.finish()); await Promise.resolve();
  expect(f.back.firstElementChild.dataset.dieValues).toBe('1 3 2');
  expect(f.front.firstElementChild.dataset.dieValues).toBe('1 4 2');
  f.api.cancelFeedback();
  f.animations.slice(-2).forEach(animation => expect(animation.cancel).toHaveBeenCalledTimes(1));
});

test('naturally finished animations are released without retained transforms or stale cancellation', async () => {
  const f = fixture(); f.api.feedback(f.button, 'randomize');
  f.animations.forEach(animation => animation.finish()); await Promise.resolve();
  f.api.cancelFeedback();
  f.animations.forEach(animation => expect(animation.cancel).not.toHaveBeenCalled());
  f.api.feedback(f.button, 'randomize'); expect(f.scope.getComputedStyle).not.toHaveBeenCalled();
});

test.each([
  [0, ['3 6 2', '4 6 2']],
  [.25, ['4 1 2', '3 1 2']],
  [.5, ['2 3 6', '2 4 6']],
  [.75, ['5 3 1', '5 4 1']]
])('each die turns to a different legal top when it lands (%s)', async (sample, expected) => {
  const f = fixture(false, () => sample);
  const dice = [f.back.firstElementChild, f.front.firstElementChild];
  f.api.feedback(f.button, 'randomize');
  expect(dice.map(die => die.dataset.dieValues)).toEqual(['1 3 2', '1 4 2']);
  f.animations.forEach(animation => animation.finish());
  await Promise.resolve();
  expect(dice.map(die => die.dataset.dieValues)).toEqual(expected);
  for (const die of dice) {
    const faceCounts = die.innerHTML.split('<rect ').slice(1)
      .map(markup => (markup.match(/<circle /g) || []).length);
    expect(faceCounts).toEqual(die.dataset.dieValues.split(' ').map(Number));
  }
});

test('reduced motion updates the faces immediately while a hidden page leaves them still', () => {
  const f = fixture(true); f.api.feedback(f.button, 'randomize'); expect(f.animations).toHaveLength(0);
  expect(f.back.firstElementChild.dataset.dieValues).toBe('2 3 6');
  expect(f.front.firstElementChild.dataset.dieValues).toBe('2 4 6');
  f.media.matches = false; f.document.hidden = true; f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(0);
  expect(f.back.firstElementChild.dataset.dieValues).toBe('2 3 6');
  expect(f.front.firstElementChild.dataset.dieValues).toBe('2 4 6');
});

test.each(['reduced-motion', 'pagehide', 'hidden'])('%s cancels both active face responses', cause => {
  const f = fixture(); f.api.feedback(f.button, 'randomize');
  if (cause === 'reduced-motion') { f.media.matches = true; f.media.addEventListener.mock.calls[0][1]({ matches: true }); }
  if (cause === 'pagehide') f.scope.addEventListener.mock.calls.find(([name]) => name === 'pagehide')[1]();
  if (cause === 'hidden') { f.document.hidden = true; f.document.addEventListener.mock.calls[0][1](); }
  f.animations.forEach(animation => expect(animation.cancel).toHaveBeenCalledTimes(1));
});

test('missing or unsupported SVG animation targets degrade to a still icon', () => {
  const f = fixture(); f.back.animate = undefined; f.front.animate = undefined;
  expect(() => f.api.feedback(f.button, 'randomize')).not.toThrow(); expect(f.animations).toHaveLength(0);
  f.button.querySelector = () => null;
  expect(() => f.api.feedback(f.button, 'randomize')).not.toThrow();
});

test.each(['undo', 'reset'])('%s retains the existing label response and does not move dice', action => {
  const f = fixture(); f.api.feedback(f.button, action);
  expect(f.label.animate).toHaveBeenCalledTimes(1);
  expect(f.animations[0].options.duration).toBe(160);
  expect(f.back.animate).not.toHaveBeenCalled(); expect(f.front.animate).not.toHaveBeenCalled();
});

test('face transforms use their own centers inside a fixed-size, unclipped icon slot', () => {
  const css = fs.readFileSync(require.resolve('../css/style.css'), 'utf8');
  expect(css).toMatch(/\.parameter_action-glyph\s*\{[^}]*width: 1.3125rem;[^}]*height: 1.3125rem/s);
  expect(css).toMatch(/\.parameter_action-icon\s*\{[^}]*overflow: visible/s);
  expect(css).toMatch(/\.parameter_action-icon \[data-die-face\]\s*\{ transform-box: fill-box; transform-origin: center;/);
});
