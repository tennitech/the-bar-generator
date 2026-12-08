// Descriptions explain the implemented pattern; source records live in references/bar_information_cards.md.
(function (globalScope) {
  const descriptions = {
  "graph": {
    "title": "Data Graph",
    "text": "Plot numeric samples as lines, steps, columns or dots. Each series uses equal sample-index spacing and the same Y range; Columns includes zero. Examples are mathematical values, not measurements. No units or timestamps are inferred. Under Construction for testing."
  },
  "truss": {
    "title": "Truss",
    "text": "Compare four bracing patterns across a fixed span. Warren zigzag alternates diagonals; Pratt slopes down toward the center, Howe slopes up, and X-braced crosses each bay. Adjust panel count, depth and drawing weight. These are schematic connections, not a structural analysis: no loads, supports, materials or member forces are modeled."
  },
  "nucleotide": {
    "title": "Nucleotide",
    "summary": "Different shapes represent paired bases in a sequence.",
    "text": "Encode 30–50 bases to export. Dashed outlines show missing bases. Shapes represent A–T/U and C–G pairing, not standard molecular symbols. Presets are transcript excerpts, not complete genes."
  },
  "music": {
    "title": "Music",
    "text": "A piano-roll score: height encodes pitch and length encodes duration, with gaps for rests. Build a phrase from C4 to C5, change its shapes or preview synthesized audio. Tempo and effects affect sound only; exports stay static and silent."
  },
  "solid": {
    "title": "Solid",
    "summary": "One continuous shape fills the bar.",
    "text": "One continuous shape fills the bar. A quiet starting point for the official mark."
  },
  "ruler": {
    "title": "Ruler",
    "summary": "Long marks show whole units, with shorter marks between them.",
    "text": "Whole units have the longest marks; divisions split them equally. Adjust units, divisions and thickness. This stationary, dimensionless scale does not measure physical screen length."
  },
  "ticker": {
    "title": "Ticker",
    "summary": "Each repeat pairs one bottom tick with a group of top ticks.",
    "text": "Each repeat has one bottom tick. Top Ticks sets how many ticks sit above it. Bottom Span sets how far the bottom tick reaches across the top ticks and the spaces between them. The pattern does not measure time or distance."
  },
  "binary": {
    "title": "Binary",
    "summary": "Text is encoded as binary digits using UTF-8.",
    "text": "Encode up to 10 characters as UTF-8 bytes, most-significant bit first. Rejected text hides the bar until corrected."
  },
  "morse": {
    "title": "Morse Code",
    "summary": "Dots and dashes encode text using International Morse code.",
    "text": "Encode up to 10 characters as International Morse code with standard relative timing. Accents are simplified; unsupported characters are omitted. Rejected text hides the bar until corrected."
  },
  "waveform": {
    "title": "Waveform",
    "summary": "A synthesized note is drawn as a waveform.",
    "text": "Choose a note from C1 to C6. The scope shows whole periods of the synthesized signal with an adaptive time window. Notes use equal temperament at A4 = 440 Hz."
  },
  "circles": {
    "title": "Circles",
    "summary": "Circles of different sizes pack into the available space.",
    "text": "A best-candidate packing process tests circle positions and scores the space around them, then fills smaller gaps. Circle area follows πr². Density and size variation control the search; the result is a geometric arrangement, not a mathematically optimal packing."
  },
  "numeric": {
    "title": "Numeric",
    "summary": "Columns of dots encode the digits of a number.",
    "text": "Encode a decimal value or formula approximation as dots. The number of dots per column refers to the numeral. A lone dot at the bottom of the column represents a decimal point."
  },
  "neural-network": {
    "title": "Neural Network",
    "summary": "Nodes and links show how an untrained model combines its inputs.",
    "text": "What changes when a network gets wider or deeper? Three inputs feed an untrained feedforward model with two outputs. Nodes apply tanh or sigmoid to weighted sums; filled centers show activation and dashed links mark negative weights. Changing inputs recomputes each layer."
  },
  "circles-gradient": {
    "title": "Circles Gradient",
    "summary": "Halftone circles change size across the bar.",
    "text": "Inspired by ceramic frit on automotive glass, halftone circles create an apparent gradient in one color. Dark ceramic heats faster than clear glass during manufacturing; a gradual dot pattern softens that temperature transition and helps reduce optical distortion, or “lensing.” This pattern illustrates the idea without simulating heat flow."
  },
  "grid": {
    "title": "Grid",
    "summary": "A repeating grid divides the bar into cells and open spaces.",
    "text": "A repeating grid divides the bar into cells and open spaces. Variants change the geometry."
  },
  "triangle-grid": {
    "title": "Triangle Grid",
    "summary": "A triangular lattice fills the bar.",
    "text": "A triangular lattice fills the bar. Choose a wide, balanced or fine preset, then adjust rows, density, stroke and offset. This is geometry, not a measured material or structure."
  },
  "triangles": {
    "title": "Triangles",
    "summary": "Each cell contains one filled triangular half.",
    "text": "Each equal-width cell has one filled triangular half. Change the count or direction to vary the geometry."
  },
  "fibonacci-sequence": {
    "title": "Fibonacci Sequence",
    "summary": "Segment widths are proportional to Fibonacci numbers.",
    "text": "Segment widths follow Fibonacci values 34, 21, 13, 8, 5, 3, 2 and 1, separated by gaps. This arrangement illustrates the sequence, not a measurement from nature."
  },
  "union": {
    "title": "Union",
    "summary": "The official bar of the Rensselaer Union.",
    "text": "The official bar of the Rensselaer Union."
  },
  "well-modes": {
    "title": "Well Modes",
    "text": "Under construction, ready to explore. Two distinct stationary modes of an ideal infinite square well interfere as their relative phase changes. Mode B weight is its population; 0% and 100% give stationary eigenstates. Mirrored thickness encodes probability density at a fixed scale across the entire well. Empty endpoints and nodes are real zeros, not missing data. The mirror and 8-second beat are drawing choices, not a second spatial dimension or laboratory time."
  },
  "rabi": {
    "title": "Rabi",
    "text": "Under construction, ready to explore. An ideal driven two-level system starts in its ground state. Solid height shows excited-state probability; the hatched complement shows ground-state probability. Horizontal position represents pulse duration, not physical space. Motion slides that duration window across repeated experiments, not one particle traveling. Detuning changes both peak transfer and oscillation rate. The model uses the rotating-wave approximation and excludes relaxation and decoherence; the 8-second scan is a drawing choice."
  },
  "wave-quantum": {
    "title": "Ring Wavefunction",
    "summary": "Three phase projections of a wavefunction on an ideal ring.",
    "text": "One normalized free-particle wavefunction on an ideal periodic ring combines equal-weight modes −4, 3 and 7. Three phase projections use 0°, 60° and 120°. A scrolling coordinate view unwraps one circumference and repeats in 4.28 seconds at 1×. These phase-convention-dependent amplitudes are not particle paths, probability density or measured data. Ribbon thickness and display time are drawing choices."
  },
  "runway": {
    "title": "Runway",
    "summary": "A runway motif from the RPI Flying Club.",
    "text": "Supplied runway artwork for the RPI Flying Club. This geometric motif is not a navigation aid; inclusion here does not establish an approved organizational lockup."
  },
  "lunar": {
    "title": "Artemis II",
    "summary": "A lunar image commemorating the Artemis II mission.",
    "text": "This mark celebrates Artemis II’s splashdown on April 10, 2026, at 8:07 p.m. EDT. The graphic of the moon was sourced from BOROMIR, an open-source lunar renderer developed for NASA by RPI grad, Maeve Marshall ’23, ’24G."
  }
};

  function sync(root = document) {
    const style = root.querySelector('#style-select');
    const card = root.querySelector('#bar-information');
    if (!style || !card) return;
    const description = descriptions[style.value] || descriptions.solid;
    root.querySelector('#bar-information-title').textContent = description.title;
    root.querySelector('#bar-information-description').textContent = description.text;
    const content = root.querySelector('#bar-information-content');
    if (content && content.dataset.style !== style.value) {
      content.scrollTop = 0;
      content.dataset.style = style.value;
    }
    const artemis = root.querySelector('#artemis-information');
    if (artemis) {
      artemis.hidden = style.value !== 'lunar';
      if (artemis.hidden) artemis.open = false;
    }
  }

  globalScope.BarInformation = { descriptions, sync };
  if (typeof module !== 'undefined' && module.exports) module.exports = { descriptions, sync };
})(typeof window !== 'undefined' ? window : globalThis);
