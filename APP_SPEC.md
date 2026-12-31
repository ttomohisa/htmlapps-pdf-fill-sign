# APP_SPEC.md — PDF Fill & Sign / PDF記入・署名

This file is the product contract for PDF Fill & Sign. Implementation decisions must follow this specification unless a newer explicit user instruction overrides it.

## 1. Product identity

- **English name:** PDF Fill & Sign
- **Japanese name:** PDF記入・署名
- **Slug:** `pdf-fill-sign`
- **Repository:** `ttomohisa/htmlapps-pdf-fill-sign`
- **Target release:** v1.1.4
- **Current milestone:** v1.1.4 — PDF rendering compatibility and readable fixed form values.
- **Release artifacts:** `dist/index.html` and `dist/index.self-extract.html`
- **Primary color:** Browser Kitty `#16624F` for application UI accents. The supplied canonical app icon in `assets/favicon.svg` is used unchanged.

### One-sentence purpose

PDFに文字、日付、チェック、署名、印影画像などを書き込み、完成したPDFをブラウザー内だけで作成・保存する。

English:

> Fill in PDFs, add signatures and images, and save the completed PDF entirely in your browser.

## 2. Product boundary

PDF Fill & Sign is a local PDF completion tool, not an electronic-contract service.

The core outcome is:

```text
PDFを開く
↓
必要事項を書く
↓
署名する
↓
完成PDFを保存
```

The product does **not** provide:

- signature requests to other people,
- email delivery,
- accounts or cloud storage,
- collaborative editing,
- identity verification,
- SMS verification,
- audit trails,
- certificate-based digital signatures,
- contract lifecycle management.

## 3. Primary users

- People filling application forms, notices, consent forms, school/work documents, or other PDFs.
- People who want to add a handwritten signature, signature image, initials, or stamp image without printing and rescanning.
- People handling PDFs that they do not want to upload to a third-party service.

## 4. Core user flow

1. Open one PDF from the device.
2. Review pages and existing form fields.
3. Enter text/date/marks or fill supported existing PDF form fields.
4. Add a handwritten signature, signature image, initials, stamp, or image when needed.
5. Move/resize added items and review the result.
6. Review any missing or overflowing fields, choose how to save form values and added text, then create and download a new PDF under an editable filename.

No account, upload step, or server round-trip may be inserted into this flow.

## 5. Privacy and runtime network policy

### 5.1 Completely local processing

User-selected PDFs, signatures, images, and entered values are processed inside the browser.

Runtime external network access is prohibited for the default app flow.

Required CSP includes:

```text
connect-src 'none'
```

The app must not use runtime:

- PDF uploads,
- external APIs,
- analytics,
- telemetry,
- tracking,
- CDN assets,
- remote fonts,
- remote images.

UI may state **完全ローカル処理 / Fully local processing** only while this remains true.

### 5.2 Persistence

The PDF file and current edit document are not persistently stored by default.

Allowed local persistence:

- language setting,
- non-sensitive UI preferences,
- signatures or initials only when the user explicitly chooses to save them on this device.

Saved signatures are opt-in, stay on the device, and can be deleted from the app.

## 6. Input contract

### 6.1 PDF input

- One PDF at a time.
- File picker required.
- Desktop Drag & Drop required.
- Smartphone file picker required.
- Maximum input size: **100 MiB**.

If the PDF exceeds 100 MiB, do not start parsing; show a clear user-facing message.

There is no fixed page-count limit, but PDFs over 200 pages should show a performance notice.

### 6.2 Supported PDF categories

Target support:

- ordinary PDFs,
- scanned/image-only PDFs,
- portrait and landscape pages,
- multi-page PDFs,
- page rotations 0° / 90° / 180° / 270°,
- AcroForm PDFs,
- Japanese text/forms.

### 6.3 Supported AcroForm fields in v1.0

- single-line text,
- multiline text,
- checkbox,
- radio button,
- dropdown / choice field.

Read-only fields are displayed but not modified.

## 7. Limited / unsupported PDF cases

### Password-protected PDFs

Password entry/unlock is not part of v1.0.

Show a clear message and keep the app recoverable.

### XFA

Keep XFA rendering disabled. Detect XFA via PDF.js document metadata and explain that XFA fields cannot be edited. When the PDF has a renderable page, allow additions on top of it. Keep supported AcroForm fields available in hybrid documents.

### PDF portfolios / embedded files

Not an editing target.

### PDF/A

The app may open a PDF/A file, but does not promise that exported output preserves PDF/A conformance.

### Existing certificate-based signatures

The app does not create cryptographic digital signatures.

When an existing digital signature is detected, warn that editing the PDF can invalidate or alter the verification result.

## 8. Terminology and legal copy

The app's “signature” means a visual signature placed on the PDF page, such as:

- handwritten ink,
- signature image,
- initials.

Do not claim that Browser Kitty provides identity verification, legal validity guarantees, certified e-signatures, or certificate-based signing.

Help copy must state that the tool places visual content into PDFs and does not provide identity verification, signature-request workflows, audit trails, or digital certificates.

