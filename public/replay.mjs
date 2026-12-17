import {arrange,evidence} from './deadline.mjs';
const $=s=>document.getElementById(s);
const cases=[
 {label:'공간별 마감',id:'rel-s4MziFgaSK',day:'2026-09-11',hours:['17:59','18:00','18:01'],detail:'게시 종료일은 9월 12일입니다. 보관한 본문의 두 모집기간은 8월 19일과 9월 11일에 각각 끝났습니다.'},
 {label:'오늘 마감',id:'ks-179966',day:'2026-12-18',hours:['13:59','14:00','15:00'],detail:'날짜만 있는 K-Startup 데이터에 기업마당에서 직접 확인한 14시를 보완했습니다. 서구 청년창업지원센터의 입주 종료일은 접수 종료일과 다릅니다.'},
 {label:'신청 시작',id:'biz-2026-0165',day:'2026-10-29',hours:['08:59','09:00','09:01'],detail:'접수 시작은 10월 29일 09시입니다. 종료 시각의 00시가 실질적인 자정인지 확인되지 않아 별도로 안내합니다.'}
];
const source=await fetch('./cases.json').then(r=>r.json());
function choose(id,labels,onselect){
 const buttons=labels.map((t,i)=>{
   const button=document.createElement('button');button.textContent=t;
   button.onclick=()=>{buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));onselect(i)};
   return button;
 });
 $(id).replaceChildren(...buttons);
 buttons[0].click();
}
choose('cases',cases.map(c=>c.label),i=>{
 const c=cases[i],row=source.find(n=>n.id===c.id);
 $('title').textContent=row.title;
 $('original').href=i===1?evidence:row.url;
 $('detail').textContent=c.detail;
 choose('clock',c.hours,j=>{
   const t=c.day+'T'+c.hours[j];
   const a=arrange([row],new Date(t+':00+09:00'));
   const headline=document.createElement('strong');
   headline.textContent=c.day+'  '+c.hours[j]+' 기준 · 접수 중 '+a.open.length+'건';
   $('result').replaceChildren(headline);
   for(const [bucket,label] of [['open','접수 중'],['upcoming','시작 전'],['closed','마감'],['unknown','확인 필요']]){
     for(const n of a[bucket]){
       const p=document.createElement('p');
       p.textContent=(n.room||n.org)+'  ·  '+n.deadline+' '+(n.endTime||'시각 확인 필요');
       const b=document.createElement('b');b.textContent=label;b.className=bucket;
       p.prepend(b);$('result').append(p);
     }
   }
 });
});
