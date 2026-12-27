# Build a path from clicks

Build a path lets a user paste JSON, click a value in the tree to get its jq path, click a sibling to generalise the path over the array, and manage the selection through chips and the iterate-over breadcrumb.

## Sub-features

- `build-tree` renders the interactive tree after a valid document is pasted.
- `build-single` produces the jq path for one jq-representable clicked value.
- `build-generalise` widens the path to a common pattern when a sibling is clicked.
- `build-chips` removes or clears selected nodes from the chip bar.
- `build-widen` changes which array level the path iterates over via the breadcrumb.
- `build-note` reports heterogeneous matches as `matches N of M elements`.

## How to get to it (user POV)

- Type or paste JSON into the `JSON document` textarea, or drop a file onto it.
- Click a row in the `JSON document tree`, or expand/collapse with the `Expand <label>` / `Collapse <label>` toggle buttons.
- Remove one selection with a `Remove <path>` chip button, or all selections with `Clear`.
- Press a breadcrumb button under `Iterate over:` to widen the iterated array.

## Driving it with pw-jqp

Preconditions:

- Baseline launch and doctor have passed.
- Browser launched via `node "$HELPER" launch http://localhost:4199/ "$EVIDENCE_DIR"`.

- **Load document.** Fill the textarea. `node "$HELPER" fill '#json-input' '{"items":[{"name":"a"},{"name":"b"}]}'` - a `tree` labelled `JSON document tree` appears with a `$` root row.
- **Drop document.** Run this as a self-contained side check because the dropped document replaces the baseline fixture.
  `node "$HELPER" eval "await page.evaluate(() => { const dt=new DataTransfer(); dt.items.add(new File(['{\"dropped\":true}'],'drop.json',{type:'application/json'})); document.querySelector('#json-input').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); }); await page.waitForFunction(() => document.querySelector('#json-input').value === '{\"dropped\":true}'); return await page.locator('#json-input').inputValue()"` - stdout is the JSON string `"{\"dropped\":true}"`; the underlying textarea value is `{"dropped":true}` and the tree renders.
  This is the user-drop entry point, synthetic only at event construction.
  Do not wait on `#tree-view` for the drop itself because it already exists from the baseline fixture; wait for the dropped textarea value.
  Reload the baseline document with `node "$HELPER" fill '#json-input' '{"items":[{"name":"a"},{"name":"b"}]}'` before continuing the path recipe.
- **Expand to the leaf.** Click the `items` toggle. `node "$HELPER" click 'role=button[name="Expand items"]'` then `node "$HELPER" click 'role=button[name="Expand [0]"]'` - `treeitem` rows for `name` and its siblings appear (the `[1]` row may need `Expand items` only once).
- **Single path.** Click the `name` row under `[0]`. `node "$HELPER" clickrow name 0` - `.path-expression` prints `.items[0].name` and the chip bar shows a `.items[0].name` chip. No `.match-note` renders: a single click can never match a subset of an array.
- **Generalise.** Expand `[1]` and click its `name` row. `node "$HELPER" click 'role=button[name="Expand [1]"]'` then `node "$HELPER" clickrow name 1` - `.path-expression` becomes `.items[].name`, both rows show `aria-selected="true"`, and still no `.match-note` (every element has a `name`, so the match is total). Assert absence with `.locator('.match-note').count()` - reading text from the absent note times out.
- **Heterogeneous note.** The `matches N of M elements` note needs a document where some array elements lack the key, plus clicks on at least two elements. `node "$HELPER" fill '#json-input' '{"items":[{"name":"a"},5,{"name":"c"}]}'`, expand `items`, `[0]`, and `[2]`, then `node "$HELPER" clickrow name 0` and `node "$HELPER" clickrow name 1` - `.path-expression` becomes `.items[].name?` (optional chaining) and `.match-note` reads `matches 2 of 3 elements`.
- **Construction.** Clicking two different keys of the same object (e.g. `name` then `id` under `items[0]`) emits a construction expression `.items[] | {name, id}` - or `.items[] | {name, id}?` with a `matches N of M` note when heterogeneous.
  Clicks with no common pattern emit one `.path-line` per jq-representable clicked node plus a `No common pattern between these clicks; showing each path separately.` `.match-note`.
  A key containing a lone surrogate renders in the tree but cannot be expressed as a jq path; a single such click shows `This key can't be expressed as a jq path (lone surrogate in the key).` in `.path-output`, with `.path-expression` absent.
  The unsupported flag also propagates to that key's descendants.
  A mixed selection appends the unrepresentable count to the same `.match-note` and omits those path lines.
  Edge check: `node "$HELPER" fill '#json-input' '{"\ud800":1}'`, then `node "$HELPER" eval "await page.evaluate(() => document.querySelectorAll('.tree-row')[1].click()); return true"`, and assert the `.path-output` unsupported message.
