import {timedNotices,arrange, kstDate, parsePeriod,changes} from './deadline.mjs';
const $=s=>document.querySelector(s);
function el(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!=null)n.textContent=text;
 return n;
}
function link(url,text,cls){
 const n=el('a',cls,text+' ↗');
 if(/^https?:\/\//i.test(url)){n.href=url;n.target='_blank';n.rel='noopener noreferrer';}
 return n;
}
const names={all:'모집 공고',open:'마감 정해짐',rolling:'상시 모집',unknown:'확인 필요',upcoming:'접수 예정',closed:'마감됨',archive:'지난 글',past:'지난 공고'};
const stamp=t=>new Date(+new Date(t)+32400000).toISOString().slice(0,16).replace('T',' ').replaceAll('-','.');
const pretty=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일';
let data,active='all',query='',size=10,lastKey='',lastDay='',pickDay='',month='',calFull=false;
names.star='관심 공고';
const keyOf=n=>n.id+'-'+(n.room||'');
const stars=new Set((()=>{try{return JSON.parse(localStorage.getItem('stars')||'[]')}catch{return []}})());
const go=t=>(typeof t==='string'?document.querySelector(t):t)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
const toast=document.querySelector('#toast');let toastTimer;
const say=t=>{(document.querySelector('dialog[open]')||document.body).append(toast);toast.textContent=t;toast.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('on'),2800)};
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// 화면을 바꿀 때 부드럽게 이어 주기(지원 브라우저만, 움직임 줄이기 설정이면 바로 바꿈)
const morph=f=>document.startViewTransition&&!reduce()?document.startViewTransition(f):f();
// 아직 없는 기능은 '추가되면 좋을 기능' 캡슐 안에 접어 둔다(누르면 펼쳐짐)
const soonBox=document.querySelector('#soon'),soonToggle=document.querySelector('#soonToggle');
const setSoon=open=>{soonBox.classList.toggle('open',open);soonToggle.setAttribute('aria-expanded',String(open))};
soonToggle.onclick=()=>setSoon(!soonBox.classList.contains('open'));
document.addEventListener('click',e=>{if(soonBox.classList.contains('open')&&!soonBox.contains(e.target))setSoon(false)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&soonBox.classList.contains('open')){setSoon(false);soonToggle.focus()}
 if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();search.focus();search.select()}
});
// 휴대폰 아래 메뉴는 5개만: 나머지는 '더보기' 시트로
const moreSheet=document.querySelector('#more');
document.querySelector('#moreBtn').onclick=()=>{
 const list=el('div','moreList');
 for(const g of ['rolling','orgs','guide','talk']){const src=document.querySelector('#side [data-go='+g+']');const b=el('button','',src.textContent);b.style.cssText=src.style.cssText;b.onclick=()=>{moreSheet.close();src.click()};list.append(b)}
 const close=el('button','moreClose','닫기');close.onclick=()=>moreSheet.close();
 moreSheet.replaceChildren(el('h2','','더보기'),list,el('h3','','추가되면 좋을 기능'),document.querySelector('#soonList ul').cloneNode(true),close);
 moreSheet.showModal();
};
moreSheet.onclick=e=>{if(e.target===moreSheet)moreSheet.close()};
const toTop=document.querySelector('#toTop');
toTop.onclick=()=>scrollTo({top:0,behavior:reduce()?'auto':'smooth'});
addEventListener('scroll',()=>{toTop.hidden=scrollY<900},{passive:true});
// 메뉴 버튼 하나가 한 페이지: home(목록) · cal(달력) · map(지도) · list(상시·관심) · orgs(기관)
const topics=['대전 창업공간 입주 모집','마감이 가까운 공고부터','원문에서 마감일 확인','입주 공간은 3D 지도로'];
const topic=$('#topic'),toggle=$('#pauseTopic'),motion=matchMedia('(prefers-reduced-motion: reduce)');
let timer,paused=false,idx=0;
const hero=$('#heroTitle'),headline=[['마감 전에,','빈자리를 먼저 찾아요'],['우리 팀에 맞는','공간을 찾아요'],['신청하기 전,','마감일을 확인해요']];
let headIndex=0;
function headlineFrame(index,animate=true){
 const text=headline[index];
 for(const [i,line] of [...hero.children].entries()){
   line.getAnimations().forEach(a=>a.cancel());
   line.textContent=text[i];
   if(animate)line.animate([{transform:'translateY(9px)',opacity:0},{transform:'translateY(0)',opacity:1}],{duration:530,delay:i*90,fill:'backwards',easing:'cubic-bezier(.2,.75,.2,1)'});
 }
}
if(!motion.matches)headlineFrame(0);
function rotateTopic(){
 clearTimeout(timer);
 toggle.hidden=motion.matches;
 if(motion.matches){idx=0;topic.textContent=topics[0];headlineFrame(headIndex=0,false)}
 if(paused||motion.matches||document.hidden||document.documentElement.dataset.view!=='home'||document.querySelector('dialog[open]'))return;
 timer=setTimeout(()=>{
   if(document.querySelector('dialog[open]'))return;
   if(idx%2===0){
    const fade=hero.animate([{opacity:1},{opacity:0,transform:'translateY(-5px)'}],{duration:250,easing:'ease-in'});
    fade.onfinish=()=>{if(!paused&&!motion.matches)headlineFrame(headIndex=(headIndex+1)%headline.length)};
   }
   const old=topic.cloneNode(true);old.removeAttribute('id');old.className='leaving';
   topic.before(old);topic.textContent=topics[++idx%topics.length];
   old.animate([{opacity:1},{opacity:0,transform:'translateY(-6px)'}],{duration:270,fill:'both',easing:'ease-in'}).finished.then(()=>old.remove());
   topic.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,delay:145,fill:'backwards',easing:'cubic-bezier(.2,.7,.2,1)'});
   rotateTopic();
 },5200);
}
toggle.onclick=()=>{paused=!paused;toggle.classList.toggle('paused',paused);toggle.setAttribute('aria-label',paused?'문구 자동 전환 재생':'문구 자동 전환 멈추기');rotateTopic()};
motion.addEventListener('change',rotateTopic);
document.addEventListener('visibilitychange',rotateTopic);
document.addEventListener('close',rotateTopic,true);
const setView=v=>{
 clearTimeout(toastTimer);toast.classList.remove('on');
 const head=$('#viewHead');
 const copy={map:['입주 공간 지도','위치가 확인된 공간을 골라 모집 조건과 마감을 확인하세요.'],cal:['마감 달력','날짜를 누르면 그날 마감하는 공고가 아래에 모여요.'],orgs:['기관 모아보기','공고를 어디에서 가져왔는지, 어떤 자료를 확인했는지 살펴보세요.'],list:active==='star'?['관심 공고','이 브라우저에 저장한 공고예요. 마감 후에도 확인할 수 있어요.']:['상시 모집 공간','자리가 먼저 찰 수 있어요. 신청 전에 잔여 호실을 확인하세요.']}[v];
 head.hidden=!copy;
 if(copy){head.querySelector('h1').textContent=copy[0];head.querySelector('p').textContent=copy[1]}
 if(v!=='orgs'){$('#breakdown').hidden=true;$('#origin').setAttribute('aria-expanded','false')}
 document.documentElement.dataset.view=v;rotateTopic();const c=document.querySelector('#cal');(v==='cal'?document.querySelector('#feed'):document.querySelector('#atlas')).before(c);scrollTo(0,0)};
