'use strict';
// Synthetic inputs shared by the offline browser suite and APP_SPEC §32 manual checks.
const fs = require('node:fs');
const path = require('node:path');

function serialize(objects) {
  let data = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((value, index) => {
    offsets.push(Buffer.byteLength(data));
    data += (index + 1) + ' 0 obj\n' + value + '\nendobj\n';
  });
  const xref = Buffer.byteLength(data);
  data += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' +
    offsets.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') +
    'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(data);
}

function stream(data, attributes = '') {
  return `<< ${attributes} /Length ${Buffer.byteLength(data)} >>\nstream\n${data}endstream`;
}

function syntheticPdf({pages = 1, width = 200, height = 240, rotation = 0, scan = false} = {}) {
  const content = scan
    ? 'q 160 0 0 160 20 40 cm BI /W 8 /H 8 /CS /G /BPC 1 /F /AHx ID FF81BDB5A5BD81FF> EI Q\n'
    : '0.09 0.38 0.31 rg 30 30 140 60 re f\n';
  const kids = Array.from({length: pages}, (_, i) => `${i + 4} 0 R`);
  return serialize([
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages} >>`,
    stream(content),
    ...kids.map(() => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Rotate ${rotation} /Resources << >> /Contents 3 0 R >>`)
  ]);
}

function appearance(data) {
  return stream(data, '/Type /XObject /Subtype /Form /FormType 1 /BBox [0 0 20 20] /Resources << >>');
}

function syntheticAcroFormPdf(review = false) {
  const extraChoice = review ? ' 13 0 R' : '';
  const content = '0.09 0.38 0.31 rg 20 25 120 35 re f\n';
  const blank = 'q 1 w 0 0 0 RG 1 1 18 18 re S Q\n';
  const checked = 'q 1 w 0 0 0 RG 1 1 18 18 re S 2 10 m 8 4 l 17 16 l S Q\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /AcroForm 5 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 11 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 240] /Resources << /Font << /Helv 10 0 R >> >> /Contents 4 0 R /Annots [6 0 R 7 0 R] >>',
    stream(content),
    '<< /Fields [6 0 R 7 0 R 12 0 R' + extraChoice + '] /DA (/Helv 12 Tf 0 g) /DR << /Font << /Helv 10 0 R >> >> /NeedAppearances true >>',
    '<< /Type /Annot /Subtype /Widget /FT /Tx /T (customer) /Rect [20 170 180 196] /V (' + (review ? 'A'.repeat(180) : 'Original') + ') /DA (/Helv 12 Tf 0 g) /P 3 0 R /F 4 >>',
    '<< /Type /Annot /Subtype /Widget /FT /Btn /T (agreed) /Rect [20 120 40 140] /V /Off /AS /Off /P 3 0 R /F 4 /AP << /N << /Off 8 0 R /Yes 9 0 R >> >> >>',
    appearance(blank), appearance(checked),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 240] /Resources << /Font << /Helv 10 0 R >> >> /Contents 4 0 R /Annots [12 0 R' + extraChoice + '] >>',
    '<< /Type /Annot /Subtype /Widget /FT /Tx /T (otherPage) /Rect [20 170 180 196] ' + (review ? '/Ff 2 /TU (Street <QA>) /V ()' : '/V (Second)') + ' /DA (/Helv 12 Tf 0 g) /P 11 0 R /F 4 >>'
  ];
  if (review) objects.push('<< /Type /Annot /Subtype /Widget /FT /Ch /Ff 131074 /T (confirm) /Opt [(Yes)] /Rect [20 115 100 140] /P 11 0 R /F 4 >>');
  return serialize(objects);
}

function formPdf(objects, {form = '/Fields [5 0 R]', annotations = '5 0 R'} = {}) {
  return serialize([
    `<< /Type /Catalog /Pages 2 0 R /AcroForm << ${form} /DA (/Helv 12 Tf 0 g) /DR << /Font << /Helv 4 0 R >> >> >> >>`,
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 240] /Resources << >> /Annots [${annotations}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ...objects
  ]);
}

function widget(properties, rect = '20 145 180 195') {
  return `<< /Type /Annot /Subtype /Widget /P 3 0 R /F 4 /Rect [${rect}] ${properties} >>`;
}