## 9. Main UI contract

Use the standard Browser Kitty application shell. Keep the app icon from `assets/favicon.svg`, the localized name, the language switcher and the Help button in the header. Do not repeat the app name, subtitle or version in a second heading or header badge. The desktop header stays visible while scrolling; the phone header scrolls with the page.

The desktop footer shows the version from app metadata, MIT License and a link to this repository. The GitHub link opens a separate tab only when the user follows it. Neither the link nor any license text may trigger a background request. Hide the informational footer at widths up to 820 CSS pixels. The phone action bar and safe-area padding have their own breakpoints.

Preserve the template design tokens, focus and reduced-motion rules, `AppToast`, `AppConfirm` and the Help dialog. Keep the editable workspace between `APP:BEGIN` and `APP:END`.

## 10. Initial state

Show a single short description above the file picker. Show **PDFをここにドロップ / Drop a PDF here** outside the phone layout. Show the **完全ローカル処理 / Fully local processing** badge only outside the phone layout and above 820 CSS pixels. At 768 × 1024 the drop instructions remain visible while the badge and footer are hidden. All layouts have a single **PDFを選択 / Choose PDF** button and a visible one-file, 100 MB limit (100 MiB as enforced by the input guard).

The picker must be keyboard accessible without redundant focus stops. Opening a PDF hides the entire introduction and file picker. Confirming **PDFを閉じる / Close PDF** restores them and focuses **PDFを選択 / Choose PDF**. Canceling keeps the PDF and its edits, and returns keyboard focus to Close PDF.

## 11. Viewer foundation

Mark only the current thumbnail with `aria-current="page"`. Keep it visible within the thumbnail list without scrolling the surrounding page on open, page changes, zoom or resize. At 320 × 640, opening a PDF at the top of the page must leave the header and file name in view.

Desktop viewer:

- file name and metadata,
- previous / next page,
- current page / page count,
- zoom out / zoom in,
- fit width,
- close PDF,
- page thumbnail rail,
- central PDF stage.

Smartphone viewer:

- keep page, zoom and fit controls in one row above the preview, with Close beside the filename,
- underline the active editing tool and provide arrows and horizontal swiping for tools that do not fit,
- preserve left/right, Home and End keyboard navigation,
- stack the viewer intentionally rather than merely shrinking desktop,
- show thumbnails as a horizontal rail below the preview,
- no page-level horizontal overflow,
- respect safe areas and narrow widths down to 320 px.

## 12. PDF coordinate model for editing milestones

Overlay geometry is stored in PDF page coordinates, not screen pixels.

Each editable overlay records at minimum:

```js
{
  pageIndex,
  x,
  y,
  width,
  height,
  rotation,
  type,
  properties
}
```

Coordinate conversion must explicitly account for:

- PDF page dimensions,
- viewport scale,
- page rotation,
- devicePixelRatio.

Changing zoom must never change saved PDF-space geometry.

## 13. Editing tools

- Select
- Text
- Date
- ✓
- ×
- ○
- Handwritten signature
- Signature image
- Initials
- Image / stamp

### Duplicate a selected addition

- The inspector offers **Duplicate selected item / 選択項目を複製** for text, dates, marks, signatures, initials, and images.
- Group Duplicate with the two centering actions, with a visible gap between controls. Keep Delete separate.
- Create a fresh ID on the same page, preserving content, dimensions, style, and image assets; deep-copy normalized signature strokes.
- Offset the copy slightly in displayed page coordinates, keeping it within the page when the item fits. At the far edge, offset inward; page-sized items retain their size and may overlap.
- Select the copy. One Undo removes it and restores the original selection; Redo restores the copy and its selection.
- Ctrl/Cmd+D duplicates only with a selection, outside editable controls and dialogs; unavailable during export or dragging. Existing PDF form fields are not duplicated.

### Center a selected addition

- The inspector offers **Center horizontally / 左右中央に配置** and **Center vertically / 上下中央に配置** for a selected addition on the current, ready page. Existing PDF form fields are excluded.
- Center along the displayed page axis through the existing PDF.js viewport transforms, including cropped page origins, all four page rotations, and fractional zoom.
- Change position only; retain exact dimensions, ID, page, content, style, image assets, signature strokes, and form values.
- Each actual movement is one Undo operation. Repeated already-centered actions do not add history or discard Redo.
- Disable unavailable axes when an item is larger than the displayed page along that axis; never resize it to fit. Both actions are disabled without a current-page selection and during loading/rendering, export, or dragging.
- Undo/Redo remains document-wide, but restoring an off-page item clears its selection without navigating. Movement rejects off-page selections.
- Toolbar focus navigation and ordinary keys inside interactive controls must not move an overlay or navigate the PDF. All open dialogs and already-handled events block global shortcuts; explicit editor shortcuts and native editable-field history remain available in their normal contexts.

### Text

- Japanese / English / numbers / common symbols.
- Multiline support.
- Default 12 pt.
- Font size from 8 to 200 pt.
- Plain text only for v1.0; no rich-text editor.

