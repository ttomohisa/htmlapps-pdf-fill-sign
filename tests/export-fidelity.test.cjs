'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/index.template.html'), 'utf8');
function functions(a,b) {
  const start=source.indexOf('      '+a);
  const end=source.indexOf('      '+b,start+1);
  assert.ok(start>=0 && end>start, 'Cannot isolate production code: '+a);
  return source.slice(start,end);
}
function contextForFields(field) {
  const calls=[];
  const ctx={
    font:'12px sans-serif', fillStyle:'', strokeStyle:'', lineWidth:1,
    scale(){}, fillRect(){calls.push({type:'fillRect'});}, strokeRect(){calls.push({type:'strokeRect'});},
    beginPath(){},moveTo(){},lineTo(){},stroke(){},arc(){},fill(){},
    setLineDash(){}, measureText(text){return {width:Array.from(text).length*parseFloat(this.font)*.55};},
    fillText(text,x,y){calls.push({type:'fillText',text,x,y,font:this.font});}
  };
  const canvas={getContext:()=>ctx};
  const state={formValues:{id:field.value}, pdfjs:{}};
  const sandbox=vm.createContext({
    state, OVERLAY_FONT:'Arial, sans-serif',
    document:{createElement:kind=>{assert.equal(kind,'canvas');return canvas;}},
    canvasToImageBitmap:async()=>({close(){}}),
    currentFormValue:f=>f.value
  });
  for(const [a,b] of [
    ['function formFieldKind(', 'function isSupportedFormAnnotation('],
    ['function wrapExportText(', 'function colorToRgbBytes('],
    ['function formRectNormalized(', 'function cssColorFromArray('],
    ['function cssColorFromArray(', 'function formChoiceDisplay('],
    ['function formChoiceDisplay(', 'function layoutFlattenedFormText('],
    ['function layoutFlattenedFormText(', 'async function createFlattenFormAnnotations(']
  ])vm.runInContext(functions(a,b),sandbox);
  return {calls,sandbox,canvas,run:()=>vm.runInContext('formFieldToBitmap(field)',Object.assign(sandbox,{field}))};
}
test('flattening fits all multiline text instead of silently omitting trailing lines',async()=>{
  const f={id:'id',fieldType:'Tx',multiLine:true,rect:[0,0,200,64],
    value:'One\nTwo\nThree\nFour\nFive\nSix',fontSize:12};
  const {calls,run}=contextForFields(f);
  await run();
  assert.deepEqual(calls.filter(x=>x.type==='fillText').map(x=>x.text),
    ['One','Two','Three','Four','Five','Six']);
  assert.ok(calls.filter(x=>x.type==='fillText').every(x=>parseFloat(x.font)===8));
});
test('fixed text fits at exactly 8 pt even with fractional or smaller preferred sizes',async()=>{
  for (const fontSize of [12.45, 5, 0]) {
    const field={id:'id',fieldType:'Tx',rect:[0,0,80,24],value:'A'.repeat(16),fontSize};
    const {calls,run}=contextForFields(field);
    await run();
    const painted=calls.find(x=>x.type==='fillText');
    assert.equal(painted.text,field.value);
    assert.equal(parseFloat(painted.font),8);
  }
});
test('fixed form values that would require tiny text stop export before painting',async()=>{
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const field of [
    {fieldType:'Tx',readOnly:true,value:alphabet},
    {fieldType:'Tx',value:'A'.repeat(17)},
    {fieldType:'Ch',options:[{exportValue:'A',displayValue:alphabet}],value:'A'},
    {fieldType:'Tx',multiLine:true,rect:[0,0,200,30],value:'One\nTwo\nThree\nFour\nFive\nSix'}
  ]) {
    const {calls,run}=contextForFields({id:'id',rect:[0,0,80,24],fontSize:12,...field});
    await assert.rejects(run(),/FORM_TEXT_OVERFLOW/);
    assert.ok(!calls.some(x=>x.type==='fillText'));
  }
});
test('unfittable input fails safely instead of exporting a partial value',async()=>{
  const f={id:'id',fieldType:'Tx',multiLine:true,rect:[0,0,24,12],
    value:'A'.repeat(800),fontSize:12};
  const {run}=contextForFields(f);
  await assert.rejects(run(),/FORM_TEXT_OVERFLOW/);
});
test('fixed form values retain widget orientation, independent of the page rotation', async () => {
  for (const pageRotation of [0, 90, 180, 270]) {
    for (const rotation of [0, 90, 180, 270]) {
      const rect = rotation % 180 ? [22, 47, 45, 192] : [22, 47, 167, 70];
      const field = {id:'id', fieldType:'Tx', pageIndex:1, rect, rotation, value:'Review-A', fontSize:12};
      const {sandbox, canvas, calls} = contextForFields(field);
      Object.assign(sandbox, {
        PDFJS_EDITOR_PREFIX:'pdfjs_internal_editor_', createImageBitmap(){},
        state:{pdf:{getPage:async()=>({rotate:pageRotation})}, pdfjs:{}, formOrder:['id']},
        ensureAllFormFieldsScanned:async()=>{}, formFieldById:()=>field
      });
      vm.runInContext(functions('async function createFlattenFormAnnotations(', 'function captureFormStorage('), sandbox);
      const [{value}] = await vm.runInContext('createFlattenFormAnnotations()', sandbox);
      assert.deepEqual(Array.from(value.rect), rect);
      assert.equal(value.rotation, rotation, 'Page rotation is already applied by the viewer');
      assert.deepEqual([canvas.width, canvas.height], [290, 46], 'Widget rotation sets the drawing axes');
      const painted = calls.find(call=>call.type==='fillText');
      assert.equal(painted.text, 'Review-A');
      assert.equal(parseFloat(painted.font),12);
    }
  }
});

