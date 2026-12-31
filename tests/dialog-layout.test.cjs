const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/index.template.html'), 'utf8');
const css = source.match(/<style>([\s\S]*?)<\/style>/)[1];
// Source-level guard for the short-desktop reproduction. Native browser QA
// separately verifies actual boxes, scrolling, keyboard focus, and PDF export.
function rule(selector) {
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  return blocks.filter(([, names]) => names.split(',').map(x => x.trim()).includes(selector)).map(([, , body]) => body).join('\n');
}
for (const kind of ['signature', 'export']) {
  test(`${kind} dialog uses a shrinkable scrolling body at desktop and mobile widths`, () => {
    assert.match(rule(`.${kind}-dialog[open]`), /display:\s*flex\s*;/);
    assert.match(rule(`.${kind}-dialog[open]`), /flex-direction:\s*column\s*;/);
    assert.match(rule(`.${kind}-dialog-header`), /flex:\s*0 0 auto\s*;/);
    const body = rule(`.${kind}-dialog-body`);
    assert.match(body, /min-height:\s*0\s*;/);
    assert.match(body, /flex:\s*1 1 auto\s*;/);
    assert.match(body, /overflow-y:\s*auto\s*;/);
    assert.match(body, /overscroll-behavior:\s*contain\s*;/);
  });
}

test('an open modal locks the underlying document scroll', () => {
  assert.match(css, /html:has\(dialog\[open\]\)\s*\{[^}]*overflow:\s*hidden/);
});