### Date

Default Japanese format: `YYYY/MM/DD`.

Default English format: `YYYY-MM-DD`.

Supported presets may include `YYYY/MM/DD`, `YYYY-MM-DD`, `MM/DD/YYYY`, and `DD/MM/YYYY`.

### Handwritten signature

- Pointer Events.
- Mouse, pen/stylus, and touch.
- Transparent background.
- Automatic whitespace crop.
- Black and blue at minimum.
- Optional opt-in local reuse.
- While the signature or initials dialog is open, preserve completed strokes and their proportions when the canvas resizes or the device rotates. Allow new strokes anywhere on the resized pad.
- In **描く / Draw**, **1画戻す / Undo stroke** or Ctrl/Cmd+Z removes the last stroke without touching the PDF history. Disable the button when the pad is empty. **消去 / Clear** clears the active tab.
- **使用する / Use** places the result. Closing the dialog without using it discards the draft.

### Signature / stamp images

Supported image inputs:

- PNG,
- JPEG,
- WebP.

Keep PNG transparency. Apply the same **100 MiB per file** limit to images, stamps, signature images and initials before creating a Blob URL or decoding. Explain the limit in the active view and allow a retry.

## 14. Existing form handling

If supported form fields exist, do not expose the term “AcroForm” in primary UI.

Use plain language such as:

> このPDFには入力できる欄があります。

Position supported field controls with the bundled PDF.js point-transform API, shared with added overlays. Preserve PDF-space rectangles at all four page rotations, cropped origins, fractional zoom, and non-default user units. Opening a form and switching language must not throw or change field values.

Provide natural HTML controls where practical. **前の入力欄 / Previous field** and **次の入力欄 / Next field** continue from the last focused field even when pressing a button moves focus away from that field. Skip read-only fields and support movement across pages. Tab and Shift+Tab leave the form at its last and first focusable fields respectively.

Existing signature fields are visual guidance only. Do not pretend a visual Browser Kitty signature becomes a cryptographic signed field.

## 15. Undo / Redo

Document history includes:

- add/remove overlay,
- move,
- resize,
- text/date changes,
- style changes,
- form-field value changes.

Keep up to 100 document operations. Undoing strokes in the drawing dialog is separate from this history.

For reversible deletion, prefer the canonical template toast with Undo instead of a confirmation dialog.

Use `AppConfirm` for destructive actions such as replacing an edited document, clearing all work, or deleting all saved signatures.

## 16. Keyboard support

- `Ctrl/Cmd + Z`: Undo in the editor, or remove the last stroke in the open drawing pad
- `Ctrl/Cmd + Shift + Z`: Redo
- `Ctrl/Cmd + Y`: Redo
- `Ctrl/Cmd + D`: duplicate selected overlay on the same page when not typing
- `Delete` / `Backspace`: delete selected overlay when not typing
- `Escape`: cancel selection/dialog when appropriate
- When an addition has focus, arrow keys move it. `Shift + Arrow` makes a larger move.
- Tab to the PDF preview itself. Leave arrows and Page Up / Page Down to native scrolling, even with an item selected or at a scroll boundary. Keep the PDF page and additions unchanged.
- Use the page buttons or thumbnails to change pages. Left / Right and Page Up / Page Down remain page shortcuts outside the preview, interactive controls and dialogs when no item is selected.

Preserve normal form input, toolbar and focused addition keyboard behavior.

## 17. Export contract

Primary output: PDF.

Default naming example:

```text
application.pdf
→
application-filled.pdf
```

The output filename must be editable before download. Unsafe filename characters must be sanitized and `.pdf` kept predictable.

Use **PDFを保存 / Save PDF** on desktop or **保存 / Save** in the phone action bar to review the filename, field warnings and save options. **PDFを作成 / Create PDF** generates the result. The final **PDFを保存 / Save PDF** starts the download; creation alone must not mark the document as saved. Do not silently overwrite the source PDF.

### Earlier export formats (historical)

The current handling of built-in fields and added text is specified in sections 18 and 19.

#### v0.5.0 implementation

v0.5.0 uses the already-embedded PDF.js save path rather than introducing a second PDF engine. Browser Kitty overlay items are converted to transparent appearance bitmaps and stored as standard PDF Stamp annotations when `saveDocument()` creates the output PDF. This keeps the original page content intact and allows Japanese text, marks, signatures, initials, and imported images to share one local export path.

#### v0.6.0 form implementation

v0.6.0 keeps PDF.js as the single PDF engine. Supported `Widget` annotations are read with `getAnnotations()` and represented with Browser Kitty-owned HTML controls positioned through the same PDF.js viewport coordinate conversion used by the editor. User-facing UI says that the PDF has fillable fields rather than exposing `AcroForm` as primary terminology.

Changed form values are written to PDF.js `AnnotationStorage` and saved through `saveDocument()`. Existing values remain unchanged unless the user edits them. Text/multiline, checkbox, radio, and choice fields participate in Browser Kitty Undo / Redo history. Signature widgets are visual placement guidance only and open the existing visual-signature workflow; they are not converted into certificate-based digital signatures.

