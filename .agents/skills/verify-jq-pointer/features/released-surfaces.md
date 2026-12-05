# Released surfaces

Released surfaces are the real static routes outside the SPA: `/design-system/` renders the design-token reference and `/llms.txt` serves the agent instructions as plain text.

## Sub-features

- `surface-design-system` renders the design-system heading, token swatches, and reusable primitives.
- `surface-llms` serves `# jq-pointer` as the first line of `llms.txt`.
- `surface-static` confirms both routes are ordinary released URLs on the same static server, not client-side fallbacks.

## How to get to it (user POV)

- Open `http://localhost:4199/design-system/` directly in the browser.
- Open `http://localhost:4199/llms.txt` directly in the browser or fetch it as text.

## Driving it with pw-jqp

Preconditions:

- Baseline launch and doctor have passed.
- Browser launched via `pw-jqp launch http://localhost:4199/ "$EVIDENCE_DIR"`.

- **Design system.** `node "$HELPER" open http://localhost:4199/design-system/` - the page renders heading `jq-pointer design system`, 16 `.ds-swatch` swatches, and the `.items[].name` path primitive.
- **Proof design.** `node "$HELPER" shot "$EVIDENCE_DIR/design-system.png"` and `node "$HELPER" aria "$EVIDENCE_DIR/design-system.aria.txt"`.
- **llms.txt.** `node "$HELPER" open http://localhost:4199/llms.txt` then `node "$HELPER" eval "return (await page.locator('body').innerText()).split('\\n')[0]"` - the printed first line is `"# jq-pointer"`.
- **Proof text.** Append the first-line output to `proof.txt`; the doctor's `curl` result is the plain-text fetch proof.

## Gotchas

- Always pass a full URL to `open`; a leading-slash path is mangled by MSYS into a Windows file path.
- The design-system page is static HTML, so it has no `#json-input` or `#tree-view`; do not reuse SPA selectors there.
- `/llms.txt` renders as browser plain text, so assert the body text rather than looking for a markdown DOM.
