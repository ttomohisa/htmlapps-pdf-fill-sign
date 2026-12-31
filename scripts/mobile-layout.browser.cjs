'use strict';
// Native Chromium checks run only in the existing unprivileged PR build job.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const PHONE_WIDTH = 640;
const config = require('../app.config.json');
const HELP = "#helpButton", LANGUAGE = "#languageButton", CLOSE = "#closeHelpButton";
const artifacts = path.resolve('test-results/mobile-layout');

const { syntheticPdf, syntheticAcroFormPdf, pdfFixtures, xfaPdf } = require('../tests/pdf-fixtures.cjs');

async function openFixture(page, name, buffer) {
  await page.locator('#fileInput').setInputFiles({name, mimeType:'application/pdf', buffer});
  await page.waitForFunction(name => document.querySelector('#fileName').textContent === name &&
    !document.querySelector('#stageMessage').classList.contains('show'), name, {timeout:10000});
}

async function exercisePreviewNavigation(page, label, language) {
  await openFixture(page, 'pages.pdf', syntheticPdf({pages:8, width:595, height:842}));
  const thumbs = page.locator('#sidebar .pdf-thumb');
  const current = page.locator('#sidebar [aria-current="page"]');
  const expectPage = async number => {
    await page.locator(`#sidebar [data-page="${number}"][aria-current="page"]`).waitFor({timeout:5000});
    assert.equal(await current.count(), 1, label + ': exactly one current page');
    assert.equal(await page.locator('#pageIndicator').innerText(), number + ' / 8');
  };
  await expectPage(1);
  await page.locator('#nextButton').focus();
  await page.evaluate(() => window.scrollTo(0, 0));
  for (let number = 2; number <= 8; number++) {
    await page.keyboard.press('Enter');
    await expectPage(number);
  }
  assert.equal(await page.evaluate(() => scrollY), 0, label + ': following the current thumbnail keeps the document still');
  assert.ok(await current.evaluate(el => {
    const rail = el.parentElement.getBoundingClientRect();
    const thumb = el.getBoundingClientRect();
    return thumb.top >= rail.top - 1 && thumb.bottom <= rail.bottom + 1 &&
      thumb.left >= rail.left - 1 && thumb.right <= rail.right + 1;
  }), label + ': the thumbnail list scrolls to the last page');
  await thumbs.first().press('Enter');
  await expectPage(1);
  await page.locator('#zoomResetButton').press('Enter');
  await page.waitForFunction(() => document.querySelector('#zoomLabel').textContent === '100%' &&
    !document.querySelector('#stageMessage').classList.contains('show'));
  await page.locator('#zoomInButton').press('Enter');
  await page.waitForFunction(() => document.querySelector('#zoomLabel').textContent === '120%' &&
    !document.querySelector('#stageMessage').classList.contains('show'));

  await thumbs.last().focus();
  await page.keyboard.press('Tab');
  const preview = page.getByRole('region', {name: language === 'ja' ? 'PDFのプレビュー' : 'PDF preview'});
  assert.ok(await preview.evaluate(el => el.matches(':focus-visible')), label + ': Tab reaches the preview');
  const overflow = await preview.evaluate(el => {
    el.scrollTo({left:0, top:0, behavior:'instant'});
    return [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight];
  });
  assert.ok(overflow.every(delta => delta > 0), label + ': preview must overflow on both axes ' + overflow);
  for (const [key, axis, direction] of [['ArrowRight','scrollLeft',1], ['ArrowLeft','scrollLeft',-1],
                                        ['PageDown','scrollTop',1], ['PageUp','scrollTop',-1]]) {
    // Let each native key scroll finish before reversing direction. Setting the
    // midpoint during an in-flight scroll can be ignored by Chromium on Windows.
    const start = await preview.evaluate((el, axis) => el[axis], axis);
    await page.keyboard.press(key);
    await page.waitForFunction(async ([axis, start, direction]) => {
      const stage = document.querySelector('#stage');
      const position = stage[axis];
      if ((position - start) * direction <= 0) return false;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return stage[axis] === position;
    }, [axis, start, direction], {timeout:3000});
    await expectPage(1);
  }
  await page.locator('#fitButton').press('Enter');
  await page.locator('#stageMessage.show').waitFor({state:'hidden'});
  await page.locator('.pdf-tool-button[data-tool="check"]').click();
  await page.locator('#overlayLayer').click({position:{x:60, y:75}});
  const gap = await page.locator('#duplicateOverlayButton').evaluate(button => {
    const a = document.querySelector('#centerVerticalButton').getBoundingClientRect();
    const b = button.getBoundingClientRect();
    return Math.max(b.top - a.bottom, b.left - a.right);
  });
  assert.ok(gap >= 7, label + ': Duplicate is separate from the centering buttons');
  await page.locator('#undoButton').press('Enter');
}

async function exerciseInputMatrix(page, label) {
  const inputs = pdfFixtures();
  const toast = page.locator('#appToast.show #appToastMessage');
  for (const [name, buffer] of Object.entries(inputs)) {
    if (name === '14-password.pdf' || name === '18-corrupt.pdf') {
      const previous = await page.locator('#fileName').innerText();
      await page.locator('#fileInput').setInputFiles({name, mimeType:'application/pdf', buffer});
      await toast.filter({hasText:name === '14-password.pdf' ? /password-protected/ : /could not be opened/}).waitFor();
      assert.equal(await page.locator('#fileName').innerText(), previous, label + ': failed replacement retains PDF');
      continue;
    }
    await openFixture(page, name, buffer);
    const fields = page.locator('#formLayer');
    switch (name) {
      case '08-acroform-text.pdf': assert.equal(await fields.locator('input').inputValue(), 'Sample'); break;
      case '09-acroform-checkbox.pdf': assert.equal(await fields.getByRole('checkbox').count(), 1); break;
      case '10-acroform-radio.pdf': assert.equal(await fields.getByRole('radio').count(), 2); break;
      case '11-acroform-dropdown.pdf': assert.equal(await fields.locator('select').inputValue(), 'A'); break;
      case '12-acroform-multiline.pdf': assert.equal(await fields.locator('textarea').inputValue(), 'First\nSecond'); break;
      case '13-japanese-form.pdf': assert.equal(await fields.getByLabel('氏名').inputValue(), '山田'); break;
      case '15-digital-signature.pdf': await toast.filter({hasText:/digital signatures/}).waitFor(); break;
      case '16-xfa.pdf':
        await toast.filter({hasText:/XFA/}).waitFor();
        assert.equal(await fields.locator('.pdf-form-control').count(), 0);
        break;
      case '17-large-pages.pdf':
        await toast.filter({hasText:/many pages/}).waitFor();
        assert.equal(await page.locator('#sidebar .pdf-thumb').count(), 201);
        break;
    }
  }
  await openFixture(page, 'hybrid.pdf', xfaPdf(true));
  await toast.filter({hasText:/XFA/}).waitFor();
  assert.ok(await page.getByLabel('Standard', {exact:true}).isEditable(), label + ': hybrid AcroForm is usable');
  await openFixture(page, 'plain.pdf', inputs['01-basic.pdf']);
  assert.equal(await toast.isVisible(), false, label + ': old warnings leave with their document');
}