When **Flatten entered values** is ON, Browser Kitty creates a self-contained visual Stamp appearance for each supported non-signature field at the original widget rectangle and saves the original widget with `noView` / `noPrint`. Signature widgets are hidden without adding an empty replacement; any Browser Kitty visual signature is exported separately as its own Stamp annotation. This makes the completed output visually fixed and non-interactive in normal viewers without rasterizing the whole PDF page. The underlying AcroForm dictionaries are not physically removed in v0.6.0, so this is explicitly a visual/non-interactive flattening strategy rather than structural form deletion.

## 18. Form flattening

Offer **入力内容を固定する / Fix entered form content**, on by default, for PDFs with supported form fields. This setting affects the PDF's built-in fields, not text, marks, signatures or images added with the editing tools.

- On: draw a fixed appearance for supported non-signature fields and hide the original widgets from viewing and printing. Respect each widget’s orientation on rotated pages. Do not apply the page rotation twice. This is visual flattening and leaves the underlying form data intact. Use the same layout for review and export. Fit text and choice labels down to **8 pt**, including an attempt at exactly 8 pt even for a fractional or smaller preferred size. Never fix a value below this size.
- Off: preserve interactive fields where the source PDF and PDF.js support it. Japanese values may be invisible in some viewers.

### Save review

- List actionable issues with page and field labels. Show at most five rows at a time with navigation to the remaining results.
- **必須・未入力 / Required**: group repeated widgets of the same field by type and name. Skip hidden, read-only and signature fields. Missing required values do not block creation.
- **枠外 / Doesn’t fit**: while fixing form content, report text and choice values that cannot fit at 8 pt or larger. Block creation until they fit or the setting is off. Identify read-only fields, keep them locked and tell the user to turn off **Fix entered form content**. Empty required fields remain advisory.
- Selecting a row returns to the corresponding field, including on a different page. Recheck the values on the next save attempt. Preserve the filename and both save choices during this round trip in the current document only. Never carry them over to a replacement PDF or persist them to browser storage.

## 19. Added text and cross-viewer checks

- Show **追加した文字の見た目を保つ / Keep added text visible** only for nonblank **文字 / Text** or **日付 / Date** additions that contain characters outside the supported WinAnsi set. It defaults to on, independently of form flattening.
- On: render each affected item as a transparent Stamp annotation with its own appearance, using local fonts. Include the whole item when scripts are mixed. Do not rasterize the page, unrelated text or existing form fields through this option. Preview and export use the same layout rules in page coordinates, including wrapping, shrinking and page rotation. If text cannot fit or no usable image can be generated, stop rather than silently losing text; preserve edits for retry.
- For these image appearances, normalize newlines and expand each tab to four spaces. Limit each item to 16,384 UTF-16 code units after normalization; wrapping and fitting stop at a 3.5 pt minimum. Render at up to 4× with a 4,096-pixel side limit, roughly 4 megapixels per item and 24 million pixels in total per export. Reject a blank image or an exceeded limit rather than dropping the item.
- Off: keep FreeText annotations and warn that some viewers may omit them on screen or in print. Ordinary supported Latin text and numeric dates remain FreeText in either mode. Marks and newly drawn signatures and initials retain their vector Ink path. Imported images remain raster stamps.
- Any future bundled font must be redistributable and embedded in the standalone HTML. The app does not download fonts. Missing device glyphs may still produce incorrect output. Image appearances are not ordinary searchable or editable text. Original strings can remain as alternative text in tagged PDFs. Neither this option nor form fixing redacts data. Check another viewer and print preview with annotations enabled. A successful reopen in this app alone does not establish print fidelity.

## 20. Application states

Explicit states:

```text
empty
loading-pdf
ready
editing
exporting
result
error
```

Async work from a previous source must not overwrite a newer source. Use a monotonically increasing generation/token or the template async-state pattern.

## 21. User-facing errors

Required categories:

- invalid/corrupt PDF,
- a page that the browser cannot display, with advice to update or try another browser,
- file over 100 MiB,
- password-protected PDF,
- unsupported image,
- memory pressure / allocation failure,
- export failure.

Do not show only `Error`.

Technical details may be placed behind a secondary detail affordance.

## 22. Accessibility

Required:

- visible focus,
- accessible names,
- real buttons/inputs,
- keyboard operation,
- `aria-live` status,
- Escape closing for dialogs,
- sufficient contrast,
- touch-friendly hit areas,
- `prefers-reduced-motion` support.

Do not distinguish critical states by color alone.

## 23. Bilingual UI

Japanese and English live in the same HTML.

Switching language does not reload the PDF or page.

User PDF contents and user-entered text are never translated automatically.

The language button displays the destination language code: **EN** in Japanese mode and **JA** in English mode, with a descriptive accessible name.

## 24. Help dialog

