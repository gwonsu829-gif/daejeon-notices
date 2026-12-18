// node --test test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePeriod, classify, arrange, changes } from './public/deadline.mjs';
test('원자료 변경은 새 공고 및 접수기간만 비교한다',()=>{
  const prior=[{id:'x',applyPeriod:'12월 18일'},{id:'y'},{id:'z'}];
  const next=[{id:'y'},{id:'x',applyPeriod:'12월 21일'},{id:'w'}];
  const diff=changes(prior,next);
  assert.deepEqual(diff.map(r=>r.kind),['접수기간 변경','신규']);
  assert.equal(diff[0].from,'12월 18일');
  assert.equal(changes(next,next).length,0);
});
import { parseBizList, parseRelList } from './parse.mjs';
import { isAllowed } from './robots.mjs';
import { isSpace, toNotice } from './kstartup.mjs';
import {scan,links} from './attachments.mjs';
test('신청기간만 추출하고 입주 종료일과 결과일을 배제한다',()=>{
 const r=scan('입주기간 2026.12.18 ~ 2027.12.31 신청기간 : 2026.12.07.(월) ~ 12.18.(금) 14:00까지 결과발표 12.30.');
 assert.equal(r.length,1);
 assert.equal(r[0].time,'14:00');
 assert.equal(r[0].end,'2026-12-18');
 assert.equal(scan('지원기간 2026-12-01 ~ 2027-01-01').length,0);
});
test('문서와 목록이 충돌할 때 날짜를 단정하지 않는다',()=>{
 const n=N({applyPeriod:'2026-12-07 ~ 2026-12-18',docs:[{matches:scan('모집기간 : 2026.12.07 ~ 12.18 14:30')}]});
 assert.equal(classify(n,at('2026-12-18T14:29')).endTime,'14:30');
 assert.equal(classify(n,at('2026-12-18T14:30')).bucket,'closed');
 assert.equal(classify({...n,applyPeriod:'2026-12-07 ~ 2026-12-19'},at('2026-12-17T10:00')).bucket,'unknown');
 assert.equal(classify({...n,applyPeriod:'2026-12-07 ~ 2026-12-18 13:00'},at('2026-12-17T10:00')).bucket,'unknown');
});
test('안녕센터 첨부 문구는 날짜 없는 상시 모집',()=>{
 const n=N({docs:[{matches:scan('신청 기간 입주자 모집 완료 시까지 상시 모집')}]});
 assert.equal(classify(n).bucket,'rolling');
 assert.equal(classify(n).deadline,undefined);
});
test('신청서와 외부 링크는 자동 다운로드하지 않는다',()=>{
 const a=(href,name)=>'<a href="'+href+'"><img alt="file"><span>'+name+'</span></a>';
 const path='/pmsdownload?id=151';
 assert.equal(links(a(path,'신청서.hwp')+a('https://example.com','공고.pdf')+a(path,'모집공고.hwp')).length,1);
});
test('같은 공고의 첨부 시각 변경을 감지한다',()=>{
 const n=t=>({id:'1',docs:[{matches:scan('접수기간 2026-12-11 ~ 12.18 '+t)}]});
 assert.equal(changes([n('14:30')],[n('15:00')])[0].kind,'첨부기간 변경');
});

test('공식 자료(K-Startup) 한 줄을 공고 모양으로 바꾼다 — 2026-12-17에 실제로 받은 줄(전화번호 칸만 가짜 값)', () => {
  const d = { biz_pbanc_nm: '2027년 대전광역시 서구 청년창업지원센터 입주기업 1차 모집 공고', pbanc_ntrp_nm: '대전서구청년창업지원센터', pbanc_sn: 179966,
    pbanc_rcpt_bgng_dt: '20261207', pbanc_rcpt_end_dt: '20261218', rcrt_prgs_yn: 'Y', supt_biz_clsfc: '시설ㆍ공간ㆍ보육', supt_regin: '대전', prch_cnpl_no: '0420000000',
    detl_pg_url: 'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=179966' };
  assert.equal(isSpace(d), true);
  assert.equal(isSpace({ ...d, supt_regin: '전국' }), false);
  assert.equal(isSpace({ ...d, supt_biz_clsfc: '멘토링ㆍ컨설팅ㆍ교육', biz_pbanc_nm: 'AI 활용 창업교육' }), false);
  const n = toNotice(d);
  assert.equal(n.id, 'ks-179966');
  assert.equal(n.applyPeriod, '2026-12-07 ~ 2026-12-18');
  assert.equal(JSON.stringify(n).includes('0420000000'), false); // 전화번호는 옮기지 않는다
  const c = classify(n, new Date('2026-12-17T12:00:00+09:00'));
  assert.deepEqual([c.bucket, c.deadline, c.dday, c.basis], ['open', '2026-12-18', 1, '접수기간']);
  assert.equal(toNotice({ ...d, pbanc_rcpt_end_dt: null }).applyPeriod, '2026-12-07 ~'); // 끝이 없으면 마감 모름
});

