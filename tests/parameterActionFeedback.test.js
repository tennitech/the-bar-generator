const vm = require('node:vm');
const fs = require('node:fs');
function fixture(reduce = false, random = () => 0.5, compact = false) {
  const media = { matches: reduce, addEventListener: jest.fn() };
  const document = { hidden: false, addEventListener: jest.fn() };
  const frames = [];
  const scope = { requestAnimationFrame: callback => frames.push(callback), matchMedia: query => query === '(max-width: 900px), (pointer: coarse) and (max-width: 1100px)' ? { matches: compact } : media, addEventListener: jest.fn() };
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
  function artwork(dieValues) {
    const planes = Array.from({ length: 6 }, () => ({
      attrs: {},
      children: [null, { setAttribute: jest.fn() }],
      setAttribute(name, value) { this.attrs[name] = value; },
      removeAttribute(name) { delete this.attrs[name]; }
    }));
    return { dataset: { dieValues }, querySelectorAll: () => planes, planes };
  }
  back.firstElementChild = artwork('1 3 2');
  front.firstElementChild = artwork('1 4 2');
  const flatPips = { innerHTML: '' };
  front.firstElementChild.nextElementSibling = { querySelector: () => flatPips };
  const button = { querySelectorAll: () => [back, front], querySelector: jest.fn(selector => ({ '[data-die-face="back"]': back,
    '[data-die-face="front"]': front, '.parameter_action-label': label, '.parameter_action-icon': root })[selector]) };
  return { api: scope.ParameterControls, button, back, front, label, root, animations, frames, media, document, scope, flatPips };
}

test.each([0, 0.5, 0.999999])('each cube hops, rebounds, and returns to its spot (%s)', sample => {
  const f = fixture(false, () => sample);
  f.api.feedback(f.button, 'randomize');
  expect(f.animations.map(animation => animation.target)).toEqual([f.back, f.front]);
  for (const { frames, options } of f.animations) {
    expect(frames[0].transform).toBe('translate(0px, 0px)');
    expect(frames.at(-1).transform).toBe(frames[0].transform);
    const lift = Number(frames[1].transform.match(/, ([-.\d]+)px/)[1]);
    expect(lift).toBeLessThanOrEqual(-3.1);
    expect(lift).toBeGreaterThanOrEqual(-3.55);
    expect(frames[3].transform).toContain(', -0.45px)');
    expect(options.duration).toBeGreaterThanOrEqual(365);
    expect(options.duration).toBeLessThanOrEqual(415);
  }
});

test('the phone die shows the new face at the peak of its flick and restores it on cancellation', () => {
  const f = fixture(false, () => .5, true);
  const startingPips = '<circle />'.repeat(6);
  f.flatPips.innerHTML = startingPips;
  f.api.feedback(f.button, 'randomize');
  const [back, front] = f.animations;
  expect(back.options.duration).toBe(310);
  expect(front.options.duration).toBe(310);
  expect(front.frames[1].transform).toContain('rotate(-16deg)');
  expect(front.frames[2].transform).toContain('rotate(9deg)');
  expect(front.frames.at(-1).transform).toBe(front.frames[0].transform);

  const advance = time => {
    f.animations.forEach(animation => { animation.currentTime = time; });
    f.frames.splice(0).forEach(frame => frame());
  };
  advance(92);
  expect(f.flatPips.innerHTML).toBe(startingPips);
  advance(93);
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(4);
  expect(f.front.firstElementChild.dataset.dieValues).toBe('1 4 2');
  f.api.cancelFeedback();
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(6);
});

test.each([1, 2, 3, 4, 5, 6])('the compact die can roll %s twice in a row', value => {
  const f = fixture(true, () => (value - .5) / 6, true);
  for (let roll = 0; roll < 2; roll++) {
    f.api.feedback(f.button, 'randomize');
    expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(value);
  }
  expect(f.animations).toHaveLength(0);
});

test('cube faces foreshorten continuously while the die is airborne', () => {
  const f = fixture(false, () => 0);
  f.api.feedback(f.button, 'randomize');
  const animateFrame = progress => {
    f.animations.forEach(animation => { animation.currentTime = progress * animation.options.duration; });
    f.frames.splice(0).forEach(frame => frame());
  };
  const visible = () => f.front.firstElementChild.planes.filter(plane => !plane.attrs.display)
    .map(plane => plane.attrs.transform);
  animateFrame(0);
  const startingMatrices = visible();
  animateFrame(.35);
  const airborneMatrices = visible();
  animateFrame(.6);
  expect(startingMatrices).toHaveLength(3);
  expect(airborneMatrices).not.toEqual(startingMatrices);
  expect(visible()).not.toEqual(airborneMatrices);
  expect(f.front.firstElementChild.dataset.dieValues).toBe('1 4 2');
});

