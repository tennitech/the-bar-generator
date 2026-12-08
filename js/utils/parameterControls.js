/* Prepare stable parameter chrome before renderer setup; bind runtime actions once. */
(function (scope) {
  const dieEdge = 7.8;
  const dieHalfWidth = dieEdge * Math.sqrt(3) / 2;
  const diePips = [
    [], [[.5, .5]], [[.3, .28], [.7, .72]], [[.3, .28], [.5, .5], [.7, .72]],
    [[.3, .28], [.7, .28], [.3, .72], [.7, .72]],
    [[.28, .24], [.72, .24], [.5, .5], [.28, .76], [.72, .76]],
    [[.28, .24], [.72, .24], [.28, .5], [.72, .5], [.28, .76], [.72, .76]]
  ];
  const pipMarkup = (value, radius) => diePips[value].map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="${radius}"/>`).join('');
  const flatDiePips = value => pipMarkup(value, value >= 5 ? .075 : .09);
  const compactDieApex = .3;
  const dieTop = faces => faces.find(([, normal]) => normal[1] === -1)[0];
  const diceState = new WeakMap();
  const projectDiePoint = ([x, y, z]) => [dieHalfWidth * (x - z), dieEdge * (y + (x + z) / 2)];

  function cubeFaces([top, left, right]) {
    // A face is a square on the unit cube, given by a normal and two edge vectors.
    return [
      [top, [0, -1, 0], [0, 0, 1], [1, 0, 0]],
      [left, [0, 0, 1], [1, 0, 0], [0, 1, 0]],
      [right, [1, 0, 0], [0, 0, -1], [0, 1, 0]],
      [7 - top, [0, 1, 0], [0, 0, 1], [-1, 0, 0]],
      [7 - left, [0, 0, -1], [-1, 0, 0], [0, 1, 0]],
      [7 - right, [-1, 0, 0], [0, 0, 1], [0, 1, 0]]
    ];
  }
  function projectDieFace([, normal, u, v]) {
    const [x, y, z] = normal;
    if (x - y + z <= 0.0001) return null;
    const corner = normal.map((coordinate, index) => (coordinate - u[index] - v[index]) / 2);
    const matrix = [...projectDiePoint(u), ...projectDiePoint(v), ...projectDiePoint(corner)];
    return { transform: `matrix(${matrix.join(' ')})`, shade: .9 - .07 * Math.max(0, x) };
  }
  function dieMarkup(values) {
    return cubeFaces(values).map((face, index) => {
      const [value] = face;
      const projection = projectDieFace(face);
      const radius = value >= 5 ? .115 : .146;
      const pips = pipMarkup(value, radius);
      return `<g data-die-plane="${value}" ${projection ? `transform="${projection.transform}"` : 'display="none"'}>
        <rect width="1" height="1"/>
        <rect x=".065" y=".065" width=".87" height=".87" rx=".11" fill="currentColor" fill-opacity="${projection?.shade ?? .9}"/>
        ${index === 2 ? `<g transform="translate(1 0) scale(-1 1)">${pips}</g>` : pips}
      </g>`;
    }).join('');
  }
  function dieState(target) {
    const artwork = target?.firstElementChild;
    if (!artwork) return null;
    if (!diceState.has(target)) {
      const values = artwork.dataset.dieValues.split(' ').map(Number);
      diceState.set(target, {
        artwork,
        faces: cubeFaces(values),
        planes: artwork.querySelectorAll('[data-die-plane]'),
        flatPips: artwork.nextElementSibling?.querySelector('[data-die-flat-pips]'),
        flatValue: 6,
        turn: null
      });
    }
    return diceState.get(target);
  }
  function rotateDieFaces(faces, axis, sin, cos) {
    const rotate = ([x, y, z]) => axis === 'x'
      ? [x, y * cos - z * sin, y * sin + z * cos]
      : [x * cos - y * sin, x * sin + y * cos, z];
    return faces.map(([value, ...vectors]) => [value, ...vectors.map(rotate)]);
  }
  function paintDie(state, faces) {
    state.planes.forEach((plane, index) => {
      const projection = projectDieFace(faces[index]);
      if (!projection) {
        plane.setAttribute('display', 'none');
        return;
      }
      plane.removeAttribute('display');
      plane.setAttribute('transform', projection.transform);
      plane.children[1].setAttribute('fill-opacity', projection.shade);
    });
  }
  function beginDieTurn(state, compact) {
    if (state.turn) return;
    const choice = Math.floor(Math.random() * 4);
    state.turn = {
      axis: choice < 2 ? 'x' : 'z',
      direction: choice % 2 ? -1 : 1,
      flatResult: compact && state.flatPips ? 1 + Math.floor(Math.random() * 6) : null
    };
  }
  function updateFlatDie(state, value) {
    if (state.flatPips) state.flatPips.innerHTML = flatDiePips(value);
  }
  function restoreDie(state) {
    state.turn = null;
    updateFlatDie(state, state.flatValue);
    paintDie(state, state.faces);
  }
  function settleDie(state) {
    const { axis, direction, flatResult } = state.turn;
    state.faces = rotateDieFaces(state.faces, axis, direction, 0);
    state.turn = null;
    const top = dieTop(state.faces);
    const left = state.faces.find(([, normal]) => normal[2] === 1)[0];
    const right = state.faces.find(([, normal]) => normal[0] === 1)[0];
    state.artwork.dataset.dieValues = [top, left, right].join(' ');
    if (flatResult !== null) {
      state.flatValue = flatResult;
      updateFlatDie(state, flatResult);
    }
    paintDie(state, state.faces);
  }
  function turnDie(target, compact) {
    const state = dieState(target);
    if (!state) return;
    beginDieTurn(state, compact);
    settleDie(state);
  }
  function followDieTurn(target, animation, duration, compact) {
    const state = dieState(target);
    if (!state) return;
    beginDieTurn(state, compact);
    const { axis, direction } = state.turn;
    let pendingFlatResult = state.turn.flatResult;
    const frame = () => {
      if (feedbackAnimations.get(target) !== animation || !state.turn) return;
      const elapsed = Math.min(1, (animation.currentTime ?? 0) / duration);
      if (pendingFlatResult !== null && elapsed >= compactDieApex) {
        updateFlatDie(state, pendingFlatResult);
        pendingFlatResult = null;
      }
      // Ease the rotation with the lift and finish the quarter turn at contact.
      const travel = Math.min(1, elapsed / .92);
      const progress = travel * travel * (3 - 2 * travel);
      const angle = progress * direction * Math.PI / 2;
      paintDie(state, rotateDieFaces(state.faces, axis, Math.sin(angle), Math.cos(angle)));
      if (travel < 1) scope.requestAnimationFrame(frame);
    };
    scope.requestAnimationFrame?.(frame);
  }
  const randomizeIcon = `<svg class="parameter_action-icon" data-control-icon="dice" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="var(--dice-surface, var(--surface-subtle))" aria-hidden="true" focusable="false">
    <g data-die-face="back">
      <g transform="translate(15.65 9.1) rotate(41)" data-die-values="1 3 2">
        ${dieMarkup([1, 3, 2])}
      </g>
    </g>
    <g data-die-face="front">
      <g transform="translate(8.05 14.85)" data-die-values="1 4 2">
        ${dieMarkup([1, 4, 2])}
      </g>
      <g data-die-flat display="none" transform="translate(2 2) scale(20)">
        <rect width="1" height="1" rx=".18" fill="none" stroke="currentColor" stroke-width=".08"/>
        <g data-die-flat-pips fill="currentColor">${flatDiePips(6)}</g>
      </g>
    </g>
  </svg>`;
  let callbacks = {};
  let runtimeReady = false;
  const preparedFeedback = new WeakSet();
  const pendingActions = [];
  const fieldFeedback = new WeakMap();
  let transitionBound = false;
  // Every available family is intentional: fixed artwork has no parameter actions.
  const capabilities = Object.freeze({
    graph: 'graph', truss: 'truss', music: 'music', nucleotide: 'nucleotide', solid: null, ruler: 'ruler', binary: 'binary', morse: 'morse', ticker: 'ticker',
    waveform: 'waveform', 'wave-quantum': 'quantum', 'well-modes': 'well-modes', rabi: 'rabi', circles: 'circles', numeric: 'numeric',
    'circles-gradient': 'circles-gradient', grid: 'grid',
    'neural-network': 'neural-network',
    'triangle-grid': 'triangle-grid', triangles: 'triangles',
    'fibonacci-sequence': null, union: null, runway: null, lunar: null
  });
  const feedbackAnimations = new Map();
  const activeDiceThrows = new Map();
  let feedbackMotion;
  function cancelFeedback() {
    feedbackAnimations.forEach((animation, target) => {
      animation.cancel();
      const state = diceState.get(target);
      if (state?.turn) restoreDie(state);
    });
    feedbackAnimations.clear();
    activeDiceThrows.clear();
  }
  function feedback(button, action) {
    if (!button || !scope.matchMedia) return;
    if (!feedbackMotion) {
      feedbackMotion = scope.matchMedia('(prefers-reduced-motion: reduce)');
      feedbackMotion.addEventListener('change', event => { if (event.matches) cancelFeedback(); });
      scope.addEventListener('pagehide', cancelFeedback);
      document.addEventListener('visibilitychange', () => { if (document.hidden) cancelFeedback(); });
    }
    if (document.hidden) { cancelFeedback(); return; }
    const isRoll = action === 'randomize';
    const compact = isRoll && scope.matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1100px)').matches;
    if (feedbackMotion.matches) {
      cancelFeedback();
      if (isRoll) button.querySelectorAll('[data-die-face]').forEach(target => turnDie(target, compact));
      return;
    }
    const activeThrow = isRoll && activeDiceThrows.get(button);
    if (activeThrow) {
      // Bar parameters update on every click; only the decorative turns are grouped.
      activeThrow.queued = true;
      return;
    }
    // Both dice finish together on phones, where only the flat die is visible.
    const hop = (face, side) => {
      const jump = 3.1 + Math.random() * 0.45;
      const travel = .7 + Math.random() * .3;
      const duration = compact ? 310 : (face === 'back' ? 365 : 390) + Math.random() * 25;
      const pose = (offset, x, y, easing, angle = 0) => ({
        offset,
        transform: `translate(${x}px, ${y}px)${compact ? ` rotate(${angle}deg)` : ''}`,
        easing
      });
      const frames = compact ? [
        pose(0, 0, 0, 'ease-out'),
        pose(compactDieApex, side * travel, -jump, 'ease-in', side * 16),
        pose(.56, -side * .55, -1.15, 'ease-out', -side * 9),
        pose(.74, side * .25, 0, 'ease-out', side * 4),
        pose(.88, -side * .1, -.3, 'ease-in', -side * 2),
        pose(1, 0, 0, 'linear')
      ] : [
        pose(0, 0, 0, 'ease-out'),
        pose(.32, side * travel, -jump, 'ease-in'),
        pose(.78, 0, 0, 'ease-out'),
        pose(.87, -side * .12, -.45, 'ease-in'),
        pose(1, 0, 0, 'linear')
      ];
      return { target: button.querySelector(`[data-die-face="${face}"]`), duration, frames };
    };
    const responses = isRoll ? [
      hop('back', 1), hop('front', -1)
    ] : [{ target: button.querySelector('.parameter_action-label'), duration: 160,
      frames: action === 'undo'
        ? [{ transform: 'translateX(-2px)', opacity: 0.7 }, { transform: 'translateX(0)', opacity: 1 }]
        : [{ opacity: 0.6 }, { opacity: 1 }] }];
    const landings = [];
    for (const { target, duration, frames } of responses) {
      if (typeof target?.animate !== 'function') {
        if (isRoll) turnDie(target, compact);
        continue;
      }
      feedbackAnimations.get(target)?.cancel();
      const animation = target.animate(frames, { duration, easing: isRoll ? 'linear' : 'ease-out' });
      feedbackAnimations.set(target, animation);
      if (isRoll) followDieTurn(target, animation, duration, compact);
      const done = landed => {
        if (feedbackAnimations.get(target) !== animation) return false;
        feedbackAnimations.delete(target);
        const state = diceState.get(target);
        if (state?.turn) {
          if (landed) settleDie(state);
          else restoreDie(state);
        }
        return landed;
      };
      const landing = animation.finished.then(() => done(true), () => done(false));
      if (isRoll) landings.push(landing);
    }
    if (!landings.length) return;
    const roll = { queued: false };
    activeDiceThrows.set(button, roll);
    Promise.all(landings).then(results => {
      if (activeDiceThrows.get(button) !== roll) return;
      activeDiceThrows.delete(button);
      if (roll.queued && results.every(Boolean)) feedback(button, 'randomize');
    });
  }

  function supportsActions(style) {
    return Object.prototype.hasOwnProperty.call(capabilities, style) && Boolean(capabilities[style]);
  }
  function fieldsFor(style, root = document) {
    const group = root.querySelector(`[data-parameter-actions="${style}"]`);
    return group ? Array.from(group.querySelectorAll('[data-url-parameter], #quantum-phase, #quantum-speed-slider, #quantum-reverse-toggle')) : [];
  }
  function isDefaultField(field) {
    if (field.type === 'checkbox') return field.checked === field.defaultChecked;
    // A full Quantum recurrence is the same model state as phase zero.
    if (field.id === 'quantum-phase' && scope.quantumModel) {
      const phase = scope.quantumControls?.settingPhase?.() ?? field.value;
      return scope.quantumModel.normalizePhase(phase) === scope.quantumModel.normalizePhase(field.defaultValue);
    }
    if (['well-phase', 'rabi-phase'].includes(field.id) && scope.quantumStudyControls) {
      return Math.abs(scope.quantumStudyControls.settingPhase(field.id.split('-')[0]) - Number(field.defaultValue)) < 1e-12;
    }
    if (field.type === 'range') return Number(field.value) === Number(field.defaultValue);
    if (field.tagName === 'SELECT') {
      const initial = Array.from(field.options).find(option => option.defaultSelected) || field.options[0];
      return field.value === initial.value;
    }
    return field.value === field.defaultValue;
  }
  function defaultValueLabel(field) {
    if (field.type === 'checkbox') return field.defaultChecked ? 'On' : 'Off';
    if (field.tagName === 'SELECT') {
      const option = Array.from(field.options).find(item => item.defaultSelected) || field.options[0];
      return option?.textContent?.trim() || option?.value || '';
    }
    const value = field.defaultValue;
    if (field.id === 'waveform-note-slider') return window.WaveformNotes.get(value).name;
    if (field.id === 'waveform-type-slider') return ['Sine', 'Sawtooth', 'Square', 'Pulse'][Math.round(Number(value))];
    if (field.id === 'lines-variant-slider') return Number(value) === 1 ? 'LG' : 'MD';
    if (field.id === 'quantum-phase') return `${(Number(value) * 100).toFixed(1)}%`;
    if (field.id === 'ticker-width-ratio-slider') return String(window.getTickerBottomSpan(value));
    if (['neural-network-input-slider', 'circles-density-slider', 'circles-size-variation-slider'].includes(field.id)) return `${value}%`;
    return value === '' ? 'Empty' : String(value);
  }
  function prepareFieldFeedback(field, group) {
    if (fieldFeedback.has(field) || !field.labels) return;
    const label = Array.from(field.labels).find(item => item.classList.contains('control-label'));
    if (!label) return;
    const marker = document.createElement('span');
    marker.className = 'parameter_marker';
    marker.setAttribute('aria-hidden', 'true');
    (label.querySelector('.slider_label-text') || label).appendChild(marker);
    const note = document.createElement('span');
    note.id = `${field.id}-default-note`;
    note.className = 'u-sr-only';
    group.appendChild(note);
    const targets = [field, label.querySelector('[data-slider-value]'),
      field.closest('.select-wrapper, .control')?.querySelector('.custom-select-trigger')].filter(Boolean);
    for (const target of targets) {
      const ids = new Set((target.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      ids.add(note.id);
      target.setAttribute('aria-describedby', [...ids].join(' '));
    }
    fieldFeedback.set(field, { marker, note, label });
  }
  function isDefaultSeed() {
    return callbacks.isDefaultSeed ? callbacks.isDefaultSeed()
      : (scope.GeneratorInitialState?.getInitialSeed?.() ?? 1) === 1;
  }
  function refreshFeedback(style, fields, root) {
    const group = root.querySelector(`[data-parameter-actions="${style}"]`);
    if (!group) return;
    let changed = 0;
    for (const field of fields) {
      const pristine = isDefaultField(field);
      if (!pristine) changed++;
      const feedback = fieldFeedback.get(field);
      if (!feedback) continue;
      const text = `${pristine ? 'Default setting.' : 'Changed.'} Default: ${defaultValueLabel(field)}.`;
      if (feedback.note.textContent !== text) feedback.note.textContent = text;
      feedback.label.classList.toggle('has-parameter-change', !pristine);
      feedback.marker.title = text;
      // The title also makes the default discoverable without opening an editor.
      feedback.label.title = text;
    }
    const seedChanged = style === 'circles' && !isDefaultSeed();
    if (seedChanged) changed++;
    const summary = group.querySelector('[data-parameter-summary]');
    if (summary) {
      const text = changed ? `${changed} changed from defaults` : 'Default settings';
      if (summary.textContent !== text) summary.textContent = text;
      summary.title = seedChanged ? 'Includes the circle arrangement.' : '';
    }
  }
  function refreshButton(button, root) {
    // First-paint controls already contain the validated saved state. Renderer
    // setup temporarily reapplies query defaults before restoring that snapshot.
    // Keep its truthful initial feedback until the complete runtime is bound.
    if (!runtimeReady && preparedFeedback.has(button)) return;
    preparedFeedback.add(button);
    const style = button.dataset.parameterStyle;
    const fields = fieldsFor(style, root);
    const pristine = fields.every(isDefaultField)
      && (style !== 'circles' || isDefaultSeed());
    if (button.disabled !== pristine) button.disabled = pristine;
    const title = pristine ? 'Parameters are at their defaults' : 'Restore default parameters';
    if (button.title !== title) button.title = title;
    refreshFeedback(style, fields, root);
  }
  function refresh(root = document) {
    root.querySelectorAll('[data-parameter-action="reset"]').forEach(button => refreshButton(button, root));
  }
  function refreshStyle(style, root = document) {
    if (!supportsActions(style)) return;
    const button = root.querySelector(`[data-parameter-action="reset"][data-parameter-style="${style}"]`);
    if (button) refreshButton(button, root);
  }
  function prepareSliderValueLabel(display) {
    if (!display) return;
    display.classList.add(display.hasAttribute('data-slider-label') ? 'slider_value-text' : 'slider_value-display');

    const label = display.closest('label.control-label');
    if (!label || label.dataset.sliderValueLayout === 'ready') {
      return;
    }

    const nodes = Array.from(label.childNodes);
    const displayIndex = nodes.indexOf(display);
    if (displayIndex === -1) {
      return;
    }

    const labelText = document.createElement('span');
    labelText.className = 'slider_label-text';

    const valueGroup = document.createElement('span');
    valueGroup.className = 'slider_value-group';

    nodes.forEach((node, index) => {
      if (index < displayIndex) {
        labelText.appendChild(node);
        return;
      }

      if (node.nodeType === 3) {
        if (node.textContent.trim().length === 0) {
          return;
        }

        const affix = document.createElement('span');
        affix.className = 'slider_value-affix';
        affix.textContent = node.textContent;
        valueGroup.appendChild(affix);
        return;
      }

      valueGroup.appendChild(node);
    });

    label.replaceChildren(labelText, valueGroup);
    label.classList.add('slider_label-row');
    label.dataset.sliderValueLayout = 'ready';
  }

  function prepare(root = document) {
    root.querySelectorAll('[data-slider-value], [data-slider-label]').forEach(prepareSliderValueLabel);
    root.querySelectorAll('[data-parameter-actions]').forEach(group => {
      const style = group.dataset.parameterActions;
      if (!supportsActions(style)) return;
      const header = group.querySelector('.control-header');
      if (!header || header.querySelector('.control-header-actions')) return;
      const label = document.createElement('span');
      label.className = 'control-header-label';
      label.textContent = header.textContent.trim();
      const actions = document.createElement('div');
      actions.className = 'control-header-actions';
      for (const [action, text, className] of [
        ['randomize', 'Randomize', 'control-surprise-btn'],
        ['undo', 'Undo', 'control-reset-btn control_undo-button'],
        ['reset', 'Reset', 'control-reset-btn']
      ]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = className;
        const actionLabel = document.createElement('span');
        actionLabel.className = 'parameter_action-label';
        actionLabel.textContent = text;
        if (action === 'randomize') {
          const glyph = document.createElement('span');
          glyph.className = 'parameter_action-glyph';
          glyph.setAttribute('aria-hidden', 'true');
          glyph.innerHTML = randomizeIcon;
          button.appendChild(glyph);
        }
        button.appendChild(actionLabel);
        if (action === 'undo') {
          // Reserve the real button in the initial chrome. History setup only
          // binds it later, so Randomize never moves when the renderer is ready.
          const option = Array.from(root.querySelector('#style-select')?.options || [])
            .find(item => item.value === style);
          const styleLabel = option?.textContent.trim() || style;
          button.dataset.randomizeUndo = style;
          button.disabled = true;
          button.title = 'Available after Randomize, until your next edit';
          button.setAttribute('aria-label', `Undo last ${styleLabel} randomization`);
        } else {
          button.dataset.parameterAction = action;
          button.dataset.parameterStyle = style;
          button.setAttribute('aria-label', `${text} ${style} parameters`);
          button.addEventListener('click', event => {
            event.preventDefault();
            if (callbacks[action]) {
              callbacks[action](style);
              feedback(button, action);
            } else pendingActions.push({ action, style, button });
          });
        }
        actions.appendChild(button);
      }
      header.replaceChildren(label, actions);
      const summary = document.createElement('p');
      summary.className = 'parameter_summary';
      summary.dataset.parameterSummary = '';
      header.after(summary);
      fieldsFor(style, root).forEach(field => prepareFieldFeedback(field, group));
    });
    scope.SidebarSections?.prepare(root);
    prepareGroupTransition(root);
    refresh(root);
  }
  function prepareGroupTransition(root) {
    const select = root.querySelector('#style-select');
    if (transitionBound || !select?.addEventListener || !scope.matchMedia) return;
    transitionBound = true;
    let lastStyle = select.value;
    let animation;
    let frame;
    const reduced = scope.matchMedia('(prefers-reduced-motion: reduce)');
    const cancel = () => { animation?.cancel(); scope.cancelAnimationFrame(frame); };
    reduced.addEventListener('change', event => { if (event.matches) cancel(); });
    select.addEventListener('change', () => {
      if (select.value === lastStyle) return;
      lastStyle = select.value;
      cancel();
      if (reduced.matches) return;
      // Reveal the whole group together after its controls synchronize. Values,
      // layout and input remain immediate; no stagger or movement is introduced.
      frame = scope.requestAnimationFrame(() => {
        const group = root.querySelector(`[data-parameter-actions="${select.value}"]`);
        if (group?.animate && group.getClientRects().length) {
          animation = group.animate([{ opacity: 0.8 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
        }
      });
    });
  }
  function bindActions(nextCallbacks) {
    callbacks = nextCallbacks;
    runtimeReady = true;
    refresh();
    // Apply an intentional early click once setup finishes; never install duplicate handlers.
    while (pendingActions.length) {
      const { action, style, button } = pendingActions.shift();
      if (callbacks[action]) { callbacks[action](style); feedback(button, action); }
    }
  }
  scope.ParameterControls = { prepareSliderValueLabel, prepare, bindActions, capabilities, supportsActions, fieldsFor,
    isDefaultField, defaultValueLabel, refresh, refreshStyle, feedback, cancelFeedback };
})(typeof window !== 'undefined' ? window : globalThis);