async function exerciseAcroFormNavigation(page, label, touch) {
  await page.locator('#fileInput').setInputFiles({
    name:'navigation.pdf', mimeType:'application/pdf', buffer:syntheticAcroFormPdf()
  });
  const expectFocus = async (name, action) => {
    const field = page.locator('#formLayer [aria-label="' + name + '"]:focus');
    await field.waitFor({timeout:5000}).catch(async () => {
      const actual = await page.evaluate(() =>
        document.activeElement.getAttribute('aria-label') || document.activeElement.id || document.activeElement.tagName);
      assert.fail(label + ': ' + action + ' should focus ' + name + ', got ' + actual);
    });
  };
  const advance = async (direction, name) => {
    const button = page.locator('#' + direction + 'FieldButton');
    if (touch) await button.tap(); else await button.click();
    await expectFocus(name, direction);
  };
  // Focusing a navigation button must not reset the field cursor to the document edge.
  await page.locator('#formLayer [aria-label="customer"]').focus();
  await advance('next', 'agreed');
  await advance('next', 'otherPage');
  await advance('previous', 'agreed');
  await advance('previous', 'customer');
  await page.keyboard.press('Tab');
  await expectFocus('agreed', 'Tab');
  const checkbox = page.locator('#formLayer [aria-label="agreed"]');
  await page.keyboard.press('Space');
  await expectFocus('agreed', 'check with Space');
  assert.equal(await checkbox.isChecked(), true, label + ': Space checks the focused box');
  await page.keyboard.press('Tab');
  await expectFocus('otherPage', 'Tab across pages');
  await page.keyboard.press('Shift+Tab');
  await expectFocus('agreed', 'Shift+Tab across pages');
  assert.equal(await checkbox.isChecked(), true, label + ': page change retains checkbox');
  await page.keyboard.press('Space');
  await expectFocus('agreed', 'uncheck with Space');
  assert.equal(await checkbox.isChecked(), false, label + ': return form to clean state');
  await advance('previous', 'customer');
}

async function exerciseReadOnlyOverflow(page, label, phone, language) {
  const name = '19-readonly-narrow.pdf';
  await openFixture(page, name, pdfFixtures()[name]);
  const code = page.getByLabel('Code', {exact:true});
  const note = page.getByLabel('Note', {exact:true});
  const save = page.locator(phone ? '#mobileSaveButton' : '#exportPdfButton');
  const create = page.locator('#exportCreateButton');
  const flatten = page.locator('#flattenFormsCheckbox');
  const row = page.locator('#reviewFields [data-issue="overflow"]');
  await note.fill('Form 1234 ABC');
  await save.press('Enter');
  await page.locator('#exportFilenameInput:focus').waitFor();
  assert.ok(await flatten.isChecked() && await create.isDisabled(), label + ': no tiny fixed text');
  assert.match(await row.innerText(), language === 'ja' ? /Code · 読み取り専用/ : /Code · Read-only/);
  assert.match(await page.locator('#overflowWarning').innerText(),
    language === 'ja' ? /8pt.*「入力内容を固定する」をオフ/ : /8 pt.*Turn off “Fix entered form content”/);
  await page.keyboard.press('Enter');
  assert.ok(await row.evaluate(el => el === document.activeElement), label + ': Enter focuses the blocking field');
  if (phone) await row.tap(); else await row.press('Enter');
  await page.locator('#formLayer .is-readonly:focus').waitFor();
  assert.ok(await code.isDisabled(), label + ': review navigation keeps the field locked');
  await save.press('Enter');
  await page.locator('#exportFilenameInput:focus').waitFor();
  await flatten.press('Space');
  assert.ok(await create.isEnabled() && !(await row.isVisible()), label + ': editable export remains available');
  await create.press('Enter');
  const download = page.waitForEvent('download');
  await page.locator('#exportDownloadButton').press('Enter');
  const bytes = fs.readFileSync(await (await download).path());
  await page.locator('#exportCloseButton').press('Enter');
  await openFixture(page, 'reopened-readonly.pdf', bytes);
  assert.equal(await code.inputValue(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  assert.ok(await code.isDisabled(), label + ': full read-only value and flag survive export');
  assert.equal(await note.inputValue(), 'Form 1234 ABC');
}

async function exerciseSaveReview(page, label, phone) {
  await page.locator('#fileInput').setInputFiles({
    name:'review.pdf', mimeType:'application/pdf', buffer:syntheticAcroFormPdf(true)
  });
  await page.waitForFunction(() => document.querySelector('#fileName').textContent === 'review.pdf' &&
    document.querySelector('#formLayer input')?.value.length === 180);
  const save = page.locator(phone ? '#mobileSaveButton' : '#exportPdfButton');
  const filename = page.locator('#exportFilenameInput');
  const flatten = page.locator('#flattenFormsCheckbox');
  const create = page.locator('#exportCreateButton');
  const jump = issue => page.locator('#reviewFields button[data-issue="' + issue + '"]');
  const open = async () => { await save.press('Enter'); await page.locator('#exportFilenameInput:focus').waitFor(); };
  await page.locator('.pdf-tool-button[data-tool="text"]').click();
  await open();
  assert.equal(await jump('required').count(), 2, label + ': missing required fields on page two');
  assert.match(await jump('required').first().innerText(), /Street <QA>/);
  assert.match(await jump('required').first().innerText(), /2/);
  assert.match(await jump('overflow').innerText(), /customer/);
  assert.ok(await create.isDisabled(), label + ': fixed field overflow blocks creation');
  await filename.fill('Custom QA');
  await filename.press('Enter');
  assert.ok(await page.locator('#exportSetup').isVisible(), label + ': Enter cannot bypass fixed text limit');
  await flatten.press('Space');
  assert.ok(await create.isEnabled() && !(await jump('overflow').isVisible()), label + ': missing required alone is advisory');
  await jump('required').first().press('Enter');
  const street = page.locator('#formLayer input[aria-label="Street <QA>"]:focus');
  await street.waitFor({timeout:5000});
  assert.ok(await street.evaluate(el => getComputedStyle(el.parentElement).pointerEvents !== 'none'),
    label + ': the field accepts pointer input after leaving the text tool');
  await page.keyboard.press('Tab');
  const choice = page.locator('#formLayer select[aria-label="confirm"]:focus');
  await choice.waitFor({timeout:5000});
  assert.equal(await choice.inputValue(), '', label + ': missing choices cannot look preselected');
  await choice.press('Home');
  assert.equal(await choice.inputValue(), 'Yes');
  await open();
  assert.equal(await jump('required').count(), 1, label + ': choosing the first option clears the warning');
  assert.equal(await filename.inputValue(), 'Custom QA');
  assert.equal(await flatten.isChecked(), false, label + ': draft keeps editable form option');
  await flatten.press('Space');
  if (phone) await jump('overflow').tap(); else await jump('overflow').press('Space');
  const customer = page.locator('#formLayer input[aria-label="customer"]:focus');
  await customer.waitFor({timeout:5000});
  assert.equal(await customer.inputValue(), 'A'.repeat(180), label + ': jump never truncates text');
  await customer.fill('Short');
  await open();
  assert.ok(await create.isEnabled() && !(await jump('overflow').isVisible()), label + ': fixed export available after correction');
  await create.click();
  await page.locator('#exportDownloadButton').waitFor({timeout:15000});
  assert.equal(await page.locator('#exportDownloadButton').getAttribute('download'), 'Custom QA.pdf');
  await page.locator('#exportCloseButton').click();
  // Undo text and choice edits to restore the clean fixture for the following close checks.
  await page.locator('#undoButton').click();
  await page.locator('#undoButton').click();
}

async function syntheticStamp(page) {
  const image=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=24;canvas.height=24;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#142baa';ctx.fillRect(2,2,20,20);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return {name:'stamp.png', mimeType:'image/png', buffer:Buffer.from(image,'base64')};
}

async function exerciseDialogKeyboard(page, label, phone) {
  // Keyboard-generated clicks have (0, 0) coordinates, not a backdrop target.
  const signature = page.locator('#signatureDialog');
  await page.locator('#signatureButton').press('Enter');
  await page.locator('#signatureImageTab').press('Enter');
  assert.ok(await signature.isVisible() && await page.locator('#signatureImagePanel').isVisible(),
    label + ': Enter opens the Image tab without closing the signature dialog');
  // The button also triggers a synthetic click on its hidden file input.
  const choose = page.locator(phone ? '#signatureFileFallbackButton' : '#signatureImageChooseButton');
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), choose.click()]);
  await picker.setFiles(await syntheticStamp(page));
  await page.locator('#signatureImagePreview').waitFor({timeout:5000});
  assert.ok(await signature.isVisible() && await page.locator('#signatureUseButton').isEnabled(),
    label + ': choosing an image keeps the signature preview usable');
  await page.keyboard.press('Escape');
  assert.equal(await signature.isVisible(), false, label + ': Escape closes signature dialog');

  const save = page.locator(phone ? '#mobileSaveButton' : '#exportPdfButton');
  const dialog = page.locator('#exportDialog');
  const flatten = page.locator('#flattenFormsCheckbox');
  await save.press('Enter');
  await page.locator('#exportFilenameInput:focus').waitFor();
  assert.equal(await flatten.isChecked(), true, label + ': form export starts fixed');
  await flatten.press('Space');
  assert.ok(await dialog.isVisible() && !(await flatten.isChecked()),
    label + ': Space toggles fixed fields without closing the save dialog');
  await page.keyboard.press('Escape');
  assert.equal(await dialog.isVisible(), false, label + ': Escape closes save dialog');

  for (const [open, modal] of [[page.locator('#signatureButton'), signature], [save, dialog]]) {
    await open.click();
    await modal.waitFor();
    const bounds = await modal.boundingBox();
    assert.ok(bounds && (bounds.x > 1 || bounds.y > 1), label + ': visible dialog backdrop');
    await page.mouse.click(1, 1);
    assert.equal(await modal.isVisible(), false, label + ': a real backdrop click still closes the dialog');
  }
}

