import { preview } from './parse.mjs';
// 공식 창구: 공공데이터포털의 "창업진흥원_K-Startup 조회서비스"(지원사업 공고 정보).
// 게시판 화면을 읽는 게 아니라 기관이 열어 둔 자료를 받는다. 열쇠는 환경변수 DATA_GO_KR_KEY.
const API = 'https://apis.data.go.kr/B552735/kisedKstartupService02/getAnnouncementInformation02';
const MAX_PAGES = 5; // 안전장치: 대전·접수 중 공고는 보통 100건 안쪽

const ymd = s => /^\d{8}$/.test(s || '') ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : '';

// 입주할 공간을 모집하는 공고일 가능성이 있는 것만 남긴다(최종 판단은 deadline.mjs 의 classify)
export const isSpace = d => /대전/.test(d.supt_regin || '') && (d.supt_biz_clsfc === '시설ㆍ공간ㆍ보육' || /입주|입점|입실|공실|보육실|창업공간|잔여호실|임대공장/.test(d.biz_pbanc_nm || ''));

// API 한 줄 → 이 프로젝트의 공고 모양. 담당자 전화번호(prch_cnpl_no)는 옮기지 않는다.
export function toNotice(d) {
  const [a, b] = [ymd(d.pbanc_rcpt_bgng_dt), ymd(d.pbanc_rcpt_end_dt)];
  return {
    id: `ks-${d.pbanc_sn}`,
    board: 'K-Startup',
    org: d.pbanc_ntrp_nm || '',
    title: (d.biz_pbanc_nm || '').trim(),
    category: d.supt_biz_clsfc || '',
    siteStatus: d.rcrt_prgs_yn === 'Y' ? '진행중' : '마감',
    postPeriod: '',
    applyPeriod: b ? `${a} ~ ${b}` : a ? `${a} ~` : '',
    url: (d.detl_pg_url || '').replace(/^(?!https?:)/, 'https://'),
    preview: preview(d.pbanc_ctnt || ''),
    hints: [d.pbanc_ctnt, d.eval_method].filter(Boolean).map(s => s.replace(/\s+/g, ' ').trim().slice(0, 200)),
  };
}

export async function fetchKstartup(key) {
  if (key.includes('%')) key = decodeURIComponent(key); // 인코딩된 열쇠를 붙여 넣은 경우
  const rows = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const qs = new URLSearchParams({ serviceKey: key, returnType: 'json', page, perPage: 100, 'cond[supt_regin::LIKE]': '대전', 'cond[rcrt_prgs_yn::EQ]': 'Y' });
    let res;
    for (let tryNo = 1; ; tryNo++) { // 연결이 잠깐 안 될 때가 있어(2026-12-18 GitHub에서 연결 시간 초과) 10초 쉬고 최대 3번까지
      try { res = await fetch(`${API}?${qs}`, { signal: AbortSignal.timeout(20000) }); if (res.status < 500) break; }
      catch (e) { if (tryNo >= 3) throw new Error('K-Startup API 연결 실패: ' + (e.cause?.code || e.name)); }
      if (tryNo >= 3) break;
      await new Promise(r => setTimeout(r, 10000));
    }
    if (!res.ok) throw new Error(`K-Startup API ${res.status}`); // 주소(열쇠 포함)는 오류 글에 넣지 않는다
    const j = await res.json();
    if (!Array.isArray(j.data)) throw new Error('K-Startup API: 응답 모양이 바뀜');
    rows.push(...j.data);
    if (rows.length >= j.matchCount || j.data.length === 0) break;
  }
  const notices = rows.filter(isSpace).map(toNotice);
  const broken = notices.filter(n => !n.title || !n.url);
  if (broken.length) throw new Error(`K-Startup API: ${broken.length}건이 빈 칸`);
  return { notices, received: rows.length };
}
