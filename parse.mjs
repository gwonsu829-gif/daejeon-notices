// 게시판 HTML → 공고 목록. 네트워크를 쓰지 않아서 저장해 둔 페이지로 시험할 수 있다.
// (collect.mjs 가 부르고, test.mjs 가 fixtures/ 의 실제 페이지 조각으로 시험한다)
// ponytail: HTML을 정규식으로 자른다. 게시판 모양이 바뀌면 빈 칸이 생기므로 collect.mjs 가 빈 칸을 보면 멈춘다.
//           기관을 더 붙이게 되면 HTML 파서(cheerio 등)로 바꿀 것.
const ORIGIN = 'https://www.djbea.or.kr';

export const text = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&middot;/g, '·').replace(/&[lr]dquo;/g, '"')
  .replace(/&prime;/g, "'").replace(/&rarr;/g, '→').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const pick = (s, re) => { const m = s.match(re); return m ? text(m[1]) : ''; };
const info = (s, label) => pick(s, new RegExp(`<strong>${label}</strong>\\s*<span>([\\s\\S]*?)</span>`));
// 공고 하나는 <div class="b-cont"> 로 시작한다. (<li> 로 자르면 안쪽 정보 줄의 <li> 에서 또 잘린다)
const blocks = html => html.split('<div class="b-cont">').slice(1);

export function parseBizList(html) { // 사업공고: 접수기간이 따로 있다
  return blocks(html).map(s => {
    const id = pick(s, /data-id="([^"]+)"/);
    return {
      id: 'biz-' + id,
      board: '사업공고',
      org: '대전일자리경제진흥원',
      title: pick(s, /lnk_pbnc_view[\s\S]*?<strong>([\s\S]*?)<\/strong>/),
      category: pick(s, /<strong class="label[^"]*">([\s\S]*?)<\/strong>/),
      siteStatus: pick(s, /<span class="label (?!dday)[^"]*">([\s\S]*?)<\/span>/),
      siteDday: pick(s, /dday_box">([\s\S]*?)<\/span>/),
      postPeriod: info(s, '공고기간'),
      applyPeriod: info(s, '접수기간'),
      url: `${ORIGIN}/mps/bizTskPbnc/view?tsk_pbnc_id=${encodeURIComponent(id)}&menuKey=TOfnnvp207`,
    };
  });
}

export function parseRelList(html) { // 유관기관공고: 공고일(게시 기간)만 있다
  return blocks(html).map(s => {
    const regNo = pick(s, /regNo=([A-Za-z0-9]+)/);
    return {
      id: 'rel-' + regNo,
      board: '유관기관공고',
      org: info(s, '주관기관'),
      title: pick(s, /class="tit">\s*<strong>([\s\S]*?)<\/strong>/),
      category: pick(s, /<strong class="category">([\s\S]*?)<\/strong>/),
      postPeriod: info(s, '공고일'),
      applyPeriod: '',
      url: `${ORIGIN}/board/view?menuKey=DHin1tfb0J&bbsId=BOARD00001&regNo=${regNo}`,
    };
  });
}

// 상세 화면에서 마감과 관련된 구절만 골라 둔다(본문 전체를 복사해 두지 않는다)
const HINT = /(?:접수|신청|모집)\s*(?:기간|기한|마감)|까지|상시|수시|소진|선착순|잔여/g;
// 원문 미리보기: 제목 뒤 본문을 1500자까지 남긴다. 메일·전화·담당자는 가린다(원문 사이트가 끼워 보이기를 막아서 글로 보여 준다).
export function preview(body, title = '') {
  let s = (body || '').replace(/\s+/g, ' ').replace(/^contents_body"?>?\s*/, '');
  if (s.includes('-->')) s = s.slice(s.lastIndexOf('-->') + 3); // 진흥원: 머리 정보(담당자 등) 영역을 건너뜀
  const t = title.replace(/\s+/g, ' ').trim(), key = t.slice(0, 14);
  const at = key ? s.lastIndexOf(key) : -1;
  if (at >= 0) s = s.slice(s.startsWith(t, at) ? at + t.length : at + key.length);
  const body0 = s.slice(0, 260).indexOf(' 내용 ');
  if (body0 >= 0) s = s.slice(body0 + 4); // 구청 게시판: '내용' 칸부터
  s = s.split(/이전글|다음글|목록으로|저작권|COPYRIGHT|Copyright|만족도 ?조사|Company info| 파일 (?=[^\n]{0,80}\.(?:hwpx?|pdf))|\S+\.(?:hwpx?|pdf)\s*\(?미리보기/)[0];
  s = s.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[메일 가림]')
    .replace(/\(?0\d{1,2}\)?[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[전화 가림]')
    .replace(/(담당자|작성자|연락처|문의처?|담당)\s*[:：]?\s*[^\s[]{1,10}(?:\s[^\s[]{1,10})?/g, '$1 [가림]')
    .replace(/\[가림\]\s*[가-힣]{2,4}(?=\s|$)/g, '[가림]')
    .replace(/\s*(□|■|○|●|◦|※|▶|ㅇ\s)/g, '\n$1')
    .replace(/(?<!\d\.)\s(\d{1,2}\.\s)(?!\d)/g, '\n$1')
    .replace(/\s([가나다라마바사]\.\s)/g, '\n$1').trim();
  if (s.length < 60 || /검색대상|맨끝|만족하시나요/.test(s)) return '';
  return s.length > 1500 ? s.slice(0, 1500) + ' …' : s;
}

export function detailHints(html) {
  const i = html.indexOf('contents_body');
  const j = html.indexOf('<footer', i);
  const part = html.slice(i, j > 0 ? j : undefined);
  const files = [...part.matchAll(/>\s*([^<>]+\.(?:hwpx?|pdf|docx?|xlsx?|zip))\s*(?:\(|<)/gi)].map(m => m[1].trim());
  const body = text(part);
  const hints = [];
  let lastEnd = -1;
  for (const m of body.matchAll(HINT)) {
    if (m.index < lastEnd) continue; // 앞 구절과 겹치면 건너뜀
    lastEnd = Math.min(body.length, m.index + 50);
    const h = body.slice(Math.max(0, m.index - 40), lastEnd).trim();
    if (!/담당자|작성자|연락처/.test(h)) hints.push(h); // 머리표(담당자 이름이 든 줄)는 저장하지 않는다
  }
  return { hints: hints.slice(0, 8), files: [...new Set(files)].slice(0, 6), preview: preview(body) };
}
