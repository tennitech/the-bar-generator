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

## Hand off a Content Block release to Dakota

Use this path when a student or another developer prepares the change and
Dakota handles the Frontify release. The release owner can change at handoff.
Use the same steps with the designated RPI backup.

### Developer prepares the release

1. Share the reviewed wrapper commit or tag in the RPI-controlled source
   location. Include the manifest, lockfile, source, and tests. If the shared
   source location is unavailable, transfer a reviewed source ZIP and a separate,
   matching `.sha256` file through an RPI-approved channel. Exclude credentials,
   local configuration with secrets, and `node_modules`.
2. In the PR or internal release note, give Dakota the exact source revision
   or ZIP and checksum, what changed, the local checks performed, and one
   action to repeat on the live guideline. For a paired release, include the
   generator PR, deployed commit, and verified Pages URL. State where the
   release stopped and who takes the next step.
3. Include a root `README.md` in a source ZIP. Use the
   [recipient steps below](#dakota-releases-from-his-computer) with the actual
   ZIP, checksum, and folder names. Include the release note to use, the RPI
   Marketplace link, and one live action with its expected result. Rehearse
   the instructions with a fresh download or copy so the paths and commands
   work from a clean folder. After building the final ZIP, generate its
   checksum beside it. Use the actual ZIP filename in the command.

   ```sh
   shasum -a 256 rpi-frontify-release.zip > rpi-frontify-release.sha256
   ```

   If you rebuild the ZIP, update the checksum and send the matching pair.
4. Leave the candidate available until Dakota confirms that the installed
   version passed its live check. Record fixes as new revisions so the
   handoff always identifies the source Dakota will release.

### Dakota releases from his computer

1. Start with the [ZIP setup](#open-a-release-zip-on-your-mac) or open the
   exact reviewed wrapper revision in a clean checkout.
2. Open `frontify-block` in Terminal. Check the
   [release prerequisites](#before-a-content-block-release) and run the
   [check-only preflight](#check-only-preflight). Sign in with your RPI account
   when prompted. Stop at the first failure.
3. For a paired release, verify Pages first. Then
   [deploy and publish privately](#deploy-and-publish-privately).
4. Select **Update Available → Update** on the
   [RPI Marketplace block](https://brand.rpi.edu/marketplace/app/cmwkuvssq0001g2unnd6ooxex?mode=view).
   Open the [live guideline](https://brand.rpi.edu/document/4#/-/the-bar-generator)
   in view mode and repeat the test in the handoff. Report the installed
   version and test result. If a step fails, report the failed step and
   who will take it next.

### Open a release ZIP on your Mac

Download the ZIP and its matching `.sha256` file to **Downloads**. Open
**Terminal** from Spotlight. Run one command at a time. Copy the command
inside each box. If you are reading raw Markdown, leave out the backticks
and the `sh` label. Press **Return** and wait for the prompt before the
next step. Stop at the first error.

The commands below use example filenames. A release package README gives
you the exact commands for the files you received.

1. Open Downloads in Terminal.

   ```sh
   cd ~/Downloads
   ```

2. Verify the ZIP.

   ```sh
   shasum -a 256 -c rpi-frontify-release.sha256
   ```

   Expect `rpi-frontify-release.zip: OK`. A checksum is a fingerprint of
   the ZIP. It catches a wrong file or an incomplete transfer. If you see
   `FAILED` or a missing-file error, get the matching ZIP and checksum
   before continuing.

3. Extract into a fresh folder. If prompted to replace a file, cancel and
   use a new folder.

   ```sh
   unzip rpi-frontify-release.zip -d rpi-frontify-release
   ```

4. Enter the wrapper folder.

   ```sh
   cd ~/Downloads/rpi-frontify-release/frontify-block
   ```

5. Confirm Terminal is in the right place. The printed path should end in
   `/rpi-frontify-release/frontify-block`.

   ```sh
   pwd
   ```

6. Confirm Terminal can see the expected files.

   ```sh
   ls manifest.json package.json package-lock.json src/index.ts
   ```

Keep this window open for the [check-only preflight](#check-only-preflight).
If you are using Codex, open the same `frontify-block` folder as a local
project and ask it to check the folder and run the preflight only. Complete
Frontify sign-in in your browser. If the interactive command needs Terminal,
use the window you already opened. Review the result before publication.

## Dakota develops and releases the change

Use the same review and test steps when you write the change yourself in
Codex, Replit, or another tool. Record the exact wrapper revision and confirm
what needs to ship using the table above.

- **Terminal or Codex on the release computer:** Use the reviewed wrapper
  revision in a clean checkout on that computer. Follow
  [Validate and publish](#validate-and-publish), then apply the Marketplace
  update with your RPI account.
- **Replit or another hosted workspace:** Develop and test there. Push the
  candidate to the approved wrapper repository. On the release Mac, open a
  clean local checkout, fetch the remote, and check out the exact reviewed
  commit. Run the folder and file checks above before preflight.
  If there is no shared wrapper repository yet, use the source ZIP handoff
  above. Run Frontify sign-in and release from your computer. Keep Frontify
  release credentials out of the hosted workspace and agent chats.
  [Replit Git instructions](https://docs.replit.com/features/workspace-tools/git-interface)

For either path, record the published version, installed version, and live
test result separately. When an agent writes the handoff, lead with what is
live or blocked and name the next person and action. Include a preview link
and expiry only while the preview is available.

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

### Check-only preflight

Keep the Terminal window in `frontify-block`. Run these commands in order.
A passing preflight does not publish the block.

1. Check that Node.js is 22.14 or newer and meets the lockfile requirements.

   ```sh
   node --version
   ```

2. Install the exact dependencies from the lockfile.

   ```sh
   npm ci
   ```

3. Run the block tests. Continue when they pass.

   ```sh
   node --test tests/*.test.mjs
   ```

4. Check TypeScript.

   ```sh
   npm run typecheck
   ```

5. Run lint. Resolve errors before continuing.

   ```sh
   ./node_modules/.bin/eslint src
   ```

6. Sign in to RPI Frontify. Complete sign-in in your browser, then return
   to Terminal.

   ```sh
   ./node_modules/.bin/frontify-cli login --instance https://brand.rpi.edu
   ```

7. Verify that Frontify accepts the manifest for the existing app.

   ```sh
   ./node_modules/.bin/frontify-cli verify-manifest --instance https://brand.rpi.edu
   ```

8. Build and check the candidate without uploading it.

   ```sh
   ./node_modules/.bin/frontify-cli deploy --dry-run --entryPath src/index.ts --instance https://brand.rpi.edu
   ```

9. Check the output folder. Expect `index.js` and `style.css`. Confirm the
   bundle uses the production generator URL and intended frame permissions.

   ```sh
   ls dist
   ```

If you get `policy 'account' not fulfilled`, stop the release. RPI’s release
attempt reached this error even after browser sign-in succeeded. Ask the RPI
Frontify Account Admin to verify release access to the existing app. If the
error persists, give Frontify Support the instance, app ID, failed command,
and exact error. Keep tokens and CLI credentials private.

Report what the current RPI session could verify. Sign-in confirms account
identity. A passing preflight confirms the checks for the candidate and this
app. Publishing and the Account Admin’s Marketplace update have their own
permissions. A failed preflight leaves release access unverified and does not
identify the contributor’s role. If access is unclear, name the failed step
and route the release to Dakota or the designated RPI backup.

### Deploy and publish privately

1. After approval, deploy the reviewed source.

   ```sh
   ./node_modules/.bin/frontify-cli deploy --entryPath src/index.ts --instance https://brand.rpi.edu
   ```

2. Wait for deploy to succeed. Then publish privately with the release note
   from the handoff in place of the example text.

   ```sh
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
