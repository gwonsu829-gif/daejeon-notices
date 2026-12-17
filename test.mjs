// node --test test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePeriod, classify, arrange } from './public/deadline.mjs';
import { parseBizList, parseRelList } from './parse.mjs';
import { isAllowed } from './robots.mjs';
import { isSpace, toNotice } from './kstartup.mjs';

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

test('00시는 "시각 안 적음"으로 보고 그날 끝까지 접수 중으로 둔다', () => {
  const n = N({ applyPeriod: '2026-10-29 09시 ~ 2026-12-31 00시' });
  const c = classify(n, at('2026-12-31T15:00'));
  assert.equal(c.bucket, 'open');
  assert.equal(c.hour, null);
  assert.ok(c.flags.some(f => f.includes('마감 시각')));
  assert.equal(classify(n, at('2027-01-01T00:10')).bucket, 'closed');
});

test('한국 시간 자정 무렵에도 남은 날 계산이 하루 밀리지 않는다', () => {
  const n = N({ applyPeriod: '2026-12-01 09시 ~ 2026-12-31 18시' });
  assert.equal(classify(n, at('2026-12-17T00:30')).dday, 14);
  assert.equal(classify(n, at('2026-12-17T23:30')).dday, 14);
});

test('상시·잔여호실·선착순·6개월 넘는 접수는 마감순 줄에 세우지 않는다', () => {
  const now = at('2026-12-17T10:00');
  assert.equal(classify(N({ title: '혁신타운 입주기업 모집 공고(잔여호실 문의)', applyPeriod: '2025-05-19 00시 ~ 2026-12-31 23시' }), now).bucket, 'rolling');
  assert.equal(classify(N({ applyPeriod: '2026-06-19 00시 ~ 2027-12-31 00시' }), now).bucket, 'rolling'); // 560일
  assert.equal(classify(N({ applyPeriod: '2026-12-01 09시 ~ 2026-12-31 18시', hints: ['신청기간 : 2026년 12월 1일부터 ∼ 모집 시까지'] }), now).bucket, 'rolling');
  assert.equal(classify(N({ applyPeriod: '2026-12-01 09시 ~ 2026-12-31 18시' }), now).bucket, 'open');
});

test('접수기간이 없으면 공고기간을 쓰되 경고를 붙인다', () => {
  const c = classify(N({ postPeriod: '2026-12-01 ~ 2026-12-24' }), at('2026-12-17T10:00'));
  assert.equal(c.basis, '공고기간');
  assert.equal(c.deadline, '2026-12-24');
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
    if (n.siteDday) assert.equal('D-' + c.dday, n.siteDday.replace('D-DAY', 'D-0'), n.title);
  }
});
