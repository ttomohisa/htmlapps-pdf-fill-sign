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
- Jump from the save dialog to an empty required field or an entry that does not fit.
- Preserve Japanese text and dates as images without turning the entire page into an image.

## How to use

1. Select **Choose PDF**. On desktop you can also drop one PDF into the file area.
2. If you see fillable fields, type directly into them. **Previous field** and **Next field** continue from the last field you used, skipping read-only fields. You can also use `Tab` and `Shift+Tab`.
3. To add something outside an existing field, choose **Text**, **Date**, **Check**, **Cross** or **Circle**, then click or tap the spot on the PDF. Edit text, size and color in **Selected item**.
4. For a signature, choose **Signature** or **Initials**. Draw with a mouse, finger or pen, or choose **Image**, then press **Use**. For a stamp or photo, choose **Image / stamp** and select a PNG, JPEG or WebP file.
5. Drag an item to position it. Drag its lower-right handle to resize it. **Duplicate selected item** makes a copy on the same page.
6. Choose **Save PDF** (on phones, **Save**). Check the file name and save options. Choose **Create PDF**, then **Save PDF** to download it. For example, `form.pdf` becomes `form-filled.pdf` by default. Creating the PDF alone does not download it.

**Before submitting:** Open the saved copy in the intended viewer and check print preview. If text or signatures are missing, make sure the viewer is set to show and print annotations.

### Correct a signature or initials

On the **Draw** tab, choose **Undo stroke** to remove the last line you drew. Choose **Clear** to start over. You can rotate your phone without losing the strokes you have drawn.

### On a phone

Tap **Tools**. If not all tools fit, use the arrows or swipe the toolbar sideways to see the rest. Pan the PDF with one finger or pinch with two fingers to zoom. **Pages** takes you to the thumbnails. Select an addition and tap **Selected** to adjust it. **Save** stays at the bottom. The red × beside the file name closes the PDF after confirmation.

### Help and app information

Use **EN / JA** to switch languages without changing your entries. Open **? → About this app** to see the version, UTC build time, MIT license and bundled PDF.js license, even offline. The desktop footer also shows the version and a link to the GitHub repository.

### Keyboard shortcuts

Press `Tab` to focus the PDF preview. Use the arrow keys or `Page Up` / `Page Down` to scroll within the page, even when an item is selected. Use the page buttons or thumbnails to switch pages. The thumbnail list identifies the current page for screen readers. Closing the PDF returns focus to **Choose PDF**.

| Shortcut | Action |
| --- | --- |
| `Tab` / `Shift + Tab` | Next / previous supported PDF form field |
| `Ctrl` / `⌘` + `Z` | Undo the last stroke while drawing. In the PDF editor, undo the last edit when not typing in a field. |
| `Ctrl` / `⌘` + `Shift` + `Z` or `Ctrl` / `⌘` + `Y` | Redo |
| `Ctrl` / `⌘` + wheel | Zoom around the cursor in the PDF preview |
| `Ctrl` / `⌘` + `D` | Duplicate the selected addition on the same page when not typing |
| `Delete` / `Backspace` | Delete the selected Browser Kitty item when not typing |
| `Esc` | Clear the current selection/tool |
| Arrow keys | Move a focused addition |
| `Shift` + Arrow | Move it by a larger amount |

### Centering additions

Choose **Center horizontally** or **Center vertically** in **Selected item**. The item moves relative to the displayed page, including rotated or cropped pages, without changing size or content. If the item is too large for one direction, that direction is unavailable.

Undo and redo can change content on a different page without switching pages. Use the left and right arrow keys to move between tools, or Home and End for the first and last available tools. Editor shortcuts are inactive while a dialog is open.

## Before you save

### Built-in PDF fields

If the save dialog lists fields to review, select a row to go to that field. After editing, reopen the dialog to continue with the same file name and settings.

- **Required** means the PDF marks this empty field as required. You can still save.
- **Doesn’t fit** means the value would need text smaller than 8 pt. Shorten it or turn off **Fix entered form content** before creating the PDF. If the field is read-only, turn the setting off to keep the full value.