test('transparent PDF widgets are not repainted as opaque white rectangles',async()=>{
  const f={id:'id',fieldType:'Tx',rect:[0,0,110,25],value:'Hello',fontSize:12};
  const {calls,run}=contextForFields(f);
  await run();
  assert.equal(calls.filter(x=>x.type==='fillRect').length,0);
  assert.equal(calls.filter(x=>x.type==='strokeRect').length,0);
});
test('explicit widget colors preserve the requested background and border',async()=>{
  const f={id:'id',fieldType:'Tx',rect:[0,0,110,25],value:'Hello',
    backgroundColor:[220,225,230],borderColor:[35,40,45],fontSize:12};
  const {calls,run}=contextForFields(f);await run();
  assert.equal(calls.filter(x=>x.type==='fillRect').length,1);
  assert.equal(calls.filter(x=>x.type==='strokeRect').length,1);
});
test('short multiline and single-line Japanese text still fits without horizontal squeezing',async()=>{
  for(const value of ['東京都', 'ABC123']) {
    const f={id:'id',fieldType:'Tx',rect:[0,0,85,25],value,fontSize:14};
    const {calls,run}=contextForFields(f);
    await run();
    const drawn=calls.filter(x=>x.type==='fillText');
    assert.equal(drawn.length,1);
    assert.equal(drawn[0].text,value);
  }
});
test('small pages clamp new text and marks inside the displayed page',()=>{
  const state={viewport:{width:90,height:110},page:1,tool:'text',overlays:[],selectedId:null};
  let rect;
  const sandbox=vm.createContext({state,
    $:name=>name==='#overlayLayer'?{getBoundingClientRect:()=>({left:0,top:0})}:{focus(){},select(){}},
    translate:()=> 'Text',pdfRectFromViewportRect:r=>(rect=r,{x:r.left,y:r.top,width:r.width,height:r.height}),
    cloneEditState:()=>({}),newOverlayId:()=> 'id',pushHistory(){},setTool(){},
    renderOverlays(){},renderInspector(){},requestAnimationFrame(){},language:'en'
  });
  vm.runInContext(functions('function createOverlayAt(', 'function positionableSelection('),sandbox);
  vm.runInContext('createOverlayAt(45,55)',sandbox);
  assert.ok(rect.left>=0 && rect.top>=0);
  assert.ok(rect.left+rect.width<=90);
  assert.ok(rect.top+rect.height<=110);
});
test('images and signatures remain within narrow pages and small signature fields',()=>{
  const state={viewport:{width:40,height:60},page:1,overlays:[],selectedId:null};
  let nextId=0;
  const sandbox=vm.createContext({state,
    pdfRectFromViewportRect:r=>({x:r.left,y:r.top,width:r.width,height:r.height}),
    cloneEditState:()=>({}),newOverlayId:()=> 'asset-'+(++nextId),pushHistory(){},setTool(){},
    renderOverlays(){},renderInspector(){}
  });
  vm.runInContext(functions('function placeImageOverlay(', 'async function refreshSavedAsset('),sandbox);
  for(const [type,width,height] of [['image',500,2],['signature',2,500],['initials',100,100]]) {
    sandbox.asset={imageData:'data:image/png;base64,a',width,height};
    const placed=vm.runInContext('placeImageOverlay(asset, type)',Object.assign(sandbox,{type}));
    assert.equal(placed,true);
    const rect=state.overlays.at(-1);
    assert.ok(rect.x>=0 && rect.y>=0 && rect.x+rect.width<=40+1e-7 && rect.y+rect.height<=60+1e-7);
  }
  const field={rect:[20,30,25,33],pageIndex:0};
  const placed=vm.runInContext('placeImageOverlay(asset, "signature", .34, targetField)',
    Object.assign(sandbox,{asset:{imageData:'data:image/png;base64,b',width:1,height:200},targetField:field}));
  assert.equal(placed,true);
  const rect=state.overlays.at(-1);
  assert.ok(rect.x>=20 && rect.y>=30 && rect.x+rect.width<=25+1e-7 && rect.y+rect.height<=33+1e-7);
});
test('the PDF ink representation respects edited mark font sizes',()=>{
  const viewport={
    scale:1,
    convertToViewportPoint:(x,y)=>[x,y],
    convertToPdfPoint:(x,y)=>[x,y]
  };
  const sandbox=vm.createContext({state:{pdfjs:{AnnotationEditorType:{INK:15}}},
    colorToRgbBytes:()=>[32,33,31],viewport,
  });
  vm.runInContext(functions('function createStraightInkLine(', 'function signatureToInkEntry('),sandbox);
  const item={pageIndex:0,type:'mark',content:'✓',x:10,y:20,width:38,height:38,color:'#20211f'};
  const low=vm.runInContext('markToInkEntry(item,viewport,0)',Object.assign(sandbox,{item:{...item,fontSize:8}}));
  const high=vm.runInContext('markToInkEntry(item,viewport,0)',Object.assign(sandbox,{item:{...item,fontSize:40}}));
  assert.notDeepEqual(Array.from(low.paths.points[0]),Array.from(high.paths.points[0]));
});
test('bitmap created before an overlay export error is released',async()=>{
  let closed=false, calls=0;
  const state={overlays:[{id:'a',pageIndex:0,type:'image',x:0,y:0,width:10,height:10},
                         {id:'b',pageIndex:0,type:'image',x:0,y:0,width:10,height:10}],
    pdf:{getPage:async()=>({rotate:0,getViewport:()=>({})})},pdfjs:{AnnotationEditorType:{STAMP:13}}};
  const sandbox=vm.createContext({state,PDFJS_EDITOR_PREFIX:'pdfjs_internal_editor_',
    overlayToBitmap:async()=>{if(++calls>1)throw Error('second bitmap failed');return{close(){closed=true;}};},
    textToFreeTextEntry(){},markToInkEntry(){},signatureToInkEntry(){}
  });
  vm.runInContext(functions('async function createExportAnnotations(','async function generateCompletedPdf('),sandbox);
  await assert.rejects(vm.runInContext('createExportAnnotations()',sandbox),/second bitmap failed/);
  assert.equal(closed,true);
});
test('a later flattening failure cleans successful overlay bitmaps and leaves fields intact',async()=>{
  let closed=false, setCalls=0;
  const storage={setValue(){setCalls++;},remove(){}};
  const state={pdf:{annotationStorage:storage},file:{name:'x.pdf'},generation:1};
  const sandbox=vm.createContext({state,
    ensureAllFormFieldsScanned:async()=>{},
    syncAllFormStorage(){},editStateSignature:()=> 'snapshot',
    createExportAnnotations:async()=>[{key:'overlay',value:{bitmap:{close(){closed=true;}}}}],
    createFlattenFormAnnotations:async()=>{throw Error('FORM_TEXT_OVERFLOW');},
    captureFormStorage(){throw Error('not reached')},applyFlattenFormFlags(){throw Error('not reached')},
    restoreFormStorage(){throw Error('not reached')},
    revokeExportResult(){throw Error('not reached')}
  });
  vm.runInContext(functions('async function generateCompletedPdf(','function setExportView('),sandbox);
  await assert.rejects(vm.runInContext('generateCompletedPdf("x.pdf",{flattenForms:true})',sandbox),/FORM_TEXT_OVERFLOW/);
  assert.equal(closed,true);assert.equal(setCalls,0);
});
test('Math.sumPrecise fallback compensates floating-point cancellation',()=>{
  const sandbox=vm.createContext({});
  vm.runInContext(functions('function fallbackPreciseSum(', 'function installPdfJsFallbacks('),sandbox);
  assert.equal(vm.runInContext('fallbackPreciseSum([1e16,1,-1e16])',sandbox),1);
  assert.equal(vm.runInContext('fallbackPreciseSum([Infinity,1])',sandbox),Infinity);
  assert.ok(Number.isNaN(vm.runInContext('fallbackPreciseSum([Infinity,-Infinity])',sandbox)));
});
test('PDF.js installs missing built-ins before import in both the page and worker',async()=>{
  let workerBlob;
  const page=vm.createContext({
    state:{}, location:{protocol:'https:'}, blobUrls:new Set(), Blob,
    URL:{createObjectURL(blob){workerBlob=blob;return 'blob:worker';}},
    StandaloneAssets:{
      importModule:async()=>{
        assert.equal(vm.runInContext('typeof Map.prototype.getOrInsertComputed',page),'function');
        return {GlobalWorkerOptions:{}};
      },
      bytesAsync:async()=>Buffer.from('globalThis.ready = new Map().getOrInsertComputed(42, key => key);')
    }
  });
  const worker=vm.createContext({});
  for(const realm of [page,worker]) vm.runInContext('delete Map.prototype.getOrInsertComputed; delete Math.sumPrecise;',realm);
  vm.runInContext(functions('function fallbackPreciseSum(', 'function classifyOpenError('),page);
  await page.ensurePdfJs();
  vm.runInContext(await workerBlob.text(),worker);
  assert.equal(worker.ready,42);
  for(const realm of [page,worker]) {
    const run=code=>vm.runInContext(code,realm);
    assert.equal(run('Math.sumPrecise([1e16,1,-1e16])'),1);
    assert.equal(run("Object.prototype.propertyIsEnumerable.call(Map.prototype,'getOrInsertComputed')"),false);
    run('const map = new Map([[1, undefined]]); let calls = 0; const make = key => { calls++; return {key}; };');
    assert.equal(run('map.getOrInsertComputed(1,make)'),undefined);
    assert.equal(run('map.getOrInsertComputed(-0,make).key'),0);
    assert.equal(run('map.getOrInsertComputed(0,make)'),run('map.get(0)'));
    assert.equal(run('calls'),1);
    assert.throws(()=>run('map.getOrInsertComputed(2,()=>{throw Error("failed");})'),/failed/);
    assert.equal(run('map.has(2)'),false);
  }
});
test('the compatibility installer leaves native implementations untouched',()=>{
  const sandbox=vm.createContext({});
  vm.runInContext(functions('function fallbackPreciseSum(', 'function ensurePdfJs('),sandbox);
  const native=()=>{};
  sandbox.native=native;
  vm.runInContext('Map.prototype.getOrInsertComputed = Math.sumPrecise = native; installPdfJsFallbacks(fallbackPreciseSum)',sandbox);
  assert.equal(vm.runInContext('Map.prototype.getOrInsertComputed',sandbox),native);
  assert.equal(vm.runInContext('Math.sumPrecise',sandbox),native);
});
test('rendering and missing API errors stay distinct from corrupt PDF and resource errors',()=>{
  const sandbox=vm.createContext({});
  vm.runInContext(functions('function classifyOpenError(', 'async function destroyPdfTask('),sandbox);
  const classify=sandbox.classifyOpenError;
  assert.equal(classify(new TypeError('getOrInsertComputed is not a function')),'displayError');
  assert.equal(classify(new Error('could not paint'),'displayError'),'displayError');
  assert.equal(classify({name:'InvalidPDFException'},'displayError'),'invalid');
  assert.equal(classify({name:'PasswordException'},'displayError'),'password');
  assert.equal(classify(new RangeError('allocation failed'),'displayError'),'memoryError');
  assert.equal(classify(new Error('invalid structure')),'invalid');
});
test('failed page and thumbnail renders retain navigation and replace the blank canvas',async()=>{
  const rendered=[], messages=[];
  let note, currentPage, selectedPage;
  const replacement={style:{}};
  const main={style:{},cloneNode:()=>replacement,replaceWith(el){currentCanvas=el;}};
  let currentCanvas=main;
  const thumb={style:{},replaceWith(el){note=el;}};
  const page={
    getViewport:({scale})=>({width:200*scale,height:240*scale}),
    render({canvas}){
      rendered.push(canvas);
      return {promise:Promise.reject(new Error('paint failed'))};
    }
  };
  const state={pdf:{getPage:async()=>page},generation:1,page:2,renderRequestId:0,scale:1};
  const sandbox=vm.createContext({
    state,window:{devicePixelRatio:2},$:sel=>sel==='#pdfCanvas'?currentCanvas:{style:{}},
    document:{querySelector:()=>thumb,createElement:()=>({dataset:{}})},
    translate:key=>key,showStage:key=>messages.push(key),
    updateMeta:()=>{currentPage=state.page;},updateThumbnailSelection:()=>{selectedPage=state.page;}
  });
  vm.runInContext(functions('function classifyOpenError(', 'async function destroyPdfTask('),sandbox);
  vm.runInContext(functions('async function renderCurrentPage(', 'async function goPage('),sandbox);
  vm.runInContext(functions('async function renderThumbnail(', 'function cloneFormValue('),sandbox);
  await sandbox.renderCurrentPage();
  await sandbox.renderThumbnail(2,1);
  assert.deepEqual(rendered,[main,thumb]);
  assert.deepEqual(messages,['rendering','displayError']);
  assert.equal(currentCanvas,replacement);
  assert.equal(state.renderTask,null);
  assert.deepEqual([currentPage,selectedPage],[2,2]);
  assert.equal(note.dataset.i18n,'thumbnailUnavailable');
  assert.equal(note.textContent,'thumbnailUnavailable');
});
test('concurrent PDF opens share one worker URL and preserve it for back/forward cache restores',async()=>{
  let capturedBlob, pagehide, imports=0;
  const revoked=[];
  const module={GlobalWorkerOptions:{}};
  const sandbox=vm.createContext({
    state:{pdfjs:null,pdfjsReady:null},
    location:{protocol:'https:'},
    blobUrls:new Set(),
    window:{addEventListener(type,fn){assert.equal(type,'pagehide');pagehide=fn;}},
    Blob,
    URL:{createObjectURL:blob=>{capturedBlob=blob;return 'blob:pdf-worker-test';},revokeObjectURL:url=>revoked.push(url)},
    StandaloneAssets:{
      importModule:async()=>{imports++;if(imports===1) throw new Error('failed import');return module;},
      bytesAsync:async()=>Buffer.from('export const workerReady = true;')
    }
  });
  vm.runInContext(functions("window.addEventListener('pagehide'",'const translations ='),sandbox);
  vm.runInContext(functions('function fallbackPreciseSum(', 'function classifyOpenError('),sandbox);
  await assert.rejects(sandbox.ensurePdfJs(),/failed import/);
  const loaded=await Promise.all([sandbox.ensurePdfJs(),sandbox.ensurePdfJs()]);
  assert.equal(imports,2,'one failed import, then one shared retry');
  assert.ok(loaded.every(value=>value===module));
  assert.equal(module.GlobalWorkerOptions.workerSrc,'blob:pdf-worker-test');
  const body=await capturedBlob.text();
  assert.ok(body.endsWith('export const workerReady = true;'));
  assert.equal(typeof vm.runInContext('Math.sumPrecise',sandbox),'function');
  pagehide({persisted:true});
  assert.deepEqual(revoked,[]);
  assert.equal(await sandbox.ensurePdfJs(),module);
  pagehide({persisted:false});
  assert.deepEqual(revoked,['blob:pdf-worker-test']);
  assert.equal(sandbox.blobUrls.size,0);
});
test('a local worker releases its script after startup and stays available until page exit',async()=>{
  const events=[];
  let pagehide;
  class Worker {
    constructor(url,options) {
      events.push(['start',url,options.type]);
      queueMicrotask(()=>this.onmessage({data:{action:'ready'}}));
    }
    terminate() {events.push('terminate');}
  }
  const module={PDFWorker:{create:({port})=>({port,destroy(){events.push('destroy');}})}};
  const sandbox=vm.createContext({
    state:{}, location:{protocol:'file:'}, blobUrls:new Set(), Blob, Worker,
    window:{addEventListener(type,fn){assert.equal(type,'pagehide');pagehide=fn;}},
    URL:{createObjectURL:()=>'blob:worker',revokeObjectURL:url=>events.push(['release',url])},
    StandaloneAssets:{importModule:async()=>module,bytesAsync:async()=>Buffer.from('')}
  });
  vm.runInContext(functions("window.addEventListener('pagehide'",'const translations ='),sandbox);
  vm.runInContext(functions('function fallbackPreciseSum(', 'function classifyOpenError('),sandbox);
  await sandbox.ensurePdfJs();
  assert.ok(sandbox.state.fileWorker.port instanceof Worker);
  pagehide({persisted:true});
  await sandbox.ensurePdfJs();
  assert.deepEqual(events,[['start','blob:worker','module'],['release','blob:worker']]);
  pagehide({persisted:false});
  assert.deepEqual(events.slice(2),['destroy','terminate']);
});
test('digitally signed PDFs show a localized warning in the export dialog',()=>{
  assert.match(source,/pdf\.getSignatures\(\)/);
  assert.match(source,/id="existingSignatureWarning"[^>]*data-i18n="existingSignatureWarning"/);
  assert.match(source,/\$\('#existingSignatureWarning'\)\.hidden = !state\.hasExistingSignatures/);
  assert.match(source,/existingSignatureWarning: 'このPDFにはデジタル署名が含まれています/);
  assert.match(source,/existingSignatureWarning: 'This PDF contains digital signatures/);
});

function textExportFixture({ rotation = 0, visible = true } = {}) {
  const draws = [], canvases = [], closed = [];
  const viewport = { convertToViewportPoint: (x,y) => rotation % 180 ? [y + 10,x - 30] : [x - 30,500 - y] };
  const item = { id:'cjk', type:'text', content:'日A本\n2月', color:'#1456a0', fontSize:12, pageIndex:1,
    x:45,y:60,width:rotation % 180 ? 36 : 120,height:rotation % 180 ? 120 : 36 };
  const state = {pdf:{getPage:async()=>({rotate:rotation,getViewport:()=>viewport})},pdfjs:{},overlays:[item]};
  const sandbox = vm.createContext({state, OVERLAY_FONT:'Arial, sans-serif', PDFJS_EDITOR_PREFIX:'pdfjs_internal_editor_',
    document:{createElement(kind){
      assert.equal(kind,'canvas');
      const ctx={
        measureText(str){return {width:[...str].length * parseFloat(this.font) * .8};},
        scale(){}, fillText(text,x,y){draws.push({text,x,y,color:this.fillStyle});},
        getImageData(){return {data: new Uint8ClampedArray([0,0,0,visible?255:0])};}
      };
      const canvas={getContext:()=>ctx}; canvases.push(canvas); return canvas;
    }},
    canvasToImageBitmap:async canvas=>({width:canvas.width,height:canvas.height,close(){closed.push(true);}})
  });
  for(const [a,b] of [
    ['function colorToRgbBytes(', 'function createStraightInkLine('],
    ['function viewportRectFromPdfRectForExport(', 'function viewportPathToPdf('],
    ['function textToFreeTextEntry(', 'async function overlayToBitmap('],
    ['async function createExportAnnotations(', 'async function generateCompletedPdf(']
  ])vm.runInContext(functions(a,b), sandbox);
  return {item,state,draws,canvases,closed,run:code=>vm.runInContext(code,sandbox)};
}
test('only non-WinAnsi additions use a transparent Stamp; explicit opt-out keeps FreeText',async()=>{
  for (const rotation of [0,90,180,270]) {
    const {state,draws,item,run}=textExportFixture({rotation});
    state.overlays.push({...item,id:'latin',content:'René – € 25'}, {...item,id:'day',type:'date',content:'2026年12月'});
    const before=JSON.stringify(state.overlays);
    const entries = await run('createExportAnnotations()');
    assert.deepEqual(Array.from(entries,({value})=>value.annotationType),[13,3,13]);
    assert.equal(entries[1].value.value,'René – € 25');
    const {value,key}=entries[0];
    assert.equal(value.bitmapId,key);
    assert.equal(value.accessibilityData?.type,'Figure');
    assert.equal(value.accessibilityData?.alt,item.content);
    assert.equal(value.pageIndex,1);
    assert.deepEqual(Array.from(value.rect),[45,60,45+item.width,60+item.height]);
    assert.equal(value.rotation,rotation);
    assert.equal(value.bitmap.width,480);
    assert.equal(value.bitmap.height,144);
    assert.deepEqual(draws.map(d=>d.text),['日A本','2月','2026年12月']);
    assert.ok(draws.every(d=>d.color==='#1456a0'));
    assert.ok(draws[1].y>draws[0].y);
    const legacy = await run('createExportAnnotations(false)');
    assert.deepEqual(Array.from(legacy,({value})=>value.annotationType),[3,3,3]);
    assert.equal(legacy[0].value.value,item.content);
    assert.equal(JSON.stringify(state.overlays),before);
  }
});
test('appearance fitting keeps graphemes, blank lines and the final line without clipping',async()=>{
  const {item,draws,run}=textExportFixture();
  Object.assign(item,{width:40,height:48,content:'Aか\u3099Bか\u3099C\n\n終わり'});
  await run('createExportAnnotations()');
  assert.equal(draws.map(d=>d.text).join(''),item.content.replaceAll('\n',''));
  assert.ok(draws.every(d=>!d.text.startsWith('\u3099')));
  assert.ok(draws.at(-1).y<=48);
});
test('failed or empty added text appearance stops saving; earlier bitmaps are released',async()=>{
  const blank=textExportFixture({visible:false});
  await assert.rejects(blank.run('createExportAnnotations()'),/TEXT_APPEARANCE_FAILED/);
  const large=textExportFixture();
  large.state.overlays.push({...large.item,id:'long',content:'日本語'.repeat(500),width:20,height:12});
  await assert.rejects(large.run('createExportAnnotations()'),/ADDED_TEXT_OVERFLOW/);
  assert.deepEqual(large.closed,[true]);
  const huge=textExportFixture();
  huge.item.width=100000;
  await assert.rejects(huge.run('createExportAnnotations()'),/TEXT_APPEARANCE_FAILED/);
  assert.equal(huge.draws.length,0);
});