async function finishAnimations(animations) {
  animations.forEach(animation => animation.finish());
  await new Promise(setImmediate);
}

test('a fresh throw samples new motion and reduced motion samples only new faces', async () => {
  let index = 0;
  const random = jest.fn(() => ((index++ * 7) % 19) / 19);
  const f = fixture(false, random);
  f.api.feedback(f.button, 'randomize');
  await finishAnimations(f.animations);
  f.api.feedback(f.button, 'randomize');
  expect(f.animations[0].frames).not.toEqual(f.animations[2].frames);
  expect(f.animations[1].frames).not.toEqual(f.animations[3].frames);
  const before = random.mock.calls.length;
  f.media.matches = true; f.api.feedback(f.button, 'randomize');
  expect(random).toHaveBeenCalledTimes(before + 2);
});

test('rapid activations complete the active turn and play exactly one more', async () => {
  const f = fixture();
  f.api.feedback(f.button, 'randomize');
  for (let i = 0; i < 12; i++) f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(2);
  expect(f.animations[0].cancel).not.toHaveBeenCalled();
  expect(f.animations[1].cancel).not.toHaveBeenCalled();
  await finishAnimations(f.animations.slice(0, 1));
  expect(f.animations).toHaveLength(2);
  await finishAnimations(f.animations.slice(1, 2));
  expect(f.animations).toHaveLength(4);
  expect(f.back.firstElementChild.dataset.dieValues).toBe('5 3 1');
  expect(f.front.firstElementChild.dataset.dieValues).toBe('5 4 1');
  await finishAnimations(f.animations.slice(2));
  expect(f.animations).toHaveLength(4);
  expect(f.front.firstElementChild.dataset.dieValues).not.toBe('5 4 1');
});

test('canceling a throw drops its queued turn and ignores late completion', async () => {
  const f = fixture();
  f.api.feedback(f.button, 'randomize');
  f.api.feedback(f.button, 'randomize');
  f.api.cancelFeedback();
  const canceled = [...f.animations];
  expect(canceled.every(animation => animation.cancel.mock.calls.length === 1)).toBe(true);
  f.api.feedback(f.button, 'randomize');
  await finishAnimations(canceled);
  expect(f.animations).toHaveLength(4);
  expect(f.back.firstElementChild.dataset.dieValues).toBe('1 3 2');
  expect(f.front.firstElementChild.dataset.dieValues).toBe('1 4 2');
  await finishAnimations(f.animations.slice(2));
  expect(f.animations).toHaveLength(4);
});

test('naturally finished animations are released without stale cancellation', async () => {
  const f = fixture();
  f.api.feedback(f.button, 'randomize');
  await finishAnimations(f.animations);
  f.api.cancelFeedback();
  f.animations.forEach(animation => expect(animation.cancel).not.toHaveBeenCalled());
  f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(4);
});

test.each([
  [0, ['3 6 2', '4 6 2']],
  [.25, ['4 1 2', '3 1 2']],
  [.5, ['5 3 1', '5 4 1']],
  [.75, ['2 3 6', '2 4 6']]
])('each die turns to a different legal top when it lands (%s)', async (sample, expected) => {
  const f = fixture(false, () => sample);
  const dice = [f.back.firstElementChild, f.front.firstElementChild];
  f.api.feedback(f.button, 'randomize');
  expect(dice.map(die => die.dataset.dieValues)).toEqual(['1 3 2', '1 4 2']);
  f.animations.forEach(animation => animation.finish());
  await Promise.resolve();
  expect(dice.map(die => die.dataset.dieValues)).toEqual(expected);
  expect(f.flatPips.innerHTML).toBe('');
  for (const die of dice) {
    expect(die.planes.filter(plane => !plane.attrs.display)).toHaveLength(3);
  }
});

test('reduced motion updates the faces immediately while a hidden page leaves them still', () => {
  const f = fixture(true); f.api.feedback(f.button, 'randomize'); expect(f.animations).toHaveLength(0);
  expect(f.back.firstElementChild.dataset.dieValues).toBe('5 3 1');
  expect(f.front.firstElementChild.dataset.dieValues).toBe('5 4 1');
  f.media.matches = false; f.document.hidden = true; f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(0);
  expect(f.back.firstElementChild.dataset.dieValues).toBe('5 3 1');
  expect(f.front.firstElementChild.dataset.dieValues).toBe('5 4 1');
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