The upper-right **?** opens **使い方と注意事項 / How to use & notes**. Match desktop and phone instructions to the visible controls. Cover placement, stroke undo, field review, signing and download, privacy, optional on-device signature storage and deletion, loss of unsaved edits, file limits, unsupported PDFs and the limits of visual signatures and Japanese text export.

End with a collapsible **アプリ情報 / About this app** section. Show the app version, MIT License and UTC build time, with the full MIT text and the bundled PDF.js version and Apache License 2.0 text available offline. Derive the versions and build time from the app metadata and build manifest.

Keep the close button visible while the body scrolls, even on short phones with license text expanded. Support keyboard access, Escape and backdrop dismissal. Closing Help must not discard PDF edits.

## 25. Technical architecture

Application structure:

```text
PDF file
  ├─ PDF.js
  │   ├─ page rendering
  │   ├─ metadata
  │   └─ thumbnails
  ├─ supported form layer
  ├─ Browser Kitty overlay layer
  │   ├─ text/date
  │   ├─ marks
  │   ├─ signature/initials
  │   └─ image/stamp
  └─ PDF export engine
      ├─ original PDF
      ├─ form values
      ├─ overlays
      └─ completed PDF
```

## 26. Dependencies

v0.1.0:

- `pdfjs-dist` pinned exactly in `dependencies.json` and `dependencies.lock.json`.
- PDF.js main module and Worker embedded by the standard template dependency pipeline.

v0.5.0 export and v0.6.0 form editing/flattening continue to use `pdfjs-dist` and its built-in `AnnotationStorage` / `saveDocument()` path, so v0.6.0 adds no runtime dependency.

A second PDF-writing library or custom-font library may be added later only if a concrete post-v0.6 requirement cannot be met through PDF.js, and only through the template dependency pipeline.

No runtime CDN.

## 27. Security

- Do not evaluate user-entered text as HTML or JavaScript.
- Escape/safely insert filenames into DOM.
- Do not execute PDF JavaScript.
- Do not auto-open embedded attachments.
- Do not automatically navigate PDF links.
- Keep restrictive CSP and `connect-src 'none'`.

## 28. Performance

- Do not render every page at full resolution at startup.
- Current page receives full-quality rendering.
- Thumbnails are lazy rendered.
- Release/reuse offscreen canvas/page resources where practical.
- Share PDF.js initialization across opens and destroy each document's loading task on close, replacement, failure or cancellation. When opening the HTML directly, start the embedded worker from its Blob and release that URL after loading. Hosted pages can reuse the URL until page exit. Keep the runtime usable after a back/forward cache restore.
- Heavy PDFs must show visible progress/state rather than freezing without explanation.

## 29. Browser target

Primary:

- current Chrome,
- current Edge.

Compatibility targets:

- current Firefox,
- current Safari,
- iOS Safari,
- Android Chromium.

Direct `file://` opening of generated standalone HTML is required.

Load the embedded PDF.js module and its worker with fallbacks for missing `Map.prototype.getOrInsertComputed` and `Math.sumPrecise`. Preserve native implementations. In a browser without these APIs, verify the page and thumbnails render and an edited PDF can be saved and reopened. A missing API or a page rendering failure must not label a valid PDF as corrupt. A failed thumbnail must leave the page number usable.

## 30. Build and repository contract

Follow the current `htmlapps-template`.

Do not maintain a parallel custom build system.

Required release artifacts:

```text
dist/index.html
dist/index.self-extract.html
```

Canonical icon source:

```text
assets/favicon.svg
```

The builder must embed that exact SVG for both:

- browser favicon,
- upper-left application brand icon.

Common template infrastructure under `scripts/`, `components/`, `schemas/`, and `.github/` should stay aligned with the current template unless an app-specific technical need is documented.

After a pull request merges into `main`, the release workflow checks out the merge commit, runs the repository checks, and uses `v` plus the version in `app.config.json` as the release tag. A tag at another commit or an existing release is skipped. The two assets use the filenames `index.html` and `index.self-extract.html` with display labels `pdf-fill-sign.html` and `pdf-fill-sign.self-extract.html`.

## 31. Repository assets for formal release

Keep at minimum:

```text
assets/favicon.svg
assets/screenshot.png
assets/screenshot-en.png
assets/screenshot-mobile.png
```

Screenshots must show the actual application, not generated mockups.

## 32. Test PDF matrix

Maintain non-sensitive fixtures covering at least the following cases. Run `node tests/pdf-fixtures.cjs` to materialize the set in `.cache/test-pdfs/`. The browser tests can use the same fixtures directly in memory.

```text
01-basic.pdf
02-multipage.pdf
03-landscape.pdf
04-rotated-90.pdf
05-rotated-180.pdf
06-rotated-270.pdf
07-scan.pdf
08-acroform-text.pdf
09-acroform-checkbox.pdf
10-acroform-radio.pdf
11-acroform-dropdown.pdf
12-acroform-multiline.pdf
13-japanese-form.pdf
14-password.pdf
15-digital-signature.pdf
16-xfa.pdf
17-large-pages.pdf
18-corrupt.pdf
19-readonly-narrow.pdf
```