const at = s => new Date(s + '+09:00'); // 한국 시간으로 "지금"을 정한다
const N = (o = {}) => ({ title: '창업보육실 입주기업 모집공고', org: '대전일자리경제진흥원', applyPeriod: '', postPeriod: '', ...o });

test('기간 글에서 끝 날짜와 시각을 뽑는다', () => {
  assert.deepEqual(parsePeriod('2026-10-29 09시 ~ 2026-12-31 18시'), { start: '2026-10-29', end: '2026-12-31', endHour: 18 });
  assert.deepEqual(parsePeriod('2026.1.9 ~ 2026.12.31'), { start: '2026-01-09', end: '2026-12-31', endHour: null });
  assert.equal(parsePeriod('2013년 5월 16일(목)까지').end, '2013-05-16');
  assert.equal(parsePeriod('상시').end, null);
});

test('"날짜 ~" 처럼 끝이 비어 있으면 마감일로 쓰지 않는다 (실제로 틀렸던 경우)', () => {
  assert.deepEqual(parsePeriod('2011-04-05 ~'), { start: '2011-04-05', end: null, endHour: null });
  assert.equal(classify(N({ postPeriod: '2011-04-05 ~' }), at('2011-04-10T10:00')).bucket, 'unknown');
});

test('마감 당일: 18시 마감이면 17시엔 접수 중, 18시엔 마감', () => {
  const n = N({ applyPeriod: '2026-12-01 09시 ~ 2026-12-17 18시' });
  assert.equal(classify(n, at('2026-12-17T17:59')).bucket, 'open');
  assert.equal(classify(n, at('2026-12-17T17:59')).dday, 0);
  assert.equal(classify(n, at('2026-12-17T18:00')).bucket, 'closed');
});

test('00시는 실제 종료 시각을 알 수 없어 당일 확인 대상으로 둔다', () => {
  const n = N({ applyPeriod: '2026-10-29 09시 ~ 2026-12-31 00시' });
  const c = classify(n, at('2026-12-31T15:00'));
  assert.equal(c.bucket, 'unknown');
  assert.equal(c.hour, null);
  assert.ok(c.flags.some(f => f.includes('마감 시각')));
  assert.equal(classify(n, at('2027-01-01T00:10')).bucket, 'closed');
});

test('한국 시간 자정 무렵에도 남은 날 계산이 하루 밀리지 않는다', () => {
  const n = N({ applyPeriod: '2026-12-01 09시 ~ 2026-12-31 18시' });
  assert.equal(classify(n, at('2026-12-17T00:30')).dday, 14);
  assert.equal(classify(n, at('2026-12-17T23:30')).dday, 14);
});

test('상시 표현을 분리하고 기간의 길이만으로 상시 판정하지 않는다', () => {
  const now = at('2026-12-17T10:00');
  assert.equal(classify(N({ title: '혁신타운 입주기업 모집 공고(잔여호실 문의)', applyPeriod: '2025-05-19 00시 ~ 2026-12-31 23시' }), now).bucket, 'rolling');
  assert.equal(classify(N({ applyPeriod: '2026-06-19 00시 ~ 2027-12-31 00시' }), now).bucket, 'open'); // 560일
  assert.equal(classify(N({ applyPeriod: '2026-12-01 09시 ~ 2026-12-31 18시', hints: ['신청기간 : 2026년 12월 1일부터 ∼ 모집 시까지'] }), now).bucket, 'rolling');
  assert.equal(classify(N({ applyPeriod: '2026-12-01 09시 ~ 2026-12-31 18시' }), now).bucket, 'open');
});

test('공고기간만 있으면 마감일을 추측하지 않는다', () => {
  const c = classify(N({ postPeriod: '2026-12-01 ~ 2026-12-24' }), at('2026-12-17T10:00'));
  assert.equal(c.bucket, 'unknown');
  assert.equal(c.deadline, undefined);
  assert.ok(c.flags.some(f => f.includes('공고기간 끝 날짜')));
});

test('다른 지역·기숙사·설명회 글은 뺀다', () => {
  const now = at('2026-12-17T10:00');
  assert.equal(classify(N({ org: '부산테크노파크', title: '부산 첨단신발융합허브센터 입주기업 모집공고' }), now).bucket, 'excluded');
  assert.equal(classify(N({ org: '(재)경상북도경제진흥원', title: '의성군 창업허브센터 입주자 모집 공고' }), now).bucket, 'excluded');
  assert.equal(classify(N({ org: '대전청년하우스', title: '대전광역시 청년근로자 기숙사 입주자 모집 공고' }), now).bucket, 'excluded');
  assert.equal(classify(N({ title: '대덕특구 입주기업을 위한 R&D 조세지원제도 설명회' }), now).bucket, 'excluded');
  assert.notEqual(classify(N({ org: '(재)여성기업종합지원센터', title: '대전·충남센터 입주업체 모집' }), now).bucket, 'excluded');
});

