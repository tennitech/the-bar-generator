(function (globalScope) {
  const AVAILABLE_STYLE_VALUES = new Set([
    'solid', 'ruler', 'ticker', 'binary', 'waveform', 'circles',
    'numeric', 'morse', 'nucleotide', 'circles-gradient', 'grid',
    'neural-network', 'triangle-grid', 'triangles',
    'fibonacci-sequence', 'union', 'wave-quantum', 'well-modes', 'rabi',
    'runway', 'lunar', 'truss', 'music', 'graph'
  ]);

  // Availability for testing does not promote a bar into the Home catalog.
  const UNDER_CONSTRUCTION_STYLE_VALUES = new Set(['music', 'graph', 'truss', 'well-modes', 'rabi']);

  const UNAVAILABLE_STYLE_VALUES = new Set([
  ]);

  const ROUTABLE_STYLE_VALUES = new Set(
    Array.from(AVAILABLE_STYLE_VALUES).filter(style => !UNAVAILABLE_STYLE_VALUES.has(style))
  );

  const GENERATOR_QUERY_KEYS = new Set([
    'style',
    'colorMode',
    'wellN1', 'wellN2', 'wellPopulation', 'wellPhase', 'wellSpeed', 'wellReverse',
    'rabiDetuning', 'rabiSpan', 'rabiPhase', 'rabiSpeed', 'rabiReverse',
    'binaryText',
    'morseText', 'nucleotideSequence', 'nucleotideVariant',
    'numericSource',
    'numericFormula',
    'numericValue',
    'numericMode',
    'circlesGradientVariant', 'circlesGradientColumns', 'circlesGradientRows', 'circlesGradientSize',
    'circlesGradientContrast', 'circlesGradientStagger', 'circlesGradientReverse',
    'gradientVariant', 'gradientSpeed', 'gradientReverse',
    'gridVariant',
    'linesVariant',
    'pointConnectVariant',
    'neuralNetworkHiddenLayers', 'neuralNetworkUnits', 'neuralNetworkInput',
    'neuralNetworkSeed', 'neuralNetworkConnectivity', 'neuralNetworkActivation',
    'triangleGridVariant', 'triangleGridRows', 'triangleGridDensity', 'triangleGridStroke', 'triangleGridStagger',
    'triangleGridLoop', 'triangleGridSpeed',
    'trianglesVariant',
    'trianglesDirection',
    'trianglesCount',
    'rulerRepeats',
    'rulerUnits',
    'rulerThickness',
    'rulerSpeed', // Legacy URLs still route to the static Ruler.
    'rulerReverse',
    'tickerRepeats',
    'tickerRatio',
    'tickerWidthRatio',
    'tickerSpeed',
    'tickerReverse',
    'waveformType',
    'waveformFrequency', // Read-only legacy migration.
    'waveformNote',
    'waveformSpeed',
    'waveformReverse',
    'waveformEnvelope',
    'waveformEnvelopeType',
    'waveformEnvelopeWaves',
    'waveformEnvelopeCenter',
    'waveformEnvelopeBipolar',
    'circlesFill',
    'circlesDensity',
    'circlesSizeVariation',
    'trussFamily',
    'trussSegments',
    'trussThickness',
    'trussDepth',
    'staffNotes',
    'staffTempo',
    'staffInstrument',
    'staffNoteShape',
    'staffReverb',
    'staffTremolo',
    'pulseText',
    'pulseIntensity',
    'graphData', 'graphData2', 'graphData3', 'graphData4', 'graphData5',
    'graphSource', 'graphVariant', 'graphDomain', 'graphWeight',
    'graphText',
    'graphText2',
    'graphText3',
    'graphText4',
    'graphText5',
    'graphMulti',
    'graphScale'
  ]);

  function normalizeStyleValue(style) {
    if (style === 'staff') return 'solid';
    if (style === 'matrix') return 'solid';
    return ROUTABLE_STYLE_VALUES.has(style) ? style : 'solid';
  }

  function normalizePathname(pathname) {
    const value = typeof pathname === 'string' && pathname ? pathname : '/';
    const normalized = value
      .replace(/\/index\.html$/, '/')
      .replace(/\/{2,}/g, '/');

    return normalized.startsWith('/') ? normalized : `/${normalized}`;
  }

  function getComparablePathname(pathname) {
    const value = typeof pathname === 'string' && pathname ? pathname : '/';
    const normalized = value.replace(/\/{2,}/g, '/');
    return normalized.startsWith('/') ? normalized : `/${normalized}`;
  }

  function toSearchParams(search) {
    if (search instanceof URLSearchParams) {
      return new URLSearchParams(search.toString());
    }

    return new URLSearchParams(typeof search === 'string' ? search.replace(/^\?/, '') : '');
  }

  function getSitePrefixSegments(pathname) {
    const parts = normalizePathname(pathname).split('/').filter(Boolean);
    const generatorIndex = parts.indexOf('generator');

    if (generatorIndex !== -1) {
      return parts.slice(0, generatorIndex);
    }

    const lastPart = parts[parts.length - 1];
    if (lastPart === 'marquee-ui.html' || lastPart === 'index.html') {
      return parts.slice(0, -1);
    }

    return parts;
  }

  function buildPathFromSegments(segments) {
    return segments.length ? `/${segments.join('/')}/` : '/';
  }

  function buildUrlFromPathAndSearch(pathname, search) {
    const params = toSearchParams(search);
    const queryString = params.toString();
    return queryString ? `${pathname}?${queryString}` : pathname;
  }

  function getGeneratorPathDetails(pathname) {
    const normalizedPath = normalizePathname(pathname);
    const parts = normalizedPath.split('/').filter(Boolean);
    const generatorIndex = parts.indexOf('generator');

    if (generatorIndex === -1) {
      return {
        generatorIndex,
        rawStyle: '',
        hasExplicitStyleSegment: false
      };
    }

    const rawStyle = parts[generatorIndex + 1] || '';
    return {
      generatorIndex,
      rawStyle,
      hasExplicitStyleSegment: Boolean(rawStyle)
    };
  }

  function getGeneratorRouteStyleFromPathname(pathname) {
    const parts = normalizePathname(pathname).split('/').filter(Boolean);
    const generatorIndex = parts.indexOf('generator');

    if (generatorIndex === -1) {
      return null;
    }

    return normalizeStyleValue(parts[generatorIndex + 1] || 'solid');
  }

  function buildGeneratorPath(style, pathname) {
    const prefixSegments = getSitePrefixSegments(pathname);
    return buildPathFromSegments([...prefixSegments, 'generator', normalizeStyleValue(style)]);
  }

  function buildGeneratorUrl(style, search, pathname) {
    const params = toSearchParams(search);
    params.delete('style');
    params.delete('trussDepth');

    const path = buildGeneratorPath(style, pathname);
    const queryString = params.toString();
    return queryString ? `${path}?${queryString}` : path;
  }

  function hasGeneratorQueryState(search) {
    const params = toSearchParams(search);
    return Array.from(params.keys()).some(key => GENERATOR_QUERY_KEYS.has(key));
  }

  function getLegacyGeneratorRedirectUrl(pathname, search) {
    const params = toSearchParams(search);
    const { generatorIndex, rawStyle, hasExplicitStyleSegment } = getGeneratorPathDetails(pathname);
    const currentUrl = buildUrlFromPathAndSearch(getComparablePathname(pathname), params);

    if (generatorIndex !== -1) {
      const style = normalizeStyleValue(hasExplicitStyleSegment ? rawStyle : (params.get('style') || 'solid'));
      const canonicalUrl = buildGeneratorUrl(style, params, pathname);
      return canonicalUrl !== currentUrl ? canonicalUrl : null;
    }

    if (!hasGeneratorQueryState(params)) {
      return null;
    }

    const style = normalizeStyleValue(params.get('style') || 'solid');
    const canonicalUrl = buildGeneratorUrl(style, params, pathname);
    return canonicalUrl !== currentUrl ? canonicalUrl : null;
  }

  const api = {
    AVAILABLE_STYLE_VALUES,
    UNAVAILABLE_STYLE_VALUES,
    UNDER_CONSTRUCTION_STYLE_VALUES,
    ROUTABLE_STYLE_VALUES,
    GENERATOR_QUERY_KEYS,
    normalizeStyleValue,
    getGeneratorRouteStyleFromPathname,
    buildGeneratorPath,
    buildGeneratorUrl,
    hasGeneratorQueryState,
    getLegacyGeneratorRedirectUrl
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  globalScope.GeneratorRoutes = api;
})(typeof window !== 'undefined' ? window : globalThis);
