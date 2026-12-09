/* Archived launcher captures. Retained for reproducing historical artwork
   and compatibility tests. The live launcher uses marqueeSamples.js. */
(function (scope) {
  // Deliberately bounded, real controls, not arbitrary decorative mutations.
  // Fixed-art families retain their sole canonical sample. Circle packing keeps
  // seed 1: that seed is reproducible via plain query links, unlike share hashes.
  const configurations = {
    // Wider, spaced marks retain a visible core during subpixel scrolling.
    ruler: [
      'rulerRepeats=6&rulerUnits=2&rulerThickness=2',
      'rulerRepeats=8&rulerUnits=4&rulerThickness=2.8',
      'rulerRepeats=10&rulerUnits=2&rulerThickness=2.2'
    ],
    ticker: ['tickerRepeats=12&tickerRatio=3&tickerWidthRatio=2', 'tickerRepeats=24&tickerRatio=4&tickerWidthRatio=3'],
    binary: ['binaryText=1824', 'binaryText=WHY+NOT'],
    waveform: ['waveformType=1&waveformNote=36', 'waveformType=0&waveformNote=60'],
    circles: ['circlesFill=fill&circlesDensity=35&circlesSizeVariation=60', 'circlesFill=stroke&circlesDensity=75&circlesSizeVariation=35'],
    numeric: ['numericSource=formula&numericFormula=e&numericMode=dotmatrix', 'numericSource=formula&numericFormula=phi&numericMode=dotmatrix'],
    nucleotide: [
      'nucleotideSequence=ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCGCTGCTGGCCCTCTG',
      'nucleotideSequence=ATGGCCCTGTGGATGCGCCTCCTGCCCCTGCTGGCGCTGCTGGCCCTCTG&nucleotideVariant=backbone',
      'nucleotideSequence=ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGG'
    ],
    morse: ['morseText=1824', 'morseText=WHY+NOT'],
    'circles-gradient': ['circlesGradientVariant=2', 'circlesGradientVariant=3'],
    grid: ['gridVariant=2', 'gridVariant=3'],
    'neural-network': ['neuralNetworkHiddenLayers=2&neuralNetworkUnits=4&neuralNetworkSeed=7', 'neuralNetworkHiddenLayers=4&neuralNetworkUnits=5&neuralNetworkSeed=13&neuralNetworkConnectivity=local'],
    'triangle-grid': ['triangleGridVariant=1', 'triangleGridVariant=3'],
    triangles: ['trianglesDirection=up-left&trianglesCount=8', 'trianglesDirection=up-right&trianglesCount=20'],
    'wave-quantum': ['quantumPhase=0.125', 'quantumPhase=0.375']
  };
  const entries = [
    ['solid', 'Solid'], ['ruler', 'Ruler'], ['ticker', 'Ticker'],
    ['binary', 'Binary'], ['waveform', 'Waveform'], ['circles', 'Circles'],
    ['nucleotide', 'Nucleotide'], ['numeric', 'Numeric'], ['morse', 'Morse Code'],
    ['circles-gradient', 'Circles Gradient'],
    ['grid', 'Grid'],
    ['neural-network', 'Neural Network'], ['triangle-grid', 'Triangle Grid'],
    ['triangles', 'Triangles'], ['fibonacci-sequence', 'Fibonacci Sequence'],
    ['union', 'Union'], ['wave-quantum', 'Ring Wavefunction'],
    ['runway', 'Runway — RPI Flying Club'], ['lunar', 'Artemis II']
  ].map(([value, label]) => {
    const queries = ['ruler', 'nucleotide'].includes(value) ? configurations[value] : ['', ...(configurations[value] || [])];
    const variants = queries.map((query, variant) => Object.freeze({
      value, label, query, variant,
      path: `assets/images/marquee-bars/${value}${variant ? `-${variant}` : ''}.svg?v=${value === 'nucleotide' ? '20261104-nucleotide-minimum' : value === 'circles-gradient' && variant === 0 ? '20261104-gradient-reference' : value === 'ruler' ? '20261208-ruler-scroll' : value === 'binary' ? '20261103-binary-seams' : value === 'ticker' ? '20261201-ticker-span' : '20261103-configurations'}`
    }));
    return Object.freeze({ ...variants[0], variants: Object.freeze(variants) });
  });
  const samples = Object.freeze(entries.flatMap(entry => entry.variants));
  // Inject randomness for reproducible tests. Independent loads may repeat a
  // sample by chance; no storage, history, timers or background work is needed.
  function selectEntries(random = Math.random) {
    const selected = entries.map(entry => entry.variants[Math.floor(random() * entry.variants.length)]);
    for (let index = selected.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [selected[index], selected[other]] = [selected[other], selected[index]];
    }
    return selected;
  }
  const api = Object.freeze({ entries: Object.freeze(entries), samples, selectEntries });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  scope.MarqueeCatalog = api;
})(typeof window !== 'undefined' ? window : globalThis);
