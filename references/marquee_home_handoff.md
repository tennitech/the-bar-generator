# Marquee, native Home and selected-color intro

## Runtime behavior

`js/utils/marqueeCatalog.js` lists all 21 implemented families; unfinished Music,
Data Graph and Truss are excluded. Repeating rows use SVG stills from
`buildCurrentBarOnlySVG()`, the actual shared preview/export geometry. Samples
use authored default controls, reduced motion, white source mode and the
canonical initial packing seed 1. The Artemis still retains its supplied vector
source. The splash uses exact black, without a radial gradient. The Home
route and its marquee alias fit horizontal lanes to the visible viewport and
vary autoplay speed from 8 to 29.6 CSS px/s at the reference scale.
The gentlest rows drift at 8, 10.4 and 12.8 CSS px/s. The clip
applies at the viewport edge. The individual SVG design viewports and export timing are
independent of lane placement and scroll speed.

Hover a bar to reveal a Geist Mono label and right arrow beside its left
edge. The label fits in the gap and links to the sample's generator URL.
Mouse clicks on the bar still open the generator directly. Touch users
tap to open the label and tap it to navigate. Keyboard users Tab to Browse
bar designs, use the left and right arrow keys to choose a sample, then
press Enter. Escape dismisses the label.

The header mark is an ordinary `a href="./"` named `RPI — Home`; the routed base
resolves the site root. There is no click/key interception. Artwork ink is
separate from softer interface text neutrals, with exact black/white artwork.

## Deliberate intro gesture

Hold the title for 1.824–6 seconds, release, then tap twice within 2.4 seconds.
The compact Design controls heading supports the same pointer gesture. Movement
above 12 px, cancellation, outside presses, focus loss and page hiding reset it.
Keyboard users can type `rpi1824` without modifiers outside editable/interactive
controls, with no gap above 2.4 seconds. Ordinary clicks do not open the intro.
The title is not an extra normal Tab stop and Home never acts as the secret.

The intro captures the selected artwork ink. Black receives a white contrasting
surface; other inks receive black. Mission Control keeps its separate #f4f7fb
artwork ink. Reduced motion remains respected; deliberate one-time playback does
not persist an override. Close restores the appropriate visible prior focus.
Background sidebar handlers do not react to pointer input inside the modal.
Lazy loading can retry, unavailable session storage has a fallback, and frame
messages require the exact same origin and current iframe window.

## Verification and maintenance

```sh
RPI_SITE_URL=http://127.0.0.1:8000 RPI_MARQUEE_CHECK=1 node scripts/generateMarqueeAssets.js
RPI_SITE_URL=http://127.0.0.1:8000 RPI_BROWSER=chromium node scripts/marqueeHomeSmoke.js
RPI_SITE_URL=http://127.0.0.1:8000 RPI_BROWSER=webkit node scripts/marqueeHomeSmoke.js
```

The [desktop](review-images/marquee-mono-label/desktop.png) and
[phone](review-images/marquee-mono-label/phone.png) label crops show visible
width alignment with project-generated samples in Chromium. The release uses
the bundled RPIGeist Mono font and keeps the existing catalog.

The [desktop crop](review-images/horizontal-marquee/desktop.png) and
[phone crop](review-images/horizontal-marquee/phone.png) show the
December 8 horizontal layout at 1200 × 720 and 390 × 844 in Chromium.
Both capture the live preview with reduced motion. The selected crops
contain project-generated samples. See the recorded browser checks for
full-viewport coverage and speed measurements.

Omit `RPI_MARQUEE_CHECK` only when intentionally refreshing representative product
samples after reviewed default/geometry changes. Verification requires identical
SVG structure/text; numeric coordinates allow only 1e-10 reference-unit drift
for cross-host floating-point serialization. It never refits geometry or changes
the actual model. The Circles capture explicitly asserts the canonical seed.

Chromium's cached `page.url()` was stale for one native background-tab fixture;
actual document location, title, loaded home landmark and screenshot established
correct native navigation without an application workaround. Evidence and scope:
[feature validation](review-images/marquee-home/validation.md) and
[combined release QA](bar24_26_integration_qa.md).

Existing RPI, font, artwork and gradient approval questions remain open. Source
capture and passing software checks do not grant asset or institutional approval.