async function exerciseAcroFormRoundTrip(page, label, errors) {
  const fixture = syntheticAcroFormPdf();
  await page.locator('#fileInput').setInputFiles({name:'fillable.pdf',mimeType:'application/pdf',buffer:fixture});
  const textField = page.locator('#formLayer input[type="text"]');
  const checkField = page.locator('#formLayer input[type="checkbox"]');
  await textField.waitFor({state:'visible',timeout:15000});
  await checkField.waitFor({state:'visible',timeout:15000});
  assert.equal(await textField.inputValue(),'Original',label+': AcroForm initial value loaded');
  await textField.fill('Edited QA field');
  await checkField.check();
  await page.locator('#exportPdfButton').click();
  assert.equal(await page.locator('#flattenFormsRow').isVisible(),true,label+': flattening offered for AcroForm');
  await page.locator('#flattenFormsCheckbox').uncheck();
  await page.locator('#exportCreateButton').click();
  await page.waitForFunction(() => !document.querySelector('#exportResult').hidden ||
    !document.querySelector('#exportError').hidden,null,{timeout:30000});
  if (await page.locator('#exportError').isVisible())
    throw new Error(label+': AcroForm editable PDF export failed: '+await page.locator('#exportErrorMessage').innerText()+
      '; browser errors='+JSON.stringify(errors));
  const pending=page.waitForEvent('download');
  await page.locator('#exportDownloadButton').click();
  const output=fs.readFileSync(await (await pending).path());
  assert.equal(output.subarray(0,5).toString('latin1'),'%PDF-',label+': AcroForm output PDF');
  await page.locator('#exportCloseButton').click();
  await page.locator('#fileInput').setInputFiles({name:'reopened-form.pdf',mimeType:'application/pdf',buffer:output});
  await page.waitForFunction(()=>document.querySelector('#fileName')?.textContent==='reopened-form.pdf' &&
    !document.querySelector('#stageMessage')?.classList.contains('show'));
  await textField.waitFor({state:'visible'});
  await checkField.waitFor({state:'visible'});
  assert.equal(await textField.inputValue(),'Edited QA field',label+': AcroForm value survives editable export');
  assert.equal(await checkField.isChecked(),true,label+': checkbox value survives editable export');

  // The default flatten option should preserve visible values while
  // disabling the original widget fields in the newly saved PDF.
  await page.locator('#exportPdfButton').click();
  assert.equal(await page.locator('#flattenFormsCheckbox').isChecked(),true,label+': flatten ON by default');
  await page.locator('#exportCreateButton').click();
  await page.waitForFunction(() => !document.querySelector('#exportResult').hidden ||
    !document.querySelector('#exportError').hidden,null,{timeout:30000});
  if (await page.locator('#exportError').isVisible())
    throw new Error(label+': flattened AcroForm export failed: '+await page.locator('#exportErrorMessage').innerText()+
      '; browser errors='+JSON.stringify(errors));
  const flattenPending=page.waitForEvent('download');
  await page.locator('#exportDownloadButton').click();
  const flattened=fs.readFileSync(await (await flattenPending).path());
  assert.equal(flattened.subarray(0,5).toString('latin1'),'%PDF-',label+': flattened PDF header');
  await page.locator('#exportCloseButton').click();
  await page.locator('#fileInput').setInputFiles({name:'flattened-form.pdf',mimeType:'application/pdf',buffer:flattened});
  await page.waitForFunction(()=>document.querySelector('#fileName')?.textContent==='flattened-form.pdf' &&
    !document.querySelector('#stageMessage')?.classList.contains('show'));
  // Saving a visually flattened PDF should not leave editable form controls.
  assert.equal(await page.locator('#formLayer [data-form-control="true"]').count(),0,
    label+': flattened PDF does not show editable original fields');
  const inkPixels=await page.locator('#pdfCanvas').evaluate(canvas=>{
    const ctx=canvas.getContext('2d');
    const scale=canvas.width/200;
    const x=Math.max(0,Math.floor(20*scale)), y=Math.max(0,Math.floor(44*scale));
    const w=Math.min(canvas.width-x,Math.floor(160*scale)), h=Math.min(canvas.height-y,Math.floor(26*scale));
    const data=ctx.getImageData(x,y,w,h).data;
    let visible=0;
    for(let i=0;i<data.length;i+=4)if(data[i]<205&&data[i+1]<205&&data[i+2]<205)visible+=1;
    return visible;
  });
  assert.ok(inkPixels>15,label+': flattened field appearance is painted in the exported PDF ('+inkPixels+')');
}

