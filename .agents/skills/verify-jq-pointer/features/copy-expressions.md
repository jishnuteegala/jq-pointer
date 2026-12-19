# Copy jq expressions

Copy lets a user put the jq expression for the current selection on the clipboard: the bare expression for a JSON document, or shell-ready `jq '<expr>'` / `jq -s '<expr>'` invocations for NDJSON input.

## Sub-features

- `copy-plain` copies the bare jq expression for a single JSON document.
- `copy-per-line` copies `jq '<expression>'` for each NDJSON record.
- `copy-slurped` copies `jq -s '<transformed expression>'` for the slurped NDJSON array.
- `copy-state` shows `Copied` on the clicked button for ~2 seconds.
- `copy-fail` shows the manual-copy alert when the clipboard write is denied.

## How to get to it (user POV)

- Build a path (see [build-path-from-clicks](./build-path-from-clicks.md)), then press the `Copy` button beside the expression in the path well.
- For NDJSON input, choose between `Copy per-line` and `Copy slurped` on the same row.

## Driving it with pw-jqp

Preconditions:

- Baseline launch and doctor have passed.
- A selection exists: `fill '#json-input' '{"items":[{"name":"a"},{"name":"b"}]}'`, expand `items` and `[0]`, `clickrow name 0`, so `.path-output` shows `.items[0].name`.

- **Plain copy.** Press the `Copy` button. `node "$HELPER" click 'role=button[name="Copy"]'` - the button relabels `Copied` and gains the `.path-copy-copied` class.
- **Read back.** The reliable read-back stubs `navigator.clipboard` before the click: `node "$HELPER" eval "await page.evaluate(() => { Object.defineProperty(navigator,'clipboard',{value:{writeText:(t)=>{window.__copied=t;return Promise.resolve();}},configurable:true}); }); await page.locator('role=button[name=\"Copy\"]').click(); return await page.evaluate(()=>window.__copied)"` - the printed value is `.items[0].name` exactly (the bare expression, no `jq` prefix).
- **NDJSON buttons.** Fill NDJSON input, then rebuild a selection - loading clears the clicks from the preconditions (every text load calls `setClicks([])`), so no copy buttons exist until a path exists again. `node "$HELPER" fill '#json-input' @fixture.ndjson` (the ten-line fixture from [NDJSON records](./ndjson-records.md), or any NDJSON-detected file - at least 2 records, >=0.9 parseable non-empty lines - whose first record is `{"items":[{"name":"a"}]}`), expand `items` and `[0]` on record 1, `clickrow name 0` - the record nav appears and the path line shows `Copy per-line` and `Copy slurped` buttons instead of `Copy`.
- **Per-line copy.** `node "$HELPER" click 'role=button[name="Copy per-line"]'` then the read-back eval with `name=\"Copy per-line\"` substituted for `Copy` - clipboard is `jq '.items[0].name'` (quoted invocation).
- **Slurped copy.** `node "$HELPER" click 'role=button[name="Copy slurped"]'` then the read-back eval with `name=\"Copy slurped\"` substituted - clipboard is `jq -s '.[].items[0].name'` (the expression re-rooted for the slurped array).
- **State decay.** Wait ~2.5s via `node "$HELPER" eval "await page.waitForTimeout(2500)"` - the button label reverts from `Copied` to its copy verb.
  `Copied` also clears synchronously on document/selection mutations (new input, row click, record change, chip remove/widen/clear); typing in the highlight filter does not clear it.
- **Proof.** Capture the clipboard read-back, `Copied` label/class, and screenshot inside the same `eval` as the click when proving the transient state; append the `eval` outputs to `proof.txt`. A later `node "$HELPER" shot` command often misses the ~2s `Copied` window because every `pw-jqp` command pays a fresh CDP connection cost.

## Gotchas

- Clipboard read needs permission in the launched profile; Edge headless grants `clipboard-read`/`clipboard-write` on localhost by default in recent versions - if `readText` rejects, use the `window.__copied` stub above, or assert the `Copied` label plus `.path-copy-copied` class as substitute proof.
- A denied clipboard shows `.copy-error[role=alert]` ("Couldn't copy to the clipboard. Select the path above and copy it manually.") - drive it by stubbing `writeText` to `Promise.reject(...)` instead of resolving.
- The `Copied` state is keyed by copied payload, not per-button identity: copying another payload supersedes the first confirmation, and only buttons whose computed payload exactly matches it show `Copied`.
- Do not reuse the plain-copy read-back eval verbatim in NDJSON state.
  Playwright's `role=button[name="Copy"]` locator is exact-name matching and times out because no NDJSON button has that name.
  The `pw-jqp` `click` primitive translates `role=button[name="Copy"]` to non-exact `getByRole` matching, so it can strict-fail or click the wrong NDJSON button.
  Always substitute the full button name (`Copy per-line` or `Copy slurped`) or use `eval` with `.path-copy` `.nth(i)`.
  `pw-jqp click` on a CSS `.path-copy` locator always resolves the first match; role selectors strict-fail when multiple controls match.
- Plain-JSON input has no `Copy per-line`/`Copy slurped` pair; asserting their presence is an NDJSON-only check.
- The visible `$ ` prompt before each expression is a CSS `.path-expression::before` decoration (`user-select:none`); it is never part of the copied payload.
  The bare-expression payload applies only to `copy-plain`; NDJSON copies the wrapped `jq`/`jq -s` invocation.
- A delayed clipboard promise can still resolve after new input and re-seed `Copied` or the manual-copy alert because document loading does not invalidate an in-flight write.
  Treat that stale completion as an app race, not proof for the replacement selection.
