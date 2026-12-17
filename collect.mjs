// 대전일자리경제진흥원 게시판 두 곳에서 '입주' 공고를 모아 public/notices.json 으로 저장한다.
//   node collect.mjs
// 지키는 것: ① 시작할 때 robots.txt 를 다시 받아 허용 여부 확인(금지면 중단)
//            ② 요청 사이 2초 쉬기 ③ 로그인 필요한 화면은 건드리지 않음 ④ 담당자 이름은 저장하지 않음
import { writeFileSync } from 'node:fs';
import { isAllowed } from './robots.mjs';
import { parseBizList, parseRelList, detailHints } from './parse.mjs';
import { parsePeriod } from './public/deadline.mjs';
import { fetchKstartup } from './kstartup.mjs';

const ORIGIN = 'https://www.djbea.or.kr';
const UA = 'daejeon-notices-student-project/0.1 (+internship assignment; 1 request per 2s)';
const GAP_MS = 2000;
const KEYWORD = '입주';
const MAX_PAGES = 15;   // 안전장치: 게시판 하나에서 이보다 많이 넘기지 않는다
const MAX_DETAILS = 25; // 안전장치: 상세 화면은 이보다 많이 열지 않는다

let requests = 0;
let last = 0;
async function get(pathAndQuery) {
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  last = Date.now();
  requests++;
  const res = await fetch(ORIGIN + pathAndQuery, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${res.status} ${pathAndQuery}`);
  return res.text();
}

async function collectBoard(name, pathOf, parse) {
  const all = [];
  for (let p = 1; p <= MAX_PAGES; p++) {
    const items = parse(await get(pathOf(p)));
    console.log(`  ${name} ${p}쪽: ${items.length}건`);
    if (items.length === 0) break;
    if (all.some(a => a.id === items[0].id)) break; // 같은 쪽이 되풀이되면(마지막 쪽을 넘김) 멈춘다
    all.push(...items);
    if (items.length < 10) break;
  }
  // 빈 칸이 있으면 게시판 모양이 바뀐 것 — 잘못된 자료로 상세 화면을 잔뜩 열기 전에 멈춘다
  const broken = all.filter(n => !n.title || !n.postPeriod || n.id.endsWith('-'));
  if (all.length === 0 || broken.length) throw new Error(`${name}: ${all.length}건 중 ${broken.length}건이 빈 칸 — 게시판 모양이 바뀌었을 수 있음`);
  return all;
}

const robots = await get('/robots.txt');
for (const p of ['/mps/bizTskPbnc', '/board']) {
  if (!isAllowed(robots, p)) { console.error(`robots.txt 가 ${p} 수집을 금지합니다. 중단.`); process.exit(1); }
}
console.log('robots.txt 확인: 허용');

const q = encodeURIComponent(KEYWORD);
const notices = [
  ...await collectBoard('사업공고', p => `/mps/bizTskPbnc?menuKey=TOfnnvp207&pageNum=${p}&schText=${q}`, parseBizList),
  ...await collectBoard('유관기관공고', p => `/board?menuKey=DHin1tfb0J&bbsId=BOARD00001&schType=1&schText=${q}&pageNum=${p}`, parseRelList),
];

// 아직 끝나지 않았을 수 있는 공고만 상세 화면을 한 번씩 더 본다
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const live = notices.filter(n => { const end = parsePeriod(n.applyPeriod || n.postPeriod).end; return !end || end >= today; });
if (live.length > MAX_DETAILS) throw new Error(`상세 화면 대상이 ${live.length}건 — 예상(${MAX_DETAILS}건 이하)보다 많아 멈춤`);
for (const n of live) {
  try { Object.assign(n, detailHints(await get(n.url.replace(ORIGIN, '')))); }
  catch (e) { n.detailError = String(e.message); }
}

// 공식 창구(K-Startup 공개 자료). 열쇠가 없으면 건너뛰고, 있는데 실패하면 전체를 멈춘다(반쪽 자료를 올리지 않기 위해).
let kstartup = null;
const key = (process.env.DATA_GO_KR_KEY || '').trim();
if (key) {
  const r = await fetchKstartup(key);
  kstartup = { received: r.received, kept: r.notices.length };
  notices.unshift(...r.notices); // 같은 공고가 양쪽에 있으면 접수기간이 있는 공식 자료를 남긴다
  console.log(`  K-Startup 공식 자료: 대전·접수 중 ${r.received}건 중 공간 관련 ${r.notices.length}건`);
} else console.log('  K-Startup 공식 자료: 열쇠(DATA_GO_KR_KEY)가 없어 건너뜀');

writeFileSync('public/notices.json', JSON.stringify({
  fetchedAt: new Date().toISOString(),
  source: { site: ORIGIN, keyword: KEYWORD, boards: ['사업공고', '유관기관공고'], requests, gapMs: GAP_MS, kstartup },
  notices,
}, null, 1));
console.log(`끝: ${notices.length}건 저장(상세 ${live.length}건), 진흥원 요청 ${requests}번`);
