// 마감일 해석 — 이 프로젝트의 핵심. 수집기(node)와 화면(브라우저)이 같은 파일을 쓴다.

const pad = n => String(n).padStart(2, '0');

// 한국 시간 기준 오늘 날짜 'YYYY-MM-DD'
export const kstDate = now => new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10);


const parts = s => {
  const times = [];
  const pattern = /(\d{4})\s*[-.년/]\s*(\d{1,2})\s*[-.월/]\s*(\d{1,2})\s*[일.]?(?:\s*\([월화수목금토일]\))?(?:\s*(\d{1,2})\s*(?:시(?:\s*(\d{1,2})분)?|:(\d{2})))?/g;
  for(const m of (s||'').matchAll(pattern)){
    const date = m[1]+'-'+pad(m[2])+'-'+pad(m[3]);
    const hour = m[4]===undefined ? null : +m[4], minute = +(m[5]||m[6]||0);
    const d = new Date(date+'T00:00Z');
    if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date||hour>23||minute>59) return [];
    times.push({date,hour,minute});
  }
  return times;
};
export function parsePeriod(s) {
  const dates = parts(s);
  const startOnly = dates.length===1 && /[~∼]\s*$/.test(s);
  const end = startOnly ? null : dates.at(-1);
  return {start:dates.length>1 || startOnly ? dates[0].date : null, end:end?.date??null, endHour:end?.hour??null};
}
export const evidence = 'https://www.bizinfo.go.kr/biz/bizb/selectBIZB200Detail.do?mvnEntrprsRcritPblancId=MVNP_000000000000885';
// 수집된 원자료의 비교다. 목록에서 사라진 공고를 마감으로 단정하지 않는다.
export function changes(previous,next){
  const old=new Map(previous.map(n=>[n.id,n]));
  return next.flatMap(n=>{
    const prior=old.get(n.id);
    if(!prior) return [{kind:'신규',notice:n}];
    if((prior.applyPeriod||'')!==(n.applyPeriod||'')) return [{kind:'접수기간 변경',notice:n,from:prior.applyPeriod}];
    const docRange=item=>(item.docs||[]).flatMap(d=>d.matches||[]).map(h=>h.rolling?'상시 모집':h.start+' ~ '+h.end+' '+(h.time||'시각 미상')).sort().join(' / ');
    const from=docRange(prior),to=docRange(n);
    if(from&&to&&from!==to)return [{kind:'첨부기간 변경',notice:n,from,to}];
    return [];
  });
}
// 보존한 본문 조각. 접수기간과 공간 번호는 아래에서 파싱한다.
const saved=[
 'D-Station 9층 902호 3) 모집기간 : 2026. 6. 18.(목) ~ 8. 19.(수) 18:00까지',
 '3개실(311-1호, 311-2호, 313호) 3) 모집기간 : 2026. 7. 13.(월) ~ 9. 11.(금) 18:00까지'
];
export function units(n){
  const historical=n.id==='rel-s4MziFgaSK' && n.postPeriod==='2026-08-14 ~ 2026-09-12' && n.title==='대전테크노파크 입주공간 입주기업 모집' && !n.hints?.length;
  const hints=historical?saved:n.hints||[];
  const candidates=hints.filter(t=>/(?:신청|접수|모집)\s*기간\s*[:：]/.test(t));
  if(!candidates.length) return [n];
  const rows=[];
  for(const text of candidates){
    const [prefix,tail]=text.split(/(?:신청|접수|모집)\s*기간\s*[:：]/);
    const m=tail.match(/^\s*((\d{4})[.\/-]\s*\d{1,2}[.\/-]\s*\d{1,2}[^~∼]{0,18})[~∼]\s*((?:\d{4}[.\/-]\s*)?\d{1,2}[.\/-]\s*\d{1,2}\.?\s*(?:\([월화수목금토일]\))?\s*(?:\d{1,2}(?::\d{2}|시(?:\s*\d{1,2}분)?))?)\s*까지/);
    if(!m) continue;
    const range=m[1]+' ~ '+(/^\d{4}/.test(m[3])?'':m[2]+'. ')+m[3];
    if(parts(range).length!==2) continue;
    const room=prefix.match(/\d+(?:-\d+)?호/g)?.join(' · ');
    const existing=parts(n.applyPeriod).at(-1), end=parts(range)[1];
    if(existing && (end.date!==existing.date || (existing.hour && end.hour!=null && (end.hour!==existing.hour||end.minute!==existing.minute)))) return [{...n,conflict:true}];
    if(!n.applyPeriod) rows.push({...n,room,applyPeriod:range.trim(),extracted:true,historical});
  }
  if(!rows.length) return [n];
  if(rows.length!==candidates.length || (rows.length>1 && (rows.some(r=>!r.room)||new Set(rows.map(r=>r.room)).size!==rows.length))) return [{...n,conflict:true}];
  return rows;
}
const ROLLING = /상시|수시|잔여|소진\s*시|선착순|(?:마감|모집|변경)\s*시\s*까지|충원\s*시/;
// 다른 시·도 기관 공고(유관기관공고에 섞여 있음)
const OTHER_REGION = /부산|서울|인천|대구|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|광주광역|충청[남북]도|전라[남북]도|경상[남북]도/;
// 일하는 공간이 아니라 사는 곳만 모집하는 공고
const HOUSING_ONLY = /기숙사/;
// 입주할 곳을 "모집"하는 공고인지(이미 입주한 기업 대상 지원·교육 공고를 거르기 위함)
const RECRUIT = /모집|입주\s*공고|입주자\s*선정|분양|임대/;

