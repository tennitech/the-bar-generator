/* A sequence encoding, not a molecular structure diagram. See nucleotide_bar.md. */
(function (scope) {
  const MIN_BASES = 30, MAX_BASES = 50;
  const presets = Object.freeze([
    {
      label: 'frq · Fungal circadian clock',
      sequence: 'GTACTTCCTGACGACCATTTTGTGATGCTCGTCACCACTCGCCGCGTC',
      accession: 'XM_011396823.1',
      transcriptStart: 3363,
      studyUrl: 'https://www.nature.com/articles/s41467-024-47761-z'
    },
    {
      label: 'NRS1 · Baker’s yeast',
      sequence: 'ATGGATATGCTTCATAATAAATGTAGTGATGCTATCAAAAGCACCTCCAA',
      accession: 'NM_001181940.1',
      transcriptStart: 1,
      studyUrl: 'https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.3001548'
    },
    {
      label: 'APP · Human amyloid precursor',
      sequence: 'GTGGGCGGTGTTGTCATAGCGACAGTGATCGTCATCACCTTGGTGATG',
      accession: 'NM_000484.4',
      transcriptStart: 2269,
      studyUrl: 'https://www.nature.com/articles/ncomms4037'
    }
  ]);
  const DEFAULT_SEQUENCE = presets[0].sequence;
  function letters(value) { return String(value ?? '').toUpperCase().replace(/[^ATCGU]/g, ''); }
  function normalize(value) { return letters(value).slice(0, MAX_BASES); }
  function svg({ sequence = DEFAULT_SEQUENCE, variant = 'separate', x = 0, y = 0, width = 250, height = 18, fill = 'currentColor', preview = false } = {}) {
    const bases = normalize(sequence);
    const slots = Math.max(MIN_BASES, bases.length);
    if (!bases && !preview) return '';
    // Keep the 30-slot gap at every count; shrink teeth to fit extra bases.
    const pitch = width / slots;
    const gap = width / MIN_BASES * .16;
    const w = pitch - gap, radius = Math.min(w / 2, height * .175);
    const left = x;
    const bottom = y + height, shoulder = bottom - radius;
    let result = variant === 'backbone' ? `<rect x="${left}" y="${y}" width="${pitch * bases.length}" height="${height / 3}" fill="${fill}"/>` : '';
    for (let i = 0; i < bases.length; i++) {
      const a = left + pitch * i + (pitch - w) / 2, b = a + w, mid = (a + b) / 2;
      let end;
      if (bases[i] === 'A') end = `L${b} ${shoulder} Q${b} ${bottom} ${mid} ${bottom} Q${a} ${bottom} ${a} ${shoulder}`;
      else if (bases[i] === 'T' || bases[i] === 'U') end = `L${b} ${bottom} Q${mid} ${bottom - radius * 2} ${a} ${bottom}`;
      else if (bases[i] === 'G') end = `L${b} ${shoulder} L${mid} ${bottom} L${a} ${shoulder}`;
      else end = `L${b} ${bottom} L${mid} ${shoulder} L${a} ${bottom}`;
      result += `<path data-base="${bases[i]}" d="M${a} ${y} H${b} ${end} Z" fill="${fill}"/>`;
    }
    if (preview) {
      for (let i = bases.length; i < slots; i++) {
        const a = left + pitch * i + (pitch - w) / 2;
        result += `<rect data-placeholder="true" x="${a + .2}" y="${y + .2}" width="${Math.max(0, w - .4)}" height="${Math.max(0, height - .4)}" fill="none" stroke="${fill}" stroke-width="0.4" stroke-dasharray="1.4 1.2" opacity="0.65"/>`;
      }
    }
    return result;
  }
  function exportBlocker(root) {
    if (root?.querySelector('#style-select')?.value !== 'nucleotide') return '';
    const remaining = MIN_BASES - normalize(root.querySelector('#nucleotide-input')?.value).length;
    return remaining > 0 ? `Add ${remaining} ${remaining === 1 ? 'base' : 'bases'} to export. 30 bases minimum; 50 maximum.` : '';
  }
  function syncControls(root, edited = false) {
    const input = root.querySelector('#nucleotide-input');
    if (!input) return;
    clearLimit(root);
    const original = input.value;
    const start = input.selectionStart, end = input.selectionEnd;
    const normalized = normalize(original);
    if (normalized !== original) {
      input.value = normalized;
      if (start !== null && end !== null) input.setSelectionRange?.(normalize(original.slice(0,start)).length, normalize(original.slice(0,end)).length);
    }
    input.maxLength = MAX_BASES;
    const count = input.value.length;
    const index = count >= MIN_BASES ? presets.findIndex(preset => preset.sequence.startsWith(input.value)) : -1;
    root.querySelector('#nucleotide-preset').value = index < 0 ? 'custom' : String(index);
    const source = root.querySelector('#nucleotide-source');
    source.replaceChildren();
    if (index >= 0) {
      const { accession, transcriptStart, studyUrl } = presets[index];
      const transcriptEnd = transcriptStart + count - 1;
      const document = root.ownerDocument || root;
      const study = document.createElement('a');
      study.href = studyUrl;
      study.textContent = 'RPI study';
      const excerpt = document.createElement('a');
      excerpt.href = `https://www.ncbi.nlm.nih.gov/nuccore/${accession}?report=fasta&from=${transcriptStart}&to=${transcriptEnd}`;
      excerpt.textContent = `${accession}, bases ${transcriptStart}–${transcriptEnd}`;
      for (const link of [study, excerpt]) {
        link.className = 'nucleotide_source-link';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      source.append(study, ' · ', excerpt);
    } else source.textContent = 'Custom sequence; no gene identity is inferred.';
    const status = root.querySelector('#nucleotide-status');
    const remaining = Math.max(0, MIN_BASES - count);
    const notice = /T/.test(input.value) && /U/.test(input.value) ? ' Mixed DNA/RNA letters.'
      : edited && original.toUpperCase() !== input.value ? ' Only A, T, C, G and U are kept.' : '';
    const readiness = remaining ? `Add ${remaining} to export.`
      : count === MAX_BASES ? 'Maximum reached. Ready to export.' : 'Ready to export.';
    status.textContent = `${count}/50 bases. ${readiness}${notice}`;
    const progress = root.querySelector('#nucleotide-progress');
    if (progress) {
      progress.max = MAX_BASES; progress.value = count;
      progress.setAttribute('aria-valuetext', `${count} bases entered; ${remaining ? `${remaining} more needed` : count === MAX_BASES ? 'maximum reached; ready to export' : 'ready to export'}`);
    }
    const control = root.querySelector('#nucleotide-sequence-control');
    if (control) {
      const wasReady = control.getAttribute('data-ready');
      const ready = remaining === 0;
      control.setAttribute('data-ready', String(ready));
      if (!ready) control.classList.remove('is-newly-ready');
      else if (wasReady === 'false' && !scope.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
        control.classList.add('is-newly-ready');
        control.addEventListener('animationend', () => control.classList.remove('is-newly-ready'), { once: true });
      }
    }
  }
  const inputStates = new WeakMap();
  function clearLimit(root) {
    const input = root.querySelector('#nucleotide-input');
    scope.InputLimitFeedback?.clear(input);
    const state = inputStates.get(input);
    if (state) {
      clearTimeout(state.flashTimer); state.flashTimer = null;
      clearTimeout(state.noticeTimer); state.noticeTimer = null;
    }
    root.querySelector('#nucleotide-sequence-control')?.classList.remove('is-limit-error');
    const error = root.querySelector('#nucleotide-limit-error');
    if (error) { error.hidden = true; error.textContent = ''; }
  }
  function signalLimit(root) {
    const input = root.querySelector('#nucleotide-input');
    if (scope.InputLimitFeedback) {
      scope.InputLimitFeedback.signal(input, '50-base limit. Remove a base before adding another.');
      return;
    }
    const state = inputStates.get(input);
    const control = root.querySelector('#nucleotide-sequence-control');
    const error = root.querySelector('#nucleotide-limit-error');
    if (error?.hidden) { error.textContent = '50-base limit. Remove a base before adding another.'; error.hidden = false; }
    if (!control || !state) return;
    clearTimeout(state.flashTimer);
    clearTimeout(state.noticeTimer);
    control.classList.remove('is-limit-error');
    // Restart feedback only after an explicit rejected edit, never during idle.
    void control.offsetWidth;
    control.classList.add('is-limit-error');
    state.flashTimer = setTimeout(() => { control.classList.remove('is-limit-error'); state.flashTimer = null; }, 650);
    state.noticeTimer = setTimeout(() => {
      if (error) { error.hidden = true; error.textContent = ''; }
      state.noticeTimer = null;
    }, 4000);
  }
  function bindInput(root, onEdit) {
    const input = root.querySelector('#nucleotide-input');
    if (!input) return;
    if (inputStates.has(input)) { inputStates.get(input).onEdit = onEdit; return; }
    const state = { onEdit, composing: false, compositionValue: null, flashTimer: null, noticeTimer: null };
    inputStates.set(input, state);
    const handleInput = () => {
      const overflow = letters(input.value).length > MAX_BASES;
      state.onEdit();
      if (overflow) signalLimit(root);
    };
    const insert = raw => {
      const text = letters(raw);
      const start = input.selectionStart ?? input.value.length, end = input.selectionEnd ?? start;
      const available = Math.max(0, MAX_BASES - (input.value.length - (end - start)));
      const accepted = text.slice(0,available);
      if (accepted || end > start) {
        input.setRangeText(accepted, start, end, 'end');
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (text.length > available) signalLimit(root);
    };
    input.addEventListener('beforeinput', event => {
      if (state.composing || event.isComposing || !event.inputType?.startsWith('insert') || event.data == null) return;
      const selected = (input.selectionEnd ?? 0) - (input.selectionStart ?? 0);
      if (letters(input.value).length - selected + letters(event.data).length > MAX_BASES && event.cancelable) {
        event.preventDefault(); insert(event.data);
      }
    });
    // WebKit can enforce maxlength before emitting beforeinput. Keep the same
    // feedback for an ordinary key attempt, while allowing shortcuts and edits.
    input.addEventListener('keydown', event => {
      if (state.composing || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || !/^[ATCGU]$/i.test(event.key)) return;
      const selected = (input.selectionEnd ?? 0) - (input.selectionStart ?? 0);
      if (letters(input.value).length - selected >= MAX_BASES) {
        event.preventDefault(); signalLimit(root);
      }
    });
    input.addEventListener('paste', event => {
      if (!event.clipboardData) return;
      event.preventDefault(); insert(event.clipboardData.getData('text/plain'));
    });
    input.addEventListener('blur', () => clearLimit(root));
    input.addEventListener('compositionstart', () => { state.composing = true; });
    input.addEventListener('compositionend', () => { state.composing = false; handleInput(); state.compositionValue = input.value; });
    input.addEventListener('input', event => {
      if (state.composing || event.isComposing) return;
      const duplicateCommit = state.compositionValue !== null && state.compositionValue === input.value;
      state.compositionValue = null;
      if (!duplicateCommit) handleInput();
    });
  }
  const api = { MIN_BASES, MAX_BASES, DEFAULT_SEQUENCE, presets, normalize, svg, syncControls, exportBlocker, bindInput };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  scope.NucleotidePattern = api;
})(typeof window !== 'undefined' ? window : globalThis);