test('the 820px informational footer breakpoint is independent of the phone action bar', () => {
  assert.match(css, /@media\s*\(max-width:\s*820px\)\s*\{\s*\[data-bk-footer\]\s*\{\s*display:\s*none/);
  const mobile = css.slice(css.indexOf('@media (max-width: 640px)'), css.indexOf('@media (max-width: 390px)'));
  assert.match(mobile, /\.pdf-mobile-action-bar:not\(\[hidden\]\)\s*\{[^}]*display:\s*grid/);
  assert.match(mobile, /body\.pdf-has-mobile-actions\s*\{[^}]*padding-bottom:/);
});
test('landscape phones keep their action bar', () => {
  const landscape = css.slice(css.indexOf('@media (max-width: 900px) and (max-height: 500px) and (orientation: landscape)'));
  assert.match(landscape, /\.pdf-mobile-action-bar:not\(\[hidden\]\)\s*\{[^}]*display:\s*grid/);
});

function signaturePad() {
  const vm = require('node:vm');
  const rect = { width: 352, height: 180, left: 20, top: 40 };
  const lines = [];
  const controls = { '#signatureUndoButton': {}, '#signatureUseButton': {},
    '#signatureImagePreview': {removeAttribute(key) { delete this[key]; }},
    '#signatureImagePlaceholder': {}, '#signatureImageInput': {}, '#signatureFileFallbackInput': {} };
  const signatureCanvas = {
    getBoundingClientRect: () => rect, height: 150,
    // Setting either bitmap dimension resets the backing store, even to the same size.
    get width() { return this.pixelWidth; },
    set width(value) { this.pixelWidth = value; lines.length = 0; },
    setPointerCapture(id) { this.capture = id; }, releasePointerCapture() { this.capture = null; }
  };
  const signatureContext = {
    setTransform(x, _b, _c, y, left, top) { this.map = p => [x * p[0] + left, y * p[1] + top]; },
    clearRect() { lines.length = 0; }, beginPath() {},
    moveTo(x, y) { this.start = this.map([x,y]); },
    lineTo(x, y) { lines.push([this.start, this.map([x,y])]); }, stroke() {}
  };
  const ctx = vm.createContext({
    window: { devicePixelRatio: 2 }, signatureCanvas, signatureContext, signatureDialog: {open:true},
    $: selector => controls[selector], translate: key => key, selectedSignatureColor: () => '#20211f'
  });
  const between = (begin, end) => source.slice(source.indexOf(begin), source.indexOf(end, source.indexOf(begin)));
  vm.runInContext(between('const signatureDrawing =', 'const IMAGE_MAX_DIMENSION') +
    between('function prepareSignatureCanvas(', 'function trimmedSignatureData(') +
    between('const MAX_BYTES =', 'const MAX_FONT_SIZE =') +
    between('async function normalizeImageFile(', 'async function addImageFromInput(') +
    between('function resetSignatureImage(', 'function setSignatureMode(') +
    between('function updateSignatureUseButton(', 'function placeImageOverlay(') +
    'this.ui = signatureUi;', ctx);
  ctx.prepareSignatureCanvas();
  const pointer = (x, y, pointerId=1) => ({
    clientX: rect.left + x, clientY: rect.top + y, pointerId, button:0, preventDefault() {}
  });
  return {ctx, rect, lines, controls, signatureCanvas, pointer};
}

test('signature pad fits previous ink uniformly and accepts the new right edge after rotation', () => {
  const {ctx, rect, signatureCanvas, lines, pointer} = signaturePad();
  ctx.beginSignatureStroke(pointer(40,15));
  ctx.continueSignatureStroke(pointer(240,165));
  ctx.finishSignatureStroke(pointer(240,165));
  Object.assign(rect,{width:588,height:96});
  ctx.window.devicePixelRatio = 1.25;
  ctx.prepareSignatureCanvas();
  assert.equal(signatureCanvas.width,735);
  assert.equal(signatureCanvas.height,120);
  assert.equal(lines.length,1);
  const [[x1,y1],[x2,y2]] = lines[0];
  assert.ok(y1>=0 && y2<=120 && Math.abs((x2-x1)/(y2-y1)-200/150)<1e-6);
  ctx.beginSignatureStroke(pointer(510,15));
  ctx.continueSignatureStroke(pointer(575,80));
  ctx.finishSignatureStroke(pointer(575,80));
  const [x,y] = lines.at(-1)[1];
  assert.ok(Math.abs(x-575*1.25)<1e-6 && Math.abs(y-80*1.25)<1e-6);
});

test('one-stroke Undo stays inside the signature pad and leaves no usable empty drawing', () => {
  const {ctx, controls, lines, pointer} = signaturePad();
  for (const x of [20,150]) {
    ctx.beginSignatureStroke(pointer(x,10));
    ctx.continueSignatureStroke(pointer(x+50,60));
    ctx.finishSignatureStroke(pointer(x+50,60));
  }
  const first = lines[0];
  ctx.undoSignatureStroke();
  assert.deepEqual(lines,[first]);
  assert.equal(controls['#signatureUseButton'].disabled,false);
  ctx.undoSignatureStroke();
  assert.equal(lines.length,0);
  assert.equal(controls['#signatureUseButton'].disabled,true);
  assert.equal(controls['#signatureUndoButton'].disabled,true);
});

test('oversized images show a retryable warning inside the signature or initials dialog', async () => {
  const {ctx, controls} = signaturePad();
  ctx.ui.mode = 'image';
  const placeholder = controls['#signatureImagePlaceholder'];
  await ctx.loadSignatureImage({type:'image/png', size:100 * 1024 * 1024 + 1});
  assert.equal(placeholder.hidden, false);
  assert.equal(placeholder.textContent, 'imageTooLarge');
  assert.equal(controls['#signatureUseButton'].disabled, true);
  ctx.normalizeImageFile = async () => ({imageData:'small'});
  await ctx.loadSignatureImage({type:'image/png', size:128});
  assert.equal(placeholder.hidden, true);
  assert.equal(controls['#signatureUseButton'].disabled, false);
  ctx.resetSignatureImage();
  assert.equal(placeholder.textContent, 'signatureImagePrompt');
});

test('only the current signature image can finish loading, never after Clear', async () => {
  const {ctx, controls} = signaturePad();
  ctx.ui.mode = 'image';
  ctx.normalizeImageFile = file => file;
  let complete;
  const previous = ctx.loadSignatureImage(new Promise(resolve => { complete = resolve; }));
  await ctx.loadSignatureImage({imageData:'new'});
  complete({imageData:'old'});
  await previous;
  assert.equal(controls['#signatureImagePreview'].src,'new');
  const pending = ctx.loadSignatureImage(new Promise(resolve => { complete = resolve; }));
  assert.equal(controls['#signatureUseButton'].disabled,true);
  ctx.clearSignatureCanvas();
  complete({imageData:'late'});
  await pending;
  assert.equal(ctx.ui.image,null);
  assert.equal(controls['#signatureImagePreview'].hidden,true);
  assert.equal(controls['#signatureUseButton'].disabled,true);
});
