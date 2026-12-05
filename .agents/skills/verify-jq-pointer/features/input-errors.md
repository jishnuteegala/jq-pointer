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
- **Too large by drop.** Build the large `File` inside the page so the 11MB string never crosses CDP: `node "$HELPER" eval "await page.evaluate(() => { const text='{\"pad\":\"'+'x'.repeat(11*1024*1024)+'\"}'; const dt=new DataTransfer(); dt.items.add(new File([text],'big.json',{type:'application/json'})); document.querySelector('#json-input').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); }); await page.waitForSelector('#parse-error'); return await page.locator('#parse-error').innerText()"` - the printed alert is `Document is 11.0MB; the cap is ~10MB.`
- **Too large by fill.** Generate an oversized document, e.g. `node -e "console.log('{\"pad\":\"' + 'x'.repeat(11*1024*1024) + '\"}')" > "$PW_DIR/big.json"`, then `node "$HELPER" fill '#json-input' @big.json` from `$PW_DIR` - `#parse-error` reads `Document is <mb>MB; the cap is ~10MB.`; this proves the textarea/change route rather than the drop branch.
- **Proof.** `node "$HELPER" shot "$EVIDENCE_DIR/parse-error.png"` while the alert shows, plus `node "$HELPER" text '#parse-error' >> "$EVIDENCE_DIR/proof.txt"`.

## Gotchas

- The cap is on bytes, not characters - multibyte input hits it sooner than the character count suggests.
- Paste of a large document is intercepted (`handlePaste`) once pasted text exceeds `DISPLAY_LIMIT` = 256 KiB characters, far below the 10 MB byte cap; `fill` bypasses the paste path but lands in the same `loadText` route, so the same cap and display rules apply.
- `too-large` via file drop short-circuits before display (`handleDrop` reads `file.size` first); the page-side `DataTransfer` eval drives that branch without moving 11MB through CDP, while `fill` proves the separate textarea/change route - record which route each artifact proves.
- An `aria-live` empty `filter-status` element exists only after a document loads; asserting it pre-load is a false failure.
- Both parse errors and the too-large alert set `aria-invalid="true"` plus `aria-describedby="parse-error"` on `#json-input`.
