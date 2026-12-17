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
  return { hints: hints.slice(0, 8), files: [...new Set(files)].slice(0, 6) };
}
