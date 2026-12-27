# Input errors

Input errors tells the user when pasted text cannot be used: invalid JSON gets an alert with an excerpt, oversized input gets the ~10MB cap message, and the pre-input state shows nothing at all.

## Sub-features

- `input-parse` shows a `role=alert` error with a parse message and excerpt for invalid JSON.
- `input-too-large` reports `Document is X.XMB; the cap is ~10MB.` (one-decimal megabytes) for input over the byte limit.
- `input-empty` shows no error and no tree before the user types - but only before: once any input has loaded, clearing the textarea back to an empty string is itself a parse error (`parseDocument` of `""` fails; `aria-invalid="true"` sets).
- `input-replace` replaces an old document and clears error state on new input.

## How to get to it (user POV)

- Type or paste invalid JSON into the `JSON document` textarea.
- Drop or paste a document larger than the ~10MB cap.

## Driving it with pw-jqp

Preconditions:

- Baseline launch and doctor have passed.

- **Empty state.** Right after `launch`, `.path-output`, `#parse-error`, `#tree-view`, and `#filter-input` are all absent from the DOM (the filter input does not exist until a document loads) - only the `Skip to main content` link, heading, tagline and intro paragraphs, `JSON document` label, textarea, and footer exist. `node "$HELPER" aria "$EVIDENCE_DIR/empty.aria.txt"` captures this.
- **Invalid JSON.** `node "$HELPER" fill '#json-input' '{"items": [}'` - `#parse-error` with `role=alert` appears containing a parse message and an excerpt `<pre>`; `#json-input` gets `aria-invalid="true"`.
- **Recovery.** `node "$HELPER" fill '#json-input' '{"ok":true}'` - the alert disappears and the tree renders.
- **Clear after load.** `node "$HELPER" fill '#json-input' ''` replaces the loaded document with an empty string.
  `node "$HELPER" eval "await page.waitForSelector('#parse-error'); return await page.evaluate(() => ({message: document.querySelector('#parse-error p')?.textContent?.trim() ?? '', excerpt: document.querySelector('#parse-error pre')?.textContent ?? '', invalid: document.querySelector('#json-input')?.getAttribute('aria-invalid')}))"` prints a JSON object whose `message` is non-empty, whose `excerpt` contains `^`, and whose `invalid` is `"true"`.
- **Reset before the oversized proofs.** Restore a valid document and wait for its exact post-state so no earlier alert can satisfy the next wait:

  ```bash
  node "$HELPER" fill '#json-input' '{"ok":true}'
  node "$HELPER" wait "document.querySelector('#tree-view') !== null && document.querySelector('#parse-error') === null"
  ```

- **Too large by drop.** Build the large `File` inside the page so the 11MB string never crosses CDP, then wait for the exact 11.0MB post-state rather than the mere presence of `#parse-error`:

  ```bash
  node "$HELPER" eval "await page.evaluate(() => { const text='{\"pad\":\"'+'x'.repeat(11*1024*1024)+'\"}'; const dt=new DataTransfer(); dt.items.add(new File([text],'big.json',{type:'application/json'})); document.querySelector('#json-input').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); }); await page.waitForFunction(() => document.querySelector('#parse-error')?.textContent?.includes('Document is 11.0MB; the cap is ~10MB.'), null, {timeout:10000}); return await page.locator('#parse-error').innerText()"
  ```

  Stdout is the JSON string `"Document is 11.0MB; the cap is ~10MB."`.
  Capture `input-too-large-drop.png` while this alert shows.

- **Reset between routes.** Restore the same valid document and exact post-state again before proving the textarea route:

  ```bash
  node "$HELPER" fill '#json-input' '{"ok":true}'
  node "$HELPER" wait "document.querySelector('#tree-view') !== null && document.querySelector('#parse-error') === null"
  ```

- **Too large by fill.** Generate a distinct 12MB document so the drop route's 11.0MB message cannot satisfy this proof:

  ```bash
  node -e "console.log('{\"pad\":\"' + 'x'.repeat(12*1024*1024) + '\"}')" > "$PW_DIR/big.json"
  node "$HELPER" fill '#json-input' @big.json
  node "$HELPER" eval "await page.waitForFunction(() => document.querySelector('#parse-error')?.textContent?.includes('Document is 12.0MB; the cap is ~10MB.'), null, {timeout:10000}); return await page.locator('#parse-error').innerText()"
  ```

  The final stdout is the JSON string `"Document is 12.0MB; the cap is ~10MB."`; this proves the textarea/change route rather than the drop branch.
  Capture `input-too-large-fill.png` while this alert shows.

- **Proof.** Capture `parse-error.png` for the invalid-input alert, `input-too-large-drop.png` for the 11.0MB drop alert, and `input-too-large-fill.png` for the 12.0MB fill alert.
  Append the exact alert texts to `$EVIDENCE_DIR/proof.txt`.

## Gotchas

- The cap is on bytes, not characters - multibyte input hits it sooner than the character count suggests.
- Paste of a large document is intercepted (`handlePaste`) once pasted text exceeds `DISPLAY_LIMIT` = 256 KiB characters, far below the 10 MB byte cap; `fill` bypasses the paste path but lands in the same `loadText` route, so the same cap and display rules apply.
- `too-large` via file drop short-circuits before display (`handleDrop` reads `file.size` first); the page-side `DataTransfer` eval drives that branch without moving 11MB through CDP, while `fill` proves the separate textarea/change route - record which route each artifact proves.
- The drop and fill proofs intentionally use different sizes.
  This prevents one route's stale cap message from satisfying the other route's read-back.
- An `aria-live` empty `filter-status` element exists only after a document loads; asserting it pre-load is a false failure.
- Both parse errors and the too-large alert set `aria-invalid="true"` plus `aria-describedby="parse-error"` on `#json-input`.