- **Widen/iterate.** The `Iterate over:` breadcrumb only appears when the clicked nodes have two or more shared array ancestors across at least two clicks (a single click yields no breadcrumb) - it never shows on the basic fixture. Drive it with a nested array: `node "$HELPER" fill '#json-input' '{"items":[[{"name":"a"},{"name":"b"}]]}'`, expand `items`, then `Expand [0]` for the inner array, then `Expand [0]` and `Expand [1]` for the two objects, then `node "$HELPER" clickrow name 0` + `node "$HELPER" clickrow name 1` - `.path-expression` shows `.items[0][].name` and `.breadcrumb` reads `Iterate over:` with `.items[0]` (active) and `.items`. Press `node "$HELPER" click '.breadcrumb-item:text-is(".items")'` - the output widens to `.items[][].name`. The role-name selector `role=button[name=".items"]` collides with the chip `Remove` buttons; use the `.breadcrumb-item` CSS handle.
- **Remove one.** Fill a construction fixture and rebuild two clicks because prior checks replace the document.
  `node "$HELPER" fill '#json-input' '{"items":[{"name":"a","id":1},{"name":"b","id":2}]}'`
  Run `node "$HELPER" click 'role=button[name="Expand items"]'` and `node "$HELPER" click 'role=button[name="Expand [0]"]'`.
  Run `node "$HELPER" clickrow name 0` and `node "$HELPER" clickrow id 0`.
  `node "$HELPER" wait "document.querySelector('.path-expression')?.textContent.trim() === '.items[] | {name, id}'"` proves the construction state before the next mutation.
  Run `node "$HELPER" click 'role=button[name="Remove .items[0].id"]'`.
  `node "$HELPER" wait "document.querySelector('.path-expression')?.textContent.trim() === '.items[0].name' && document.querySelectorAll('.chip').length === 1"` proves the post-remove state.
  `node "$HELPER" text '.path-expression'` prints `.items[0].name`.
  `node "$HELPER" eval "return await page.evaluate(() => document.querySelectorAll('.chip').length)"` prints `1`.
- **Clear.** `node "$HELPER" click 'role=button[name="Clear"]'`.
  `node "$HELPER" wait "document.querySelectorAll('.chip-bar').length === 0 && document.querySelector('.path-output')?.textContent.includes('Click a value in the tree to get its jq path')"` proves the chip bar is gone and the empty prompt has returned.
  `node "$HELPER" eval "return await page.evaluate(() => document.querySelectorAll('.chip-bar').length)"` prints `0`.
  `node "$HELPER" text '.path-output'` prints `Click a value in the tree to get its jq path, then a sibling to generalise`.
- **Proof.** `node "$HELPER" shot "$EVIDENCE_DIR/build-path.png"`, `node "$HELPER" aria "$EVIDENCE_DIR/build-path.aria.txt"`, and `node "$HELPER" text '.path-expression' >> "$EVIDENCE_DIR/proof.txt"` after each state. `.path-output` innerText also contains the `Copy`/`Copied` button label, so exact-match proofs must target `.path-expression`, not `.path-output`.

## Gotchas

- Clicking an expandable row selects it AND expands it; to expand without selecting, click the `Expand <label>` toggle button instead of the row.
- Clicking the same row twice toggles its selection off - the chip and highlight disappear.
- Select rows with `clickrow <label> [occurrence]`, never `text=` - `getByText` substring-matches placeholder and value text and clicks the wrong element (observed: `text=name` matched nothing selectable and the path stayed empty).
- `role=treeitem[name="..."]` is unreliable for row clicks - the accessible name concatenates label and value text (`name "a"`), so exact name matching needs the full string.
- New input clears all clicks, chips, and the filter; each recipe needs its own document fill.
- The tree is virtualised at 44px rows; a row deep in a large document may need `eval` scrolling of `#tree-view` before its `treeitem` exists in the DOM.