**Fix entered form content** is on by default. The app draws values in the orientation of the original fields, even on rotated pages, then hides the fields from view and print. This does not remove the underlying form data or redact the PDF. Turn it off to keep supported fields editable where possible. Some viewers may not display Japanese field values with this option off.

### Items added with Text or Date

**Keep added text visible** appears when an item contains Japanese or other characters the default PDF font cannot display. This option is independent of the setting for built-in fields.

- **On (default):** The app uses fonts on your device to turn just the affected items into images with transparent backgrounds. For example, in a single box containing “山田 A”, the “A” also becomes part of the image. The rest of the page is not converted to an image. You cannot search or edit the image as ordinary text, but its contents may remain in the PDF as alternative text.
- **Off:** The app saves the items as FreeText annotations without embedding a Japanese font. Some viewers may not display or print them.

Check that your device has fonts for the characters you need. If text does not fit, enlarge the box or shorten the text.

## Privacy and offline use

The app processes PDFs, form values, signatures and images in your browser. It does not use analytics, remote fonts, runtime CDNs or external APIs. Both standalone HTML variants include PDF.js and its Worker and use `connect-src 'none'`. The optional GitHub link opens an external site only when you follow it.

The app does not autosave the PDF or your edits. Download the completed file before closing. The red **Close PDF** button asks for confirmation. Choose **Cancel** to keep working.

Your language preference may be stored locally. **Save on this device** is optional and saves a signature or initials in this browser's IndexedDB. Avoid it on a shared device. Use **Delete saved** in the corresponding dialog to remove the stored copy.

## Limitations

- Open one PDF at a time. Each PDF or image, including stamps, signatures and initials, can be up to 100 MiB.
- Password-protected PDFs are not supported. You cannot edit XFA fields, but you can add text or signatures to pages that display and fill supported standard fields (AcroForm) in the same PDF.
- Handwriting and images are **visual signatures**. Placing one in a signature field does not create a certificate-based digital signature. There is no identity check, signature request or audit trail. Editing a previously signed PDF may invalidate its digital signatures. The app warns when it detects them.
- Text and dates with ordinary Latin characters stay as FreeText annotations. Check marks, crosses, circles and newly drawn signatures or initials use vector Ink annotations. Signature images, stamps and photos remain raster images.

## Browser support

Chrome and Edge are the primary targets. Firefox, Safari, iOS Safari and Android Chromium are compatibility targets.

If the browser cannot display a PDF, try updating the browser or opening the file in another one. A missing thumbnail still has a page number you can select.

## Standalone HTML

Choose `pdf-fill-sign.html` (readable) or `pdf-fill-sign.self-extract.html` (compressed) from [GitHub Releases](https://github.com/ttomohisa/htmlapps-pdf-fill-sign/releases/latest). They download as `index.html` and `index.self-extract.html` respectively. Open either file in your browser. See [Offline verification](VERIFY_OFFLINE.md).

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

In PowerShell 7 on Windows:

```powershell
./scripts/check-powershell-syntax.ps1
./build-standalone.ps1
Copy-Item dist/index.html pdf-fill-sign.html
./scripts/check-repository.ps1
```

Generated files are written under `dist/`. Do not edit generated HTML manually.

After a pull request is merged into `main`, the release workflow builds and checks the merged commit. For a new version in `app.config.json`, it creates the matching tag and GitHub Release with both standalone HTML files. It skips tags pointing at a different commit and does not republish an existing release. Merging the PR remains a manual step.

### Tests

Run `node --test tests/*.test.cjs tests/*.test.mjs` with Node.js 24. The repository check also verifies the readable, root and decoded self-extract artifacts. Simulated DOM and coordinate tests do not replace browser checks with real PDFs.

Run `node tests/pdf-fixtures.cjs` to write 19 synthetic PDFs to `.cache/test-pdfs/` for manual checks, including a narrow read-only field. The signature sample tests the warning only. After building, run `node scripts/mobile-layout.browser.cjs` with Playwright and Chromium installed to exercise these cases and keyboard navigation offline.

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

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.

## v1.1.1

Localize the accessible names of the PDF editing layer and form fields.

## v1.1.2

The page list and selection settings now have distinct names for assistive technology. Heading levels now follow the structure of the workspace for easier navigation. Press Tab to focus the PDF preview and scroll with the keyboard.