const days = (a,b)=> Math.round((Date.parse(b)-Date.parse(a))/86400000);
const kstMinute = now => new Date(+now+32400000).toISOString().slice(11,16);
export function reconcile(n){
  const hits=(n.docs||[]).flatMap(d=>d.matches||[]);
  if(!hits.length) return n;
  const fixed=hits.filter(h=>h.end);
  const rolling=hits.some(h=>h.rolling);
  const dates=new Set(fixed.map(h=>h.start+'~'+h.end));
  const times=new Set(fixed.map(h=>h.time).filter(Boolean));
  const conflict={...n,documentConflict:true};
  if((rolling&&fixed.length)||dates.size>1||times.size>1)return conflict;
  if(rolling)return {...n,documentRolling:true};
  if(!fixed.length)return n;
  const [hit]=fixed, time=[...times][0];
  const p=parsePeriod(n.applyPeriod);
  const last=parts(n.applyPeriod).at(-1);
  const slot=last?.hour||last?.minute ? pad(last.hour)+':'+pad(last.minute):null;
  if((p.start&&p.start!==hit.start)||(p.end&&p.end!==hit.end)||(time&&slot&&time!==slot))return conflict;
  if(n.id==='ks-179966'&&p.end==='2026-12-18'&&time&&time!=='14:00')return conflict;
  const range=p.end ? n.applyPeriod : hit.start+' ~ '+hit.end;
  return {...n,documentFixed:true,readRange:time&&!slot?range.replace(/\s*00(?:시|:00)\s*$/,'')+' '+time:range};
}
// K-Startup 상세의 ‘신청방법 및 대상’ 대조일 2026-12-18. 목록 API에는 공고일이 내려온다.
export function applicationRecord(n){
 if(n.id==='ks-176566'&&n.org==='한국토지주택공사'&&n.title==='한남대학교 캠퍼스혁신파크 산학연혁신허브 입점기업 모집 공고(A동 교차지원 허용)'&&
    n.url?.includes('pbancSn=176566')&&['2026-06-26 ~ 2026-12-31','2026-07-13 ~ 2026-12-31'].includes(n.applyPeriod)){
   return {...n,listedPeriod:n.applyPeriod,applyPeriod:'2026-07-13 10:00 ~ 2026-12-31 16:00',scheduleNote:'K-Startup 상세 신청기간 · 2026.12.18 대조. 6월 26일은 공고일입니다.'};
 }
 return n;
}
function ongoingTerms(n){
 const hit=n.docs?.flatMap(d=>d.matches||[]).find(h=>h.rolling&&h.start);
 const quote=hit?.quote||'';
 let condition=/공실\s*소진/.test(quote)?'공실 소진 시까지':/잔여석\s*입주/.test(quote)?'잔여석 입주 완료 시까지':'상시 접수';
 const hours=quote.match(/\d{2}:\d{2}\s*~\s*\d{2}:\d{2}/)?.[0];
 if(hours)condition+=' · '+hours;
 if(n.id==='biz-2026-0119'&&n.applyPeriod?.startsWith('2026-06-19')&&n.hints?.some(h=>h.includes('공고 변경 시까지')))return '2026-06-19 ~ 공고 변경 시까지';
 return hit?.start?hit.start+' ~ '+condition:'';
}
export function classify(original, now = new Date()){
  const n=reconcile(applicationRecord(original));
  const today = kstDate(now), clock = kstMinute(now);
  const flags=[];
  const who = n.org+' '+n.title;
  if(OTHER_REGION.test(who.replaceAll('충남대',''))&&!/대전/.test(who)) return {bucket:'excluded',reason:'다른 지역',flags};
  if(n.superseded||/입주작가|입주예술가|작가 모집|예술인 모집/.test(n.title)||/셰어\s*하우스|쉐어\s*하우스|입주\s*가점|연구기관 모집|기관전용|취업준비생|논산지소|지원 프로그램|사업화 지원|입주기업 대상|입주기업을 위한|일반형\) 입점자|입주기업 지원사업/.test(n.title))return {bucket:'excluded',reason:'기업 입주공간 직접 모집 외 또는 후속 공고 존재',flags};
  if(HOUSING_ONLY.test(n.title)||!RECRUIT.test(n.title)||/웰컴\s*스테이|임대료\s*지원/.test(n.title))
    return {bucket:'excluded', reason:'업무 공간 입주 모집 외 사업',flags};
  if(n.siteStatus==='마감'&&parsePeriod(n.applyPeriod).end>=today)return {bucket:'closed',deadline:parsePeriod(n.applyPeriod).end,flags:['기관 마감 표시 우선'],basis:'기관 상태'};
  const check=reason=>({bucket:'unknown',flags:[reason],basis:'확인 필요'});
  if(n.board==='K-Startup'&&!/입주|입점|보육실|사무실/.test(n.title)) return check('공간 입주 모집 여부를 확인하세요.');
  if(n.conflict) return check('본문과 목록의 접수기간이 다르거나 공간별 구분이 필요해요.');
  if(n.documentConflict) return check('첨부파일과 다른 접수 근거가 일치하지 않아요. 정정 공고와 모집 차수를 확인하세요.');
  if(n.reviewReason)return check(n.reviewReason);
  if(n.siteStatus==='취소'||n.siteStatus==='모집중단')return {bucket:'excluded',reason:'모집 취소',flags};
  if(n.documentRolling){
    const begin=n.docs.flatMap(d=>d.matches).find(m=>m.rolling&&m.start)?.start;
    if(begin&&begin>today)return {bucket:'upcoming',start:begin,flags,basis:'첨부 공고문'};
    if(n.siteStatus==='마감')return check('기관에서 모집 종료로 표시했습니다.');
    const listed=parsePeriod(n.applyPeriod).end;
    if(listed&&listed<today)return check('상시 모집으로 안내됐지만 게시판의 접수기간은 지났어요.');
    return {bucket:'rolling',schedule:ongoingTerms(n),basis:'첨부 공고문',listedDays:listed?days(today,listed):null,flags:['첨부에 상시 모집으로 안내되어 있어요. 잔여 공간을 확인하세요.']};
  }
  const range=n.readRange||n.applyPeriod||'';
  const hay=[n.title,range,...(n.hints||[])].join(' ');
  const kw=hay.match(ROLLING);
  if(kw&&n.documentFixed&&!/상시모집|상시 모집|상시접수/.test(hay))return check('첨부의 모집기간과 원문의 상시·잔여 안내를 함께 확인하세요.');
  const p=parsePeriod(range), times=parts(range);
  if(!p.end) {
    if(kw && !range.match(/\d{4}/)) return {bucket:'rolling',flags:['상시 모집 여부를 원문에서 확인하세요.'],basis:'모집 문구'};
    return check(n.postPeriod ? '공고기간 끝 날짜는 접수 마감으로 사용하지 않아요.' : '접수 마감일이 확인되지 않았어요.');
  }
  if(times.length>2 || p.start>p.end || (p.start===p.end && times[0].hour*60+times[0].minute>times[1].hour*60+times[1].minute && times[1].hour!==null)) return check('접수기간을 다시 확인하세요.');
  const verified=n.id==='ks-179966' && range==='2026-12-07 ~ 2026-12-18' && n.title==='2027년 대전광역시 서구 청년창업지원센터 입주기업 1차 모집 공고';
  let hour=verified?14:p.endHour, minute=times.at(-1).minute;
  if(hour===0 && !minute) hour=null;
  const endTime=hour===null?null:pad(hour)+':'+pad(minute);
  const startTime=p.start && times[0].hour!=null ? pad(times[0].hour)+':'+pad(times[0].minute):null;
  const dday=days(today,p.end);
  const info={basis:'접수기간',deadline:p.end,dday,hour,minute,endTime,start:p.start,startTime,flags,
    manual:verified,documentFixed:n.documentFixed,proof:verified||n.id==='ks-179966'?evidence:n.url};
  const state=bucket=>({...info,bucket});
  if(dday<0 || (!dday && endTime && clock>=endTime)) return state('closed');
  if(p.start && (today<p.start || (today===p.start && startTime && clock<startTime))) return state('upcoming');
  if(kw) {
    flags.push('원문에 ‘'+kw[0]+'’ 표현이 있어요. 잔여 공간과 접수 여부를 확인하세요.');
    return state('rolling');
  }
  if(n.detailError) return check('상세 내용을 읽지 못했어요. 기관 원문을 확인하세요.');
  if(!endTime) {
    flags.push('마감 시각은 확인이 필요해요. 당일에는 기관에 먼저 문의하세요.');
    if(!dday) return state('unknown');
  }
  return state('open');
}
const order=x=>(x.deadline||'9999-12-31')+' '+(x.endTime||'24:00');
export function arrange(notices,now=new Date()){
  const out={open:[],rolling:[],unknown:[],upcoming:[],closed:[],excluded:[],merged:0};
  const seen=new Map();
  for(const n of notices.flatMap(units)){
    const item={...applicationRecord(n),...classify(n,now)};
    const key=[n.org,n.title.replace(/\s/g,'').replace(/실시$/,''),n.room,item.bucket==='rolling'?n.applyPeriod:'',item.deadline,item.endTime,item.bucket].join('|');
    if((item.deadline||item.bucket==='rolling'&&item.applyPeriod) && seen.has(key)){
      const original=seen.get(key);
      original.alsoPosted=(original.alsoPosted||0)+1;
      out.merged++;
      continue;
    }
    seen.set(key,item);
    out[item.bucket].push(item);
  }
  for(const k of ['open','rolling','unknown','closed']) out[k].sort((a,b)=>order(a).localeCompare(order(b))*(k==='closed'?-1:1));
  out.upcoming.sort((a,b)=>(a.start+(a.startTime||'')).localeCompare(b.start+(b.startTime||'')));
  return out;
}
export function timedNotices(a){
 return [...a.open,...a.rolling.filter(n=>n.deadline)].sort((a,b)=>order(a).localeCompare(order(b)));
}
