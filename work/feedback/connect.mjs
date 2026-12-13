import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const original='<meta name="feedback-endpoint" content="/api/feedback">';
export function connect(html,origin){
  const url=new URL(origin);
  if(url.protocol!=='https:'||url.origin!==origin)throw Error('Supply only the verified HTTPS platform origin, without a trailing slash.');
  if(html.indexOf(original)===-1||html.indexOf(original)!==html.lastIndexOf(original))throw Error('Expected one unconfigured feedback endpoint.');
  return html.replace(original,()=>original.replace('/api/feedback',origin+'/api/feedback'));
}

if(import.meta.main){
  const [origin,directory]=process.argv.slice(2);
  if(!origin||!directory)throw Error('Usage: node work/feedback/connect.mjs <platform-origin> <new-static-directory>');
  const source=await readFile(new URL('../hellsite/dist/index.html',import.meta.url),'utf8');
  const page=connect(source,origin);
  await mkdir(directory);
  await writeFile(join(directory,'index.html'),page,{flag:'wx'});
  console.log(`index.html: ${Buffer.byteLength(page)} bytes, SHA-256 ${createHash('sha256').update(page).digest('hex')}`);
}
