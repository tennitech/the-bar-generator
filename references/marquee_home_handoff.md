# Marquee, native Home and selected-color intro

## Runtime behavior

Both launcher routes read the editor's current enabled, routable options.
Options in Under Construction stay in the editor until they move to a
released category. An SVG-only editor frame uses the same Randomize
action, snapshot serializer and `buildCurrentBarOnlySVG()` renderer as the
workspace. Each fresh load prepares separate settings for the visible
configurable tiles. The sampler prefers a different recent appearance
when the style offers a small discrete set of variations. Circles Gradient
uses its canonical reference treatment pending the existing contextual
review. Fixed designs and the supplied Artemis vector keep their
authored artwork.

Lanes keep a small offscreen buffer and shuffle the family order in
successive blocks. Upcoming tiles receive another editor capture before
coming into view. A visible tile retains its artwork and editor link
together, including when a rapid drag overtakes the offscreen buffer.
The sampler serializes requests and the launcher releases each generated
SVG URL when its tile leaves the buffer. Between column boundaries,
steady scrolling updates only one transform per lane. The ten speeds
are shuffled on each load and span 2.4–20 CSS px/s at the reference scale.
The viewport clips the rows horizontally. Row centers divide its height into
equal lanes, with half the gap between bars at each vertical edge.
Artwork geometry and export timing use their existing generators.

Hover a bar to reveal a Geist Mono label and right arrow beside its left
edge. The label fits in the gap and links to the sample's generator URL.
A horizontal trackpad swipe dismisses the hover label and moves that lane,
including its native momentum. After the lane settles, the title returns
for the bar under the pointer. Click or tap a bar to open that sample in
the generator. On touchscreens, swipe to browse the rows. Keyboard users Tab to Browse
bar designs, use the left and right arrow keys to choose a sample, then
press Enter. Escape dismisses the label.

The generator header has one Back to launcher link. Its relative URL resolves
to the site root from the direct shell and routed entries. The artwork appears
in the main preview and the export chooser.

## Deliberate intro gesture

Open More options in the generator sidebar and choose Why not… to
launch the intro. Keyboard users can also type `rpi1824` without modifiers
outside editable and interactive controls, with no gap above 2.4 seconds.

The intro captures the selected artwork ink. Black receives a white contrasting
surface; other inks receive black. Mission Control keeps its separate #f4f7fb
artwork ink. Reduced motion remains respected; deliberate one-time playback does
not persist an override. Close restores the appropriate visible prior focus.
Background sidebar handlers do not react to pointer input inside the modal.
Lazy loading can retry, unavailable session storage has a fallback, and frame
messages require the exact same origin and current iframe window.

## Verification and maintenance

```sh
RPI_SITE_URL=http://127.0.0.1:8000 RPI_BROWSER=chromium node scripts/marqueeSamplesSmoke.js
RPI_SITE_URL=http://127.0.0.1:8000 RPI_BROWSER=webkit node scripts/marqueeSamplesSmoke.js
RPI_SITE_URL=http://127.0.0.1:8000 RPI_BROWSER=chromium node scripts/marqueeHomeSmoke.js
RPI_SITE_URL=http://127.0.0.1:8000 RPI_BROWSER=webkit node scripts/marqueeHomeSmoke.js
```

The [desktop](review-images/marquee-mono-label/desktop.png) and
[phone](review-images/marquee-mono-label/phone.png) label crops show visible
width alignment with project-generated samples in Chromium. The launcher uses
the bundled RPIGeist Mono font.

The [desktop crop](review-images/horizontal-marquee/desktop.png) and
[phone crop](review-images/horizontal-marquee/phone.png) show the
December 8 horizontal layout at 1200 × 720 and 390 × 844 in Chromium.
Both capture the live preview with reduced motion. The selected crops
contain project-generated samples. See the recorded browser checks for
full-viewport coverage and speed measurements.

The browser sample check compares captured artwork with the editor opened
from its link. SVG structure and text must match. Numeric coordinates may
differ by up to 1e-10 reference units for floating-point serialization.
The historical catalog and capture script preserve the original fixture
set. They are outside the launcher runtime.

Chromium's cached `page.url()` was stale for one native background-tab fixture;
actual document location, title, loaded home landmark and screenshot established
correct native navigation without an application workaround. Evidence and scope:
[feature validation](review-images/marquee-home/validation.md) and
[combined release QA](bar24_26_integration_qa.md).

Existing RPI, font, artwork and gradient approval questions remain open. Source
capture and passing software checks do not grant asset or institutional approval.
