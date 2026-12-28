/* Pure calculation and validation functions shared by the app and tests. */
(function(root){
'use strict';
const COLORS=['#d7b45e','#91b3a2','#d7a6a5','#a6b5cf','#b7a3c8','#d4a17e','#aab879','#c6b79c'];
const SCHEMA=1, MAX_RATE=100000000, MAX_AMOUNT=100000000;
const EXTRA_KINDS=["팁","인센티브","기타 수입"];
const pad=n=>String(n).padStart(2,'0');
const dateKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
function parseDate(key){if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))return null;const [y,m,d]=key.split('-').map(Number);if(y<1900||y>2199)return null;const a=new Date(y,m-1,d,12);return dateKey(a)===key?a:null;}
function addDays(d,n){const a=new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);return a;}
function monday(d){return addDays(d,-((d.getDay()+6)%7));}
function monthBounds(d){return [new Date(d.getFullYear(),d.getMonth(),1,12),new Date(d.getFullYear(),d.getMonth()+1,0,12)];}
function calendarDates(d,weekStart=1){const [first,last]=monthBounds(d);const offset=(first.getDay()-(weekStart===0?0:1)+7)%7;const start=addDays(first,-offset);const count=Math.ceil((offset+last.getDate())/7)*7;return Array.from({length:count},(_,i)=>addDays(start,i));}
function monthWeeks(d){const [first,last]=monthBounds(d);const out=[];for(let m=monday(first);m<=last;m=addDays(m,7)){const end=addDays(m,6),fri=addDays(m,4);const start=m<first?first:m;const stop=end>last?last:end;out.push({start:dateKey(start),end:dateKey(stop),weekdayStart:dateKey(start),weekdayEnd:dateKey(fri>last?last:fri)});}return out;}
function clockText(hour,minute){if(typeof hour!=='string'||typeof minute!=='string'||!/^\d{1,2}$/.test(hour)||!/^\d{0,2}$/.test(minute))return null;const h=Number(hour),m=Number(minute||0);if(h>23||m>59)return null;return pad(h)+':'+pad(m);}
function clockMinutes(start,end,breakMin){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||!Number.isInteger(breakMin)||breakMin<0)return null;const tm=s=>Number(s.slice(0,2))*60+Number(s.slice(3));let n=tm(end)-tm(start);if(n<0)n+=1440;if(n<=0||n<=breakMin)return null;return n-breakMin;}
function pay(minutes,rate,taxed){const gross=Math.round(minutes*rate/60);const deduction=taxed?Math.round(gross*33/1000):0;return {minutes,gross,deduction,net:gross-deduction};}
function recordPay(r){return r.mode==="extra"?{...pay(60,r.amount,r.taxed),minutes:0}:pay(r.minutes,r.rate,r.taxed);}
function totals(records){return records.reduce((t,r)=>{const p=recordPay(r);for(const k of Object.keys(t))t[k]+=p[k];return t;},{minutes:0,gross:0,deduction:0,net:0});}
function between(records,start,end){return records.filter(r=>r.date>=start&&r.date<=end);}
const validId=v=>typeof v==='string'&&v.length>0&&v.length<=100;
const validRate=v=>Number.isInteger(v)&&v>0&&v<=MAX_RATE;
const validColor=v=>typeof v==='string'&&/^#[0-9a-fA-F]{6}$/.test(v);
function validateData(data){
 if(!data||data.schema!==SCHEMA||!Array.isArray(data.workplaces)||!Array.isArray(data.records)||data.workplaces.length>10000||data.records.length>200000)throw Error('지원하지 않는 백업 파일입니다.');
 const ws=new Set(),rs=new Set();
 const workplaces=data.workplaces.map(w=>{
  if(!w||!validId(w.id)||ws.has(w.id)||typeof w.name!=='string'||!w.name.trim()||w.name.length>60||!validRate(w.rate)||typeof w.taxed!=='boolean'||!validColor(w.color)||typeof w.archived!=='boolean')throw Error('근무지 정보가 올바르지 않습니다.');
  ws.add(w.id);return {id:w.id,name:w.name,rate:w.rate,taxed:w.taxed,color:w.color,archived:w.archived};
 });
 const records=data.records.map(r=>{
  if(!r||!validId(r.id)||rs.has(r.id)||!validId(r.workplaceId)||!parseDate(r.date)||typeof r.name!=='string'||!r.name.trim()||r.name.length>60||!validRate(r.rate)||typeof r.taxed!=='boolean'||!validColor(r.color)||!Number.isInteger(r.minutes)||(r.mode==='extra'?r.minutes!==0:r.minutes<1||r.minutes>1440)||typeof r.note!=='string'||r.note.length>1000||!['direct','clock','extra'].includes(r.mode))throw Error('근무 기록이 올바르지 않습니다.');
  let start='',end='',breakMin=0;
  if(r.mode==='extra'&&(!Number.isInteger(r.amount)||r.amount<1||r.amount>MAX_AMOUNT||!EXTRA_KINDS.includes(r.kind)))throw Error('추가 수입 금액 또는 구분이 올바르지 않습니다.');
  if(r.mode==='clock'){if(clockMinutes(r.start,r.end,r.breakMin)!==r.minutes)throw Error('출퇴근 시간이 올바르지 않습니다.');start=r.start;end=r.end;breakMin=r.breakMin;}
  rs.add(r.id);return {id:r.id,workplaceId:r.workplaceId,date:r.date,name:r.name,rate:r.rate,taxed:r.taxed,color:r.color,minutes:r.minutes,note:r.note,mode:r.mode,start,end,breakMin,...(r.mode==='extra'?{amount:r.amount,kind:r.kind}:{})};
 });
 return {schema:SCHEMA,workplaces,records,...(data.weekStart===0||data.weekStart===1?{weekStart:data.weekStart}:{})};
}
const api={COLORS,SCHEMA,MAX_RATE,MAX_AMOUNT,EXTRA_KINDS,dateKey,parseDate,addDays,monday,monthBounds,calendarDates,monthWeeks,clockText,clockMinutes,pay,recordPay,totals,between,validateData};
if(typeof module==='object'&&module.exports)module.exports=api;else root.WorkLogic=api;
})(typeof globalThis!=='undefined'?globalThis:this);