Fixtures must not contain real personal or confidential information. The signature fixture exercises detection of signature metadata only. Test the 100 MiB boundary without committing a large file. For the 80 pt read-only field in fixture 19, check the warning in both languages on desktop and phone, then turn off fixing and verify the full value survives a save and reopen.

## 33. v1.1.0 acceptance checks

Use synthetic data. In both languages, verify the drawing and save workflows on desktop and phone layouts. Exercise all combinations of form fixing and text preservation, including mixed-script text, the warning when preservation is off, and a field on a different page. Confirm a replacement PDF does not inherit the previous document’s save draft. See [Offline verification](VERIFY_OFFLINE.md) for the manual checks.

# Historical development plan

## v0.1.0 — PDF Foundation

### Goal

Complete the template-compliant, local PDF viewing foundation before any editing feature is introduced.

### Scope

- current `htmlapps-template` shell and components,
- canonical supplied favicon/app icon,
- PDF file picker,
- desktop Drag & Drop,
- 100 MiB guard,
- PDF.js + embedded Worker,
- PDF parse/render,
- page count,
- previous/next navigation,
- lazy full-page thumbnail list,
- fit width,
- zoom in/out,
- rotation-aware PDF.js viewport rendering,
- loading state,
- invalid PDF error,
- password-PDF error,
- Japanese/English UI,
- responsive desktop/mobile viewer,
- runtime `connect-src 'none'`,
- standalone build configuration.

### Out of scope

- editing overlays,
- signatures,
- PDF export.

### Exit criteria

- Basic, multipage, landscape, rotated and scanned PDFs render.
- Viewer is usable at 320–390 px widths without page-level horizontal scrolling.
- Template header/help/toast/confirm patterns are preserved.
- Canonical favicon and header icon use the exact same supplied SVG.
- `file://` remains a required release target.

## v0.2.0 — Overlay Editing

### Goal

Make non-form PDFs writable with basic local overlays.

### Scope

- explicit PDF coordinate model,
- Select tool,
- Text,
- Japanese text prototype,
- Date,
- ✓ / × / ○,
- move,
- resize,
- delete,
- basic inspector,
- first Undo / Redo,
- keyboard movement,
- rotation/zoom coordinate regression tests.

### Exit criteria

Overlay position stays stable through zoom and 0/90/180/270° page rotation.

## v0.3.0 — Handwritten Signature

- Signature dialog.
- Pointer Events.
- Mouse, pen, touch.
- Clear.
- Black / blue.
- Transparent background.
- Whitespace crop.
- Place/move/resize/delete/undo.
- Smartphone signature interaction validation.

## v0.4.0 — Images / Initials / Stamps

- PNG / JPEG / WebP.
- Transparent PNG preservation.
- Signature image.
- Initials.
- Stamp / generic image.
- Image normalization.
- Optional opt-in saved signature.
- Local delete of saved signatures.
- Privacy copy for local persistence.

## v0.5.0 — PDF Export

- Completed-PDF generation through the already embedded PDF.js `AnnotationStorage` / `saveDocument()` path.
- Browser Kitty overlays serialized as standard PDF Stamp annotations with self-contained appearance images.
- Text/date/marks export, including Japanese text as appearance pixels.
- Signature/initials/image export with transparency preservation.
- Editable output filename.
- `-filled.pdf` default.
- Export progress, success, failure, retry, and explicit download states.
- Original page content preserved; form flattening remains v0.6.0 scope.
- Browser display vs saved-PDF geometry validation.

At the end of v0.5.0, the non-form PDF workflow should already work end-to-end.

## v0.6.0 — Existing PDF Forms

- Detect supported fields without technical jargon.
- Text / multiline / checkbox / radio / dropdown and choice-list controls.
- Read-only handling.
- Required metadata where available, with non-blocking missing-field warnings.
- Tab / Shift+Tab and previous/next field navigation, including across pages.
- Preserve existing values and synchronize duplicate widgets for the same supported field.
- Include supported form-value changes in the existing Undo / Redo history.
- Save form values through PDF.js `AnnotationStorage`.
- Default-ON visual/non-interactive flattening by writing field appearances as Stamp annotations and marking original widgets `noView` / `noPrint`.
- Keep-editable option where safe when flattening is OFF.
- XFA limitation handling with overlay fallback.
- Existing signature-field visual guidance only; no certificate signing.

### v0.6.0 exit criteria

- Supported text, multiline, checkbox, radio, and choice fields display existing values and save edited values.
- Read-only fields cannot be edited.
- Required warnings do not block export.
- Tab and previous/next navigation can cross pages without trapping keyboard focus at the first/last field.
- Flatten ON creates a visually fixed result while hiding original supported widgets; flatten OFF preserves supported editable fields.
- Browser Kitty overlays continue to export alongside form values.
- XFA forms are explained without pretending their embedded form fields are editable.
- Runtime network behavior remains unchanged (`connect-src 'none'`).