test('마감 가까운 순으로 서고, 다시 올라온 같은 공고는 하나로 묶인다', () => {
  const a = arrange([
    N({ id: 'c', title: '다 입주기업 모집', applyPeriod: '2026-12-01 09시 ~ 2026-12-30 18시' }),
    N({ id: 'a', title: '가 입주모집공고 실시', applyPeriod: '2026-10-29 09시 ~ 2026-12-20 00시' }),
    N({ id: 'a2', title: '가 입주모집공고', applyPeriod: '2026-06-16 00시 ~ 2026-12-20 00시' }),
    N({ id: 'b', title: '나 입주기업 모집', applyPeriod: '2026-12-01 09시 ~ 2026-12-20 12시' }),
  ], at('2026-12-17T10:00'));
  assert.deepEqual(a.open.map(n => n.id), ['b', 'a', 'c']); // 같은 날이면 시각이 이른 쪽이 먼저
  assert.equal(a.merged, 1);
  assert.equal(a.open[1].alsoPosted, 1);
});

test('실제 게시판 조각에서 10건씩, 빈 칸 없이 읽는다 (<li> 로 잘라 날짜가 비던 버그 재발 방지)', () => {
  const biz = parseBizList(readFileSync('fixtures/biz-list.html', 'utf8'));
  const rel = parseRelList(readFileSync('fixtures/rel-list.html', 'utf8'));
  assert.equal(biz.length, 10);
  assert.equal(rel.length, 10);
  for (const n of biz) assert.ok(n.title && n.id !== 'biz-' && parsePeriod(n.applyPeriod).end, JSON.stringify(n));
  for (const n of rel) assert.ok(n.title && n.id !== 'rel-' && parsePeriod(n.postPeriod).end, JSON.stringify(n));
  assert.equal(biz[0].applyPeriod, '2026-10-29 09시 ~ 2026-12-31 00시');
  assert.equal(rel[0].org, '대전테크노파크');
});

test('실제로 받은 robots.txt: 진흥원·기업마당은 허용, 테크노파크·정보문화산업진흥원·창조경제혁신센터는 금지', () => {
  const r = name => readFileSync(`docs/robots/${name}.txt`, 'utf8');
  assert.equal(isAllowed(r('www.djbea.or.kr'), '/mps/bizTskPbnc'), true);
  assert.equal(isAllowed(r('www.djbea.or.kr'), '/board'), true);
  assert.equal(isAllowed(r('www.bizinfo.go.kr'), '/web/lay1/bbs/list.do'), true);
  assert.equal(isAllowed(r('www.djtp.or.kr'), '/board'), false);
  assert.equal(isAllowed(r('www.dicia.or.kr'), '/'), false);
  assert.equal(isAllowed(r('ccei.creativekorea.or.kr'), '/daejeon/custom/notice_list.do'), false);
  // 대전시청: 맨 위(/)는 금지지만 /drh 아래는 허용, 그 안의 /drh/part/board 는 다시 금지 (가장 긴 규칙이 이김)
  assert.equal(isAllowed(r('www.daejeon.go.kr'), '/kor/index.do'), false);
  assert.equal(isAllowed(r('www.daejeon.go.kr'), '/drh/index.do'), true);
  assert.equal(isAllowed(r('www.daejeon.go.kr'), '/drh/part/board/list.do'), false);
  assert.equal(isAllowed(r('www.dips.or.kr'), '/board'), false);
});

