/* One SVG-only editor serves the initial inventory and incoming tiles. */
(function (scope) {
  function getLauncherOptions(options, routableStyles) {
    return Array.from(options).filter(option => routableStyles.has(option.value)
      && !option.disabled && !option.parentElement?.disabled
      && option.parentElement?.label !== 'Under Construction');
  }

  function imageSample({ value, label, href, svg, variable }) {
    return { value, label, href, variable,
      path: URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    };
  }

  function load() {
    return new Promise((resolve, reject) => {
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.src = 'generator/index.html?launcherSamples=1&colorMode=white&v=20261209-quiet-parameter-controls';

      function fail(error) {
        clearTimeout(timer);
        frame.remove();
        reject(error);
      }
      const timer = setTimeout(() => fail(new Error('Bar samples timed out.')), 8000);
      frame.addEventListener('load', async () => {
        try {
          const editor = frame.contentWindow;
          const samples = await editor.captureLauncherSamples(getLauncherOptions);
          if (!frame.isConnected) return;
          if (!samples.length) throw new Error('No launcher samples are available.');

          let queue = Promise.resolve();
          function generate(value, isCurrent) {
            // Yield between tiles and skip the work if the slot was recycled.
            // The editor controls can render only one configuration at a time.
            const request = queue.then(async () => {
              await new Promise(next => setTimeout(next, 0));
              if (!isCurrent()) return null;
              const sample = await editor.captureLauncherVariation(value);
              return isCurrent() ? imageSample(sample) : null;
            });
            queue = request.catch(() => {});
            return request;
          }

          clearTimeout(timer);
          resolve({ samples: samples.map(imageSample), generate, preparing: true, usedSeeds: new Set() });
        } catch (error) {
          fail(error);
        }
      }, { once: true });
      document.body.append(frame);
    });
  }

  const api = { load, getLauncherOptions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else scope.MarqueeSamples = api;
})(typeof window !== 'undefined' ? window : globalThis);
