import fs from 'node:fs/promises';
import path from 'node:path';
import pdfLib from 'pdf-lib';
const { PDFDocument } = pdfLib;
const dir = String.raw`C:\Users\Ziad\.gemini\antigravity\scratch\study-schedule-landing\dist\study-files\alg-analysis`;
const output = path.join(dir, 'alg-analysis-combined.pdf');
const files = (await fs.readdir(dir)).filter(n => n.toLowerCase().endsWith('.pdf') && n.toLowerCase() !== 'alg-analysis-combined.pdf');
function info(name) {
  const m = name.match(/(?:lec|iec|lecture)\s*(\d+)(?:[_ .-](\d+))?/i) || name.match(/(?:chapter)\s*3[_ .-](\d+)/i) || name.match(/(?:\b|\s)(\d+)[_ .-](\d+)(?=\s|\.)/);
  let key = m ? [Number(m[1]), Number(m[2] || 0)] : [999, 999];
  let category = /^lec\s*\d/i.test(name) ? 0 : /problem/i.test(name) ? 1 : /answer/i.test(name) ? 2 : 3;
  return {key, category};
}
files.sort((a,b) => { const x=info(a), y=info(b); return x.key[0]-y.key[0] || x.key[1]-y.key[1] || x.category-y.category || a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}); });
if (!files.length) throw new Error('No source PDFs found.');
const merged = await PDFDocument.create();
for (const name of files) {
  const doc = await PDFDocument.load(await fs.readFile(path.join(dir,name)));
  const pages = await merged.copyPages(doc, doc.getPageIndices());
  pages.forEach(p => merged.addPage(p));
}
await fs.writeFile(output, await merged.save());
console.log(JSON.stringify({output, files, pages: merged.getPageCount()}, null, 2));