## v0.7.0 — Editing Reliability

- Full Undo / Redo review.
- Up to 100 history operations.
- Keyboard shortcuts.
- Confirm destructive close / replace operations when the current content is unsaved.
- Track a saved baseline only after the completed-PDF download is initiated; content-only signatures exclude transient selection state.
- Show explicit Unsaved / Saved state without treating simple selection changes as edits.
- `beforeunload` warning only when the current PDF content differs from the last saved baseline.
- Safe PDF replacement: load the replacement successfully before destroying the currently open PDF.
- Last-open-request-wins stale-result guard for concurrent or delayed PDF loads.
- Serialize export generation and reject stale export results if the underlying PDF generation changes.
- Export failure recovery must retain all edits and restore retry/close controls.
- Long filename handling: preserve the full source name for inspection while sanitizing and capping the output filename.
- Zoom/page-switch state consistency.

### v0.7.0 exit criteria

- On both desktop and phones, the red Close PDF control always opens a confirmation dialog (even when saved/unchanged); its Close PDF confirmation action is red. When unsaved edits exist, the dialog uses the more explicit discard warning and action. Cancel preserves the open PDF. Replacing a PDF still requires confirmation when unsaved changes exist.
- Browser/tab unload warning is present only while unsaved edits exist.
- Starting the completed-PDF download establishes the saved baseline; subsequent Undo / Redo correctly toggles saved vs unsaved according to content.
- A corrupt/unsupported replacement PDF does not discard the currently open PDF.
- When two PDF-open operations overlap, a stale earlier result cannot replace the later selection.
- Repeated export triggers produce at most one active `saveDocument()` operation.
- Export failure leaves the editing session intact and allows retry.
- Long filenames do not create page-level horizontal overflow and generated filenames remain valid.
- Existing v0.6 form editing/flattening and v0.5 overlay export behavior remain available.
- Runtime network behavior remains unchanged (`connect-src 'none'`).

## v0.8.0 — Mobile / UX / Accessibility

Implemented smartphone/accessibility boundary:

- Reuse the template mobile-bottom-bar pattern as a four-action persistent bar: **Tools / Pages / Selected / Save**.
- Keep **Selected** disabled until a Browser Kitty-added item is selected; hide the empty Inspector on phone layouts.
- Hide the duplicate viewer-header Save button on phone layouts because Save is persistently available at the bottom.
- Keep the PDF stage scrollable for one-finger pan and add two-pointer pinch zoom with a temporary transform preview followed by a PDF re-render at the committed scale.
- Preserve Pointer Events move / resize for Browser Kitty overlays and enlarge the mobile resize handle to 26 px.
- Make primary phone touch targets at least 44 px for viewer controls, form navigation, history, and editing tools.
- Account for bottom safe areas in the persistent action bar, document padding, toast placement, and bottom-sheet dialog content.
- Constrain signature/export dialogs to `100dvh`, make their bodies internally scrollable, and compact them further on short and landscape phone viewports.
- Support landscape-phone behavior through 900 px width / 500 px height.
- Add focus-visible treatment for overlays, thumbnails, and form controls.
- Add keyboard operation for focused overlays and Arrow / Home / End navigation in the editing toolbar.
- Keep `prefers-reduced-motion` behavior for scrolling/animation helpers.
- Validate target widths 320 / 360 / 390 / 412 px with no page-level horizontal overflow.

### v0.8.0 exit criteria

- PDF selection → form/text entry → handwritten signature → completed-PDF creation/download can be completed using only a 320 px smartphone viewport.
- 320 / 360 / 390 / 412 px portrait layouts have no page-level horizontal scrolling.
- A short 320 × 568 viewport keeps signature and export dialogs inside the viewport with internal scrolling where necessary.
- 844 × 390 landscape-phone layout keeps the persistent action bar, enlarged touch targets, and no page-level horizontal scrolling.
- Synthetic two-pointer regression commits a zoom change after pinch preview; one-finger pan remains native to the scrollable stage.
- Overlay keyboard move/delete/select behavior and editing-toolbar keyboard navigation work without triggering page navigation accidentally.
- Existing v0.7 reliability, v0.6 form editing, and v0.5 export paths remain available.
- Runtime network behavior remains unchanged (`connect-src 'none'`).

## v0.9.0 — Release Candidate

Release-candidate refinements implemented before the full fixture pass:

- Use one consistent local sans-serif stack for text/date overlays; no font-family selector and no external font fetch.
- Raise Browser Kitty overlay font-size range from 8–48 pt to 8–200 pt.
- Replace the header privacy phrase with an app-specific descriptor while retaining the explicit local-processing badge and privacy explanation elsewhere.
- Allow the intro copy to use the available width instead of leaving a short orphaned second line on normal desktop widths.
- Keep the desktop thumbnail rail at a fixed height with internal scrolling.
- Group − / percentage / + as one zoom control; clicking the percentage resets to 100%.
- Add `Ctrl/Cmd + wheel` cursor-anchored zoom over the PDF stage.
- **Critical export regression fix:** Browser Kitty-created annotations must use the PDF.js `pdfjs_internal_editor_` AnnotationStorage key prefix. v0.5.0–v0.8.0 used Browser Kitty-only prefixes, so PDF.js could return a successful save while ignoring those newly added overlay/flatten annotations.
- Keep form-value saving and Browser Kitty overlay saving on the same `saveDocument()` path, with temporary export entries always removed after the operation.

