'use strict';
const L=WorkLogic, $=id=>document.getElementById(id);
const KEY='work-calendar-v1:'+location.pathname.replace(/index\.html$/,'').replace(/\/$/,'');
const won=v=>Number(v).toLocaleString('ko-KR')+'원', number=v=>Number(v).toLocaleString('ko-KR');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const dt=()=>{let a=new Date();return new Date(a.getFullYear(),a.getMonth(),a.getDate(),12)};
const K=d=>L.dateKey(d), dateLabel=d=>d.getMonth()+1+'월 '+d.getDate()+'일 ('+'일월화수목금토'[d.getDay()]+')';
const shortDate=s=>{let d=L.parseDate(s);return d.getMonth()+1+'/'+d.getDate()};
const recordLabel=r=>r.mode==='extra'?r.kind:duration(r.minutes);
const duration=n=>{const h=Math.floor(n/60),m=n%60;return (h?h+'시간':'')+(h&&m?' ':'')+(m?m+'분':'')||'0시간'};
const dot=(c)=>'<i class="dot" style="--color:'+esc(c)+'"></i>';
const tag=t=>'<span class="tag '+(t?'':'none')+'">'+(t?'3.3% 공제':'공제 없음')+'</span>';
const warning=(m)=>{$('storage-warning').hidden=!m;$('storage-warning').textContent=m||''};
let data={schema:1,workplaces:[],records:[]},loadProblem=false,storageFailed=false;
try{const raw=localStorage.getItem(KEY);if(raw)data=L.validateData(JSON.parse(raw));}catch(e){loadProblem=true;warning('저장된 데이터를 읽지 못했어요. 기존 데이터 보호를 위해 새 저장을 막았어요. 정상 백업 파일을 복원할 수 있습니다.');}
let selected=dt(),tab='calendar',statsMode='month',statsFilter='all',extraFilter='all',dailyOpen=false,toastTimer;
function toast(m){$('toast').textContent=m;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2800);}
function commit(next,{restore=false}={}){
 if(loadProblem&&!restore){toast('기존 데이터 오류: 백업 복원이 필요해요.');return false}
 try{localStorage.setItem(KEY,JSON.stringify(next));data=next;loadProblem=false;storageFailed=false;warning('');return true}
 catch(e){storageFailed=true;warning('기기에 저장하지 못했어요. 저장 공간이나 브라우저 설정을 확인해 주세요. 이번 변경은 반영되지 않았습니다.');toast('저장 실패');return false}
}
function monthTitle(d){return d.getFullYear()+'년 '+(d.getMonth()+1)+'월';}
function monthRecords(){const [a,b]=L.monthBounds(selected);return L.between(data.records,K(a),K(b));}
function weekRecords(){let m=L.monday(selected);return L.between(data.records,K(m),K(L.addDays(m,6)));}
function dayRecords(){return data.records.filter(r=>r.date===K(selected));}
function hero(rs,title,showExtraSummary=true){const t=L.totals(rs);return '<section class="card hero"><p class="small muted">'+esc(title)+'</p><div class="big">'+won(t.net)+'</div><div class="columns"><div><span class="muted small">세전 수입</span><b>'+won(t.gross)+'</b></div><div><span class="muted small">3.3% 공제</span><b>'+won(t.deduction)+'</b></div><div><span class="muted small">근무시간</span><b>'+duration(t.minutes)+'</b></div></div>'+(showExtraSummary&&rs.some(r=>r.mode==='extra')?'<div class="extra-summary">추가 수입 (포함) <b>'+won(L.totals(rs.filter(r=>r.mode==='extra')).net)+'</b></div>':'')+'</section>';}
function monthNav(){return '<div class="month-nav"><button class="arrow" data-action="prev" aria-label="이전 달">‹</button><h2>'+monthTitle(selected)+'</h2><button class="arrow" data-action="next" aria-label="다음 달">›</button></div>';}
function renderCalendar(){
 const grouped=new Map();for(const r of data.records){if(!grouped.has(r.date))grouped.set(r.date,[]);grouped.get(r.date).push(r)}
 const weekStart=data.weekStart===0?0:1;
 const weekdays=weekStart===0?'일월화수목금토':'월화수목금토일';
 let cells=weekdays.split('').map(v=>'<div class="weekday '+(v==='토'?'sat':v==='일'?'sun':'')+'">'+v+'</div>').join('');
 for(const d of L.calendarDates(selected,weekStart)){
  const key=K(d),rs=grouped.get(key)||[],t=L.totals(rs),colors=[...new Set(rs.map(r=>r.color))];
  const classes=['day',d.getMonth()!==selected.getMonth()?'out':'',key===K(selected)?'selected':'',key===K(dt())?'today':'',d.getDay()===6?'sat':d.getDay()===0?'sun':''].join(' ');
  cells+='<button type="button" class="'+classes+'" data-action="date" data-date="'+key+'" aria-label="'+esc(dateLabel(d)+(rs.length?' 실수령액 '+won(t.net):' 기록 없음'))+'" '+(key===K(selected)?'aria-pressed="true"':'aria-pressed="false"')+'><span class="daynum">'+d.getDate()+'</span>'+(rs.length?'<span class="dayamt">'+number(t.net)+'</span><span class="dots">'+colors.slice(0,4).map(dot).join('')+(colors.length>4?'<small>+</small>':'')+'</span>':'')+'</button>';
 }
 const mr=monthRecords(), legend=new Map();data.workplaces.filter(w=>!w.archived).forEach(w=>legend.set(w.id+'|'+w.name,{name:w.name,color:w.color}));mr.forEach(r=>legend.set(r.workplaceId+'|'+r.name,{name:r.name,color:r.color}));
 const rs=dayRecords(),t=L.totals(rs),wr=weekRecords(),m=L.monday(selected),wt=L.totals(wr),weekday=L.totals(L.between(wr,K(m),K(L.addDays(m,4))));
 return hero(mr,(selected.getMonth()+1)+'월 실수령액 합계')+
 '<section class="card cal">'+monthNav()+'<div class="calendar-grid">'+cells+'</div>'+(legend.size?'<div class="legend">'+[...legend.values()].map(w=>'<span>'+dot(w.color)+esc(w.name)+'</span>').join('')+'</div>':'')+'</section>'+
 '<section class="card daily-card"><div class="row daily-head"><h3>'+dateLabel(selected)+'</h3><strong class="money">'+won(t.net)+'</strong></div><div class="row"><span class="muted small">'+(rs.length?new Set(rs.map(r=>r.workplaceId)).size+'곳 · '+duration(t.minutes):'아직 근무기록이 없어요')+'</span><button class="primary" data-action="daily">'+(rs.length?'기록 관리':'+ 근무 기록')+'</button></div>'+
 (rs.length?'<div class="preview-work">'+rs.map(r=>'<div class="row"><span class="work-name">'+dot(r.color)+esc(r.name)+'<span class="muted micro">'+esc(recordLabel(r))+'</span></span><b class="money">'+won(L.recordPay(r).net)+'</b></div>').join('')+'</div>':'')+
 '<div class="week-strip"><div class="row"><span>선택한 주 월-금</span><b>'+won(weekday.net)+'</b></div><div class="row"><span>선택한 주 전체 (월-일)</span><b>'+won(wt.net)+'</b></div></div></section>';
}
function byWork(rs){
 const groups=new Map();
 for(const r of rs){if(!groups.has(r.workplaceId))groups.set(r.workplaceId,[]);groups.get(r.workplaceId).push(r)}
 const t=L.totals(rs);
 if(!groups.size)return '<div class="empty">해당 기간에 등록된 근무기록이 없어요.</div>';
 return [...groups.entries()].map(([id,list])=>{const a=L.totals(list),last=list[list.length-1],w=data.workplaces.find(x=>x.id===id);return {a,last,w}}).sort((a,b)=>b.a.net-a.a.net).map(({a,last,w})=>'<div class="row"><span class="work-name">'+dot(w?.color||last.color)+esc(w?.name||last.name)+'</span><b class="money">'+won(a.net)+'</b></div><div class="row small muted"><span>'+duration(a.minutes)+'</span><span>세전 '+won(a.gross)+'</span></div><div class="bar"><i style="--color:'+esc(w?.color||last.color)+';width:'+(t.net?a.net/t.net*100:0)+'%"></i></div>').join('');
}
const STATS_FILTERS=[['all','전체 수입'],['wage','근무 급여'],['extra','추가 수입']];
function filterStats(records){
 return records.filter(r=>statsFilter==='all'||(statsFilter==='wage'?r.mode!=='extra':r.mode==='extra'&&(extraFilter==='all'||r.kind===extraFilter)));
}
function statsBreakdown(rs){
 const sums=[['근무 급여',L.totals(rs.filter(r=>r.mode!=='extra')).net],...L.EXTRA_KINDS.map(k=>[k,L.totals(rs.filter(r=>r.mode==='extra'&&r.kind===k)).net])];
 return '<section class="card"><h3 class="section-title">수입 구성</h3><div class="income-breakdown">'+sums.map(([label,amount])=>'<div class="row"><span>'+esc(label)+'</span><b class="money">'+won(amount)+'</b></div>').join('')+'</div></section>';
}
function renderStats(){
 const month=statsMode==='month',m=L.monday(selected),e=L.addDays(m,6),periodRecords=month?monthRecords():weekRecords(),rs=filterStats(periodRecords),t=L.totals(rs);
 const label=statsFilter==='all'?'실수령액 합계':statsFilter==='wage'?'근무 급여 합계':extraFilter==='all'?'추가 수입 합계':extraFilter+' 합계';
 let html='<div class="segment" aria-label="통계 기간"><button data-action="stats-mode" data-mode="week" class="'+(!month?'active':'')+'" aria-pressed="'+(!month)+'">주간</button><button data-action="stats-mode" data-mode="month" class="'+(month?'active':'')+'" aria-pressed="'+month+'">월간</button></div>';
 html+=month?'<section class="card">'+monthNav()+'</section>':'<section class="card"><div class="month-nav"><button class="arrow" data-action="prev" aria-label="이전 주">‹</button><h2>'+shortDate(K(m))+' - '+shortDate(K(e))+'<span class="muted small" style="display:block;margin-top:3px">'+m.getFullYear()+'년</span></h2><button class="arrow" data-action="next" aria-label="다음 주">›</button></div></section>';
 html+='<section class="card stats-filters"><h3 class="section-title">수입 구분</h3><div class="segment three-modes" role="group" aria-label="수입 구분">'+STATS_FILTERS.map(([key,name])=>'<button type="button" data-action="stats-filter" data-filter="'+key+'" class="'+(statsFilter===key?'active':'')+'" aria-pressed="'+(statsFilter===key)+'">'+name+'</button>').join('')+'</div>'+(statsFilter==='extra'?'<div class="segment extra-filter" role="group" aria-label="추가 수입 종류">'+[['all','전체'],...L.EXTRA_KINDS.map(k=>[k,k==='기타 수입'?'기타':k])].map(([key,name])=>'<button type="button" data-action="extra-filter" data-filter="'+esc(key)+'" class="'+(extraFilter===key?'active':'')+'" aria-pressed="'+(extraFilter===key)+'">'+esc(name)+'</button>').join('')+'</div>':'')+'</section>';
 html+=hero(rs,(month?(selected.getMonth()+1)+'월 ':'주간 ')+label,false);
 if(statsFilter==='all')html+=statsBreakdown(periodRecords);
 if(month){
  html+='<section class="card"><h3 class="section-title">주별 소득</h3><div class="stat-row header"><span>기간</span><span>월-금 소계</span><span>전체</span></div>';
  for(const w of L.monthWeeks(selected)){const all=L.totals(L.between(rs,w.start,w.end)),wd=L.totals(L.between(rs,w.weekdayStart,w.weekdayEnd));html+='<div class="stat-row"><span>'+shortDate(w.start)+' - '+shortDate(w.end)+'</span><b>'+won(wd.net)+'</b><b class="money" style="white-space:normal">'+won(all.net)+'</b></div>';}
  html+='<p class="help">해당 월에 포함된 날짜만 합산합니다. 월-금 소계는 주말을 제외한 금액이에요.</p></section>';
 }else{
  const wd=L.totals(L.between(rs,K(m),K(L.addDays(m,4))));
  html+='<div class="stats-total"><div class="mini-card"><span class="muted small">월-금 소계</span><b>'+won(wd.net)+'</b></div><div class="mini-card"><span class="muted small">토-일 소계</span><b>'+won(t.net-wd.net)+'</b></div></div><section class="card"><h3 class="section-title">요일별 소득</h3><div class="stat-row header"><span>날짜</span><span>근무시간</span><span>실수령액</span></div>'+Array.from({length:7},(_,i)=>{const d=L.addDays(m,i),r=L.totals(rs.filter(r=>r.date===K(d)));return '<div class="stat-row"><span>'+dateLabel(d)+'</span><b>'+duration(r.minutes)+'</b><b class="money" style="white-space:normal">'+won(r.net)+'</b></div>'}).join('')+'</section>';
 }
 return html+'<section class="card"><h3 class="section-title">근무지별 실수령액</h3>'+byWork(rs)+'</section>';
}
function renderWorkplaces(){
 const weekStart=data.weekStart===0?0:1;
 let html='<section class="card"><h3 class="section-title">달력 설정</h3><p class="small strong" style="margin-bottom:8px">주 시작 요일</p><div class="segment" style="margin-bottom:0" role="group" aria-label="달력 주 시작 요일"><button type="button" data-action="week-start" data-start="0" class="'+(weekStart===0?'active':'')+'" aria-pressed="'+(weekStart===0)+'">일요일</button><button type="button" data-action="week-start" data-start="1" class="'+(weekStart===1?'active':'')+'" aria-pressed="'+(weekStart===1)+'">월요일</button></div><p class="help">달력의 표시 순서만 바뀌어요. 수입 통계는 기존 월-금, 월-일 기준을 유지합니다.</p></section>';
 const active=data.workplaces.filter(w=>!w.archived),archived=data.workplaces.filter(w=>w.archived);
 if(!active.length)html+='<section class="card empty"><b>근무지를 먼저 등록해 주세요!</b>시급과 공제 여부를 설정하면<br>근무시간만 입력해도 급여가 계산돼요.<br><button class="primary" data-action="new-work">+ 근무지 추가</button></section>';
 const wk=w=>'<section class="card work-card"><div class="row"><h3 class="work-name">'+dot(w.color)+esc(w.name)+'</h3><div class="actions">'+(w.archived?'<button class="text-button" data-action="restore-work" data-id="'+esc(w.id)+'">복원</button>':'<button class="text-button" data-action="edit-work" data-id="'+esc(w.id)+'">수정</button><button class="text-button" data-action="archive-work" data-id="'+esc(w.id)+'">숨기기</button>')+'<button class="text-button delete" data-action="delete-work" data-id="'+esc(w.id)+'" aria-label="'+esc(w.name)+' 삭제">삭제</button></div></div><div class="row" style="margin-top:10px"><span><span class="rate">'+won(w.rate)+'</span> <span class="small muted">/시간</span></span>'+tag(w.taxed)+'</div></section>';
 html+=active.map(wk).join('');
 if(archived.length)html+='<h3 class="section-title muted" style="margin-top:20px">숨긴 근무지</h3>'+archived.map(wk).join('');
 return html+'<section class="card"><h3 class="section-title">데이터 관리</h3><p class="muted small">기록은 현재 기기에 저장돼요. 휴대폰을 바꾸거나 앱을 재설치하기 전에 백업해 주세요.</p><div class="backups"><button class="outline" data-action="export">백업 내보내기</button><button class="outline" data-action="import">백업 불러오기</button></div><p class="help">복원 시 기존 데이터가 백업 파일 내용으로 교체됩니다.</p></section><div class="version">근무캘린더 · v1.7</div>';
}
function render(){
 document.querySelectorAll('.nav button').forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 $('page-title').textContent=tab==='calendar'?'근무캘린더':tab==='stats'?'수입 통계':'근무지 관리';
 $('page-subtitle').textContent=tab==='calendar'?monthTitle(selected):tab==='stats'?'근무시간과 급여 한눈에 보기':'근무지별 시급 및 공제 설정';
 $('header-action').textContent=tab==='workplaces'?'+ 추가':'오늘';
 $('main').innerHTML=tab==='calendar'?renderCalendar():tab==='stats'?renderStats():renderWorkplaces();
}
function showModal(title,content){$('modal-title').textContent=title;$('modal-content').innerHTML=content;if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0;document.body.classList.add('modal-open');}
function closeModal(){dailyOpen=false;if($('modal').open)$('modal').close();document.body.classList.remove('modal-open');}
$('modal').addEventListener('close',()=>{dailyOpen=false;document.body.classList.remove('modal-open')});
$('modal').addEventListener('click',e=>{if(e.target===$('modal')){const b=$('modal').getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeModal()}});
$('close-modal').addEventListener('click',closeModal);
function openWorkplace(id,fromDaily=false){
 dailyOpen=false;
 const w=id?data.workplaces.find(w=>w.id===id):null;
 if(id&&!w)return;
 let color=w?.color||L.COLORS[data.workplaces.length%L.COLORS.length];
 showModal(w?'근무지 수정':'근무지 추가','<form id="work-form" class="form card"><label for="work-name">근무지 이름</label><input id="work-name" name="name" maxlength="60" required placeholder="예: 카페, 사무실" value="'+esc(w?.name||'')+'"><label for="work-rate">시급</label><div class="with-unit"><input id="work-rate" name="rate" type="text" inputmode="numeric" required placeholder="12,000" value="'+(w?number(w.rate):'')+'"><span>원</span></div><label class="toggle-row" for="work-tax"><span>3.3% 공제 <span class="muted small" style="display:block;font-weight:400;margin-top:4px">급여에서 3.3% 차감</span></span><input id="work-tax" type="checkbox" class="switch" '+(w?.taxed?'checked':'')+'></label><span class="label">캘린더 표시 색상</span><div class="color-options">'+L.COLORS.map(c=>'<button type="button" aria-label="색상 '+c+'" class="color-option '+(c===color?'selected':'')+'" style="--color:'+c+'" data-color="'+c+'" aria-pressed="'+(c===color)+'"></button>').join('')+'</div>'+ (w?'<p class="help">변경한 시급과 공제 설정은 새로 입력하는 근무기록에만 적용돼요.</p>':'')+'<div class="error" id="work-error" role="alert"></div><button type="submit" class="primary full">근무지 저장</button></form>');
 const form=$('work-form');
 form.querySelectorAll('[data-color]').forEach(b=>b.addEventListener('click',()=>{color=b.dataset.color;form.querySelectorAll('[data-color]').forEach(bb=>{bb.classList.toggle('selected',bb===b);bb.setAttribute('aria-pressed',bb===b)})}));
 $('work-rate').addEventListener('input',e=>{const raw=e.target.value.replace(/[^0-9]/g,'').slice(0,9);e.target.value=raw?number(Number(raw)):'';});
 form.addEventListener('submit',e=>{e.preventDefault();const name=$('work-name').value.trim(),rate=Number($('work-rate').value.replace(/,/g,'')),taxed=$('work-tax').checked;
 if(!name||!Number.isInteger(rate)||rate<1||rate>L.MAX_RATE){$('work-error').textContent='근무지 이름과 올바른 시급을 입력해 주세요.';return}
 const next={...data,workplaces:w?data.workplaces.map(q=>q.id===w.id?{...q,name,rate,taxed,color}:q):[...data.workplaces,{id:uid(),name,rate,taxed,color,archived:false}]};
 if(commit(next)){render();toast('근무지가 저장됐어요.');if(fromDaily)openDaily();else closeModal();}
 });
}
function clockFields(id,label,value){
 const [hour,minute]=(value||'').split(':');
 return '<div class="clock-row"><span class="clock-label">'+label+'</span><div class="clock-pair"><div class="with-unit"><input id="'+id+'-hour" class="clock-number" type="text" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="'+label+' 시" placeholder="00" value="'+esc(hour||'')+'"><span>시</span></div><div class="with-unit"><input id="'+id+'-minute" class="clock-number" type="text" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="'+label+' 분" placeholder="00" value="'+esc(minute||'')+'"><span>분</span></div></div></div>';
}
function openDaily(editId=null){
 dailyOpen=true;
 const rs=dayRecords(),t=L.totals(rs),edit=editId?rs.find(r=>r.id===editId):null;
 let html='';
 if(rs.length){html+='<section class="card">'+rs.map(r=>{const p=L.recordPay(r);return '<div class="record"><div class="row"><b class="work-name">'+dot(r.color)+esc(r.name)+' '+tag(r.taxed)+'</b><div class="actions"><button data-action="edit-record" data-id="'+esc(r.id)+'" class="text-button">수정</button><button data-action="delete-record" data-id="'+esc(r.id)+'" class="text-button delete">삭제</button></div></div><div class="record-meta"><span>'+(r.mode==='extra'?esc(r.kind)+' · 추가 수입':duration(r.minutes)+' · 시급 '+won(r.rate))+'</span><b class="money">'+won(p.net)+'</b></div>'+(r.mode==='clock'?'<div class="record-meta"><span>'+esc(r.start)+' - '+esc(r.end)+(r.end<r.start?' (익일)':'')+' · 휴게 '+r.breakMin+'분</span></div>':'')+(r.note?'<p class="record-note">'+esc(r.note)+'</p>':'')+'</div>'}).join('')+'<div class="hr"></div><div class="daily-total"><div class="row small muted"><span>세전 '+won(t.gross)+'</span><span>공제 '+won(t.deduction)+'</span></div><div class="row"><b>일급 합계 · '+duration(t.minutes)+'</b><b class="money total">'+won(t.net)+'</b></div></div></section>'}
 const active=data.workplaces.filter(w=>!w.archived);
 if(!active.length&&!edit){html+='<div class="card empty"><b>등록된 근무지가 없어요</b>먼저 근무지를 추가해 주세요.<br><button class="primary" data-action="daily-new-work">+ 근무지 추가</button></div>';showModal(dateLabel(selected),html);return}
 let choices=active.slice();
 if(edit&&!choices.some(w=>w.id===edit.workplaceId))choices.push(data.workplaces.find(w=>w.id===edit.workplaceId)||{id:edit.workplaceId,name:edit.name,rate:edit.rate,taxed:edit.taxed,color:edit.color,archived:true,deleted:true});
 const defaultId=edit?.workplaceId||choices[0]?.id;
 let mode=edit?.mode||'direct';
 html+='<form id="record-form" class="form card"><div class="row"><h3 class="section-title" style="margin:0">'+(edit?'근무 기록 수정':'근무 기록 추가')+'</h3>'+(edit?'<button type="button" class="quiet" data-action="cancel-edit">취소</button>':'')+'</div>'+(edit?'<label for="record-date">근무 날짜</label><input id="record-date" type="date" min="1900-01-01" max="2199-12-31" required value="'+esc(edit.date)+'"><p class="help">날짜만 변경해도 기존 근무 내용은 그대로 유지돼요.</p>':'')+'<label for="record-work">근무지</label><select id="record-work">'+choices.map(w=>'<option value="'+esc(w.id)+'" '+(w.id===defaultId?'selected':'')+'>'+esc(w.name)+(w.deleted?' (삭제됨)':w.archived?' (숨김)':'')+'</option>').join('')+'</select><p id="record-rate" class="help"></p><span class="label">기록 방식</span><div class="segment '+(!edit?'three-modes':mode==='extra'?'one-mode':'')+'">'+(edit?.mode==='extra'?'':'<button type="button" data-record-mode="direct" class="'+(mode==='direct'?'active':'')+'">직접 입력</button><button type="button" data-record-mode="clock" class="'+(mode==='clock'?'active':'')+'">출퇴근 시간</button>')+(!edit||edit.mode==='extra'?'<button type="button" data-record-mode="extra" class="'+(mode==='extra'?'active':'')+'">추가 수입</button>':'')+'</div><div id="direct-fields"><div class="fields"><div><label for="hours">시간</label><div class="with-unit"><input id="hours" type="number" inputmode="numeric" min="0" max="24" step="1" value="'+(edit?Math.floor(edit.minutes/60):'')+'" placeholder="0"><span>시간</span></div></div><div><label for="minutes">분</label><div class="with-unit"><input id="minutes" type="number" inputmode="numeric" min="0" max="59" step="1" value="'+(edit?edit.minutes%60:'')+'" placeholder="0"><span>분</span></div></div></div></div><div id="clock-fields">'+clockFields('start','출근',edit?.start)+clockFields('end','퇴근',edit?.end)+'<label for="break">휴게시간 (분)</label><div class="with-unit"><input id="break" type="number" inputmode="numeric" min="0" max="1439" step="1" value="'+(edit?.breakMin||0)+'"><span>분</span></div><p class="help">24시간제로 입력해 주세요. 예: 18시 30분 → 02시 00분. 분을 비우면 00분으로 계산하고, 자정을 넘긴 근무도 출근 날짜에 합산해요.</p></div><div id="extra-fields"><label for="extra-kind">수입 구분</label><select id="extra-kind">'+L.EXTRA_KINDS.map(k=>'<option value="'+esc(k)+'" '+(edit?.kind===k?'selected':'')+'>'+esc(k)+'</option>').join('')+'</select><label for="extra-amount">금액</label><div class="with-unit"><input id="extra-amount" type="text" inputmode="numeric" placeholder="예: 50,000" value="'+(edit?.mode==='extra'?number(edit.amount):'')+'"><span>원</span></div><label class="toggle-row" for="extra-tax"><span>3.3% 공제 <span class="muted small" style="display:block;font-weight:400;margin-top:4px">이미 받은 금액이면 꺼두세요.</span></span><input id="extra-tax" type="checkbox" class="switch" '+(edit?.mode==='extra'&&edit.taxed?'checked':'')+'></label><p class="help">근무시간 없이 금액만 합산돼요.</p></div><label for="record-note">메모 (선택)</label><textarea id="record-note" maxlength="1000" placeholder="특이사항을 입력하세요">'+esc(edit?.note||'')+'</textarea><div class="calc" id="record-calc"></div><div class="error" role="alert" id="record-error"></div><button type="submit" class="primary full">'+(edit?'수정 저장':'근무 기록 저장')+'</button></form>';
 showModal(dateLabel(selected),html);
 const form=$('record-form');
 function getWork(){
  const id=$('record-work').value;const w=choices.find(q=>q.id===id);
  return edit&&id===edit.workplaceId?{id,name:edit.name,rate:edit.rate,taxed:edit.taxed,color:edit.color}:w;
 }
 function getClock(id){return L.clockText($(id+'-hour').value,$(id+'-minute').value);}
 function getAmount(){const raw=$('extra-amount').value.replace(/,/g,'');return /^\d+$/.test(raw)&&Number(raw)>0&&Number(raw)<=L.MAX_AMOUNT?Number(raw):null;}
 function getMinutes(){
  if(mode==='extra')return 0;
  if(mode==='clock'){const b=Number($('break').value||0),start=getClock('start'),end=getClock('end');return start&&end?L.clockMinutes(start,end,b):null;}
  const h=Number($('hours').value||0),m=Number($('minutes').value||0);
  return Number.isInteger(h)&&Number.isInteger(m)&&h>=0&&m>=0&&m<60&&h*60+m>0&&h*60+m<=1440?h*60+m:null;
 }
 function update(){
  $('direct-fields').hidden=mode!=='direct';$('clock-fields').hidden=mode!=='clock';$('extra-fields').hidden=mode!=='extra';
  $('direct-fields').querySelectorAll('input').forEach(i=>i.disabled=mode!=='direct');$('clock-fields').querySelectorAll('input').forEach(i=>i.disabled=mode!=='clock');$('extra-fields').querySelectorAll('input,select').forEach(i=>i.disabled=mode!=='extra');
  form.querySelectorAll('[data-record-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.recordMode===mode);b.setAttribute('aria-pressed',b.dataset.recordMode===mode)});
  const w=getWork(),mins=getMinutes(),amount=mode==='extra'?getAmount():null,p=mode==='extra'?(amount?L.recordPay({mode:'extra',amount,taxed:$('extra-tax').checked}):{gross:0,deduction:0,net:0}):w&&mins?L.pay(mins,w.rate,w.taxed):{gross:0,deduction:0,net:0};
  $('record-rate').textContent=mode==='extra'?'근무지별 추가 수입':w?'시급 '+won(w.rate)+' · '+(w.taxed?'3.3% 공제':'공제 없음')+(edit&&w.id===edit.workplaceId?' (기록 당시 설정)':''):'근무지를 선택하세요.';
  $('record-calc').innerHTML='<div class="row small muted"><span>세전 '+won(p.gross)+'</span><span>공제 '+won(p.deduction)+'</span></div><div class="row"><b>예상 실수령액</b><b class="money">'+won(p.net)+'</b></div>'+(mins?'<div class="small muted" style="margin-top:4px">실제 근무 '+duration(mins)+'</div>':'');
 }
 form.querySelectorAll('[data-record-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.recordMode;update()}));
 form.querySelectorAll('.clock-number').forEach(input=>{input.addEventListener('input',()=>{input.value=input.value.replace(/[^0-9]/g,'').slice(0,2);});input.addEventListener('blur',()=>{if(/^\d$/.test(input.value))input.value='0'+input.value;});});
 $('extra-amount').addEventListener('input',e=>{const raw=e.target.value.replace(/[^0-9]/g,'').slice(0,9);e.target.value=raw?number(Number(raw)):'';});
 form.addEventListener('input',update);form.addEventListener('change',update);update();
 form.addEventListener('submit',e=>{e.preventDefault();const w=getWork(),minutes=getMinutes(),extra=mode==='extra',amount=extra?getAmount():null,kind=extra?$('extra-kind').value:null,targetDate=edit?L.parseDate($('record-date').value):selected;
  if(!targetDate){$('record-error').textContent='올바른 근무 날짜를 선택해 주세요.';return}
  if(!w||(extra?(!amount||!L.EXTRA_KINDS.includes(kind)):!minutes)){$('record-error').textContent=extra?'올바른 수입 구분과 금액을 입력해 주세요.':mode==='clock'?'출퇴근 시(0-23), 분(0-59), 휴게시간을 확인해 주세요.':'올바른 근무시간을 입력해 주세요. (최대 24시간)';return}
  const r={id:edit?.id||uid(),date:K(targetDate),workplaceId:w.id,name:w.name,rate:w.rate,taxed:extra?$('extra-tax').checked:w.taxed,color:w.color,minutes,note:edit&&$('record-note').value===edit.note?edit.note:$('record-note').value.trim(),mode,start:mode==='clock'?getClock('start'):'',end:mode==='clock'?getClock('end'):'',breakMin:mode==='clock'?Number($('break').value||0):0,...(extra?{amount,kind}:{})};
  const next={...data,records:edit?data.records.map(q=>q.id===edit.id?r:q):[...data.records,r]};
  if(commit(next)){const moved=edit&&edit.date!==K(targetDate);selected=targetDate;render();openDaily();toast(moved?'근무 날짜를 변경했어요.':edit?'수정됐어요.':extra?'추가 수입을 저장했어요.':'근무 기록을 저장했어요.');}
 });
 if(edit)form.scrollIntoView({block:'start',behavior:'smooth'});
}
function navigate(delta){
 if(tab==='stats'&&statsMode==='week')selected=L.addDays(selected,delta*7);
 else{const a=new Date(selected.getFullYear(),selected.getMonth()+delta,1,12);const last=new Date(a.getFullYear(),a.getMonth()+1,0,12).getDate();selected=new Date(a.getFullYear(),a.getMonth(),Math.min(selected.getDate(),last),12)}
 if(selected.getFullYear()<1900||selected.getFullYear()>2199)selected=dt();
 render();
}
function exportBackup(){
 const payload=JSON.stringify({...data,exportedAt:new Date().toISOString()},null,2);
 const url=URL.createObjectURL(new Blob([payload],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='근무캘린더_백업_'+K(dt())+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);toast('백업 파일을 내려받았어요.');
}
$('import-file').addEventListener('change',async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{if(f.size>50*1024*1024)throw Error('백업 파일이 너무 큽니다.');const next=L.validateData(JSON.parse(await f.text()));if(!confirm('백업의 근무지 '+next.workplaces.length+'개, 근무기록 '+next.records.length+'개로 현재 데이터를 교체할까요?'))return;if(commit(next,{restore:true})){render();toast('백업을 복원했어요.');}}
 catch(err){toast('복원 실패: '+(err instanceof SyntaxError?'JSON 파일이 올바르지 않아요.':err.message));}
});
$('header-action').addEventListener('click',()=>{if(tab==='workplaces')openWorkplace();else{selected=dt();render()}});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.tab){tab=b.dataset.tab;render();window.scrollTo(0,0);return}
 const {action,id}=b.dataset;
 switch(action){
 case 'prev':navigate(-1);break;
 case 'next':navigate(1);break;
 case 'date':{const d=L.parseDate(b.dataset.date);if(d){selected=d;render()}break;}
 case 'daily':openDaily();break;
 case 'edit-record':openDaily(id);break;
 case 'cancel-edit':openDaily();break;
 case 'delete-record':if(confirm('이 근무 기록을 삭제할까요?')&&commit({...data,records:data.records.filter(r=>r.id!==id)})){render();openDaily();toast('기록을 삭제했어요.')}break;
 case 'new-work':openWorkplace();break;
 case 'daily-new-work':openWorkplace(null,true);break;
 case 'edit-work':openWorkplace(id);break;
 case 'archive-work':if(confirm('근무지를 숨길까요? 기존 근무·급여 기록은 유지됩니다.')&&commit({...data,workplaces:data.workplaces.map(w=>w.id===id?{...w,archived:true}:w)})){render();toast('근무지를 숨겼어요.')}break;
 case 'restore-work':if(commit({...data,workplaces:data.workplaces.map(w=>w.id===id?{...w,archived:false}:w)})){render();toast('근무지를 복원했어요.')}break;
 case 'delete-work':{
  const w=data.workplaces.find(q=>q.id===id);if(!w)break;
  const count=data.records.filter(r=>r.workplaceId===id).length;
  const message='"'+w.name+'" 근무지를 삭제할까요?\n'+(count?'기존 근무 및 추가 수입 기록 '+count+'건은 그대로 남으며 수입 통계에도 반영됩니다.\n':'')+'삭제한 근무지 설정은 복원할 수 없습니다.';
  if(confirm(message)&&commit({...data,workplaces:data.workplaces.filter(q=>q.id!==id)})){render();toast('근무지를 삭제했어요. 기존 수입 기록은 유지됩니다.')}
  break;
 }
 case 'week-start':{const start=b.dataset.start==='0'?0:b.dataset.start==='1'?1:null;if(start!==null&&commit({...data,weekStart:start})){render();toast('달력 설정을 저장했어요.')}break;}
 case 'stats-filter':if(STATS_FILTERS.some(([k])=>k===b.dataset.filter)){statsFilter=b.dataset.filter;render()}break;
 case 'extra-filter':if(b.dataset.filter==='all'||L.EXTRA_KINDS.includes(b.dataset.filter)){extraFilter=b.dataset.filter;render()}break;
 case 'stats-mode':statsMode=b.dataset.mode;render();break;
 case 'export':if(loadProblem){toast('읽지 못한 기존 데이터는 백업할 수 없어요.');break}exportBackup();break;
 case 'import':$('import-file').click();break;
 }
});
render();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{}));