function isPhone(width, height) { return width <= PHONE_WIDTH || (width <= 900 && height <= 500 && width >= height); }
async function checkActions(page, width, height, label) {
  const nav = page.locator('#mobileActionBar');
  assert.equal(await nav.locator('button').count(), 4, label + ': functional actions retained');
  assert.equal(await nav.isVisible(), isPhone(width, height), label + ': functional bar breakpoint');
  if (isPhone(width, height)) {
    const box = await nav.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height + 1, label + ': action bar stays inside viewport');
  }
}
async function checkViewerControlsOneRow(page, width, height, label) {
  if (!isPhone(width, height)) return;
  // Resizing the viewport commits asynchronously in Chromium. Wait for the
  // document's actual CSS layout width before measuring item bounds; otherwise
  // a 320px target may still be observed in the preceding 640px layout.
  await page.waitForFunction(expectedWidth => {
    const main=document.querySelector('.main');
    return Math.abs(innerWidth-expectedWidth)<1 &&
      main && Math.abs(main.getBoundingClientRect().width-expectedWidth)<1;
  },width,{timeout:10000});
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const selectors=['#prevButton','#pageIndicator','#nextButton','#zoomOutButton',
    '#zoomResetButton','#zoomInButton','#fitButton'];
  // Read every rect in a single frame so a scroll cannot simulate a wrapped row.
  const {boxes,container,geometry,close,file}=await page.evaluate(selectors=>{
    function rect(selector) {
      const el=document.querySelector(selector);
      if (!el || getComputedStyle(el).visibility !== 'visible') return null;
      const {x,y,width,height}=el.getBoundingClientRect();
      return width && height ? {x,y,width,height} : null;
    }
    const geometry=['.main','.pdf-workspace','.pdf-viewer-head','.pdf-viewer-controls'].map(name=>{
      const el=document.querySelector(name),r=el.getBoundingClientRect(),st=getComputedStyle(el);
      return {name,rect:{x:r.x,width:r.width,right:r.right},padding:st.paddingInlineStart+' '+st.paddingInlineEnd,overflow:st.overflowX};
    });
    return {boxes:selectors.map(selector=>({selector,box:rect(selector)})),
      container:rect('.pdf-viewer-controls'),geometry,close:rect('#closePdfButton'),file:rect('.pdf-file-name')};
  },selectors);
  assert.ok(container && boxes.every(item=>item.box),label+': all navigation controls are displayed');
  // The control container may have extra vertical space at short landscape
  // sizes. Compare the actual button centers, not the container's center.
  const rowCenter=boxes[0].box.y+boxes[0].box.height/2;
  for (const item of boxes) {
    assert.ok(Math.abs((item.box.y+item.box.height/2)-rowCenter)<=2,
      label+': '+item.selector+' stays in the same horizontal row '+JSON.stringify({rowCenter,item,container,all:boxes}));
    assert.ok(item.box.x>=container.x-1 && item.box.x+item.box.width<=container.x+container.width+1,
      label+': '+item.selector+' fits horizontally '+JSON.stringify({item,container,geometry,all:boxes}));
  }
  for(let index=1;index<boxes.length;index++) {
    assert.ok(boxes[index].box.x >= boxes[index-1].box.x+boxes[index-1].box.width-1,
      label+': '+boxes[index].selector+' must not overlap the previous control '+JSON.stringify({previous:boxes[index-1],current:boxes[index],container}));
  }
  for (const {selector,box} of boxes) {
    if (selector === '#pageIndicator') continue;
    assert.ok(box.width >= (width < 360 ? 38 : 44) - 0.5 && box.height >= 44,
      label + ': ' + selector + ' retains a comfortable tap target');
  }
  assert.ok(close && file && close.width >= 44 && close.height >= 44 &&
    close.x >= file.x + file.width - 1 && close.x + close.width <= width &&
    close.y + close.height <= rowCenter - 21 && close.y <= file.y + file.height,
    label + ': Close stays beside the filename and away from navigation ' + JSON.stringify({close,file,rowCenter}));
  assert.equal(await page.locator('#fitButton svg').isVisible(),true,label+': fit icon is visible');
  assert.equal(await page.locator('#closePdfButton svg').isVisible(),true,label+': close PDF icon is visible');
  assert.equal(await page.locator('#closePdfButton span').isVisible(),false,label+': close PDF label is visually compact');
  assert.ok((await page.locator('#closePdfButton').getAttribute('aria-label'))?.length,
    label+': close PDF retains an accessible label');
}

async function checkEditingTools(page, width, height, label) {
  const clippedControls = await page.locator('.pdf-viewer-head').evaluate(head => {
    const frame = head.getBoundingClientRect();
    return [...head.querySelectorAll('button,#pageIndicator')].filter(control => {
      const r = control.getBoundingClientRect();
      return r.width && (r.left < frame.left - 1 || r.right > frame.right + 1 ||
        control.scrollWidth > control.clientWidth + 1);
    }).map(control => control.id);
  });
  assert.deepEqual(clippedControls, [], label + ': all PDF controls fit inside the viewer');
  const toolbar = page.locator('#editToolbar');
  const first = toolbar.locator('[data-tool="select"]');
  const next = page.locator('#nextToolsButton');
  const back = page.locator('#previousToolsButton');
  const layout = await toolbar.evaluate(bar => {
    const area = bar.getBoundingClientRect();
    const controls = [...bar.querySelectorAll('button')].filter(b => b.offsetWidth > 0);
    return {
      overflow:bar.scrollWidth > bar.clientWidth + 1,
      clipped:controls.filter(button => {
        const r = button.getBoundingClientRect();
        return r.left < area.right - 1 && r.right > area.left + 1 &&
          (r.left < area.left - 1 || r.right > area.right + 1);
      }).map(button => button.title),
      tools:controls.map(button => ({
        name:button.title || button.innerText,
        visibleLabel:!button.matches('.pdf-tool-button') || button.querySelector('span').offsetWidth > 0,
        fits:button.scrollWidth <= button.clientWidth + 1 && button.scrollHeight <= button.clientHeight + 1,
        width:button.offsetWidth, height:button.offsetHeight
      }))
    };
  });
  assert.equal(await toolbar.evaluate(el => el.scrollLeft), 0, label + ': editing starts at Select');
  assert.deepEqual(layout.clipped, [], label + ': no tool is cut in half at the edge');
  for (const tool of layout.tools) {
    assert.ok(tool.visibleLabel && tool.fits, label + ': tool labels fit ' + tool.name);
    if (isPhone(width,height)) assert.ok(tool.width >= 44 && tool.height >= 44, label + ': tool tap size ' + tool.name);
  }
  assert.equal(await next.isVisible(), layout.overflow, label + ': visible continuation when tools overflow');
  if (layout.overflow) {
    assert.ok(await next.isEnabled() && await back.isDisabled(), label + ': only forward at start');
    await next.click();
    await page.waitForFunction(() => document.querySelector('#editToolbar').scrollLeft > 1 &&
      !document.querySelector('#previousToolsButton').disabled);
    assert.equal(await first.getAttribute('aria-pressed'), 'true', label + ': browsing tools does not select them');
    await back.click();
    await page.waitForFunction(() => document.querySelector('#editToolbar').scrollLeft <= 1);
  }
  await first.focus();
  await first.press('End');
  const last = await toolbar.evaluate(bar => {
    const r = bar.getBoundingClientRect(), el = document.activeElement, b = el.getBoundingClientRect();
    return {id:el.id, visible:b.left >= r.left - 1 && b.right <= r.right + 1};
  });
  const fallback = page.locator('#imageFileFallbackButton');
  assert.equal(last.id, await fallback.isVisible() ? 'imageFileFallbackButton' : 'imageButton',
    label + ': End skips disabled history and hidden fallback');
  assert.ok(last.visible, label + ': focused tool is fully on screen');
  await page.keyboard.press('Home');
  assert.equal(await first.evaluate(el => el.matches(':focus-visible')), true, label + ': Home returns to Select');
}

