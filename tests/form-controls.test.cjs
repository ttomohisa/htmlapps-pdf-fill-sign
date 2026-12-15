// Production form functions with the exact PageViewport/Util shipped in the HTML.
// This dependency-free VM test is not browser rendering or PDF save/reopen QA.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(process.env.PDF_APP_SOURCE || path.join(root, 'src/index.template.html'), 'utf8');
const release = fs.readFileSync(process.env.PDF_APP_SOURCE || path.join(root, 'pdf-fill-sign.html'), 'utf8');
const bundle = JSON.parse(release.match(/const assetBundle = ([^\n]+);/)[1]);
const asset = bundle.dependencies['pdfjs-dist'].assets.pdf;
const stored = Buffer.from(asset.base64, 'base64');
const engine = (asset.compression === 'gzip' ? zlib.gunzipSync(stored) : stored).toString('utf8');
const classes = ['Util', 'PageViewport'].map(name => {
  const match = engine.match(new RegExp(`^class ${name} \\{[^]*?^\\}`, 'm'));
  assert.ok(match, `Embedded PDF.js class ${name}`);
  return match[0];
}).join('\n');
const plain = value => JSON.parse(JSON.stringify(value));
function load(context, names) {
  for (const name of names) {
    const match = source.match(new RegExp(`      (?:async )?function ${name}\\([^]*?(?=\\n      (?:async )?function |\\n      const |\\n      \\$)`));
    assert.ok(match, `Production function ${name}`);
    vm.runInContext(match[0], context);
  }
}
function element(tagName = 'div') {
  return { tagName, dataset: {}, style: {}, children: [], attributes: {}, listeners: {},
    classList: { toggle() {}, add() {} },
    set textContent(value) { this.text = value; this.children = []; },
    get textContent() { return this.text; },
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
    addEventListener(type, callback) { this.listeners[type] = callback; },
    appendChild(child) { this.children.push(child); }
  };
}
function setup({ rotation = 0, scale = 1, userUnit = 1, viewBox = [0, 0, 500, 650] } = {}) {
  const nodes = new Map();
  const node = id => { if (!nodes.has(id)) nodes.set(id, element()); return nodes.get(id); };
  const state = { pdf: {}, page: 1, tool: 'select', scale, formFieldsByPage: new Map(), formValues: {}, formInitialValues: {} };
  const context = vm.createContext({ state, $, document: { createElement: element, querySelector: () => null,
    querySelectorAll: () => [], documentElement: {} }, APP_CONFIG: JSON.parse(fs.readFileSync(path.join(root, 'app.config.json'))),
    language: 'ja', updateMeta() {}, renderInspector() {}, renderOverlays() {}, updateFormNotice() {},
    beginFormFieldEdit() {}, commitFormFieldEdit() {}, setFormFieldValue() {}, handleFormTab() {},
    rotation, scale, userUnit, viewBox });
  function $(id) { return node(id); }
  vm.runInContext(classes + '\nstate.viewport = new PageViewport({ viewBox, scale, userUnit, rotation });', context);
  vm.runInContext(source.slice(source.indexOf('      const translations = {'), source.indexOf('      const $ = selector')), context);
  load(context, ['translate', 'applyLanguage', 'formFieldKind', 'initialFormValue', 'currentFormValue',
    'viewportRectFromPdfRect', 'formRectInViewport', 'formFieldLabel', 'renderFormLayer']);
  return { context, state, node, run: code => vm.runInContext(code, context) };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);

