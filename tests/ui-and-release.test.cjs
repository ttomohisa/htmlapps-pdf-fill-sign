'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..');
const source = fs.readFileSync(path.join(root,'src/index.template.html'),'utf8');
const workflow = fs.readFileSync(path.join(root,'.github/workflows/release-on-merge.yml'),'utf8');
const app = JSON.parse(fs.readFileSync(path.join(root,'app.config.json'),'utf8'));

test('the initial view keeps a single description and an accessible PDF picker',()=>{
  const start = source.slice(source.indexOf('<main'),source.indexOf('id="viewer"'));
  assert.doesNotMatch(start, /heroTitle|introTitle/);
  assert.equal((start.match(/data-i18n="lead"/g) || []).length, 1);
  assert.match(start, /class="local-badge"/);
  assert.match(start, /<button\b[^>]*id="selectButton"[^>]*data-i18n="selectPdf"/);
  assert.match(start, /id="fileInput"[^>]*accept="application\/pdf,\.pdf"/);
  assert.doesNotMatch(start, /id="dropZone"[^>]*(?:role="button"|tabindex="0")/);
  assert.match(start, /data-i18n="dropTitle"/);
  assert.match(start, /data-i18n="fileLimit"/);
  assert.match(start, /<path d="m8 10 4 4 4-4"\/>/);
});
test('Help ends with build and third-party license details; footer links to this repository',()=>{
  const help = source.match(/<dialog id="helpDialog"[^>]*>[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(help && help.includes('data-i18n="helpNoteSignature"'));
  const details = help.match(/<details\b[^>]*class="build-details"[^>]*>[\s\S]*<\/details>/)?.[0];
  assert.ok(details && help.indexOf(details) > help.indexOf('data-i18n="helpNoteSignature"'));
  assert.match(details, /<summary\b[^>]*>[\s\S]*class="about-icon"/);
  for (const id of ['buildVersion','builtAt','appLicenseText','pdfjsLicenseText','pdfjsVersion']) {
    assert.ok(details.includes('id="' + id + '"'), id + ' missing from app information');
  }
  const footer = source.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
  assert.ok(footer && footer.includes('id="footerVersion"'));
  assert.ok(footer.includes('href="https://github.com/' + app.repository.owner + '/' + app.repository.name + '"'));
});
test('PDF load state hides the entire introduction and restores it on close',()=>{
  assert.match(source,/body\.pdf-has-document \.page-intro \{ display: none; \}/);
  assert.match(source,/document\.body\.classList\.toggle\('pdf-has-document', active\)/);
  assert.match(source,/function updateMobileUi\(\)/);
  assert.match(source,/async function releaseDocument\(\)/);
  assert.match(source,/await releaseDocument\(\)/);
});
test('phone header scrolls normally while desktop header stays sticky',()=>{
  assert.match(source,/\.app-header \{\s*position: sticky;/);
  assert.match(source,/@media \(max-width: 640px\), \(max-width: 900px\) and \(max-height: 500px\) and \(orientation: landscape\)/);
  assert.match(source,/\.app-header \{ position: static; \}/);
  assert.match(source,/body \.pdf-edit-toolbar, body \.pdf-inspector, body \.pdf-thumbnails \{ scroll-margin-top: 12px; \}/);
  assert.match(source,/\.pdf-mobile-action-bar:not\(\[hidden\]\) \{/);
});
test('PDF control row remains compact and accessible on narrow phones',()=>{
  assert.match(source,/\.pdf-viewer-controls \{ width: 100%; flex-wrap: nowrap; justify-content: space-between; gap: 4px; \}/);
  assert.match(source,/\.pdf-fit-button span, \.pdf-close-button span \{ display: none; \}/);
  assert.match(source,/@media \(max-width: 390px\)/);
  assert.match(source,/\.pdf-viewer-head \{ padding-inline: 0; \}/);
  assert.match(source,/<button class="button pdf-close-button" id="closePdfButton"[^>]+data-i18n-aria-label="closePdf"/);
  assert.match(source,/<span data-i18n="closePdf">PDFを閉じる<\/span>/);
  assert.match(source,/id="fitButton"[^>]+data-i18n-title="fitWidth"/);
  assert.match(source,/id="zoomResetButton"[^>]+data-i18n-aria-label="zoomReset"/);
});
test('Close PDF uses a compact cross icon on desktop and keeps phone tap targets',()=>{
  assert.match(source,/\.pdf-close-button \{ display: inline-flex; align-items: center; justify-content: center; gap: 6px;/);
  assert.match(source,/\.pdf-close-button svg \{ display: block; flex: none; width: 16px; height: 16px; \}/);
  assert.match(source,/<button class="button pdf-close-button" id="closePdfButton"[^>]+data-i18n-aria-label="closePdf"/);
  assert.match(source,/<path d="M18 6 6 18M6 6l12 12"\/>/);
  assert.doesNotMatch(source,/M14 2H6a2 2 0 0 0-2 2v16/);
  assert.match(source,/\.pdf-close-button svg \{ display: block; width: 18px; height: 18px; \}/);
  assert.match(source,/flex: 0 0 40px; width: 40px; height: 44px; min-height: 44px; padding: 0;/);
});
test('desktop and phone close controls are red and always ask for confirmation',()=>{
  assert.match(source,/\.pdf-close-button \{ display: inline-flex; align-items: center; justify-content: center; gap: 6px; color: #b42318;/);
  assert.match(source,/closePdfConfirmTitle: 'PDFを閉じますか？'/);
  assert.match(source,/closePdfConfirmTitle: 'Close this PDF\?'/);
  assert.match(source,/title: translate\(unsaved \? 'discardTitle' : 'closePdfConfirmTitle'\)/);
  assert.match(source,/confirmLabel: translate\(unsaved \? 'discardCloseAction' : 'closePdf'\)/);
  assert.match(source,/cancelLabel: translate\('cancel'\), tone: 'danger'/);
  assert.match(source,/if \(!confirmed \|\| state\.pdf !== currentPdf \|\| state\.exporting\) return;/);
  assert.doesNotMatch(source,/if \(unsaved \|\| mobileQuery\?\.matches\) \{/);
});
test('merged pull requests trigger exactly one versioned GitHub Release',()=>{
  assert.match(workflow,/pull_request:\s*\n\s+types: \[closed\]/);
  assert.match(workflow,/branches: \[main\]/);
  assert.match(workflow,/if: github\.event\.pull_request\.merged == true/);
  assert.match(workflow,/contents: write/);
  assert.match(workflow,/merge_commit_sha/);
  assert.match(workflow,/\.\/scripts\/check-repository\.ps1/);
  assert.match(workflow,/\$tag = "v\$version"/);
  assert.match(workflow,/\$existingTag = @\(& git tag --list \$tag\)/);
  assert.match(workflow,/if \(\$existingTag\.Count -gt 0\)/);
  assert.doesNotMatch(workflow,/\(\[string\]\(& git tag --list \$tag\)\)\.Trim\(\)/);
  assert.match(workflow,/gh release view/);
  assert.match(workflow,/gh release create/);
  assert.match(workflow,/--target \$env:MERGED_COMMIT/);
  assert.match(workflow,/--generate-notes/);
  assert.match(workflow,/dist\/index\.html#pdf-fill-sign\.html/);
  assert.match(workflow,/dist\/index\.self-extract\.html#pdf-fill-sign\.self-extract\.html/);
  assert.equal(app.version,'1.0.6');
});
