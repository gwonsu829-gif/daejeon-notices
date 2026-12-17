// 마감일 해석 — 이 프로젝트의 핵심. 수집기(node)와 화면(브라우저)이 같은 파일을 쓴다.

const pad = n => String(n).padStart(2, '0');

// 한국 시간 기준 오늘 날짜 'YYYY-MM-DD'
export const kstDate = now => new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);

// "2026-10-29 09시 ~ 2026-12-31 18시" / "2026.1.9 ~ 2026.12.31" 같은 기간 글에서 시작·끝을 뽑는다.
// 날짜가 하나뿐이면 끝 날짜로 본다. 못 읽으면 전부 null.
export function parsePeriod(s) {
  const out = { start: null, end: null, endHour: null };
  if (!s) return out;
  const re = /(\d{4})\s*[-.년/]\s*(\d{1,2})\s*[-.월/]\s*(\d{1,2})\s*[일.]?(?:\s*\(.\))?(?:\s*(\d{1,2})\s*(?:시|:\d{2}))?/g;
  const found = [];
  for (const m of s.matchAll(re)) {
    const [mo, d] = [+m[2], +m[3]];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    found.push({ date: `${m[1]}-${pad(mo)}-${pad(d)}`, hour: m[4] === undefined ? null : +m[4] });
  }
  if (found.length === 0) return out;
  const endOne = found[found.length - 1];
  out.end = endOne.date;
  out.endHour = endOne.hour;
  if (found.length > 1) out.start = found[0].date;
  // "2011-04-05 ~" 처럼 날짜 하나 뒤에 물결표만 있으면 그건 시작일이다. 끝은 모른다.
  else if (/[~∼]\s*$/.test(s.trim())) { out.start = out.end; out.end = null; out.endHour = null; }
  return out;
}

const ROLLING = /상시|수시|잔여|소진\s*시|선착순|(?:마감|모집|변경)\s*시\s*까지|충원\s*시/;
// 다른 시·도 기관 공고(유관기관공고에 섞여 있음)
const OTHER_REGION = /부산|서울|인천|대구|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|광주광역|충청[남북]도|전라[남북]도|경상[남북]도/;
// 일하는 공간이 아니라 사는 곳만 모집하는 공고
const HOUSING_ONLY = /기숙사/;
// 입주할 곳을 "모집"하는 공고인지(이미 입주한 기업 대상 지원·교육 공고를 거르기 위함)
const RECRUIT = /모집|입주\s*공고|입주자\s*선정|분양|임대/;
const LONG_WINDOW_DAYS = 180;

const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400e3);

// 공고 하나를 다섯 칸 중 하나로 나눈다.
//   open    : 접수 중 — 마감 가까운 순으로 보여 줄 대상
//   rolling : 날짜가 적혀 있어도 그 날짜를 믿기 어려운 공고(상시·잔여호실·6개월 넘는 접수 기간)
//   unknown : 마감일을 못 찾음
//   closed  : 마감 지남
//   excluded: 대전 창업공간 입주 모집이 아님(이유를 reason 에 적음)
export function classify(n, now = new Date()) {
  const today = kstDate(now);
  const nowHourKst = new Date(now.getTime() + 9 * 3600e3).getUTCHours();
  const flags = [];

  const who = (n.org || '') + ' ' + n.title;
  if (OTHER_REGION.test(who) && !/대전/.test(who)) return { bucket: 'excluded', reason: '다른 지역 공고', flags };
  if (HOUSING_ONLY.test(n.title)) return { bucket: 'excluded', reason: '창업공간이 아님(주거)', flags };
  if (!RECRUIT.test(n.title)) return { bucket: 'excluded', reason: '입주 모집 공고가 아님', flags };

  const fromApply = !!n.applyPeriod;
  const p = parsePeriod(n.applyPeriod || n.postPeriod);
  const basis = fromApply ? '접수기간' : '공고기간';
  if (!fromApply) flags.push('게시판에 접수기간이 따로 없어 공고기간 끝 날짜를 썼습니다. 실제 접수 마감은 원문에서 확인하세요.');

  if (!p.end) return { bucket: 'unknown', basis, flags: [...flags, '마감 날짜를 읽지 못했습니다.'] };

  // 시각: 0시는 "시각을 안 적음"으로 보고 그날 끝까지로 계산한다(사이트도 그날을 D-0 으로 셈).
  let hour = p.endHour;
  if (hour === 0 || hour === null) {
    hour = null;
    flags.push('마감 시각이 적혀 있지 않습니다. 마지막 날은 미리 확인하세요.');
  }

  const dday = days(today, p.end);
  const passed = dday < 0 || (dday === 0 && hour !== null && nowHourKst >= hour);
  const base = { deadline: p.end, hour, dday, basis, start: p.start, flags };
  if (passed) return { ...base, bucket: 'closed' };

  const hay = [n.title, n.applyPeriod, n.postPeriod, ...(n.hints || [])].join(' ');
  const kw = hay.match(ROLLING);
  if (kw) return { ...base, bucket: 'rolling', flags: [...flags, `'${kw[0]}' 표현이 있어 적힌 날짜 전에 끝날 수 있습니다.`] };
  if (p.start && days(p.start, p.end) >= LONG_WINDOW_DAYS) {
    return { ...base, bucket: 'rolling', flags: [...flags, `접수 기간이 ${days(p.start, p.end)}일로 길어 사실상 상시 모집으로 보입니다.`] };
  }
  return { ...base, bucket: 'open' };
}

// 같은 공고를 다시 올린 글 묶기: 제목(공백·끝의 '실시' 제외)과 마감일이 같으면 가장 최근 글만 남긴다.
const key = (n, c) => n.title.replace(/\s/g, '').replace(/실시$/, '') + '|' + (c.deadline || '');

// 화면에 그릴 순서대로 정리한다.
export function arrange(notices, now = new Date()) {
  const out = { open: [], rolling: [], unknown: [], closed: [], excluded: [], merged: 0 };
  const seen = new Map();
  for (const n of notices) {
    const item = { ...n, ...classify(n, now) };
    if (item.bucket !== 'excluded') {
      const k = key(n, item);
      if (seen.has(k)) { // 목록은 최근 글이 먼저 오므로 먼저 본 것을 남긴다
        seen.get(k).alsoPosted = (seen.get(k).alsoPosted || 0) + 1;
        out.merged++;
        continue;
      }
      seen.set(k, item);
    }
    out[item.bucket].push(item);
  }
  const at = x => x.deadline + ' ' + pad(x.hour ?? 24);
  out.open.sort((a, b) => at(a).localeCompare(at(b)));
  out.rolling.sort((a, b) => at(a).localeCompare(at(b)));
  out.closed.sort((a, b) => at(b).localeCompare(at(a)));
  return out;
}
