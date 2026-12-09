const vm = require('node:vm');
const fs = require('node:fs');
function fixture(reduce = false, random = () => 0.5) {
  const media = { matches: reduce, addEventListener: jest.fn() };
  const document = { hidden: false, addEventListener: jest.fn() };
  const frames = [];
  const scope = { requestAnimationFrame: callback => frames.push(callback), matchMedia: () => media, addEventListener: jest.fn() };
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
  const die = target('die'), label = target('label');
  const flatPips = { innerHTML: '<circle />'.repeat(6) };
  die.querySelector = () => flatPips;
  const button = { querySelector: selector => ({
    '[data-die-face]': die, '.parameter_action-label': label
  })[selector] };
  return { api: scope.ParameterControls, button, die, label, animations, frames, media, document, scope, flatPips };
}

test('the die shows the new face at the peak of its flick and restores it on cancellation', () => {
  const f = fixture(false, () => .5);
  const startingPips = '<circle />'.repeat(6);
  f.flatPips.innerHTML = startingPips;
  f.api.feedback(f.button, 'randomize');
  const [front] = f.animations;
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
  f.api.cancelFeedback();
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(6);
});

test.each([1, 2, 3, 4, 5, 6])('the die can roll %s twice in a row', value => {
  const f = fixture(true, () => (value - .5) / 6);
  for (let roll = 0; roll < 2; roll++) {
    f.api.feedback(f.button, 'randomize');
    expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(value);
  }
  expect(f.animations).toHaveLength(0);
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
  expect(f.animations[0].frames).not.toEqual(f.animations[1].frames);
  const before = random.mock.calls.length;
  f.media.matches = true; f.api.feedback(f.button, 'randomize');
  expect(random).toHaveBeenCalledTimes(before + 1);
});

test('rapid activations complete the active roll and play exactly one more', async () => {
  const f = fixture();
  f.api.feedback(f.button, 'randomize');
  for (let i = 0; i < 12; i++) f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(1);
  expect(f.animations[0].cancel).not.toHaveBeenCalled();
  await finishAnimations(f.animations.slice(0, 1));
  expect(f.animations).toHaveLength(2);
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(4);
  await finishAnimations(f.animations.slice(1));
  expect(f.animations).toHaveLength(2);
});

test('canceling a roll drops its queued turn and ignores late completion', async () => {
  const f = fixture();
  f.api.feedback(f.button, 'randomize');
  f.api.feedback(f.button, 'randomize');
  const [canceled] = f.animations;
  f.api.cancelFeedback();
  expect(canceled.cancel).toHaveBeenCalledTimes(1);
  f.api.feedback(f.button, 'randomize');
  await finishAnimations([canceled]);
  expect(f.animations).toHaveLength(2);
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(6);
  await finishAnimations(f.animations.slice(1));
  expect(f.animations).toHaveLength(2);
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(4);
});

test('naturally finished animations are released without stale cancellation', async () => {
  const f = fixture(); f.api.feedback(f.button, 'randomize');
  await finishAnimations(f.animations);
  f.api.cancelFeedback();
  expect(f.animations[0].cancel).not.toHaveBeenCalled();
  f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(2);
});

test('reduced motion updates the face immediately while a hidden page leaves it still', () => {
  const f = fixture(true); f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(0);
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(4);
  f.media.matches = false; f.document.hidden = true; f.api.feedback(f.button, 'randomize');
  expect(f.animations).toHaveLength(0);
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(4);
});

test.each(['reduced-motion', 'pagehide', 'hidden'])('%s cancels the active die response', cause => {
  const f = fixture(); f.api.feedback(f.button, 'randomize');
  if (cause === 'reduced-motion') { f.media.matches = true; f.media.addEventListener.mock.calls[0][1]({ matches: true }); }
  if (cause === 'pagehide') f.scope.addEventListener.mock.calls.find(([name]) => name === 'pagehide')[1]();
  if (cause === 'hidden') { f.document.hidden = true; f.document.addEventListener.mock.calls[0][1](); }
  f.animations.forEach(animation => expect(animation.cancel).toHaveBeenCalledTimes(1));
});

test('missing or unsupported SVG animation targets degrade to a still icon', () => {
  const f = fixture(); f.die.animate = undefined;
  expect(() => f.api.feedback(f.button, 'randomize')).not.toThrow(); expect(f.animations).toHaveLength(0);
  expect(f.flatPips.innerHTML.match(/<circle /g)).toHaveLength(4);
  f.button.querySelector = () => null;
  expect(() => f.api.feedback(f.button, 'randomize')).not.toThrow();
});

test.each(['undo', 'reset'])('%s retains the existing label response and does not move dice', action => {
  const f = fixture(); f.api.feedback(f.button, action);
  expect(f.label.animate).toHaveBeenCalledTimes(1);
  expect(f.animations[0].options.duration).toBe(160);
  expect(f.die.animate).not.toHaveBeenCalled();
});

test('face transforms use their own centers inside a fixed-size, unclipped icon slot', () => {
  const css = fs.readFileSync(require.resolve('../css/style.css'), 'utf8');
  expect(css).toMatch(/\.parameter_action-glyph\s*\{[^}]*width: 1.25rem;[^}]*height: 1.25rem/s);
  expect(css).toMatch(/\.parameter_action-icon\s*\{[^}]*overflow: visible/s);
  expect(css).toMatch(/\.parameter_action-icon \[data-die-face\]\s*\{ transform-box: fill-box; transform-origin: center;/);
});