Regression focus:

- real saved-PDF reopen check for text, marks, signature, image, initials, form values, and flatten appearance,
- all PDF fixtures,
- rotations,
- Japanese,
- form fields,
- password/XFA/digital-signature warnings,
- corrupt/large PDFs,
- Chrome / Edge / Firefox / Safari,
- Android Chromium / iOS Safari where practical,
- runtime external requests = 0,
- CSP,
- readable standalone,
- self-extract standalone,
- `file://`,
- empty/loading/ready/editing/exporting/result/error states,
- Japanese/English help and limitations,
- README draft.

## v0.9.3 — Workspace Height RC

- On desktop, grow the left thumbnails, middle PDF stage, and right inspector together to `max(620px, 100dvh - 228px)`.
- Retain separately scrollable thumbnail/PDF panes so zooming never changes the outer editor height.
- Reduce the empty desktop gap beneath a loaded PDF so the taller workspace uses that space without moving the footer down unnecessarily.
- Do not change the phone-specific stacked layout or any PDF export paths.

## v0.9.2 — Vector Export RC

- Export Browser Kitty text and date overlays through PDF.js FreeText annotations rather than raster Stamp images.
- Export ✓ / × / ○ marks as vector Ink paths.
- Keep normalized stroke data for newly drawn signatures / initials and export those strokes as vector Ink annotations.
- Keep uploaded signature images, initials images, stamps, photos, logos, PNG, JPEG, and WebP assets raster.
- Keep the existing `pdfjs_internal_editor_` AnnotationStorage key prefix and the single `saveDocument()` path.
- Do not add a runtime dependency or external font/network request. Text/date preview uses one local sans-serif stack; PDF.js FreeText export remains vector/text without embedding a Browser Kitty-supplied font file.
- Preserve vector stroke data in history and optional locally saved signature / initials records.

Regression focus:

- saved-PDF reopen verification for text, date, ✓ / × / ○, drawn signature, drawn initials, uploaded signature image, transparent PNG, form values, flatten ON, and flatten OFF,
- 0 / 90 / 180 / 270° pages,
- Japanese and English text,
- large font sizes through 200 pt,
- runtime external requests = 0 and standalone behavior unchanged.

## v1.0.0 — Formal Release

- Remove the text/date font-family selector and use one consistent local sans-serif stack.
- Keep vector FreeText export for text/date, vector Ink export for marks and newly drawn signatures/initials, and raster export only for image-based assets.
- Promote version metadata and documentation from release-candidate wording to v1.0.0.
- Remove the bundled `htmlapps-template.zip` from the release repository.

Stop adding scope and finish release quality.

Final tasks:

- version metadata,
- CHANGELOG,
- README / README.ja,
- THIRD_PARTY_NOTICES / license review,
- favicon,
- PC Japanese screenshot,
- PC English screenshot,
- mobile screenshot,
- final readable standalone,
- final self-extract build,
- repository check,
- standalone verification,
- GitHub Pages verification.

### v1.0 release condition

Release when all of the following are true:

- A PDF can be opened, filled, visually signed, and saved.
- Supported form and non-form PDFs both work.
- Japanese text export works correctly.
- PC and smartphone flows both complete.
- Completely local processing remains factually true.
- The single-HTML release works without runtime external dependencies.
- No release-blocking known bug remains.
- README, favicon, and screenshots are complete.

Do not delay v1.0 only because additional optional features could still be added.

## v1.0.2 icon consistency

- The canonical icon background and matching green details use `#16624f`.
- Background corner radii are exactly 25% of their corresponding width and height; existing bounds, padding, and foreground artwork are preserved.
- Header, favicon, and self-extract loader inherit the canonical `assets/favicon.svg`.

## v1.0.3 — Responsive layout audit

- Keep signature and PDF export dialog content scrollable on short desktop and phone windows, without moving the close header.
- Preserve existing input, editing/review, filename, export, privacy, and canonical icon behavior.
- Check native desktop and narrow/short CSS viewports in Japanese and English; report physical phone/Safari/on-screen keyboard coverage separately.

- Modal dialogs lock document scrolling without changing the current page position; internal dialog scrolling remains available.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.

## v1.1.1 — 操作要件

PDFの編集レイヤーとフォーム入力欄の読み上げ名を画面の言語に合わせます。

## v1.1.2 — 操作要件

支援技術でページ一覧と選択中の項目を区別できるよう、まとまりごとに名前を付けました。見出しの階層を画面の構成に合わせ、見出し間を順に移動できるようにしました。TabキーでPDFのプレビューに移動し、キーボードでスクロールできます。