const menuOn=g=>{for(const x of document.querySelectorAll('#side [aria-current]'))x.removeAttribute('aria-current');document.querySelector('#side [data-go='+g+']').setAttribute('aria-current','true')};
setView('home');menuOn('home');
const starCount=()=>{const b=document.querySelector('#side [data-go=star]');b.dataset.count=stars.size||''};
for(const b of document.querySelectorAll('#side [data-go]'))b.onclick=()=>{
 const g=b.dataset.go;
 if(g==='talk')return;
 if(g==='guide'){document.querySelector('#manual').showModal();return}
 if(['home','star','rolling','cal'].includes(g)){search.value=query='';}
 for(const x of document.querySelectorAll('#side [aria-current]'))x.removeAttribute('aria-current');
 if(g!=='guide')b.setAttribute('aria-current','true');
 if(g==='home'||g==='rolling'||g==='star'){active=g==='home'?'all':g;pickDay='';size=10;morph(()=>{setView(g==='home'?'home':'list');render(true)})}
 else if(g==='cal'){pickDay='';active='all';morph(()=>{setView('cal');render(true)})}
 else if(g==='map'){if(document.querySelector('#atlas').hidden)say('지도를 불러오지 못했어요. 목록에서 위치를 확인하세요.');else morph(()=>setView('map'))}
 else if(g==='orgs'){document.querySelector('#breakdown').hidden=false;document.querySelector('#origin').setAttribute('aria-expanded','true');morph(()=>setView('orgs'))}

};
// 마감일을 휴대폰·구글 캘린더에 넣는 파일(.ics). 하루 전 알림 포함
function exportIcs(list){
 const esc=s=>String(s).replace(/[\\,;]/g,m=>'\\'+m).replace(/\n/g,'\\n');
 const ymd=s=>s.replaceAll('-','');
 const after=s=>new Date(Date.parse(s)+86400000).toISOString().slice(0,10);
 const now=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const ev=list.filter(n=>n.deadline).map(n=>['BEGIN:VEVENT','UID:'+keyOf(n)+'@ipjuhaetsyu','DTSTAMP:'+now,'DTSTART;VALUE=DATE:'+ymd(n.deadline),'DTEND;VALUE=DATE:'+ymd(after(n.deadline)),'SUMMARY:'+esc('[마감'+(n.endTime?' '+n.endTime:'')+'] '+n.title),'DESCRIPTION:'+esc((n.org||n.board)+' · 접수기간 '+(n.applyPeriod||'원문 확인')+' · 접수 전 원문을 꼭 확인하세요'),'URL:'+n.url,'BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+esc('내일 마감 · '+n.title),'END:VALARM','END:VEVENT'].join('\r\n'));
 if(!ev.length)return say('넣을 마감 일정이 없어요.');
 const file=new Blob(['BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//ipjuhaetsyu//KO\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:입주했슈 마감\r\n'+ev.join('\r\n')+'\r\nEND:VCALENDAR\r\n'],{type:'text/calendar'});
 const link=document.createElement('a');link.href=URL.createObjectURL(file);link.download='입주했슈-마감일정.ics';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);
 say('마감 '+ev.length+'건을 캘린더 파일로 받았어요. 파일을 열면 내 캘린더에 들어가요.');
}
function calendar(a,day){
 if(!month)month=day.slice(0,7);
 const marks={};for(const n of a.open)(marks[n.deadline]??=[]).push(n);
 const [y,m]=month.split('-').map(Number);
 const first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),days=new Date(Date.UTC(y,m,0)).getUTCDate();
 const shift=d=>{pickDay='';month=new Date(Date.UTC(y,m-1+d,1)).toISOString().slice(0,7);render(true)};
 const arrow=(label,ico,d)=>{const b=el('button','calNav');b.setAttribute('aria-label',label);b.style.setProperty('--ico','url(./art/icons/'+ico+'.svg)');b.onclick=()=>shift(d);return b};
 const ics=el('button','ics','내 캘린더에 넣기');ics.onclick=()=>exportIcs(a.open);
 const head=el('div','calHead'),title=el('div','calTitle');
 title.append(el('small','','마감 달력'),el('h2','',calFull?y+'년 '+m+'월':'이번 주부터 3주'));
 const arrows=el('div','calArrows');if(calFull)arrows.append(arrow('이전 달','chevron-left',-1),arrow('다음 달','chevron-right',1));
 const whole=el('button','calWhole',calFull?'3주만 보기':'한 달 전체 보기');whole.onclick=()=>{pickDay="";calFull=!calFull;month=day.slice(0,7);morph(()=>render(true))};
 head.append(title,arrows,whole,ics);
 const grid=el('div','calGrid');
 for(const w of '일월화수목금토')grid.append(el('b','dow',w));
 // 접힌 달력: 이번 주 일요일부터 21일(지난 날짜 줄을 보여 주지 않음)
 const sunday=Date.parse(day)-new Date(day).getUTCDay()*86400000;
 const dates=calFull?[...Array(days)].map((_,i)=>month+'-'+String(i+1).padStart(2,'0')):[...Array(21)].map((_,i)=>new Date(sunday+i*86400000).toISOString().slice(0,10));
 if(calFull)for(let i=0;i<first;i++)grid.append(el('span'));
 for(const date of dates){
   const d=+date.slice(8),list=marks[date]||[],m=+date.slice(5,7);
   const dd=list[0]?.dday;
   const c=el('button','day'+(date===day?' today':'')+(date<day?' past':'')+(list.length?(dd===0?' d0':dd<=7?' d7':' dl'):'')+(date===pickDay?' picked':''));
   c.append(el('span','num',!calFull&&(d===1||date===dates[0])?m+'/'+d:d));
   if(list.length){c.append(el('span','cnt',list.length+'건'));for(const n of list.slice(0,3))c.append(el('span','ttl',(n.endTime?n.endTime+' ':'')+(n.org||n.board)));c.onclick=()=>{pickDay=pickDay===date?'':date;active='all';size=10;morph(()=>{render(true);if(pickDay)go('#feed')})}}
   else c.disabled=true;
   c.setAttribute('aria-label',m+'월 '+d+'일'+(list.length?' 마감 '+list.length+'건':''));
   if(date===pickDay)c.setAttribute('aria-pressed','true');
   grid.append(c);
 }
 const note=el('p','calNote');
 note.append(el('i','k0','오늘'),el('i','k7','7일 안'),el('i','kl','그 뒤'),el('span','','날짜를 누르면 그날 마감 공고만 보여요 · 상시 모집 '+(a.rolling.filter(n=>!n.deadline).length)+'건은 종료일이 정해지지 않아 달력에서 제외했어요'));
 document.querySelector('#cal').dataset.full=calFull;document.querySelector('#cal').replaceChildren(head,grid,note);
}
const feed=$('#feed'), warn=el('div','warn'), bar=el('div','bar'), nav=el('nav'), search=el('input');
nav.setAttribute('aria-label','모집 상태');
search.type='search';search.placeholder='기관·공간·주소';search.setAttribute('aria-label',search.placeholder);
const items=el('div'),summary=el('div','summary');
summary.setAttribute('role','status');
const select=el('select','mobileFilter');
select.setAttribute('aria-label','모집 상태');
select.onchange=()=>{active=select.value;size=10;render(true)};
bar.append(nav,search,select);
$('#guide').onclick=()=>$('#manual').showModal();
function badge(n){
 if(n.bucket==='open') return n.dday===0?'오늘 마감':'D−'+n.dday;
 return names[n.bucket];
}
const panel=$('#panel');
panel.onclick=e=>{if(e.target===panel && e.clientX<panel.getBoundingClientRect().left)panel.close()};
panel.onclose=()=>{document.body.classList.remove('reading');if(location.hash.startsWith('#n='))window.history.replaceState(null,'',location.pathname+location.search)};
function remaining(n){
 const minutes=Math.ceil((Date.parse(n.deadline+'T'+n.endTime+':00+09:00')-Date.now())/60000);
 return minutes>0?(minutes>=60?Math.floor(minutes/60)+'시간 ':'')+(minutes%60||minutes<60?minutes%60+'분 ':'')+'남음':'마감';
}
function inspect(n,lines){
 const close=el('button','close','닫기');close.onclick=()=>panel.close();
 const top=el('div','drawerTop');top.append(el('b','','공고 자세히'),close);
 const h=el('h2','',n.title);h.id='panelTitle';
 const body=el('div','drawerBody');
 const head=el('div','org',n.org||n.board);
 if(n.room)head.append(el('b','unit',n.room));
 body.append(head,h);
 const facts=el('dl','facts');
 const fact=(k,v)=>{if(v){const d=el('div');d.append(el('dt','',k),el('dd','',v));facts.append(d)}};
 fact('접수 상태',badge(n)+(n.deadline?' · '+pretty(n.deadline)+' '+(n.endTime||'시각 미확인'):''));
 if(n.bucket==='rolling')fact('공실 여부','입주 가능 여부는 기관에 문의하세요.');
 fact('신청 기간',n.schedule||n.applyPeriod);if(n.scheduleNote)fact('확인 근거',n.scheduleNote);if(!n.schedule)fact('게시기간',n.postPeriod);
 fact('위치',(n.geo||[]).map(a=>a.address).join(' / '));
 body.append(facts);
 if(n.preview){body.append(el('h3','','원문 미리보기'),previewDoc(n),el('p','hint','원문 일부를 양식에 맞춰 옮겼어요. 메일·전화·담당자는 가렸어요. 정확한 내용은 기관 원문에서 확인하세요.'))}
 if(n.docs?.length){
   body.append(el('h3','','첨부 공고문'));
   for(const d of n.docs){
     const doc=el('section','paper');
     doc.append(el('b','',d.name.replaceAll('+',' ')));
     for(const m of d.matches){
       const quote=el('blockquote');
       for(const part of m.quote.split(/(\d{1,2}:\d{2}|\d{1,2}시(?:\s*\d{1,2}분)?)/g)){
         quote.append(n.endTime && part===n.endTime ? el('mark','',part) : part);
       }
       doc.append(quote);
     }
     doc.append(el('small','',d.matches.length?'문서에서 찾은 문구 · '+d.format:d.status+' · 기관 원문에서 확인하세요.'));
     body.append(doc);
   }
   if(n.id==='ks-179966')body.append(link(n.proof||n.url,'기업마당 첨부 원문 확인','proof'));
 }else body.append(el('h3','','첨부 공고문'),el('p','hint','따로 읽은 첨부파일이 없어요.'));
 body.append(el('h3','','확인한 근거'),lines.cloneNode(true));
 body.append(el('h3','','접수기간 변경 기록'));
 const history=(data.history||[]).filter(h=>h.id===n.id);
 for(const row of history)body.append(el('p','hint',stamp(row.at)+' · '+row.kind+' · '+(row.from||'미등록')+' → '+(row.to||'기간 미상')));
 if(!history.length)body.append(el('p','hint','기록을 시작한 뒤 바뀐 적이 없어요.'));
 const bottom=el('div','drawerFoot');
 const share=el('button','ghostBtn','공유');
 share.onclick=async()=>{const url=location.origin+location.pathname+'#n='+encodeURIComponent(keyOf(n));
   try{if(navigator.share&&matchMedia('(pointer:coarse)').matches){await navigator.share({title:n.title,text:(n.org||'')+' · '+badge(n),url});return}await navigator.clipboard.writeText(url);say('공고 링크를 복사했어요. 붙여 넣으면 이 공고가 바로 열려요.')}catch(e){if(e?.name!=='AbortError')say('링크를 복사하지 못했어요: '+url)}};
 const add=el('button','ghostBtn','캘린더에 넣기');add.onclick=()=>exportIcs([n]);add.disabled=!n.deadline;if(!n.deadline)add.title='마감일이 없는 공고예요';
 const spots=(mapUpdate?.locations(n.id)||[]).map(v=>{const b=el('button','ghostBtn',v.key<2?v.name+' 위치':'지도');b.onclick=()=>{panel.close();setView('map');menuOn('map');mapUpdate.focus(v.key)};return b});
 bottom.append(share,add,...spots,link(n.url,'기관 원문 열기','out'));
 window.history.replaceState(null,'','#n='+encodeURIComponent(keyOf(n)));
 panel.replaceChildren(top,body,bottom);
 document.body.classList.add('reading');
 panel.showModal();panel.scrollTop=0;close.focus();
}
function card(n){
 const hot=['open','rolling'].includes(n.bucket)&&n.dday===0,soon=['open','rolling'].includes(n.bucket)&&n.dday<=7;
 const article=el('article',hot?'hot':soon?'soon':'');
 const date=el('div','date');
 date.append(el('b','pill',badge(n)));
 if(['open','upcoming','closed','unknown','rolling'].includes(n.bucket)&&n.deadline){
   const d=n.bucket==='upcoming'?n.start:n.deadline;
   const t=n.bucket==='upcoming'?n.startTime:n.endTime;
   date.append(el('strong','',hot&&t?t:pretty(d)),el('small','',hot?pretty(d):(d.slice(0,4)===lastDay.slice(0,4)?'':d.slice(0,4)+'년 · ')+(t?t+(n.bucket==='upcoming'?' 시작':' 마감'):'시각 미확인')));
 }else date.append(el('strong','',n.bucket==='rolling'?'수시':'—'),el('small','',n.bucket==='rolling'?'공실 문의':n.bucket==='archive'?'지난 게시글':'원문 확인'));
 if(hot&&n.endTime){const tick=el('small','countdown',remaining(n));tick.dataset.end=n.deadline+'T'+n.endTime;date.append(tick)}
 const mid=el('div','body');
 const org=el('div','org',n.org||n.board);
 const latest=(data.history||[]).find(h=>h.id===n.id&&+new Date(data.fetchedAt)-Date.parse(h.at)<86400000);
 if(latest&&!n.verifiedOn)org.prepend(el('b','unit new',latest.kind));
 if(n.verifiedOn)org.append(el('b','unit','직접 확인'));
 if(n.room) org.append(el('b','unit',n.room));
 const title=el('h3');
 const open=el('button','subject detail');open.setAttribute('aria-haspopup','dialog');
 const at=query?n.title.toLowerCase().indexOf(query.trim().toLowerCase()):-1;
 if(at>=0&&query.trim()){const q=query.trim().length;open.append(n.title.slice(0,at),el('mark','',n.title.slice(at,at+q)),n.title.slice(at+q))}else open.textContent=n.title;title.append(open);
 const lines=el('div','evidence');
 if(n.applyPeriod&&!n.schedule) lines.append(el('p','',(n.extracted?'본문 모집기간 · ':'접수기간 · ')+n.applyPeriod));
 if(n.postPeriod&&!n.schedule) lines.append(el('p','','게시기간 · '+n.postPeriod));
 if(n.manual) lines.append(el('p','','기업마당에서 신청 마감 14시를 직접 확인해 보완했어요. 2027년 12월 31일은 입주 종료일입니다.'),link(n.proof,'기업마당 근거 확인','proof'));
 if(n.historical)lines.append(el('p','','보관한 게시판 본문에서 호실과 접수기간을 뽑았어요.'));
 if(n.verifiedOn)lines.append(el('p','','자동 수집이 막힌 기관이라 '+n.verifiedOn+'에 기관 원문을 직접 확인해 넣었어요.'));
 for(const v of n.references||[])lines.append(link(v.url,v.note||v.board+(v.conflict?' · 접수기간 다름, 원문 확인':' · 같은 공고'),'proof'));
 if(n.locationWarning)lines.append(el('p','',n.locationWarning));
 for(const f of n.flags)lines.append(el('p','',f));
 if(n.alsoPosted) lines.append(el('p','','같은 기관의 같은 공고 '+n.alsoPosted+'건을 하나로 묶었어요.'));
 if(n.docs?.length) lines.append(el('p','briefQuote',n.docs.map(d=>d.matches?.[0]?.quote||d.status).join(' / ')));
 lines.append(el('small','','출처 · '+n.board));
 mid.append(org,title);
 if(n.bucket==='rolling'&&(n.schedule||n.deadline))mid.append(el('p','schedule','신청 기간 · '+(n.schedule||n.applyPeriod)));
 const note=n.verifiedOn?'수집이 막힌 기관이라 원문을 직접 확인했어요':n.locationWarning?'출처마다 위치가 달라요 · 원문 확인':n.manual||n.id==='ks-179966'&&n.documentFixed?'이메일 접수 · 서구 거주 청년 대상':n.bucket==='open'&&!n.endTime?'마감 시각은 기관에 확인하세요':n.bucket==='unknown'?n.flags[0]:'';
 if(note)mid.append(el('p','hint',note));
 open.onclick=()=>inspect(n,lines);
 article.onclick=e=>{if(!e.target.closest('button,a'))open.click()};
 mid.append(el('span','go',n.preview?'원문 미리보기 ›':'자세히 보기 ›'));
 const star=el('button','starBtn');
 const mark=()=>{const on=stars.has(keyOf(n));star.textContent=on?'★':'☆';star.setAttribute('aria-pressed',String(on));star.setAttribute('aria-label',(on?'관심 공고에서 빼기 · ':'관심 공고에 담기 · ')+n.title)};
 mark();
 star.onclick=()=>{const k=keyOf(n);stars.has(k)?stars.delete(k):stars.add(k);try{localStorage.setItem('stars',JSON.stringify([...stars]))}catch{}mark();starCount();say(stars.has(k)?'관심 공고에 담았어요. 관심 공고에서 다시 볼 수 있어요.':'관심 공고에서 뺐어요.');if(active==='star')render(true)};
 article.append(date,mid,star);
 article.dataset.id=n.id+'-'+(n.room||'');
 return article;
}
let mapUpdate;
if($('#atlas'))import('./city.mjs').then(({createAtlas})=>{
 mapUpdate=createAtlas(n=>card(n).querySelector('.subject').click());
 if(data)render(true);
}).catch(()=>{ $('#atlas').hidden=true });
function stats(a){
 const box=$('#stats'),today=a.open.filter(n=>n.dday===0);
 const rows=today.length?today:a.open.slice(0,1);
 box.replaceChildren();
 box.append(el('b','',today.length?'오늘 마감 '+today.length+'건':rows.length?'다음 마감':'상시 모집 '+a.rolling.length+'건'));
 for(const n of rows.slice(0,2)){
   const btn=el('button','slot');
   const name=n.title.replace(/^20\d\d년\s*(대전광역시\s*)?/,'').split(/\s*입주(?:자|기업|기관)?\s*/)[0]||n.title;
   btn.title=n.title;
   btn.append(el('strong','',(today.length?'':pretty(n.deadline)+' ')+(n.endTime||'시각 미확인')),el('span','',name),el('i','','↗'));
   btn.setAttribute('aria-label',btn.textContent+' '+n.title+' 상세 보기');
   btn.onclick=()=>card(n).querySelector('.subject').click();
   box.append(btn);
 }
 if(today.length>2||!rows.length){const b=el('button','slot',today.length?'목록에서 모두 보기 ↓':'공실 여부는 기관에 문의하세요 ↓');b.onclick=()=>go('#feed');box.append(b)}
}
function render(force=false){
 const now=new Date(),day=kstDate(now),a=arrange(data.notices,now);
 lastDay=day;document.documentElement.toggleAttribute('data-day',!!pickDay);
 $('#today').textContent=pretty(day)+' ('+'일월화수목금토'[new Date(day).getUTCDay()]+')';
 const age=+now-Date.parse(data.fetchedAt);
 warn.textContent=[age>86400000?'마지막 수집 후 하루가 지났어요. 최신 일정은 원문을 확인하세요.':'',data.notices.some(n=>n.detailError)?'일부 상세 정보를 읽지 못했어요.':''].filter(Boolean).join(' ');
 warn.hidden=!warn.textContent;
 const old=n=>{const d=parsePeriod(n.postPeriod);return !n.docs?.length&&!n.deadline && (d.end||d.start||day)<day};
 a.archive=a.unknown.filter(old);
 a.unknown=a.unknown.filter(n=>!old(n));
 const groups=['open','rolling','upcoming','unknown'];
 mapUpdate?.([...a.open,...a.rolling],data.fetchedAt);
 const scheduled=timedNotices(a);
 const overlapping=a.rolling.filter(n=>n.deadline).length;
 a.open=scheduled;
 const k=day+(age>=86400000?'expired':'fresh')+JSON.stringify(Object.keys(names).map(key=>a[key]?.map(n=>[n.id,n.room,n.bucket])));
 if(!force&&lastKey===k){
   for(const tick of items.querySelectorAll('.countdown')){
     const [deadline,endTime]=tick.dataset.end.split('T');
     tick.textContent=remaining({deadline,endTime});
   }
   return;
 }
 if(!force&&panel.open&&location.hash.startsWith('#n=')){
   const expired=[...a.closed,...a.unknown].find(n=>'#n='+encodeURIComponent(keyOf(n))===location.hash);
   if(expired){const status=panel.querySelector('.facts dd');if(status){status.setAttribute('role','status');status.textContent=expired.bucket==='closed'?'접수가 마감됐어요.':'마감 시각을 기관에 확인하세요.'}}
 }
 lastKey=k;
 a.past=[...a.closed,...a.archive];
 const tabs=['all','open','rolling',...(a.upcoming.length||active==='upcoming'?['upcoming']:[]),'past'];
 if(a.unknown.length)tabs.splice(-1,0,'unknown');
 const groupCount=groups.reduce((v,t)=>v+a[t].length,0)-overlapping;
 stats(a);
 calendar(a,day);
 select.replaceChildren(...tabs.map(t=>new Option((t==='all'?'전체':names[t])+' '+(t==='all'?groupCount:a[t].length)+'건',t,false,active===t)));
 const left=nav.scrollLeft;
 nav.replaceChildren(...tabs.map(t=>{
   const b=el('button','',t==='all'?'전체':names[t]);
   b.setAttribute('aria-label',(t==='all'?'전체':names[t])+' '+(t==='all'?groupCount:a[t].length)+'건');
   b.append(el('span','',t==='all'?groupCount:a[t].length));
   b.setAttribute('aria-pressed',String(active===t));
   b.onclick=()=>{active=t;size=10;morph(()=>{render(true);const current=nav.querySelector('[aria-pressed=true]');if(current){current.focus({preventScroll:true});nav.scrollLeft=current.offsetLeft-14}})};
   return b;
 }));
 nav.scrollLeft=left;
 const compact=s=>s.replace(/\s/g,'').toLowerCase();
 const matches=n=>compact([n.org,n.title,n.room,...(mapUpdate?.locations(n.id)||[]).map(v=>v.dong+' '+v.address)].join(' ')).includes(compact(query));
 const inDay=n=>!pickDay||n.deadline===pickDay;
 const unique=(t,n)=>t!=='rolling'||!n.deadline||active==='rolling';
 const calList=document.documentElement.dataset.view==='cal'&&!pickDay;
 let sections=active==='star'?[...groups,'closed'].map(t=>[t,a[t].filter(n=>unique(t,n)&&stars.has(keyOf(n))&&matches(n))]):(active==='all'?groups:active==='past'?['closed','archive']:[active]).map(t=>[t,a[t].filter(n=>unique(t,n)&&matches(n)&&inDay(n))]);
 if(calList)sections=sections.filter(([t])=>t==='open');
 const count=sections.reduce((v,[,arr])=>v+arr.length,0);
 summary.replaceChildren(el('b','',(pickDay&&active==='all'?pretty(pickDay)+' 마감 공고':calList?'다가오는 마감':active==='all'?'모집 공고':names[active])+' '+count+'건'),el('span','','한국 시간 기준'));
 if(overlapping&&active==='all'&&!pickDay&&!query&&!calList)summary.lastChild.textContent='상시·기한 중복 '+overlapping+'건은 한 번만 집계';
 if(pickDay&&active==='all'){const clear=el('button','clearDay','날짜 선택 해제 ×');clear.onclick=()=>{pickDay='';render(true)};summary.append(clear)}
 items.replaceChildren();
 let leftToShow=size;
 for(const [t,rows] of sections){
   if(!rows.length||!leftToShow)continue;
   const caption={open:'마감이 가까운 순',rolling:active==='rolling'?'상시 모집 · 접수 조건 확인':'종료일이 정해지지 않은 상시 모집',unknown:'접수기간 확인 필요',upcoming:'접수 예정',closed:'최근 마감',archive:'게시 기간이 지난 글 · 접수일 미확인'}[t];
   const head=el('h2','sectionTitle',caption);head.append(el('span','',rows.length));items.append(head);
   for(const n of rows.slice(0,leftToShow)){
     const c=card(n);
     c.style.setProperty('--i',Math.min(size-leftToShow,8));
     items.append(c);
     leftToShow--;
   }
 }
 if(!count){
   const reset=el('button','out','전체 모집 공고 보기');
   reset.onclick=()=>{active='all';pickDay='';search.value=query='';size=10;setView('home');menuOn('home');render(true)};
   const art=el('img','emptyArt');art.src='./art/shared-workspace.svg';art.alt='';items.append(art,el('p','empty',active==='star'&&!query?'공고 카드의 ☆ 관심을 누르면 여기에 모여요.':query?'일치하는 공고가 없어요. 다른 검색어나 상태를 선택하세요.':'이 상태의 공고가 없어요.'),reset);
 }
 if(count>size){
   const more=el('button','more','더 보기  +'+Math.min(10,count-size));
   more.onclick=()=>{const i=size;size+=10;render(true);items.querySelectorAll(".subject")[i]?.focus()};
   items.append(more);
 }
}
search.oninput=()=>{query=search.value;size=10;render(true)};
const local=document.documentElement.dataset.local==='yes';
const refresh=$('#refresh'),message=$('#message');
const label=local?'기관 공고 가져오기':'최신 공고 불러오기';
const url='https://gwonsu829-gif.github.io/daejeon-notices/notices.json';
$('#origin').onclick=()=>{
 if(document.documentElement.dataset.view==='orgs'){go('#breakdown');return}
 const box=$('#breakdown');
 box.hidden=!box.hidden;
 $('#origin').setAttribute('aria-expanded',String(!box.hidden));
};
function status(){
 const list=data.notices;
 const counts=[...new Set(list.map(n=>n.board))].map(k=>k+' '+list.filter(n=>n.board===k).length+'건');
 $('#updated').textContent=stamp(data.fetchedAt).slice(5)+' 업데이트 · 매일 오전 6시 자동';
 $('#breakdown').replaceChildren(el('b','','모은 글 '+list.length+'건'),el('p','counts',counts.join(' · ')),el('p','',local?'진흥원 다중 검색과 기업마당, 기관 공개 목록을 대조합니다. 기관 요청은 2초 간격이며, 10분 안에 다시 누르면 직전 수집본을 사용합니다.':'매일 오전 6시에 자동으로 모은 자료예요.'),link(url,'공개 데이터 확인','proof'));
 const reports=el('div','reports');
 const docs=list.flatMap(n=>n.docs||[]);
 for(const [name,value] of [['같은 공고 합침',(data.source.joins||[]).length+'건'],['K-Startup 공식 자료',data.source.kstartup?(data.source.kstartup.reused?data.source.kstartup.reused+'건(지난 수집본)':data.source.kstartup.kept+'건'):'없음'],['첨부 공고문 읽음',docs.filter(d=>d.matches.length).length+' / '+docs.length+'건']]){
   const unit=el('div');unit.append(el('small','',name),el('strong','',value));reports.append(unit);
 }
 $('#breakdown').prepend(reports);
 const audit=el('details');
 audit.append(el('summary','','기관별 수집 상태'));
 for(const r of data.source.report||[])audit.append(el('p','',r.name+' · '+r.status+' · 목록 '+(r.checked??0)+'개 확인'));
 $('#breakdown').append(audit);
 const history=el('details');
 history.append(el('summary','','접수기간 변경 기록 · '+(data.history||[]).length+'건'));
 for(const h of data.history||[])history.append(el('p','',stamp(h.at)+' · '+h.kind+' · '+h.title+' · '+(h.from||'미등록')+' → '+(h.to||'기간 미상')));
 if(!data.history?.length)history.append(el('p','','현재까지 기록된 변경이 없습니다.'));
 $('#breakdown').append(history);
 $('#sources').textContent=stamp(data.fetchedAt)+' 수집 · 분류 전 '+list.length+'건 · '+(data.source.kstartup?'K-Startup 포함':'K-Startup 미포함')+' · 호실별 분리 및 중복 정리 후 개수가 달라질 수 있어요. 전체 탭에서는 마감 및 이전 자료를 제외합니다.';
 refresh.querySelector('span').textContent=label;
 refresh.disabled=false;
}
refresh.onclick=async()=>{
 refresh.disabled=true;
 let stopped=false;
 message.classList.add('waiting');
 const timer=local?setInterval(async()=>{
   try{
     const r=await fetch('./progress',{cache:'no-store'});
     if(!r.ok)return;
     const state=await r.json();
     if(state.running&&!stopped)message.textContent=state.stage+' · 완료 전에도 목록을 살펴볼 수 있어요.';
   }catch{}
 },1600):null;
 refresh.setAttribute('aria-busy','true');
 refresh.querySelector('span').textContent='확인 중…';
 message.textContent=local?'기관 게시판을 순서대로 확인합니다. 약 1분간 기존 공고를 계속 볼 수 있어요.':'공개 수집본을 확인하고 있어요.';
 try{
   let cached=false;
   if(local){
     const r=await fetch('./refresh',{method:'POST',headers:{'X-Board':'refresh'},signal:AbortSignal.timeout(495000)});
     const state=await r.json();
     if(!r.ok){message.textContent=state.error||'수집을 완료하지 못했습니다.';return}
     cached=state.cached;
   }
   const response=await fetch(local?'./notices.json':url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error();
   const fresh=await response.json();
   if(!fresh.source||!fresh.notices?.length||!Number.isFinite(Date.parse(fresh.fetchedAt))||fresh.notices.some(n=>!n.id||!n.title||!n.url))throw Error();
   if(Date.parse(fresh.fetchedAt)<Date.parse(data.fetchedAt)){message.textContent='현재 목록이 공개 수집본보다 최신입니다.';return}
   arrange(fresh.notices);
   const diff=changes(data.notices,fresh.notices);
   const added=diff.filter(row=>row.kind==='신규').length;
   const changed=diff.length-added;
   data=fresh;
   render(true);
   message.textContent=(added||changed?'새 소식 · 신규 '+added+'건 · 기간 변경 '+changed+'건':'이미 최신이에요 · '+stamp(data.fetchedAt).slice(5)+' 수집본');
   if(diff.length){
     const panel=el('details','diff');
     panel.open=true;
     panel.append(el('summary','','변경 내역 보기'));
     for(const {kind,notice,from,to} of diff){
       const row=el('div');
       row.append(el('b','pill',kind),link(notice.url,notice.title,'proof'),
         el('div','hint',(kind==='신규'?'':(from||'날짜 미확인')+' → ')+(to||notice.applyPeriod||'날짜 미확인')));
       panel.append(row);
     }
     message.append(panel);
   }
 }catch{message.textContent='새 자료에 연결하지 못해 이전 목록을 유지합니다. 연결 상태를 확인한 뒤 다시 시도하세요.'}
 finally{stopped=true;clearInterval(timer);message.classList.remove('waiting');refresh.removeAttribute('aria-busy');status()}
};
async function start(){
 try{
   const res=await fetch('./notices.json',{cache:'no-cache'});
   if(!res.ok)throw Error();
   data=await res.json();
   status();
   feed.replaceChildren(warn,bar,summary,items);
   render(true);
   starCount();
   const want=decodeURIComponent((location.hash.match(/^#n=(.+)/)||[])[1]||'');
   if(want){const a=arrange(data.notices,new Date());for(const t of Object.keys(a)){const n=(a[t]||[]).find(x=>keyOf(x)===want);if(n){card({...n,bucket:t}).querySelector('.subject').click();break}}}
   function tick(){render();setTimeout(tick,60010-Date.now()%60000)}
   setTimeout(tick,60010-Date.now()%60000);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
 }catch{
   const b=el('button','out','다시 불러오기');b.onclick=start;
   feed.replaceChildren(el('p','empty','공고 자료를 읽지 못했어요. 연결을 확인해 주세요.'),b);
 }
}
start();

// 원문 미리보기: 옮겨 온 글을 공고문 양식(항목 | 내용)으로 다시 짠다. 글자는 바꾸지 않고 자리만 옮긴다.
// ponytail: 항목 기호(□○ㅇ 등)로만 나눈다. 기호 없는 글은 문단 그대로 둔다.
function previewDoc(n){
 const tidy=s=>s.replace(/&times;/g,'×').replace(/&#8228;/g,'·').replace(/\(\s+/g,'(').replace(/\s+\)/g,')').replace(/\s+([,.:])/g,'$1').replace(/\s*([·․])\s*/g,'·').replace(/\s{2,}/g,' ').trim();
 const text=n.preview.replace(/^기타사항\s*/,'').replace(/\s*<div\s*$/,'').replace(/\s*첨부파일[\s\S]*$/,'').replace(/\s첨부 붙임[\s\S]*$/,'').replace(/\[가림\]\s*수\s*처/g,'\n접수처').replace(/\s*([□○■◆▶])\s/g,'\n$1 ');
 const doc=el('div','previewDoc'),hd=el('header');
 hd.append(el('small','',n.org||n.board),el('strong','',n.title));if(n.postPeriod)hd.append(el('span','','게시 '+n.postPeriod));
 doc.append(hd);
 const dl=el('dl');
 for(const part of text.split(/\n(?=[□○■◆▶ㅇ]\s)/).map(s=>s.trim()).filter(Boolean)){
  const body=part.replace(/^[□○■◆▶ㅇ]\s*/,'');
  let m=part===body?null:body.match(/^\((.{1,14}?)\)\s*()([\s\S]*)$/)||body.match(/^(.+?)(\s*:\s+|\s+-\s+|\n|\s*\[가림\]|$)([\s\S]*)$/);
  if(m&&tidy(m[1]).length>16)m=body.match(/^(\S{2,8})(\s+)([\s\S]*)$/);
  if(!m){for(const p of part.split('\n'))if(tidy(p))doc.append(el('p','',tidy(p)));continue}
  let label=tidy(m[1]);if(/^(\S\s)+\S$/.test(label))label=label.replace(/\s/g,'');
  if(/문의/.test(label)&&!/접수/.test(label))continue;
  const rest=m[3],cut=/^\s*1\.\s/.test(rest)?/\n|\s(?=\d{1,2}\.\s\D)/:/-/.test(m[2])||/^\s*-\s/.test(rest)?/\n|\s-\s/:/\n/;
  const items=rest.split(cut).map(tidy).map(x=>x.replace(/^[-:]\s*/,'')).filter(x=>x&&!/^(\d+\.\s*)?문\s*의\s*:/.test(x));
  const row=el('div'),dd=el('dd');
  if(items.length>1){const ul=el('ul');for(const x of items)ul.append(el('li','',x.replace(/^\d{1,2}\.\s*/,'')));dd.append(ul)}else dd.textContent=items[0]||'원문 확인';
  row.append(el('dt','',label),dd);dl.append(row);
 }
 if(dl.children.length)doc.append(dl);
 return doc;
}
