// Coordinates in metres relative to (127.4 E, 36.38 N), south positive.
// A changed attachment or revised recruitment date requires another review.
const venture='64b0538b7e708d585be9b88b79ba8e815e69477f3ce9501e516739fbf2a7125e';
export const places=[
 ['장영실관','대덕구 신일동로 105',1175,-6446,'biz-2026-0165',venture,'103호 · 201-2호'],
 ['다산관','대덕구 신일서로85번길 91',930,-6545,'biz-2026-0165',venture,'303호'],
 ['사회적경제혁신타운','동구 비래서로62번길 43',4528,3068,'biz-2026-0119','835d6d4d86f0793eb2adfe443129a1a8e7945604f9c9693a43b5b190609aecc1','잔여 호실 문의'],
 ['안녕센터','유성구 어은로57번길 17',-3976,1912,'rel-yXXMSRxWXN','a72c8079f81522e3aa80484810271ac875b24188f2cd45422ef5e9257ed1fa8a','셰어오피스 포함'],
 ['한남대 혁신파크','대덕구 한남로 70',1878,3039,'ks-176566',null,'산학연혁신허브 · 동별 원문 확인'],
 ['서구 청년창업지원센터','서구 도안북로 88',-5604,5671,'ks-179966','1249fb1c87144a60b97147d836cf8010484f20022b534177e0c7d66125e7010b','목원대학교 캠퍼스타운 2층']
].map(([name,address,x,y,id,hash,room],key)=>({name,address,x,y,id,hash,room,key}));
export function resolveSites(notices,stamp,now=Date.now()){
 const age=now-Date.parse(stamp);
 if(!(age>=0&&age<86400000))return [];
 const result=notices.flatMap(n=>places.filter(s=>{
  if(s.key===3||n.id!==s.id||!['open','rolling'].includes(n.bucket)||n.detailError||/종료|마감|취소|중단/.test(n.siteStatus||''))return false;
  if(s.hash&&!n.docs?.some(d=>d.hash===s.hash))return false;
  if(s.key===4)return n.bucket==='rolling'&&n.siteStatus==='진행중'&&n.deadline==='2026-12-31'&&n.endTime==='16:00'&&now<Date.parse('2026-12-31T16:00+09:00')&&n.title.includes('한남대학교 캠퍼스혁신파크');
  if(s.key===5)return n.bucket==='open'&&n.deadline==='2026-12-18'&&n.endTime==='14:00'&&now<Date.parse('2026-12-18T14:00+09:00');
  if(s.key<2)return n.bucket==='open'&&n.deadline==='2026-12-31'&&now<Date.parse('2026-12-31T00:00+09:00');
  return n.bucket==='rolling'&&n.docs.some(d=>d.matches?.some(m=>m.rolling));
 }).map(s=>({...s,n})));
 for(const n of notices){
  if(!['open','rolling'].includes(n.bucket)||n.reviewReason||n.detailError||n.locationWarning||/종료|마감|취소/.test(n.siteStatus||''))continue;
  if(n.deadline&&now>=Date.parse(n.deadline+'T'+(n.endTime||'00:00')+'+09:00'))continue;
  if(n.id==='biz-2026-0117'&&n.docs?.[0]?.hash==='9beda47d46478638c6b8a754acd5395129c750f115f85b38ecb7d91166efe74b'){
   for(const v of result.filter(v=>v.key<2))(v.related??=[]).push(n);
  }
  for(const s of n.geo||[]){
   if(!/^geo[a-f0-9]{12}$/.test(s.key)||!Number.isFinite(s.x)||!Number.isFinite(s.y))continue;
   const old=result.find(v=>v.key===s.key);
   if(old)(old.related??=[]).push(n);
   else result.push({...s,n,id:n.id});
  }
 }
 const districts={
 '대덕구 신일동로 105':'신일동','대덕구 신일서로85번길 91':'신일동','동구 비래서로62번길 43':'가양동',
 '대덕구 한남로 70':'오정동','서구 도안북로 88':'도안동','중구 중앙로 119':'선화동',
 '대덕구 대화로150번길 113':'대화동','서구 정림동로7번길 28-12':'정림동',
 '유성구 테크노2로 199':'용산동','유성구 테크노2로 187':'용산동'
 };
 return result.map(v=>({...v,dong:districts[v.address]||''}));
}
