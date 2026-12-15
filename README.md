# PDF Fill & Sign

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-pdf-fill-sign/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-pdf-fill-sign/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-pdf-fill-sign/)

[日本語版 README](README.ja.md)

Fill in a form, add a handwritten signature or image, and save a new PDF in your browser. The app never uploads your document.

## 🚀 Live demo

### [Open PDF Fill & Sign on GitHub Pages](https://ttomohisa.github.io/htmlapps-pdf-fill-sign/)

No account or installation is required. To work offline, open the standalone `pdf-fill-sign.html` in your browser.

[![A sample studio tour form with a name, date, check marks and handwritten signature](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-pdf-fill-sign/)

[日本語の画面](assets/screenshot.png) · [Mobile screenshot](assets/screenshot-mobile.png)

## Features

- Fill existing text fields, checkboxes, radio buttons, dropdowns and lists, even across pages.
- On a scan or a PDF without fields, place text, dates, ✓ / × / ○ marks, handwritten signatures, initials or images anywhere on the page.
- Move, resize, center or duplicate additions. Undo and redo edits to additions and supported form fields.
- Review pages with thumbnails and zoom, then save a separate copy under a name you choose.

## How to use

1. Select **Choose PDF**. On desktop you can also drop one PDF into the file area.
2. If you see fillable fields, type directly into them. **Previous field** and **Next field** continue from the last field you used, skipping read-only fields. You can also use `Tab` and `Shift+Tab`.
3. To add something outside an existing field, choose **Text**, **Date**, **Check**, **Cross** or **Circle**, then click or tap the spot on the PDF. Edit text, size and color in **Selected item**.
4. For a signature, choose **Signature** or **Initials**. Draw with a mouse, finger or pen, or choose **Image**, then press **Use**. For a stamp or photo, choose **Image / stamp** and select a PNG, JPEG or WebP file.
5. Drag an item to position it. Drag its lower-right handle to resize it. **Duplicate selected item** makes a copy on the same page.
6. Choose **Save PDF** (on phones, **Save**). Check the file name and any form settings. Choose **Create PDF**, then **Save PDF** to download it. For example, `form.pdf` becomes `form-filled.pdf` by default. Creating the PDF alone does not download it.

**Before submitting:** Open the saved copy in the intended viewer and check print preview. Japanese text added with **Text** can be visible in the editor but missing in another viewer or in print. The save dialog warns about potentially affected text and dates. Fixing the PDF's built-in fields does not change these additions.

### On a phone

Tap **Tools** and swipe the toolbar sideways for more tools. Pan the PDF with one finger or pinch with two fingers to zoom. **Pages** takes you to the thumbnails. Select an addition and tap **Selected** to adjust it. **Save** stays at the bottom.

### Help and app information

Use **EN / JA** to switch languages without changing your entries. Open **? → About this app** to see the version, UTC build time, MIT license and bundled PDF.js license, even offline. The desktop footer also shows the version and a link to the GitHub repository.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Tab` / `Shift + Tab` | Next / previous supported PDF form field |
| `Ctrl` / `⌘` + `Z` | Undo when not typing in a field |
| `Ctrl` / `⌘` + `Shift` + `Z` or `Ctrl` / `⌘` + `Y` | Redo |
| `Ctrl` / `⌘` + wheel | Zoom around the cursor in the PDF preview |
| `Ctrl` / `⌘` + `D` | Duplicate the selected addition on the same page when not typing |
| `Delete` / `Backspace` | Delete the selected Browser Kitty item when not typing |
| `Esc` | Clear the current selection/tool |
| Arrow keys | Move the selected Browser Kitty item |
| `Shift` + Arrow | Move it by a larger amount |

### Centering additions

Choose **Center horizontally** or **Center vertically** in **Selected item**. The item moves relative to the displayed page, including rotated or cropped pages, without changing size or content. If the item is too large for one direction, that direction is unavailable.

Undo and redo can change content on a different page without switching pages. Arrow keys in the toolbar move focus between tools. Editor shortcuts are inactive while a dialog is open.

## PDF forms and flattening

**Fix entered form content** is available for supported built-in PDF fields. It does not affect items you added with the toolbar.

- **On (default):** The app draws the current values and hides the original fields from view and print. This does not remove the underlying form data or redact the PDF. The app reduces text size if needed. If the value still does not fit, shorten it or turn this option off.
- **Off:** Supported fields stay editable where possible. Check Japanese field values carefully in the saved file, as some viewers may not show them.

A warning about empty required fields does not prevent saving. Review those fields before submitting.

## Privacy and offline use

The app processes PDFs, form values, signatures and images in your browser. It does not use analytics, remote fonts, runtime CDNs or external APIs. Both standalone HTML variants include PDF.js and its Worker and use `connect-src 'none'`. The optional GitHub link opens an external site only when you follow it.

The app does not autosave the PDF or your edits. Download the completed file before closing. The red **Close PDF** button asks for confirmation. Choose **Cancel** to keep working.

Your language preference may be stored locally. **Save on this device** is optional and saves a signature or initials in this browser's IndexedDB. Avoid it on a shared device. Use **Delete saved** in the corresponding dialog to remove the stored copy.

## Limitations

- Open one PDF at a time, up to 100 MiB. Password-protected files are not supported. You can add items over an XFA page if it renders, but cannot edit its XFA fields.
- Handwriting and images are **visual signatures**. Placing one in a signature field does not create a certificate-based digital signature. There is no identity check, signature request or audit trail. Editing a previously signed PDF may invalidate its digital signatures. The app warns when it detects them.
- Text and dates are FreeText annotations without an embedded Japanese font. Check marks, crosses, circles and newly drawn signatures or initials use vector Ink annotations. Signature images, stamps and photos remain raster images.

## Browser support

Chrome and Edge are the primary targets. Firefox, Safari, iOS Safari and Android Chromium are compatibility targets.

In WebKit 26 tests, opening the saved HTML via `file://` left PDF loading stalled. If this happens, try opening the same file in Chrome.

## Standalone HTML

Open `pdf-fill-sign.html` directly in your browser. After a local build, use `dist/index.html` or `dist/index.self-extract.html`. Each file works on its own, including over `file://`. See [Offline verification](VERIFY_OFFLINE.md).

## Development and build layout

```text
.
├─ src/index.template.html       # Application template
├─ dependencies.json             # Pinned runtime dependency declaration
├─ dependencies.lock.json        # Verified dependency lock data
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
├─ assets/favicon.svg
└─ .github/workflows/
   ├─ build-standalone.yml       # Pull request/build validation
   ├─ deploy-pages.yml           # GitHub Pages deployment
   └─ release-on-merge.yml       # Tag and release after PR merge
```

## Build

On Windows PowerShell 7:

```powershell
./scripts/check-powershell-syntax.ps1
./build-standalone.ps1
Copy-Item dist/index.html pdf-fill-sign.html
./scripts/check-repository.ps1
```

Generated files are written under `dist/`. Do not edit generated HTML manually.

After a pull request is merged into `main`, the release workflow rebuilds and verifies the standalone artifacts, then creates the version tag from `app.config.json` and a GitHub Release with both the readable and self-extracting HTML files. An existing release is not republished. Merging the PR remains a manual step.

### Tests

Run `node --test tests/*.test.cjs tests/*.test.mjs` with Node.js 24. The repository check also verifies the readable, root and decoded self-extract artifacts. Simulated DOM and coordinate tests do not replace browser checks with real PDFs.

For an optional PDF round trip after building, run `node tests/verify-duplicate-export.cjs` with `@napi-rs/canvas` available as development tooling. The script uses cached PDF.js to reopen text, dates, marks and vector signatures at all four rotations. Set `PDF_TEST_OUTPUT_DIR` to an existing directory to keep its PDFs.

## Dependencies

| Library | Version | License | Purpose |
| --- | ---: | --- | --- |
| PDF.js / `pdfjs-dist` | 6.3.289 | Apache-2.0 | PDF loading, rendering, forms, annotations, and saving |

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for license details.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).