async function exerciseActions(page, width, height, label) {
  const [picker] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator('#selectButton').press('Enter')
  ]);
  await picker.setFiles({name:'synthetic.pdf', mimeType:'application/pdf', buffer:syntheticPdf()});
  await page.locator('#viewer').waitFor();
  // A visible viewer/default canvas can precede parsing; wait for the fixture's green shape.
  await page.waitForFunction(() => {
    const painted = selector => {
      const canvas = document.querySelector(selector);
      if (!canvas || canvas.width <= 1 || canvas.height <= 1) return false;
      const pixel = canvas.getContext('2d').getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height * .75), 1, 1).data;
      return pixel[3] === 255 && pixel[1] > pixel[0] + 20;
    };
    return document.querySelector('#fileName').textContent === 'synthetic.pdf' &&
      !document.querySelector('#stageMessage').classList.contains('show') &&
      painted('#pdfCanvas') && painted('#sidebar .pdf-thumb canvas');
  });
  if (width <= PHONE_WIDTH && height >= 568) {
    assert.equal(await page.evaluate(() => window.scrollY), 0, label + ': opening a PDF keeps the header in view');
    assert.ok((await page.locator('#fileName').boundingBox()).y >= 0, label + ': file name remains visible');
  }
  if (isPhone(width, height)) {
    assert.equal(await page.locator('#mobileSaveButton').isEnabled(), true, label + ': Save enabled');
    assert.equal(await page.locator('#mobileEditButton').isDisabled(), true, label + ': no selected item');
    await page.locator('#mobilePagesButton').click();
    assert.match(await page.locator('#mobilePagesButton').getAttribute('class'), /is-active/);
    await page.locator('#mobileToolsButton').click();
  }
  await checkActions(page, width, height, label);
  await checkViewerControlsOneRow(page, width, height, label);
  await checkEditingTools(page, width, height, label);
}

// Exercise the actual embedded PDF.js save and reopen path, not just DOM source guards.
async function exerciseExportRoundTrip(page,label,errors) {
  await page.locator('.pdf-tool-button[data-tool="text"]').first().click();
  await page.locator('#overlayLayer').click({position:{x:60,y:75}});
  await page.locator('#contentInput').fill('Round-trip PDF QA');
  await page.locator('#exportPdfButton').click();
  assert.equal(await page.locator('#preserveTextRow').isVisible(),false,label+': ordinary Latin stays text');
  await page.locator('#exportCancelButton').click();
  await page.locator('.pdf-tool-button[data-tool="text"]').first().click();
  await page.locator('#overlayLayer').click({position:{x:60,y:155}});
  await page.locator('#contentInput').fill('確認 A01');
  await page.locator('#colorInput').selectOption('#1456a0');
  await page.locator('#zoomResetButton').click();
  await page.waitForFunction(()=>document.querySelector('#zoomLabel').textContent==='100%' &&
    !document.querySelector('#stageMessage').classList.contains('show'));
  const size=await page.locator('.pdf-overlay-content.text-appearance canvas').evaluate(c=>({
    actual:c.getBoundingClientRect().height, expected:parseFloat(c.closest('.pdf-overlay-item').style.height)
  }));
  assert.ok(size.expected<18 && Math.abs(size.actual-size.expected)<.1,
    label+': minimum pointer target must not stretch the text preview '+JSON.stringify(size));
  await page.locator('#exportPdfButton').click();
  const preserve=page.locator('#preserveTextCheckbox');
  assert.ok(await preserve.isVisible() && await preserve.isChecked(),label+': Japanese appearance on by default');
  assert.equal(await page.locator('#flattenFormsRow').isVisible(),false,label+': independent of forms');
  await preserve.press('Space');
  assert.ok(await page.locator('#textAppearanceWarning').isVisible(),label+': opting out warns before saving');
  await preserve.press('Space');
  assert.equal(await page.locator('#textAppearanceWarning').isVisible(),false,label+': appearance restored');
  await page.locator('#exportCreateButton').click();
  await page.waitForFunction(() => !document.querySelector('#exportResult').hidden ||
    !document.querySelector('#exportError').hidden, null, {timeout:30000});
  if (await page.locator('#exportError').isVisible()) {
    throw new Error('PDF creation failed: ' + await page.locator('#exportErrorMessage').innerText() +
      '; console errors: ' + JSON.stringify(errors));
  }
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#exportDownloadButton').click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(),/\.pdf$/i,label+': expected PDF download');
  const output = fs.readFileSync(await download.path());
  assert.equal(output.subarray(0,5).toString('latin1'),'%PDF-',label+': PDF file header');
  assert.ok(output.length>syntheticPdf().length,label+': output contains added content');
  const pdf=output.toString('latin1');
  assert.match(pdf,/\/Subtype \/FreeText\b/,label+': Latin remains FreeText');
  assert.match(pdf,/\/Subtype \/Stamp\b[^\r\n]*\/AP\b/,label+': image appearance stored, not synthesized on reopen');
  await page.locator('#exportCloseButton').click();
  await page.locator('#fileInput').setInputFiles({
    name:'round-trip.pdf',mimeType:'application/pdf',buffer:output
  });
  await page.waitForFunction(()=>document.querySelector('#fileName')?.textContent==='round-trip.pdf' &&
    !document.querySelector('#stageMessage')?.classList.contains('show'));
  assert.equal((await page.locator('#fileName').textContent()).trim(),'round-trip.pdf',label+': exported PDF reopens');
  const blue=await page.locator('#pdfCanvas').evaluate(canvas=>{
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let count=0;
    for(let i=0;i<pixels.length;i+=4) if(pixels[i+2]>pixels[i+1]+25 && pixels[i+1]>pixels[i]+20) count++;
    return count;
  });
  assert.ok(blue>30,label+': blue mixed-script item is visible on reopen');
}

// Check rendered geometry, including clipping by an ancestor (isVisible alone misses it).

