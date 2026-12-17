// 대전 기업 입주공고 수집 및 대조
//   node collect.mjs
// 지키는 것: ① 시작할 때 robots.txt 를 다시 받아 허용 여부 확인(금지면 중단)
//            ② 요청 사이 2초 쉬기 ③ 로그인 필요한 화면은 건드리지 않음 ④ 담당자 이름은 저장하지 않음
import { writeFileSync,readFileSync,existsSync } from 'node:fs';
import {portal,boards,keywords,candidate} from './channels.mjs';
import {read} from './sources-http.mjs';
import {links,analyze} from './attachments.mjs';
import {changes} from './public/deadline.mjs';
import {combine} from './combine.mjs';
import {matchBuildings} from './geocode.mjs';
import { parseBizList, parseRelList, detailHints } from './parse.mjs';
import { parsePeriod } from './public/deadline.mjs';
import { fetchKstartup } from './kstartup.mjs';

const ORIGIN = 'https://www.djbea.or.kr';
const GAP_MS = 2000;
const KEYWORD = keywords[0];
const MAX_PAGES = 15;   // 안전장치: 게시판 하나에서 이보다 많이 넘기지 않는다
const MAX_DETAILS = 65; // 안전장치: 상세 화면은 이보다 많이 열지 않는다

let requests = 0;

async function get(path,binary=false){
 requests++;

 return read(ORIGIN+path,binary)
}
async function collectBoard(name, pathOf, parse) {
  const all = [];
  for (let p = 1; p <= MAX_PAGES; p++) {
    const items = parse(await get(pathOf(p)));
    console.log(`  ${name} ${p}쪽: ${items.length}건`);
    if (items.length === 0) break;
    if (all.some(a => a.id === items[0].id)) break; // 같은 쪽이 되풀이되면(마지막 쪽을 넘김) 멈춘다
    all.push(...items);
    if (items.length < 10||name.includes('/')&&items.at(-1).postPeriod.slice(0,4)<String(new Date().getFullYear()))break;
  }
  // 빈 칸이 있으면 게시판 모양이 바뀐 것 — 잘못된 자료로 상세 화면을 잔뜩 열기 전에 멈춘다
  const broken = all.filter(n => !n.title || !n.postPeriod || n.id.endsWith('-'));
  if ((all.length === 0 && !name.includes("/")) || broken.length) throw new Error(`${name}: ${all.length}건 중 ${broken.length}건이 빈 칸 — 게시판 모양이 바뀌었을 수 있음`);
  return all;
}

const report=[];
const other=Promise.all([portal(report),boards(report)]);
const q = encodeURIComponent(KEYWORD);
const notices = [
  ...await collectBoard('사업공고', p => `/mps/bizTskPbnc?menuKey=TOfnnvp207&pageNum=${p}&schText=${q}`, parseBizList),
  ...await collectBoard('유관기관공고', p => `/board?menuKey=DHin1tfb0J&bbsId=BOARD00001&schType=1&schText=${q}&pageNum=${p}`, parseRelList),
];

const seen=new Set(notices.map(n=>n.id));
for(const word of keywords.slice(1)){
 const q=encodeURIComponent(word);
 for(const biz of [true,false]){
 const name=(biz?'사업공고':'유관기관공고')+'/'+word;
 const log={name,url:ORIGIN,checked:0,found:0,status:'정상'};report.push(log);
 try{
 const rows=await collectBoard(name,p=>biz?`/mps/bizTskPbnc?menuKey=TOfnnvp207&pageNum=${p}&schText=${q}`:`/board?menuKey=DHin1tfb0J&bbsId=BOARD00001&schType=1&schText=${q}&pageNum=${p}`,biz?parseBizList:parseRelList);
 log.checked=rows.length;
 for(const n of rows)if(!seen.has(n.id)&&candidate(n.title)){seen.add(n.id);notices.push(n);log.found++}
 }catch{log.status='검색 실패'}
 }
}
// 아직 끝나지 않았을 수 있는 공고만 상세 화면을 한 번씩 더 본다
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const live = notices.filter(n => { const end = parsePeriod(n.applyPeriod || n.postPeriod).end; return !end || end >= today; });
if (live.length > MAX_DETAILS) throw new Error(`상세 화면 대상이 ${live.length}건 — 예상(${MAX_DETAILS}건 이하)보다 많아 멈춤`);

for (const n of live) {
  console.log('상세 확인 '+(live.indexOf(n)+1)+'/'+live.length);
  try {
    const html=await get(n.url.replace(ORIGIN,''));
    Object.assign(n, detailHints(html));
    n.docs=[];
    for(const {name,path} of links(html)){
      
      console.log('첨부 분석 '+name.split('.').at(-1));
      try{n.docs.push(await analyze(await get(path,true),name))}
      catch{n.docs.push({name,status:'읽기 실패',matches:[]})}
    }
  }
  catch (e) { n.detailError = String(e.message); }
}

// 공식 창구(K-Startup 공개 자료). 열쇠가 없으면 건너뛰고, 연결이 안 되면 지난 수집본의 K-Startup 공고를 그대로 쓴다.
let kstartup = null;
const key = (process.env.DATA_GO_KR_KEY || '').trim();
if (key) {
  console.log('K-Startup 확인');
  let r;
  try { r = await fetchKstartup(key); kstartup = { received: r.received, kept: r.notices.length }; }
  catch (e) { // GitHub 서버에서 data.go.kr 연결이 자주 막힘(2026-12-18 두 번). 전체를 멈추지 말고 지난 수집본의 K-Startup 공고를 그대로 쓴다
    const old = existsSync('public/notices.json') ? JSON.parse(readFileSync('public/notices.json', 'utf8')).notices.filter(n => n.board === 'K-Startup') : [];
    if (!old.length) throw e;
    r = { received: 0, notices: old }; kstartup = { error: e.message, reused: old.length };
    console.log(`  ${e.message} → 지난 수집본 ${old.length}건 그대로 씀`);
  }
  notices.unshift(...r.notices); // 같은 공고가 양쪽에 있으면 접수기간이 있는 공식 자료를 남긴다
  console.log(`  K-Startup 공식 자료: 대전·접수 중 ${r.received}건 중 공간 관련 ${r.notices.length}건`);
} else console.log('  K-Startup 공식 자료: 열쇠(DATA_GO_KR_KEY)가 없어 건너뜀');

const extra=(await other).flat();
const {rows,joins}=combine(notices,extra);
matchBuildings(rows,new Date());
report.sort((a,b)=>a.name.localeCompare(b.name,'ko'));
const fetchedAt=new Date().toISOString();
const previous=existsSync('public/notices.json')?JSON.parse(readFileSync('public/notices.json','utf8')):null;
const diff=previous?changes(previous.notices,rows):[];
const history=diff.map(({kind,notice,from,to})=>({id:notice.id,title:notice.title,kind,from,to:to||notice.applyPeriod,at:fetchedAt})).concat(previous?.history||[]).slice(0,100);
console.log('마감 대조 완료');
writeFileSync(process.env.NOTICE_STAGE==='1'?'.incoming.json':'public/notices.json', JSON.stringify({
  fetchedAt, history,
  source: { site: ORIGIN, keyword: KEYWORD, boards: ['사업공고', '유관기관공고'], requests, gapMs: GAP_MS, kstartup, keywords, report, joins },
  notices:rows,
}, null, 1));
console.log(`끝: ${rows.length}건 저장(상세 ${live.length}건), 진흥원 요청 ${requests}번`);
