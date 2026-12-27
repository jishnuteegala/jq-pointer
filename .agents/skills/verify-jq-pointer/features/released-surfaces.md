# Released surfaces

Released surfaces are the real static routes outside the SPA: `/design-system/` renders the design-token reference and `/llms.txt` serves the agent instructions as plain text.

## Sub-features

- `surface-design-system` renders the design-system heading, token swatches, and reusable primitives.
- `surface-llms` serves `# jq-pointer` as the first line of `llms.txt`.
- `surface-static` proves the released text file is directly addressable before any HTML page in the browser profile can register the SPA service worker.

## How to get to it (user POV)

- Open `http://localhost:4199/design-system/` directly in the browser.
- Open `http://localhost:4199/llms.txt` directly in the browser or fetch it as text.

## Driving it with pw-jqp

Preconditions:

- Baseline server and doctor have passed.
- The `/llms.txt` service-worker exclusion proof needs a fresh browser profile in which no HTML page has loaded.
- If a browser is already running for this verification run, stop it with `node "$HELPER" stop` before this proof.

- **Fresh llms browser.** `node "$HELPER" launch http://localhost:4199/llms.txt "$EVIDENCE_DIR"`, then `node "$HELPER" wait "document.body.innerText.split('\n')[0] === '# jq-pointer'"`.
  `node "$HELPER" eval "return (await page.locator('body').innerText()).split('\n')[0]"` prints the first line as `"# jq-pointer"`.
- **Static exclusion.** `node "$HELPER" eval "return await page.evaluate(async () => ({uncontrolled: navigator.serviceWorker.controller === null, registrations: (await navigator.serviceWorker.getRegistrations()).length}))"` prints `uncontrolled: true` and `registrations: 0` in the JSON object.
  The plain-text document cannot register a service worker, and no HTML page has loaded in this fresh profile, so this is the direct released-file proof outside the SPA navigation fallback.
- **Proof text.** Append the first-line output to `proof.txt`; the doctor's `curl` result proves direct-route content.
  Inspect `Content-Type` with `curl -fsSI http://localhost:4199/llms.txt`, accepting `text/plain; charset=utf-8` on dev and `text/plain` without a charset parameter on preview.
  Run against preview after `pnpm run build` when the claim being proven is the released text file rather than dev middleware.
- **Design system browser.** `node "$HELPER" stop`, then `node "$HELPER" launch http://localhost:4199/design-system/ "$EVIDENCE_DIR"`.
  `node "$HELPER" wait "document.querySelector('h1')?.textContent.trim() === 'jq-pointer design system' && document.querySelectorAll('.ds-swatch').length === 16 && document.body.innerText.includes('.items[].name')"` proves the heading, 16 token swatches, and the path primitive before capture.
- **Proof design.** `node "$HELPER" shot "$EVIDENCE_DIR/design-system.png"` and `node "$HELPER" aria "$EVIDENCE_DIR/design-system.aria.txt"`.
- **Restore SPA baseline.** `node "$HELPER" stop`, then `node "$HELPER" launch http://localhost:4199/ "$EVIDENCE_DIR"` before any later recipe that requires the SPA baseline.

## Gotchas

- Always pass a full URL to `open` or `launch`; a leading-slash path is mangled by MSYS into a Windows file path.
- The design-system page is static HTML, so it has no `#json-input` or `#tree-view`; do not reuse SPA selectors there.
- `/design-system/` is HTML inside the PWA scope.
  Never use a profile that has loaded it for the `/llms.txt` service-worker exclusion proof.
- Once the SPA service worker is active, a later navigation to `/llms.txt` can be captured by the SPA fallback.
  The fresh-profile proof is evidence for the direct released file, not for that return-user path.
- `/llms.txt` renders as browser plain text, so assert the body text rather than looking for a markdown DOM.
