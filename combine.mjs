import {parsePeriod} from './public/deadline.mjs';
import {scan} from './attachments.mjs';
// Reviewed public evidence for channels without a permitted automated reader.
export const verified=[
 {id:'review-belt-183091',title:'과학벨트지원센터 입주자 모집 공고',org:'연구개발특구진흥재단',url:'https://www.innopolis.or.kr/fileDownload?fileDownType=C&fileId=2&paramMenuId=MENU00318&titleId=183091#page=1',applyPeriod:'2026-11-18 ~ 2026-12-18 18:00',addresses:['유성구 과학샛길로 130'],docs:[{format:'PDF',name:'과학벨트지원센터 모집 요약본 · 직접 대조',matches:scan('모집기간 2026. 11.18.(수) ~ 12. 18.(금) 18:00 접수 마감'),status:'확인'}]},
 {id:'review-science-53443',title:'사이언스센터 입주기관(기업) 모집공고',org:'연구개발특구진흥재단',url:'https://www.innopolis.or.kr/board/view?linkId=53443&menuId=MENU00318',applyPeriod:'2026-12-30',docs:[],hints:['공고 제목에 12/30까지 명시 · 접수 시각은 기관 확인']}
].map(n=>({board:'원문 직접 대조',verifiedOn:'2026-12-18',postPeriod:'',hints:[],...n}));
function identity(url){
 if(!url)return '';
 const u=new URL(url);
 for(const k of ['tsk_pbnc_id','regNo','pbancSn','notAncmtMgtNo','articleNo','wr_id']){
  if(u.searchParams.has(k))return u.hostname.replace(/^www\./,'')+'/'+k+'/'+u.searchParams.get(k)+'/'+(u.searchParams.get('bo_table')||'');
 }
 return u.href;
}
export function combine(primary,others){
 const rows=[],refs=new Map(),hashes=new Map(),joins=[];
 for(const n of [...primary,...others,...structuredClone(verified)]){
  const keys=[identity(n.url),identity(n.original)].filter(Boolean);
  const docs=(n.docs||[]).filter(d=>d.hash&&d.matches.length);
  const old=(n.id==='portal-885'&&n.title.includes('서구 청년창업지원센터')&&rows.find(k=>k.id==='ks-179966'&&k.title.includes('서구 청년창업지원센터')))||keys.map(k=>refs.get(k)).find(Boolean)||docs.map(d=>hashes.get(d.hash)).find(Boolean);
  if(!old){
   rows.push(n);for(const k of keys)refs.set(k,n);
   for(const d of docs)hashes.set(d.hash,n);
   continue;
  }
  const kept=parsePeriod(old.applyPeriod),extra=parsePeriod(n.applyPeriod);
  const conflict=kept.end&&extra.end&&kept.end!==extra.end;
  (old.references??=[]).push({board:n.board,url:n.url,period:n.applyPeriod,conflict:!!conflict});
  joins.push({kept:old.id,removed:n.id,conflict:!!conflict});
  if(!conflict){
   if(!old.docs?.length&&n.docs?.length)old.docs=n.docs;
   if(!old.applyPeriod&&n.applyPeriod)old.applyPeriod=n.applyPeriod;
   if(!old.reviewReason&&n.reviewReason?.includes('대전 외'))old.locationWarning=n.reviewReason;
  }
  for(const k of keys)refs.set(k,old);
 }
 const byId=new Map(rows.map(n=>[n.id,n]));
 for(const [past,fresh] of [['biz-2025-0110','biz-2026-0119'],['portal-600','portal-843']]){
   if(byId.has(past)&&byId.has(fresh))byId.get(past).superseded=fresh;
 }
 for(const n of rows){
  if(n.id==='biz-2026-0117'&&n.docs?.[0]?.hash==='9beda47d46478638c6b8a754acd5395129c750f115f85b38ecb7d91166efe74b')n.room='장영실관 402-1호 · 다산관 303호 중복 안내';
  if(n.id==='biz-2026-0165'&&n.docs?.[0]?.hash==='64b0538b7e708d585be9b88b79ba8e815e69477f3ce9501e516739fbf2a7125e')n.room='장영실관 103호 · 201-2호 / 다산관 303호';
  if(n.id==='portal-810'&&n.docs?.[0]?.hash?.startsWith('53b0a58b1f2bb25a'))n.addresses=['서구 정림동로7번길 28-12'];
  if(n.id==='biz-2026-0176'&&n.docs?.[0]?.hash?.startsWith('25dc7e151cf4c9d129a8f330bc93829db14facaf6470e5bdceaa1b17b41acb76'))n.locationWarning='기업마당 기재 주소가 대전 외 지역이며 첨부 주소는 접수처입니다. 입주 위치를 기관에 확인하세요.';
  if(n.id==='biz-2026-0176'&&n.locationWarning)n.locationNote=n.locationWarning;
  if(n.id==='portal-852')n.locationNote='포털 간 시작일 표기가 달라 첨부 공고문의 11월 26일을 기준으로 했습니다.';
 }
 tidy(rows,joins);
 return {rows,joins};
}
export function tidy(rows,joins){
 // 날짜를 못 읽은 공고가 같은 이름의 공고(기간이 있는 것)와 겹치면 옛 판으로 보고 뺀다
 const core=t=>t.replace(/20\d\d년?|대전광역시|[「」『』\[\]()\s]/g,'');
 for(const n of rows)if(!n.applyPeriod&&!n.postPeriod&&!n.superseded){
  const newer=rows.filter(m=>m!==n&&(m.applyPeriod||m.postPeriod)&&core(m.title)===core(n.title)).sort((a,b)=>(b.applyPeriod||b.postPeriod).localeCompare(a.applyPeriod||a.postPeriod))[0];
  if(newer)n.superseded=newer.id;
 }
 // 벤처타운 6월·10월 공고는 같은 건물·같은 마감이라 한 장으로 묶고, 6월 공고는 근거 링크로 남긴다
 const june=rows.find(n=>n.id==='biz-2026-0117'),oct=rows.find(n=>n.id==='biz-2026-0165');
 if(june&&oct&&parsePeriod(june.applyPeriod).end===parsePeriod(oct.applyPeriod).end){
  (oct.references??=[]).push({board:'6월 공고',note:'같은 건물 6월 공고 · 장영실관 402-1호 · 다산관 303호',url:june.url,period:june.applyPeriod,conflict:false});
  if(oct.room)oct.room+=' · 6월 공고 402-1호';
  rows.splice(rows.indexOf(june),1);joins.push({kept:oct.id,removed:june.id,conflict:false});
 }
}
