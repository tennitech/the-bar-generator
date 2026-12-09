/* Capture the current editor once, then reuse one SVG URL per bar design. */
(function (scope) {
  function getLauncherOptions(options, routableStyles) {
    return Array.from(options).filter(option => routableStyles.has(option.value)
      && !option.disabled && !option.parentElement?.disabled
      && option.parentElement?.label !== 'Under Construction');
  }

  function load() {
    return new Promise((resolve, reject) => {
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.src = 'generator/index.html?launcherSamples=1&colorMode=white';

      const finish = (callback, result) => {
        clearTimeout(timer);
        frame.remove();
        callback(result);
      };
      const timer = setTimeout(() => finish(reject, new Error('Bar samples timed out.')), 8000);
      frame.addEventListener('load', async () => {
        try {
          const samples = await frame.contentWindow.captureLauncherSamples(getLauncherOptions);
          if (!frame.isConnected) return;
          finish(resolve, samples.map(({ value, label, href, svg }) => ({
            value, label, href,
            path: URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
          })));
        } catch (error) {
          finish(reject, error);
        }
      }, { once: true });
      document.body.append(frame);
    });
  }

  const api = { load, getLauncherOptions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.MarqueeSamples = api;
})(typeof window !== 'undefined' ? window : globalThis);
