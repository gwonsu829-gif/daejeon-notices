import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {parsePeriod,evidence} from './public/deadline.mjs';
import {isAllowed} from './robots.mjs';
const bundled=join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe');
const python=process.env.BOARD_PYTHON || (existsSync(bundled)?bundled:'python');
export function links(html){
 const out=[];
 for(const m of html.matchAll(/href="(\/(?:pmsdownload|fileDownload)\?[^"]+)"[^>]*>\s*<img[^>]+>\s*<span>([^<]+?\.(?:hwpx?|pdf))<\/span>/gi)){
   if(/신청서|배치|양식|서식/.test(m[2])||!/공고|모집|안내/.test(m[2]))continue;
   out.push({path:m[1].replaceAll('&amp;','&'),name:m[2].replaceAll('+',' ')});
 }
 return out;
}
export function extract(bytes){
 return new Promise((resolve,reject)=>{
  const proc=spawn(python,['-X','utf8','document.py'],{windowsHide:true,timeout:18000,env:{...process.env,DATA_GO_KR_KEY:''}});
  let text='';
  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data',chunk=>{text+=chunk;if(text.length>2000000)proc.kill()});
  proc.stderr.resume();
  proc.on('error',reject);
  proc.stdin.on('error',reject);
  proc.on('close',code=>{try{if(code)throw Error();resolve(JSON.parse(text))}catch{reject(Error('문서 읽기 실패'))}});
  proc.stdin.end(bytes);
 });
}
export function scan(text){
 const s=text.replace(/[‘’'](\d{2})(?=\s*[.년/-])/g,'20$1').replace(/\s+/g,' ').replace(/[\u200b\ufeff]/g,'');
 const found=[];
 for(const m of s.matchAll(/입주신청서 접수.{0,80}?(20\d\d\.\s*\d{1,2}\.\s*\d{1,2})\s*~\s*상시\s*(\(\d{2}:\d{2}~\d{2}:\d{2}\))?/g)){
   const start=parsePeriod(m[1]).end;
   if(start)found.push({rolling:true,start,quote:m[0]});
 }
 for(const m of s.matchAll(/(?:신\s*청|접\s*수|모\s*집)\s*(?:기\s*간|기\s*한|마\s*감)\s*[):：]?\s*/g)){
   const tail=s.slice(m.index+m[0].length,m.index+m[0].length+115);
   const ongoing=tail.match(/^(20\d\d[.년/-]\s*\d{1,2}[.월/-]\s*\d{1,2}[.일]?(?:\s*\([월화수목금토일]\))?)\s*[~∼～]\s*(?:공실\s*소진\s*시까지|잔여석\s*입주\s*완료\s*시까지|상시\s*(?:접수|모집))/);
   if(ongoing){const start=parsePeriod(ongoing[1]).end;if(start)found.push({rolling:true,start,quote:m[0]+ongoing[0]});continue}
   const rolling=tail.match(/^(?:입주자\s*모집\s*완료\s*시까지\s*)?상시\s*(?:접수|모집)/);
   if(rolling){found.push({rolling:true,quote:m[0]+rolling[0]});continue}
   const range=tail.match(/^((?:20\d\d)[.년/-]\s*\d{1,2}[.월/-]\s*\d{1,2}[.일]?(?:\s*\([월화수목금토일]\))?(?:\s*\d{1,2}(?::\d{2}|시(?:\s*\d{1,2}분)?))?)\s*(?:~|∼|부터|～)\s*((?:20\d\d[.년/-]\s*)?\d{1,2}[.월/-]\s*\d{1,2}[.일]?(?:\s*\([월화수목금토일]\))?)(?:\s*(\d{1,2})(?::(\d{2})|시(?:\s*(\d{1,2})분)?))?/);
   if(!range)continue;
   const end=range[2].match(/^20\d\d[.년/-]/)?range[2]:range[1].slice(0,4)+'.'+range[2];
   const time=range[3]?range[3].padStart(2,'0')+':'+(range[4]||range[5]||'00').padStart(2,'0'):null;
   const p=parsePeriod(range[1]+' ~ '+end+(time?' '+time:''));
   if(p.start&&p.end&&p.start<=p.end)found.push({start:p.start,end:p.end,time,quote:m[0]+range[0]});
 }
 return found.filter((a,i)=>found.findIndex(b=>b.end===a.end&&b.start===a.start&&b.time===a.time)===i);
}
export async function analyze(bytes,name){
 const [format,text]=await extract(bytes);
 const matches=scan(text);
 const addresses=locationEvidence(text);
 return {name,format,addresses,hash:createHash('sha256').update(bytes).digest('hex'),matches:matches.slice(0,4),status:matches.length?'확인':'기간 미확인'};
}
export async function buffer(res){
 const limit=12*1024*1024, chunks=[];
 let size=0;
 if(!res.ok||Number(res.headers.get('content-length'))>limit)throw Error('파일 확인 필요');
 for await(const c of res.body){
   size+=c.length;if(size>limit)throw Error('문서 크기 초과');
   chunks.push(c);
 }
 return Buffer.concat(chunks);
}
export async function seoDoc(){
 const u=new URL(evidence);
 const get=async path=>fetch(u.origin+path,{redirect:'error',signal:AbortSignal.timeout(18000),headers:{'user-agent':'daejeon-notices-student-project/0.1'}});
 const rules=await get('/robots.txt');
 if(!rules.ok)throw Error();
 const robots=await rules.text();
 async function allowed(path){
   if(!isAllowed(robots,path))throw Error();
   await new Promise(r=>setTimeout(r,2100));return get(path);
 }
 const html=await (await allowed(u.pathname+u.search)).text();
 if(!html.includes('서구 청년창업지원센터'))throw Error();
 const row=html.match(/class="file_name">([^<]*모집[^<]*\.hwpx)<\/div>(?:(?!class="file_name")[\s\S])*?href="(\/cmm\/fms\/fileDown\.do\?[^"]+)"/i);
 if(!row) throw Error();
 return analyze(await buffer(await allowed(row[2].replaceAll('&amp;','&'))),row[1].replaceAll('+',' '));
}
export function locationEvidence(text){
 const out=[];
 for(const m of text.replace(/\s+/g,' ').matchAll(/(?:소\s*재\s*지|위\s*치|시설주소|건물주소|입주장소|입주공간|공장주소)\s*[)）:：]?\s*([^☎]{0,160})/g)){
  const seg=m[1].split(/문의|제출|접수처|신청방법|담당자|이메일|우편접수/)[0];
  for(const a of seg.matchAll(/대전(?:광역시|시)?\s*(유성구|동구|중구|서구|대덕구)\s*([가-힣0-9·.]+(?:로|길)(?:\s*\d+번길)?)\s*(\d{1,4}(?:-\d{1,4})?)(?![\d번])/g)){
    out.push(a[1]+' '+a[2].replace(/\s/g,'')+' '+a[3]);
  }
 }
 return [...new Set(out)].slice(0,6);
}