for (const rotation of [0, 90, 180, 270]) for (const scale of [.25, .73, 1, 2.65]) {
  test(`fillable fields use the shipped viewport API at rotation ${rotation}, zoom ${scale}`, () => {
    const { state, context, run } = setup({ rotation, scale, userUnit: 1.5, viewBox: [10, -20, 510, 630] });
    assert.equal(typeof state.viewport.convertToViewportRectangle, 'undefined', 'Exercise the current PDF.js API');
    for (const rect of [[40, 520, 300, 546], [300, 546, 40, 520], [40, 477, 60, 497]]) {
      context.field = { rect };
      const before = plain(rect);
      const actual = run('formRectInViewport(field)');
      // Independent affine calculation includes crop origin, page rotation and user unit.
      const [a, b, c, d, e, f] = state.viewport.transform;
      const xs = [], ys = [];
      for (const x of [rect[0], rect[2]]) for (const y of [rect[1], rect[3]]) {
        xs.push(a * x + c * y + e); ys.push(b * x + d * y + f);
      }
      const expected = { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(1, Math.max(...xs) - Math.min(...xs)), height: Math.max(1, Math.max(...ys) - Math.min(...ys)) };
      for (const key of Object.keys(expected)) near(actual[key], expected[key]);
      assert.deepEqual(rect, before, 'Do not mutate PDF-space geometry');
    }
  });
}
test('supported field controls survive language changes with values and geometry intact', () => {
  const { state, context, node, run } = setup();
  state.formFieldsByPage.set(0, [
    { id: 'name', fieldType: 'Tx', fieldName: 'qa_name', alternativeText: 'QA Name', rect: [40, 520, 300, 546] },
    { id: 'approved', fieldType: 'Btn', checkBox: true, fieldName: 'qa_approved', rect: [40, 477, 60, 497] }
  ]);
  state.formValues = { name: 'Synthetic QA', approved: true };
  for (const language of ['ja', 'en', 'ja']) {
    context.language = language;
    run('applyLanguage()');
    const controls = node('#formLayer').children;
    assert.equal(controls.length, 2);
    assert.equal(controls[0].children[0].value, 'Synthetic QA');
    assert.equal(controls[1].children[0].checked, true);
    assert.equal(controls[0].style.left, '40px'); assert.equal(controls[0].style.top, '104px');
    assert.equal(controls[0].style.width, '260px'); assert.equal(controls[0].style.height, '26px');
    assert.equal(controls[0].children[0].attributes['aria-label'], 'QA Name');
  }
  assert.deepEqual(state.formValues, { name: 'Synthetic QA', approved: true });
});
test('missing page/field geometry remains a harmless empty form layer', () => {
  const { state, run } = setup();
  assert.equal(run('formRectInViewport(null)'), null);
  assert.equal(run('formRectInViewport({})'), null);
  state.viewport = null;
  assert.equal(run('formRectInViewport({rect:[0,0,20,20]})'), null);
  assert.doesNotThrow(() => run('renderFormLayer()'));
});
test('language switch shows the destination code and accessible name; privacy wording stays accurate', () => {
  const { state, context, node, run } = setup(); state.pdf = null;
  for (const [language, label, accessibleName, badge] of [
    ['ja', 'EN', '英語に切り替え', '完全ローカル処理'],
    ['en', 'JA', 'Switch to Japanese', 'Fully local processing']
  ]) {
    context.language = language; run('applyLanguage()');
    assert.equal(node('#languageButton').textContent, label);
    assert.equal(node('#languageButton').attributes['aria-label'], accessibleName);
    assert.equal(run("translate('localBadge')"), badge);
  }
});
test('Help and desktop footer display runtime build metadata without a header badge', () => {
  const header = source.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
  assert.ok(header && header.includes('id="brandName"'));
  assert.doesNotMatch(header, /versionBadge|version-badge|\bv\d+\.\d+\.\d+/i);
  const { context, node, run } = setup();
  context.APP_CONFIG.version = '4.3.2';
  context.BUILD_MANIFEST = {
    generatedAtUtc: '2026-10-01T03:04:05.1234567Z',
    dependencies: [{ id: 'other', version: '0.0.1' }, { id: 'pdfjs-dist', version: '7.8.9' }]
  };
  load(context, ['updateBuildInfo']);
  run('updateBuildInfo()');
  assert.equal(node('#buildVersion').textContent, '4.3.2');
  assert.equal(node('#footerVersion').textContent, 'v4.3.2');
  assert.equal(node('#builtAt').textContent, '2026-10-01 03:04 UTC');
  assert.equal(node('#pdfjsVersion').textContent, '7.8.9');
});
test('field navigation uses the last focused form control even after a button takes focus', async () => {
  const { state, context, node, run } = setup();
  const fields = ['first', 'locked', 'second', 'third'].map((id, i) => ({
    id, fieldType: 'Tx', fieldName: id, pageIndex: 0, readOnly: id === 'locked',
    rect: [40, 500 - 30 * i, 250, 526 - 30 * i]
  }));
  state.formFieldsByPage.set(0, fields);
  state.formFieldsById = new Map(fields.map(field => [field.id, field]));
  state.formOrder = fields.map(field => field.id);
  load(context, ['formFieldById', 'formFocusableOrder', 'focusPendingFormField', 'focusFormFieldById',
    'focusAdjacentFormField', 'handleFormTab']);
  run('renderFormLayer()');
  const controls = node('#formLayer').children.map(wrapper => wrapper.children[0]);
  for (const control of controls) {
    control.isConnected = true;
    control.focus = () => {
      context.document.activeElement = control;
      control.listeners.focus?.({ target: control });
    };
  }
  context.document.querySelectorAll = () => controls;
  context.requestAnimationFrame = callback => callback();
  const start = source.indexOf("      $('#previousFieldButton').addEventListener");
  const end = source.indexOf("      $('#zoomOutButton').addEventListener", start);
  assert.ok(start > 0 && end > start);
  run(source.slice(start, end));
  controls[0].focus();
  for (const [direction, expected] of [['next', 'second'], ['next', 'third'], ['previous', 'second'], ['previous', 'first']]) {
    const button = node('#' + direction + 'FieldButton');
    context.document.activeElement = button;
    await button.listeners.click();
    assert.equal(context.document.activeElement.dataset.formId, expected, direction);
  }
  const tab = { key: 'Tab', shiftKey: true, preventDefault() { this.prevented = true; } };
  controls[0].listeners.keydown(tab);
  assert.ok(!tab.prevented, 'Shift+Tab at the first field leaves the form');
  controls[3].focus();
  tab.shiftKey = false;
  controls[3].listeners.keydown(tab);
  assert.ok(!tab.prevented, 'Tab at the last field leaves the form');
});
test('save offers appearance preservation only for affected text or dates, independent of form fields', async () => {
  const { state, context, node, run } = setup();
  Object.assign(context, {
    exportDialog: { open: false, showModal() { this.open = true; } },
    ensureAllFormFieldsScanned: async () => {}, revokeExportResult() {}, updateRequiredWarning() {},
    setExportView() {}, requestAnimationFrame() {}, outputFilename: 'output.pdf'
  });
  load(context, ['defaultExportFilename', 'sanitizeExportFilename', 'needsTextAppearance', 'updateTextAppearanceWarning', 'openExportDialog']);
  state.formOrder = [];
  for (const [type, content, visible] of [
    ['text', '申込書', true], ['text', 'René – € 25', false], ['mark', '✓', false],
    ['date', '2026年12月', true], ['date', '2026-12-15', false]
  ]) {
    context.exportDialog.open = false;
    state.overlays = [{ type, content }];
    await run('openExportDialog()');
    assert.ok(context.exportDialog.open, 'warning does not block saving');
    assert.equal(node('#preserveTextRow').hidden,!visible,content);
    assert.equal(node('#preserveTextCheckbox').checked,true,'preserve by default');
    assert.equal(node('#textAppearanceWarning').hidden,true,'no warning while preserving');
    node('#preserveTextCheckbox').checked=false;
    run('updateTextAppearanceWarning()');
    assert.equal(node('#textAppearanceWarning').hidden,!visible,content);
    assert.equal(node('#flattenFormsRow').hidden,true);
    context.exportDialog.open=false;
    state.exportReviewDraft={preserveText:false};
    await run('openExportDialog()');
    assert.equal(node('#preserveTextCheckbox').checked,false,'return from a review jump');
    assert.equal(node('#textAppearanceWarning').hidden,!visible,content);
    state.exportReviewDraft=null;
  }
});