async function exerciseVisualAnnotationsRoundTrip(page,label,errors) {
  await page.locator('#fileInput').setInputFiles({name:'media.pdf',mimeType:'application/pdf',buffer:syntheticPdf()});
  await page.waitForFunction(()=>document.querySelector('#fileName')?.textContent==='media.pdf' &&
    !document.querySelector('#stageMessage')?.classList.contains('show'));
  const inkCount=()=>page.locator('#pdfCanvas').evaluate(canvas=>{
    const ctx=canvas.getContext('2d');
    const height=Math.floor(canvas.height*.53);
    const pixels=ctx.getImageData(0,0,canvas.width,height).data;
    let dark=0;
    for(let i=0;i<pixels.length;i+=4)
      if(pixels[i]<195 && pixels[i+1]<195 && pixels[i+2]<195)dark++;
    return dark;
  });
  const before=await inkCount();
  await page.locator('.pdf-tool-button[data-tool="check"]').click();
  await page.locator('#overlayLayer').click({position:{x:55,y:75}});
  await page.locator('#signatureButton').click();
  const canvas=page.locator('#signatureCanvas');
  await canvas.waitFor({state:'visible'});
  const area=await canvas.boundingBox();
  assert.ok(area&&area.width>100&&area.height>50,label+': signature pad visible');
  await page.mouse.move(area.x+area.width*.2,area.y+area.height*.6);
  await page.mouse.down();
  await page.mouse.move(area.x+area.width*.5,area.y+area.height*.3,{steps:8});
  await page.mouse.move(area.x+area.width*.8,area.y+area.height*.6,{steps:8});
  await page.mouse.up();
  assert.equal(await page.locator('#signatureUseButton').isEnabled(),true,label+': drawn signature can be used');
  await page.locator('#signatureUseButton').click();
  await page.locator('#imageInput').setInputFiles(await syntheticStamp(page));
  await page.waitForFunction(()=>document.querySelectorAll('#overlayLayer .pdf-overlay-item').length===3);
  await page.locator('#exportPdfButton').click();
  await page.locator('#exportCreateButton').click();
  await page.waitForFunction(()=>!document.querySelector('#exportResult').hidden ||
    !document.querySelector('#exportError').hidden,null,{timeout:30000});
  if(await page.locator('#exportError').isVisible())
    throw new Error(label+': mark/signature/image export failed: '+await page.locator('#exportErrorMessage').innerText()+
      '; browser errors='+JSON.stringify(errors));
  const pending=page.waitForEvent('download');
  await page.locator('#exportDownloadButton').click();
  const output=fs.readFileSync(await (await pending).path());
  assert.equal(output.subarray(0,5).toString('latin1'),'%PDF-',label+': visual annotation PDF header');
  await page.locator('#exportCloseButton').click();
  await page.locator('#fileInput').setInputFiles({name:'annotations.pdf',mimeType:'application/pdf',buffer:output});
  await page.waitForFunction(()=>document.querySelector('#fileName')?.textContent==='annotations.pdf' &&
    !document.querySelector('#stageMessage')?.classList.contains('show'));
  const after=await inkCount();
  assert.ok(after>before+60,label+': saved PDF visibly contains new annotations ('+before+' -> '+after+')');
}

async function auditHeader(page, label) {
  const header = page.locator('.app-header');
  assert.doesNotMatch(await header.innerText(), /\bv?\d+\.\d+\.\d+\b/, label + ': version stays out of header');
  const brand = header.locator('#brandName');
  const expectedName = await page.locator('html').getAttribute('lang') === 'ja' ? config.nameJa : config.name;
  assert.equal((await brand.innerText()).trim(), expectedName, label + ': localized app name');
  const boxes = [];
  for (const selector of ['#appBrandIcon', '#brandName', LANGUAGE, HELP]) {
    const box = await header.locator(selector).evaluate(el => {
      const r = el.getBoundingClientRect();
      return {left:r.left, right:r.right, width:r.width, height:r.height,
        clipped:el.scrollWidth > el.clientWidth + 1 || r.left < -1 || r.right > innerWidth + 1 ||
          r.top < -1 || r.bottom > innerHeight + 1};
    });
    assert.ok(box.width && box.height && !box.clipped, label + ': header fits ' + selector + ' ' + JSON.stringify(box));
    if (boxes.length) assert.ok(box.left >= boxes.at(-1).right - 1, label + ': header overlap at ' + selector);
    boxes.push(box);
  }
  const help = page.locator('#helpButton svg');
  assert.equal(await help.isVisible(), true, label + ': Help icon visible');
  assert.ok(await help.evaluate(svg => {
    const paths = [...svg.querySelectorAll('path')], shape = paths.map(p => p.getAttribute('d')).join(' ');
    return /[aAcC]/.test(shape) && paths.some(p => /[hH]\.01/.test(p.getAttribute('d')) && getComputedStyle(p).strokeLinecap === 'round') && svg.getBBox().width > 0;
  }), label + ': question-mark curve and painted dot, not information icon');
  const shield = page.locator('.local-badge svg');
  if (await shield.count()) {
    assert.ok(await shield.evaluate(svg => [...svg.querySelectorAll('path')].some(p => /^M12 3 5 6/.test(p.getAttribute('d')))), label + ': local-processing shield');
  }
}

