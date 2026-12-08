# Release the Bar Generator to the RPI Brand Hub

The [Bar Generator guideline](https://brand.rpi.edu/document/4#/-/the-bar-generator)
uses RPI’s private Frontify Content Block to load the static
[GitHub Pages generator](https://tennitech.github.io/the-bar-generator/).
The block controls the embed URL, frame permissions, and how the generator fits
inside the Brand Hub.

| What changed | Where to release |
| --- | --- |
| Generator code, styles, or assets only | Merge the generator PR and verify GitHub Pages. Reload the existing Brand Hub page and test the change inside the block. |
| Content Block source, manifest, embed URL, or frame permissions | Release the existing private RPI block, then have an RPI Frontify Account Admin apply the Marketplace update. |
| Both | Deploy and verify the compatible generator on Pages first. Then release and update the block. [PR #235](https://github.com/tennitech/the-bar-generator/pull/235) is an example of the generator half of a paired release. |

## Before a Content Block release

- Get the reviewed wrapper source, manifest, lockfile, and tests from the RPI
  maintainer named in the [handoff](maintenance_handoff.md#rpi-brand-hub-access-and-source).
  Start from the source for the installed version and confirm the release
  candidate includes any later approved fixes.
- Confirm the source targets `https://brand.rpi.edu` for release and that
  `manifest.json` has app ID `cmwkuvssq0001g2unnd6ooxex`. Compare the embed URL
  with the live Pages host. If GitHub ownership changes, verify the new Pages
  URL and coordinate the wrapper update before retiring the old URL.
- Use your assigned RPI Frontify account. Confirm who can deploy and publish to
  this existing app and which RPI Frontify Account Admin will apply the update.
  [Frontify Marketplace permissions](https://help.frontify.com/en/articles/9583764-frontify-marketplace-for-content-blocks)

## Validate and publish

Run from the wrapper’s `frontify-block` directory with Node.js 22.14 or newer
that satisfies the lockfile. Use the CLI installed by `npm ci`. If RPI provides
a release archive, verify its supplied checksums before installing.

```sh
npm ci
node --test tests/*.test.mjs
npm run typecheck
./node_modules/.bin/eslint src
./node_modules/.bin/frontify-cli login --instance https://brand.rpi.edu
./node_modules/.bin/frontify-cli verify-manifest --instance https://brand.rpi.edu
./node_modules/.bin/frontify-cli deploy --dry-run --entryPath src/index.ts --instance https://brand.rpi.edu
```

Run each check successfully before continuing. The dry run builds and checks
the release without uploading it. Inspect `dist` for the expected `index.js`
and `style.css`. Confirm the production URL and intended frame permissions
before deploying.

If you get `policy 'account' not fulfilled`, stop the release. RPI’s release
attempt reached this error even after browser sign-in succeeded. Ask the RPI
Frontify Account Admin to verify release access to the existing app. If the
error persists, give Frontify Support the instance, app ID, failed command,
and exact error. Keep tokens and CLI credentials private.

After approval, deploy the reviewed source. Wait for deploy to succeed before
publishing. Replace the release-note placeholder with a short description.

```sh
./node_modules/.bin/frontify-cli deploy --entryPath src/index.ts --instance https://brand.rpi.edu
./node_modules/.bin/frontify-cli publish --availability PRIVATE --instance https://brand.rpi.edu --release-notes "Describe this release."
```

Use the existing app and deploy the current candidate before publishing so an
older uploaded draft does not go live.

## Apply the update in RPI’s Brand Hub

1. Sign in to `brand.rpi.edu` as an RPI Frontify Account Admin. Open the
   [existing Marketplace block](https://brand.rpi.edu/marketplace/app/cmwkuvssq0001g2unnd6ooxex?mode=view).
2. Select **Update Available**, then **Update**. Confirm the installed version
   and its release notes in version history. If there is no update, check that
   private publication succeeded on the RPI instance for this app ID. Keep the
   existing custom block on the guideline.
3. Open [The Bar Generator](https://brand.rpi.edu/document/4#/-/the-bar-generator)
   in view mode. Reload and open a generator from Home. Check that navigation
   and controls work on desktop and phone. For frame, layout, or theme changes,
   use Safari on a physical iPhone to test rotation and the browser toolbar.
   For export or frame changes, save and open a PNG and SVG. For report-link
   changes, check that the prefilled GitHub draft opens in a separate tab and
   the generator stays open. [Embedded export checks](frontify_exports.md)
4. Record the generator commit, wrapper source revision, published and
   installed versions, and what passed on which devices in the PR or release
   record. If the installed version or a live check is pending, record that
   separately from the Pages deployment and private publication.

If the live check fails, identify which release caused it. Use the normal
generator revert process for a Pages regression. For a block regression, have
the RPI Frontify Account Admin confirm how to restore the last working version
for this app. Keep the reviewed source and lockfile for that version so it can
be released again if needed. Verify the guideline after recovery.
