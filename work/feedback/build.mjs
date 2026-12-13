import {mkdir,readFile,writeFile} from 'node:fs/promises';

const source=name=>readFile(new URL(name,import.meta.url),'utf8');
const [template,css,...scripts]=await Promise.all(['studio.html','studio.css','policy.js','analysis.js','studio.js'].map(source));
if(!template.includes('/* STUDIO_CSS */')||!template.includes('/* STUDIO_JS */'))throw Error('Missing studio template slots');
if(scripts.some(code=>/<\/script/i.test(code)))throw Error('Unsafe embedded script');
const html=template.replace('/* STUDIO_CSS */',()=>css).replace('/* STUDIO_JS */',()=>scripts.join('\n;\n'));
await mkdir(new URL('./dist/',import.meta.url),{recursive:true});
await writeFile(new URL('./dist/index.html',import.meta.url),html);
const standalone=process.argv[2];
if(standalone)await writeFile(standalone,html.replace('<html lang="ko">','<html lang="ko" data-demo-only>'));
console.log(`Studio: ${Buffer.byteLength(html)} bytes`);
