import {createHash} from 'node:crypto';import fs from 'node:fs';
import {isAllowed} from './robots.mjs';
import {buffer} from './attachments.mjs';
const rules=new Map(),next=new Map();
const sleep=t=>new Promise(r=>setTimeout(r,t));
export async function read(url,binary=false){
 const file='tmp/audit-'+createHash('sha256').update(url).digest('hex');
 if(process.env.AUDIT_CACHE==='1'&&fs.existsSync(file)&&Date.now()-fs.statSync(file).mtimeMs<1800000)return fs.readFileSync(file,binary?null:'utf8');
 const data=await network(url,binary);
 if(process.env.AUDIT_CACHE==='1')fs.writeFileSync(file,data);
 return data;
}
async function network(url,binary=false){
 let u=new URL(url);
 const host=u.origin;
 for(let i=0;i<5;i++){
 if(host!==u.origin||u.protocol!=='https:')throw Error('외부 이동');
 async function get(path){
  await sleep(Math.max(0,(next.get(host)||0)-Date.now()));
  next.set(host,Date.now()+2010);
  return fetch(host+path,{redirect:'manual',signal:AbortSignal.timeout(16000),headers:{'user-agent':'daejeon-notices-student-project/0.1 (+public notices; 1 request per 2s)'}});
 }
 if(!rules.has(host)){
  const r=await get('/robots.txt');
  if(!r.ok&&![404,410].includes(r.status))throw Error('정책 조회 '+r.status);
  rules.set(host,r.ok?await r.text():'');
 }
 const path=u.pathname+u.search;
 if(!isAllowed(rules.get(host),path))throw Error('수집 제한');
 const r=await get(path);
 if(r.status>=300&&r.status<400&&r.headers.has('location')){u=new URL(r.headers.get('location'),u);continue}
 if(!r.ok)throw Error('HTTP '+r.status);
 const bytes=await buffer(r);
 if(binary)return bytes;
 return new TextDecoder(/euc-kr/i.test(r.headers.get('content-type')+' '+bytes.subarray(0,500))?'euc-kr':'utf8').decode(bytes);
 }
 throw Error('반복 이동')
}