test('수집한 자료 대조: 사업공고는 내 계산이 사이트의 진행 상태·남은 날 표시와 모두 같다', () => {
  const data = JSON.parse(readFileSync('public/notices.json', 'utf8'));
  const when = new Date(data.fetchedAt);
  const biz = data.notices.filter(n => n.board === '사업공고');
  assert.ok(biz.length >= 50);
  for (const n of biz) {
    const c = classify(n, when);
    if (c.bucket === 'excluded') continue;
    assert.equal(c.bucket === 'closed', n.siteStatus === '마감', `${n.title}: 나=${c.bucket} 사이트=${n.siteStatus}`);
    if (n.siteDday) assert.equal('D-' + (c.listedDays ?? c.dday), n.siteDday.replace('D-DAY', 'D-0'), n.title);
  }
});
test('본문에서 호실별 기간 추출, 마지막 분과 종료 정각 구분',()=>{
 const sample=JSON.parse(readFileSync('docs/대조자료.json','utf8'))[0];
 for(const [time,count] of [['08-19T17:59',2],['08-19T18:00',1],['09-11T17:59',1],['09-11T18:00',0]]){
   const a=arrange([sample],at('2026-'+time));
   assert.equal(a.open.length,count);
   assert.equal(a.closed.length,2-count);
 }
});
test('다른 기관의 동일 제목을 묶지 않고 분 단위 순서 유지',()=>{
 const arr=['14:40','14:15','14:15'].map((time,i)=>N({org:'대전'+i,applyPeriod:'2026-12-01 ~ 2026-12-18 '+time}));
 const a=arrange(arr,at('2026-12-18T14:10'));
 assert.deepEqual(a.open.map(n=>n.endTime),['14:15','14:15','14:40']);
});
test('신청 전, 잘못된 날짜, 충돌하는 본문 마감',()=>{
 const now=at('2026-12-18T08:59');
 assert.equal(classify(N({applyPeriod:'2026-12-18 09:00 ~ 2026-12-18 14:00'}),now).bucket,'upcoming');
 assert.equal(classify(N({applyPeriod:'2027-02-29'}),now).bucket,'unknown');
 assert.equal(arrange([N({applyPeriod:'2026-12-18 ~ 2026-12-21',hints:['신청기간 : 2026.12.18 ~ 12.20 14:00까지']})],now).unknown.length,1);
});
test('서구 14시 대조값은 기간 변경 시 무효',()=>{
 const n=N({id:'ks-179966',title:'2027년 대전광역시 서구 청년창업지원센터 입주기업 1차 모집 공고',applyPeriod:'2026-12-07 ~ 2026-12-18'});
 const now=at('2026-12-18T14:00');
 assert.equal(classify(n,now).bucket,'closed');
 assert.equal(classify({...n,applyPeriod:'2026-12-07 ~ 2026-12-20'},now).manual,false);
});

test('날짜 없는 옛 공고는 같은 이름의 가장 최근 공고로 넘기고, 벤처타운 6월·10월 공고는 한 장으로 묶는다', async () => {
  const { tidy } = await import('./combine.mjs');
  const rows = [
    { id: 'a', title: '「서구 창업허브센터」 입주기업 모집 공고' },
    { id: 'b', title: '2026년 대전광역시 서구 창업허브센터 입주기업 모집 공고', postPeriod: '2026-11-13 ~' },
    { id: 'c', title: '「서구 창업허브센터」 입주기업 모집 공고', postPeriod: '2025-03-04 ~ 2025-03-21' },
    { id: 'biz-2026-0117', title: '벤처타운', applyPeriod: '2026-06-16 ~ 2026-12-31', url: 'https://x/6' },
    { id: 'biz-2026-0165', title: '벤처타운', applyPeriod: '2026-10-29 ~ 2026-12-31', url: 'https://x/10', room: '103호' },
  ];
  const joins = [];
  tidy(rows, joins);
  assert.equal(rows.find(n => n.id === 'a').superseded, 'b');
  assert.equal(rows.find(n => n.id === 'c').superseded, undefined);
  assert.ok(!rows.some(n => n.id === 'biz-2026-0117'));
  assert.equal(rows.find(n => n.id === 'biz-2026-0165').references[0].url, 'https://x/6');
});

test('원문 미리보기는 제목 뒤 본문만 남기고 메일·전화·담당자를 가린다', async () => {
  const { preview } = await import('./parse.mjs');
  const p = preview('메뉴 홈 공지 창업센터 입주 모집 공고 담당자 홍길동 042-123-4567 abc@ex.kr □ 모집기간 2026. 12. 1 ~ 12. 31 □ 모집대상 대전 소재 창업 7년 이내 기업 1. 신청 방법 이메일 접수 다음글 다른 공고', '창업센터 입주 모집 공고');
  assert.ok(!p.includes('메뉴') && !p.includes('다른 공고'));
  assert.ok(!/홍길동|4567|abc@/.test(p));
  assert.ok(p.includes('[전화 가림]') && p.includes('[메일 가림]') && p.includes('\n□ 모집기간 2026. 12. 1 ~') && p.includes('\n1. 신청'));
});

test('모든 로봇 묶음이 없으면 검색엔진에게 막은 경로도 읽지 않는다', () => {
  const txt = 'User-agent: Yeti\nUser-agent: Googlebot\nAllow : /kor/\nDisallow: /bbs/\nDisallow: /prog/\n';
  assert.equal(isAllowed(txt, '/prog/saeolGosi/GOSI/kor/sub04_02_01/list.do'), false);
  assert.equal(isAllowed(txt, '/kor/index.do'), true);
  assert.equal(isAllowed('User-agent: *\nAllow: /\nUser-agent: Yeti\nDisallow: /prog/\n', '/prog/x'), true);
});