function radioPdf() {
  const option = (key, rect) => widget(`/Parent 5 0 R /AS /Off /AP << /N << /Off 8 0 R /${key} 9 0 R >> >>`, rect);
  return formPdf([
    '<< /FT /Btn /Ff 32768 /T (Option) /Kids [6 0 R 7 0 R] >>',
    option('One', '20 150 40 170'), option('Two', '80 150 100 170'),
    appearance('1 1 18 18 re S\n'), appearance('1 1 18 18 re S 5 5 10 10 re f\n')
  ], {annotations:'6 0 R 7 0 R'});
}

function xfaPdf(hybrid = false) {
  const xfa = stream('<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/"><template xmlns="http://www.xfa.org/schema/xfa-template/3.3/"><subform name="test"/></template></xdp:xdp>\n');
  const objects = [xfa];
  if (hybrid) objects.push(widget('/FT /Tx /T (Standard) /V (Editable)'));
  const annotations = hybrid ? '6 0 R' : '';
  return formPdf(objects, {form:`/Fields [${annotations}] /XFA 5 0 R`, annotations});
}

function pdfFixtures() {
  return {
    '01-basic.pdf': syntheticPdf(),
    '02-multipage.pdf': syntheticPdf({pages:8, width:595, height:842}),
    '03-landscape.pdf': syntheticPdf({width:240, height:200}),
    '04-rotated-90.pdf': syntheticPdf({rotation:90}),
    '05-rotated-180.pdf': syntheticPdf({rotation:180}),
    '06-rotated-270.pdf': syntheticPdf({rotation:270}),
    '07-scan.pdf': syntheticPdf({scan:true}),
    '08-acroform-text.pdf': formPdf([widget('/FT /Tx /T (Name) /V (Sample)')]),
    '09-acroform-checkbox.pdf': syntheticAcroFormPdf(),
    '10-acroform-radio.pdf': radioPdf(),
    '11-acroform-dropdown.pdf': formPdf([widget('/FT /Ch /Ff 131072 /T (Choice) /Opt [(A) (B)] /V (A)')]),
    '12-acroform-multiline.pdf': formPdf([widget('/FT /Tx /Ff 4096 /T (Notes) /V (First\\rSecond)')]),
    // UTF-16BE field label 氏名 and value 山田.
    '13-japanese-form.pdf': formPdf([widget('/FT /Tx /T <FEFF6C0F540D> /V <FEFF5C717530>')]),
    // Blank page created with pypdf PdfWriter.encrypt('fixture', algorithm='AES-256').
    '14-password.pdf': fs.readFileSync(path.join(__dirname, 'fixtures', '14-password.pdf')),
    // Only a signature dictionary for testing warnings. No valid certificate or signature.
    '15-digital-signature.pdf': formPdf([
      widget('/FT /Sig /T (Signature) /V 6 0 R'),
      '<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached /ByteRange [0 1 2 1] /Contents (test) >>'
    ], {form:'/Fields [5 0 R] /SigFlags 3'}),
    '16-xfa.pdf': xfaPdf(),
    '17-large-pages.pdf': syntheticPdf({pages:201}),
    '18-corrupt.pdf': Buffer.from('%PDF-1.7\ntruncated\n'),
    '19-readonly-narrow.pdf': formPdf([
      widget('/FT /Tx /Ff 1 /T (Code) /V (ABCDEFGHIJKLMNOPQRSTUVWXYZ)', '20 160 100 184'),
      widget('/FT /Tx /T (Note) /V (ABCDEFGHIJKL)', '20 100 100 124')
    ], {form:'/Fields [5 0 R 6 0 R]', annotations:'5 0 R 6 0 R'})
  };
}

module.exports = { syntheticPdf, syntheticAcroFormPdf, pdfFixtures, xfaPdf };

if (require.main === module) {
  const directory = path.join(__dirname, '..', '.cache', 'test-pdfs');
  fs.mkdirSync(directory, {recursive:true});
  for (const [name, bytes] of Object.entries(pdfFixtures())) fs.writeFileSync(path.join(directory, name), bytes);
  console.log('Wrote test PDFs to', directory);
}
