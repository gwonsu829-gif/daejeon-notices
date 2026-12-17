// 로컬 전용 수집 서버. public 밖의 파일은 노출하지 않는다.
import {createServer} from 'node:http';
import {readFileSync,renameSync,existsSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {arrange} from './public/deadline.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const port=Number(process.env.BOARD_PORT||8864),host='127.0.0.1:'+port;
const types={html:'text/html; charset=utf-8',svg:'image/svg+xml',css:'text/css',mjs:'text/javascript',woff2:'font/woff2',json:'application/json',webp:'image/webp',txt:'text/plain'};
let job,last=0,stage='대기 중';
const run=promisify(execFile);
async function update(){
  if(Date.now()-last<600000)return {cached:true};
  const path='public/notices.json',prev=JSON.parse(readFileSync(path,'utf8'));
  if(prev.source.kstartup&&!process.env.DATA_GO_KR_KEY)throw Error('KEY');
  last=Date.now();
  try{
    stage='수집 정책 확인';
    const task=run(process.execPath,['collect.mjs'],{timeout:480000,windowsHide:true,env:{...process.env,NOTICE_STAGE:'1'}});
    task.child.stdout.setEncoding('utf8');
    task.child.stdout.on('data',chunk=>{
      for(const line of chunk.trim().split(/\r?\n/)){
        if(/^(상세 확인|첨부 분석|기관|사업공고|유관기관공고|K-Startup 확인|기업마당|마감 대조)/.test(line.trim()))stage=line.trim().slice(0,65);
      }
    });
    await task;
    const next=JSON.parse(readFileSync('.incoming.json','utf8'));
    if(next.notices.length<prev.notices.length*.65||next.notices.some(n=>n.detailError))throw Error('PARTIAL');
    arrange(next.notices);
    renameSync('.incoming.json',path);
    return {cached:false};
  }catch(e){last=Date.now()-540000;throw e}
}
createServer(async(req,res)=>{
  const send=(status,msg,type=types.json)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(Buffer.isBuffer(msg)?msg:JSON.stringify(msg))};
  if(req.headers.host!==host)return send(403,{});
  const route=req.url.split('?')[0];
  if(route==='/progress'&&req.method==='GET')return send(200,{running:Boolean(job),stage:job?stage:'대기 중'});
  if(route==='/refresh'&&req.method==='POST'){
    if(req.headers.origin!=='http://'+host||req.headers['x-board']!=='refresh')return send(403,{});
    try{
      job??=update().finally(()=>{job=null});
      return send(200,await job);
    }catch(e){
      console.log('수집 실패',e.code||e.message.split('\n')[0].slice(0,50),e.stderr?.split('\n').filter(x=>/Error:|cause:/.test(x)).map(l=>l.split('http')[0].slice(0,100)));
      return send(503,{error:e.message==='KEY'?'K-Startup 키 설정이 필요해요.':'기관 응답을 확인하지 못해 이전 목록을 유지합니다. 잠시 뒤 다시 시도하세요.'});
    }
  }
  if(req.method!=='GET')return send(405,{});
  const file=route==='/'?'index.html':route.slice(1);
  const type=types[file.split('.').at(-1)];
  if(!/^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file)||!type||!existsSync('public/'+file))return send(404,{});
  let body=readFileSync('public/'+file);
  if(file==='index.html')body=Buffer.from(body.toString().replace('<html lang="ko"','<html data-local="yes" lang="ko"'));
  send(200,body,type);
}).listen(port,'127.0.0.1',()=>console.log('http://'+host));