async function main() {
  fs.mkdirSync(artifacts, {recursive:true});
  const browser = await chromium.launch();
  try {
    const cases = [];
    for (const language of ['ja', 'en']) {
      for (const [width, height] of [[1360,900], [PHONE_WIDTH + 1,568], [PHONE_WIDTH,568], [320,568], [320,640], [360,640], [390,844], [412,860], [393,252]]) cases.push({file:'dist/index.html', language, width, height});
    }
    // Preserve the app's separate landscape-phone width and height boundaries.
    for (const [width,height] of [[820,700],[821,700],[900,500],[901,500],[900,501]]) cases.push({file:'dist/index.html',language:'en',width,height});
    // Also load the compressed and root download variants, without duplicating the full matrix.
    cases.push({file:'dist/index.self-extract.html', language:'en', width:360, height:640});
    cases.push({file:'pdf-fill-sign.html', language:'ja', width:1360, height:900});
    for (const {file, language, width, height} of cases) {
      const context = await browser.newContext({viewport:{width,height}, locale:language, reducedMotion:'reduce', offline:true, hasTouch:isPhone(width,height)});
      const page = await context.newPage();
      const errors = [], requests = [];
      const label = `${file} ${language} ${width}x${height}`;
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
      page.on('request', request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
      try {
        // Exercise rendering and save/reopen without relying on the CI browser's built-ins.
        if (file === 'dist/index.html' && language === 'en' && width === 1360) {
          await page.addInitScript(() => { delete Map.prototype.getOrInsertComputed; delete Math.sumPrecise; });
        }
        await page.goto(pathToFileURL(path.resolve(file)).href);
        await page.locator(HELP).waitFor();
        if (await page.locator('html').getAttribute('lang') !== language) await page.locator(LANGUAGE).click();
        assert.equal((await page.locator('[data-i18n="localBadge"]').textContent()).trim(), language === 'en' ? 'Fully local processing' : '完全ローカル処理', label + ': privacy wording');
        assert.equal(await page.locator('body > footer').isVisible(), page.viewportSize().width > 820, label + ': informational footer breakpoint');
        const badge = page.locator('.local-badge');
        assert.equal(await badge.isVisible(), width > 820 && !isPhone(width, height), label + ': privacy badge only on desktop');
        await auditHeader(page, label);
        const intro = page.locator('.page-intro');
        const description = intro.locator('[data-i18n="lead"]');
        assert.equal(await intro.isVisible(), true, label + ': intro description remains available');
        assert.equal(await intro.locator('h1:visible, h2:visible').count(), 0, label + ': no duplicate heading');
        assert.equal(await page.locator('#dropZone [data-i18n="dropTitle"]').isVisible(), !isPhone(width, height),
          label + ': drag instructions only on desktop');
        const picker = page.locator('#selectButton');
        assert.equal(await picker.isVisible(), true, label + ': PDF picker stays visible');
        assert.equal(await picker.isEnabled(), true, label + ': PDF picker works');
        if (width > 820) {
          const footer = page.locator('body > footer');
          assert.equal((await footer.locator('#footerVersion').innerText()).trim(), 'v' + config.version,
            label + ': desktop footer has the current version');
          assert.equal(await footer.locator('a.footer-link').getAttribute('href'),
            'https://github.com/ttomohisa/htmlapps-pdf-fill-sign', label + ': project link');
        }
        assert.equal(await description.isVisible(), true, label + ': keep short description visible before opening a PDF');
        assert.equal(await page.locator('.app-header').evaluate(el => getComputedStyle(el).position),
          isPhone(width, height) ? 'static' : 'sticky', label + ': header position before PDF loading');
        assert.equal(await page.locator('body').evaluate(el => el.classList.contains('pdf-has-document')), false,
          label + ': introductory state before PDF loading');
        const lead = (await page.locator('.page-intro [data-i18n="lead"]').textContent()).trim();
        assert.ok(lead.length < 90, label + ': compact intro');
        assert.doesNotMatch(lead, /処理は端末内だけで完結します|Processing stays entirely on your device/i, label + ': omit redundant privacy claim');
        const dropIconPaths = await page.locator('#dropZone .pdf-drop-icon svg').evaluate(el =>
          [...el.querySelectorAll('path')].map(path => path.getAttribute('d')).join(' '));
        assert.match(dropIconPaths, /m8 10 4 4 4-4/, label + ': drop area uses downward tray arrow');
        if (await badge.isVisible()) {
          const box = await badge.boundingBox(), text = await page.locator('[data-i18n="localBadge"]').boundingBox();
          assert.ok(box && text && box.x >= 0 && box.x + box.width <= width + 1 && text.x >= box.x && text.x + text.width <= box.x + box.width + 1, label + ': local-processing badge fits');
        }
        await exerciseActions(page, width, height, label);
        const closeGeometry = await page.locator('#closePdfButton').evaluate(button => {
          const icon = button.querySelector('svg');
          const rect = button.getBoundingClientRect();
          const svgRect = icon.getBoundingClientRect();
          return {height:rect.height, iconWidth:svgRect.width, iconHeight:svgRect.height};
        });
        const expectedIconSize = isPhone(width, height) ? 18 : 16;
        assert.ok(Math.abs(closeGeometry.iconWidth - expectedIconSize) <= 1 &&
          Math.abs(closeGeometry.iconHeight - expectedIconSize) <= 1,
          label + ': Close PDF icon stays compact ' + JSON.stringify(closeGeometry));
        assert.ok(closeGeometry.height <= (isPhone(width, height) ? 45 : 38),
          label + ': Close PDF button matches toolbar height ' + JSON.stringify(closeGeometry));
        const closeColor = await page.locator('#closePdfButton').evaluate(button => getComputedStyle(button).color);
        assert.equal(closeColor, 'rgb(180, 35, 24)', label + ': close control uses red on desktop and phone');
        assert.equal(await intro.isVisible(), false, label + ': hide entire intro when PDF opens');
        assert.equal(await description.isVisible(), false, label + ': hide intro description when PDF opens');
        assert.equal(await badge.isVisible(), false, label + ': hide processing badge when PDF opens');
        assert.equal(await page.locator('body').evaluate(el => el.classList.contains('pdf-has-document')), true,
          label + ': loaded PDF state');
        const scrollMargin = await page.locator('#editToolbar').evaluate(el => getComputedStyle(el).scrollMarginTop);
        assert.equal(scrollMargin === '12px', isPhone(width,height),
          label + ': scroll target offset accounts for mobile non-sticky header');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ': page width');
        // Responsive changes must not leave the informational footer in a stale state.
        await page.setViewportSize({width:PHONE_WIDTH + 1, height});
        await checkViewerControlsOneRow(page, PHONE_WIDTH + 1, height, label + ': wider resize');
        assert.equal(await page.locator('body > footer').isVisible(), page.viewportSize().width > 820, label + ': wider resize');
        assert.equal(await intro.isVisible(), false, label + ': intro hidden after wider resize');
        assert.equal(await badge.isVisible(), false, label + ': badge hidden after wider resize');
        assert.equal(await page.locator('.app-header').evaluate(el => getComputedStyle(el).position),
          isPhone(PHONE_WIDTH + 1, height) ? 'static' : 'sticky', label + ': header breakpoint after wider resize');
        await page.setViewportSize({width:PHONE_WIDTH, height});
        await checkViewerControlsOneRow(page, PHONE_WIDTH, height, label + ': phone resize');
        assert.equal(await page.locator('body > footer').isVisible(), false, label + ': phone resize');
        assert.equal(await intro.isVisible(), false, label + ': intro hidden after phone resize');
        assert.equal(await badge.isVisible(), false, label + ': badge hidden after phone resize');
        assert.equal(await page.locator('.app-header').evaluate(el => getComputedStyle(el).position),
          'static', label + ': header does not stick after phone resize');
        await page.setViewportSize({width,height});
        await checkViewerControlsOneRow(page,width,height,label + ': restored viewport');
        assert.equal(await intro.isVisible(), false, label + ': intro remains hidden at original viewport');
        assert.equal(await badge.isVisible(), false, label + ': badge remains hidden at original viewport');
        assert.equal(await page.locator('.app-header').evaluate(el => getComputedStyle(el).position),
          isPhone(width, height) ? 'static' : 'sticky', label + ': header breakpoint restored');
        // Finish the debounced fit-to-page render before checking modal scroll lock.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.waitForTimeout(150);
        await page.waitForFunction(() => !document.querySelector('#stageMessage').classList.contains('show'));
        // Capture the actual viewport after resize, not a stitched full-page image of fixed controls.
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await checkActions(page, width, height, label);
        if (file === 'dist/index.html' && [1360,320].includes(width)) await page.screenshot({path:path.join(artifacts, `${language}-${width}.png`)});

        if (file === 'dist/index.html' && language === 'en' && width === 1360) await exerciseExportRoundTrip(page,label,errors);
        if (file === 'dist/index.html' && language === 'en' && width === 1360) await exerciseAcroFormRoundTrip(page,label,errors);
        if (file === 'dist/index.html' && language === 'en' && width === 1360) await exerciseVisualAnnotationsRoundTrip(page,label,errors);
        if ((file === 'dist/index.html' && language === 'ja' && [1360,320].includes(width)) || file === 'dist/index.self-extract.html') {
          await exerciseAcroFormNavigation(page, label, isPhone(width, height));
          await exerciseDialogKeyboard(page, label, isPhone(width, height));
          await exerciseSaveReview(page, label, isPhone(width, height));
        }
        if (file === 'dist/index.html' && language === 'en' && width === 1360) await exerciseInputMatrix(page, label);
        if (file === 'dist/index.html' && (width === 1360 || (width === 320 && height === 640))) {
          await exerciseReadOnlyOverflow(page, label, isPhone(width, height), language);
        }
        if (width === 1360 || (width === 320 && height === 640) || file === 'dist/index.self-extract.html') {
          await exercisePreviewNavigation(page, label, language);
        }
        await page.locator(HELP).press('Enter');
        const visibleHelpText = await page.locator('#helpDialog').innerText();
        assert.doesNotMatch(visibleHelpText, /(?:EN\s*\/\s*JA|JA\s*[\/／]\s*EN|ヘッダーのEN|Use EN in the header)/, label + ': redundant language instructions removed');
        assert.doesNotMatch(visibleHelpText, /Browser Kitty|複製も元に戻す・やり直す操作に対応します|Undo\/Redo also covers duplication|表示言語を変更しても、入力した内容は変わりません|Changing the interface language keeps your entered values/i, label + ': requested Help copy removed');

        const body = page.locator('#helpDialog .dialog-body');
        const about = body.locator('.build-details');
        const summary = about.locator(':scope > summary');
        assert.ok(await summary.locator('.about-icon').isVisible(), label + ': app information icon');
        await summary.press('Enter');
        assert.equal((await about.locator('#buildVersion').innerText()).trim(), config.version,
          label + ': Help has the current version on every device');
        assert.match(await about.innerText(), /MIT/, label + ': app license');
        assert.match(await about.locator('#builtAt').innerText(), /\d{4}-\d{2}-\d{2} .*UTC/, label + ': UTC build time');
        const finalItem = about.locator('[data-i18n="thirdPartyTitle"]');
        await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
        const end = await finalItem.evaluate(el => { el.scrollIntoView({block:'end'}); const r = el.getBoundingClientRect(), b = el.closest('.dialog-body').getBoundingClientRect(), d = el.closest('dialog').getBoundingClientRect(); return {top:r.top,bottom:r.bottom,clipTop:Math.max(0,b.top,d.top),clipBottom:Math.min(innerHeight,b.bottom,d.bottom)}; });
        assert.ok(end.top >= end.clipTop - 1 && end.bottom <= end.clipBottom + 1, label + ': third-party disclosure reachable ' + JSON.stringify(end));
        await finalItem.press('Enter');
        assert.match(await about.innerText(), /PDF\.js/i, label + ': PDF library attribution');
        const pdfjs = require('../dependencies.json').dependencies.find(entry => entry.id === 'pdfjs-dist');
        assert.equal(await about.locator('#pdfjsVersion').innerText(), pdfjs.version, label + ': PDF library version');
        await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
        assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth + 1), label + ': Help width');
        const header = await page.locator('#helpDialog .dialog-head, #helpDialog .dialog-header').boundingBox();
        assert.ok(header && header.y >= 0 && header.y + header.height <= height, label + ': Help header visible');
        const beforeScroll = await page.evaluate(() => scrollY);
        await page.mouse.move(2, Math.floor(height / 2));
        await page.mouse.wheel(0,400);
        await page.waitForTimeout(100);
        assert.equal(await page.evaluate(() => scrollY), beforeScroll, label + ': modal background locked');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': Escape closes Help');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'helpButton',
          label + ': Escape restores keyboard focus to Help');
        await page.locator(HELP).click();
        const dialog = await page.locator('#helpDialog').boundingBox();
        assert.ok(dialog && (dialog.x > 1 || dialog.y > 1), label + ': accessible backdrop');
        await page.mouse.click(1, 1);
        assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': backdrop closes Help');
        await page.locator(HELP).click();
        await page.locator('#helpDialog').locator(CLOSE).first().click();
        assert.equal(await page.locator('#helpDialog').isVisible(), false, label + ': Help reopens and closes');
        // On a phone, verify that the header actually moves out of view on page scroll.
        if (isPhone(width, height)) {
          const position = await page.evaluate(() => {
            window.scrollTo({top: 0, behavior: 'instant'});
            window.scrollTo({top: 180, behavior: 'instant'});
            return {y: window.scrollY, headerTop: document.querySelector('.app-header').getBoundingClientRect().top};
          });
          assert.ok(position.y > 0, label + ': document can scroll on phone');
          assert.ok(position.headerTop < -10,
            label + ': mobile header scrolls offscreen instead of sticking ' + JSON.stringify(position));
          await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
        }
        await page.locator('#closePdfButton').click();
        const confirmation = page.locator('#appConfirmDialog');
        await confirmation.waitFor({state:'visible'});
        assert.equal((await page.locator('#appConfirmTitle').textContent()).trim(),
          language === 'ja' ? 'PDFを閉じますか？' : 'Close this PDF?',
          label + ': clean PDF close asks for confirmation on desktop and phone');
        assert.equal((await page.locator('#appConfirmOk').textContent()).trim(),
          language === 'ja' ? 'PDFを閉じる' : 'Close PDF',
          label + ': close confirmation uses a localized action');
        assert.equal(await page.locator('#appConfirmOk').evaluate(button => getComputedStyle(button).backgroundColor),
          'rgb(179, 38, 30)', label + ': Close PDF confirmation is red');
        await page.locator('#appConfirmCancel').click();
        assert.equal(await confirmation.isVisible(), false, label + ': Cancel dismisses close confirmation');
        assert.equal(await page.evaluate(() => document.activeElement.id), 'closePdfButton', label + ': Cancel restores Close focus');
        assert.equal(await page.locator('#viewer').isVisible(), true, label + ': cancel preserves open PDF');
        await page.locator('#closePdfButton').click();
        await confirmation.waitFor({state:'visible'});
        await page.locator('#appConfirmOk').click();
        await page.locator('#emptyView').waitFor({state:'visible'});
        assert.equal(await page.evaluate(() => document.activeElement.id), 'selectButton', label + ': close focuses Choose PDF');
        assert.equal(await intro.isVisible(), true, label + ': intro returns when PDF is closed');
        assert.equal(await description.isVisible(), true, label + ': short description returns after PDF is closed');
        assert.equal(await badge.isVisible(), width > 820 && !isPhone(width,height), label + ': privacy badge returns on desktop');
        assert.equal(await page.locator('body').evaluate(el => el.classList.contains('pdf-has-document')), false,
          label + ': reset loaded-PDF state on close');
        assert.deepEqual(errors, [], label + ': console errors');
        assert.deepEqual(requests, [], label + ': no external runtime requests');
        console.log('PASS ' + label);
      } catch (error) {
        await page.screenshot({path:path.join(artifacts,'failure.png')}).catch(() => {});
        throw new Error(label + ': ' + error.message, {cause:error});
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
