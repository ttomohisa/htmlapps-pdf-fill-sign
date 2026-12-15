# Offline verification for PDF Fill & Sign

1. Run `build-standalone.bat` on Windows. Open `dist/index.html` directly via `file://`. Repeat the checks below with `dist/index.self-extract.html` and the root `pdf-fill-sign.html`.
2. Clear the browser's Network panel, enable offline mode and reload. Confirm the application icon matches `assets/favicon.svg`. The self-extracting loader must disappear without decompression or CSP errors.
3. On desktop, verify the drop area, local-processing badge and footer. On a phone, check that the file picker and size limit are visible without desktop drop instructions or an informational footer. Test keyboard activation of **Choose PDF**.
4. In Japanese and English, open **? → About this app**. Compare the version and UTC build time with the build metadata. Expand both license sections, check the PDF.js version and scroll to the last line at a short phone height. No network request should be required.
5. Open a non-sensitive, multi-page test PDF. Confirm that the introduction disappears. Check thumbnails, zoom and the phone's **Tools / Pages / Selected / Save** bar. With a form, move across pages with the field buttons, skip read-only fields and verify Tab can leave the form.
6. Add text, a date, a mark and a synthetic handwritten signature. Move, duplicate and resize an item. Undo and redo. In the signature dialog, use Enter on **Image** and verify that choosing a file keeps the dialog open. Press Space on **Fix entered form content** in the save dialog and check that only the checkbox toggles. In both dialogs, confirm Escape and a click outside still dismiss them. Switch languages and confirm the edits remain. Cancel closing the document and verify it stays open.
7. Choose **Save PDF** (phone: **Save**). Check the warning for Japanese text added with **Text**. Change the filename, choose **Create PDF**, then choose **Save PDF**. Check the downloaded name and content. Repeat with **Fix entered form content** on and off for built-in fields.
8. Reopen the saved copy in this app and the intended recipient's viewer. Check print preview, especially Japanese text. Note any missing additions separately from connectivity failures: built-in form flattening does not fix added FreeText annotations.
9. Confirm closing returns to the picker. Verify no console errors or external resource requests during normal use. Do not follow the optional GitHub link during this check: it deliberately opens an external site.

For GitHub Pages, load the HTML while online, clear the Network panel, then go offline without reloading and repeat the workflow. The online page must not need to fetch PDF.js, its Worker, fonts or license text.

Known limitation: in Playwright WebKit 26, `file://` blocks the PDF.js worker import and PDF loading stalls. The same build loaded the PDF over localhost. Test local files separately from hosted pages, and do not treat WebKit automation as a Safari device test.
