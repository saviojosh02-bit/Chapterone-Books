// @ts-nocheck
/* Banking · Expenses · Payroll — rendered inside a shadow root. Data comes from /api/fin/data, changes go to /api/fin/sync. */
export function startFin(root, DATA, VIEW, API, OPTS={}){
const {BANK,PAY,MAPS}=DATA,CARD=DATA.CARD.filter(c=>!c.pay),CARDPAY=DATA.CARD.filter(c=>c.pay),LISTS=DATA.LISTS||null,NOTES=DATA.NOTES||{},NOTEQ={},FLAGS={},IMPORTS=DATA.IMPORTS||[];for(const k in NOTES)if(k.startsWith('f:')&&NOTES[k])FLAGS[k.slice(2)]=NOTES[k];

const BUS=['Chapterone Academy','Connectadot Learning','Artico The School','Clef Music Learning','Pitone'];
const DEPTS=['HR','Admissions','R & D','Quality & Impact','Review','Sales','Technical','Finance & Statutory Compliance','Academic Delivery Cost'];
const dOpt=v=>opt(v&&v!==POOL&&!DEPTS.includes(v)?[...DEPTS,v]:DEPTS,v||'','Choose…');
const CATS=['Payroll','Tutor / Faculty Fees','Meta Advertising','Google Advertising','Other Marketing & Promotion','Content & Creative Production','Software Subscriptions','AI Tools & APIs','Cloud & Hosting','Payment Gateway Fees','Bank Charges','Rent','Electricity & Utilities','Internet & Phone','Travel & Conveyance','Food & Refreshments','Equipment & Hardware','Repairs & Maintenance','Printing & Stationery','Office Expense','Professional Fees','Audit & Legal Fees','Insurance','Recruitment & Hiring','Staff Welfare','Course Material & Content','Events & Conferences','Training & Workshops','Licences, Fees & Registrations','GST Payment','TDS Payment','PF / ESI Payment','Professional Tax Payment','Interest & Finance Charges','Other Expense'];
// The lists are managed in Settings: use whatever is active there, in every module.
if(LISTS){if(LISTS.bus&&LISTS.bus.length)BUS.splice(0,BUS.length,...LISTS.bus);if(LISTS.depts&&LISTS.depts.length)DEPTS.splice(0,DEPTS.length,...LISTS.depts);if(LISTS.cats&&LISTS.cats.length)CATS.splice(0,CATS.length,...LISTS.cats)}
const NEWOPT=[];
function addCat(){const n=(prompt('Name of the new expense category')||'').trim().slice(0,80);if(!n)return null;const ex=CATS.find(c=>c.toLowerCase()===n.toLowerCase());if(ex)return ex;CATS.push(n);NEWOPT.push({kind:'cat',name:n});sync();return n}
// what a withdrawal can be
const CLS=[
 ['op','Operating expense','#172F82','Day-to-day cost: rent, tools, ads, fees. Split across verticals and departments.'],
 ['pay','Payroll','#00C3FF','Salary paid to staff. Pick the payslips it pays from the payroll register.'],
 ['card','Card bill','#E05AA0','Pays the credit card. Pick the card transactions it settles and map each one.'],
 ['adv','Salary advance','#14A38B','Paid to an employee ahead of salary. Recovered later from their payslips.'],
 ['non','Non-operating expense','#E5A23A','Not running cost: loan, owner drawings, donation, capital purchase.'],
 ['int','Internal transfer','#8E74E6','Money moved between your own accounts or to owners. Counts as non-operating: shows in Expenses and Banking with the amount moved.']];
const CL=Object.fromEntries(CLS.map(c=>[c[0],{n:c[1],c:c[2],d:c[3]}]));
const MS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const FYM=Array.from({length:12},(_,i)=>{const mo=(3+i)%12+1;return `${mo<4?2027:2026}-${String(mo).padStart(2,'0')}`});
const LASTM=BANK.length?BANK[BANK.length-1].d.slice(0,7):new Date().toISOString().slice(0,7);
const MONTHS=FYM.filter(m=>m<=(LASTM>'2026-04'?LASTM:'2026-04'));
const PERIOD=`${MS[+MONTHS[0].slice(5)-1]} ${MONTHS[0].slice(0,4)} – ${MS[+MONTHS[MONTHS.length-1].slice(5)-1]} ${MONTHS[MONTHS.length-1].slice(0,4)}`;
const inr=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}),inr2=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2});
const W=v=>v==null?'—':inr.format(v),W2=v=>v==null||v===0?'—':inr2.format(v),pct=v=>v==null||!isFinite(v)?'—':(v*100).toFixed(1)+'%';
const ml=m=>m?`${MS[+m.slice(5)-1]} ${m.slice(0,4)}`:'',mm=m=>MS[+m.slice(5)-1],mo=d=>d.slice(0,7);
const fd=d=>{const[y,m,x]=d.split('-');return `${x} ${MS[+m-1]}`};
const $=id=>root.getElementById(id),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sum=(a,f)=>a.reduce((t,x)=>t+(f(x)||0),0),r2=v=>Math.round(v*100)/100;
const sh=v=>Math.abs(v)>=1e7?`₹${(v/1e7).toFixed(2)} Cr`:Math.abs(v)>=1e5?`₹${(v/1e5).toFixed(2)} L`:W(v);
const LASTD=BANK.length?BANK[BANK.length-1].d:null, UPD=LASTD?`Bank statement updated till ${fd(LASTD)} ${LASTD.slice(0,4)}`:'No statement imported yet';
const DEPT_DEF='Academic Delivery Cost',DEPT_RULE={'E-064':'Leadership Team','E-046':'Leadership Team','E-063':'Leadership Team','E-047':'Sales','E-048':'Sales','E-080':'Performance Marketing','E-090':'Performance Marketing','E-118':'Performance Marketing','E-119':'Performance Marketing','E-106':'Performance Marketing','E-098':'Technical','E-105':'Technical','E-130':'Technical'};
// department comes from the employee's latest saved split, else the fixed rule above, else Academic Delivery Cost
const DEPT_LAST={};for(const p of [...PAY].sort((a,b)=>a.m<b.m?-1:1))if(p.split&&p.split.length&&p.split[0].dept&&DEPTS.includes(p.split[0].dept))DEPT_LAST[p.sid]=p.split[0].dept;
const deptOf=p=>DEPT_RULE[p.sid]||DEPT_LAST[p.sid]||DEPT_DEF;

// ---------- fresh start: nothing mapped; you map each one by hand ----------
const ALLOC=MAPS;           // local bank id -> {cls, lines[], pay[], cards[], stm[], sid, advx:{sid,amt}, note}
for(const c of CARD){c.dept=c.dept||'';c.cat=c.cat||'';c.bu=c.bu||'';c.am=c.am||c.d.slice(0,7);c.paid=c.paid||null;c.note=c.note||''}
for(const p of PAY){p.bank=p.bank||null;p.nc=!!p.nc;p.rem=p.rem||'';p.adv=p.adv||0;if(!p.split||!p.split.length)p.split=[{bu:p.bu||BUS[0],dept:deptOf(p),pct:100}];else p.split.forEach(l=>{if(!l.dept)l.dept=deptOf(p)})}
const spSum=sp=>r2(sum(sp,l=>+l.pct||0)),spTxt=sp=>sp.length>1?sp.map(l=>`${l.bu.split(' ')[0]} · ${l.dept||'dept not set'} ${+l.pct}%`).join('<br>'):`${esc(sp[0].bu.split(' ')[0])} · ${esc(sp[0].dept||'dept not set')}`;
const spAmt=(l,base)=>l.amt!=null&&l.amt!==''?+l.amt||0:r2((base||0)*(+l.pct||0)/100);
const spTxtA=(sp,base)=>sp.map(l=>`${esc((l.bu||'').split(' ')[0])} · ${esc(l.dept||'dept not set')} · <b style="font-weight:600;color:#1a1f36">${W2(spAmt(l,base))}</b> <span class="muted">(${+(+l.pct||0).toFixed(1)}%)</span>`).join('<br>');
function spEditor(pid,sp,base){const tot=r2(sum(sp,l=>spAmt(l,base))),left=r2((base||0)-tot),ok=Math.abs(left)<0.5;return `<div class="tw" style="margin-top:6px"><table class="lines"><thead><tr><th style="width:34%">Vertical</th><th style="width:28%">Department</th><th class="num" style="width:22%">Amount (₹)</th><th class="num">Share</th><th></th></tr></thead><tbody>${sp.map((l,j)=>`<tr><td><select data-sp="${pid}" data-j="${j}" data-k="bu">${opt(BUS,l.bu)}</select></td><td><select data-sp="${pid}" data-j="${j}" data-k="dept">${dOpt(l.dept)}</select></td><td><input class="amt" inputmode="decimal" data-sp="${pid}" data-j="${j}" data-k="amt" data-base="${base||0}" value="${spAmt(l,base)}"></td><td class="num small">${base?pct(spAmt(l,base)/base):'—'}</td><td>${sp.length>1?`<button type="button" class="rem" data-sprm="${pid}:${j}" aria-label="Remove">×</button>`:''}</td></tr>`).join('')}</tbody></table></div><div style="display:flex;gap:10px;align-items:center;margin-top:6px"><button class="btn sm ghost" type="button" data-spadd="${pid}" data-base="${base||0}">＋ Add department</button><span class="${ok?'ok-b':'bad-b'}">${ok?`✓ Full ${W2(base||0)} allocated`:(left>0?`${W2(left)} left to allocate of ${W2(base||0)}`:`${W2(-left)} more than ${W2(base||0)}`)}</span></div>`}
function spEvent(e,get,redraw){const t=e.target,d=t.dataset;if(d.sp){const sp=get(d.sp),l=sp[+d.j];if(d.k==='amt'){const base=+d.base||0;l.amt=t.value.replace(/[₹,\s]/g,'');l.pct=base?Math.round((+l.amt||0)/base*1e8)/1e6:0;const tot=sum(sp,x=>spAmt(x,base));if(base&&Math.abs(tot-base)<0.5){sp.forEach(x=>x.pct=Math.round(spAmt(x,base)/base*1e8)/1e6);const dif=r2(100-spSum(sp));if(dif)sp[sp.length-1].pct=r2(+sp[sp.length-1].pct+dif)}}else l[d.k]=t.value;if(e.type==='change')redraw();return true}
  const b=t.closest&&t.closest('button');if(!b)return false;if(b.dataset.spadd){const sp=get(b.dataset.spadd),base=+b.dataset.base||0,left=r2(base-sum(sp,x=>spAmt(x,base)));sp.push({bu:sp[0].bu,dept:'',amt:left>0?left:0,pct:base&&left>0?Math.round(left/base*1e8)/1e6:0});redraw();return true}
  if(b.dataset.sprm){const[p,j]=b.dataset.sprm.split(':');get(p).splice(+j,1);redraw();return true}return false}
const PAYX=Object.fromEntries(PAY.map(p=>[p.id,p])),CARDX=Object.fromEntries(CARD.map(c=>[c.id,c]));
for(const a of Object.values(ALLOC)){if(a.pay)a.pay=a.pay.filter(i=>PAYX[i]);if(a.cards)a.cards=a.cards.filter(i=>CARDX[i])}
for(const [k,a] of Object.entries(ALLOC))if(a.cls==='pay'&&!a.pamt&&BANK[k-1]){let rem=BANK[k-1].wd-(a.advx?a.advx.amt:0)-sum(a.xl||[],l=>+l.amt||0);a.pamt={};for(const i of a.pay){const v=PAYX[i]?Math.max(0,Math.min(PAYX[i].net,r2(rem))):0;a.pamt[i]=v;rem-=v}}
const EMP={};for(const p of PAY){const e=EMP[p.sid]=EMP[p.sid]||{sid:p.sid,name:p.name};if(p.m>=(e.last||'')){e.last=p.m;e.bu=p.bu;e.role=p.role;e.wt=p.wt}}
const mi=m=>+m.slice(0,4)*12+ +m.slice(5,7);
const LN=c=>c==='op'||c==='non'||c==='int',TN={op:'Operating',non:'Non-operating',int:'Internal transfer'},lt=(a,l)=>l.t||a.cls,intAmt=a=>a&&LN(a.cls)?sum(a.lines.filter(l=>lt(a,l)==='int'),l=>+l.amt||0):0,mixed=a=>a&&LN(a.cls)&&a.lines.some(l=>lt(a,l)!==a.cls);
const nameKey=x=>(x||'').toUpperCase().replace(/[^A-Z ]/g,' ').replace(/\s+/g,' ').trim();
const payeeOf=b=>{const s=(b.p||'').split('/'),n=/IMPS/.test(s[0])?s[3]:s[1];return nameKey(n)};
const payeeScore=(pe,nm)=>{pe=nameKey(pe);nm=nameKey(nm);if(!pe||!nm)return 0;if(nm===pe)return 4;if(pe.length>=5&&nm.startsWith(pe))return 3;if(nm.length>=5&&pe.startsWith(nm))return 3;const f=nm.split(' ')[0];if(f.length>=4&&pe.startsWith(f))return 2;return 0};
const isCardPay=b=>/YESBANKCARD|CREDIT ?CARD/i.test(b.p||'');

const CURFY=(()=>{const d=new Date(Date.now()+5.5*3600e3),y=d.getUTCFullYear(),s0=d.getUTCMonth()+1>=4?y:y-1,t=n=>String(n%100).padStart(2,'0');return 'FY'+t(s0)+'-'+t(s0+1)})();
let S={v:'banking',acct:'bank',bfy:CURFY,m:'',dir:'all',st:'all',q:'',page:0,basis:'accrual',scope:'op',etab:'month',efy:CURFY,eq:'',em:'',edone:false,ctab:'txn',cst:'all',pfy:CURFY,pm:'',pbu:'',pst:'all',pq:'',ptab:'reg',palloc:'bu'};
const serM=a=>JSON.stringify(a),serC=c=>JSON.stringify([c.bu,c.dept,c.cat,c.am,c.paid,c.note,c.split||null,c.gst||0]),PF=['base','allow','gross','tds','ret','epf','erpf','pt','lwf','oded','adv','rel','net','ctc','rett','split','bank','nc','rem','bu'],serP=p=>JSON.stringify(PF.map(k=>p[k]??null));
let SNAP={m:{},c:{},p:{}};
function snapshot(){SNAP={m:{},c:{},p:{}};for(const id in ALLOC)SNAP.m[id]=serM(ALLOC[id]);for(const c of CARD)SNAP.c[c.id]=serC(c);for(const p of PAY)SNAP.p[p.id]=serP(p)}
const isHist=b=>false;
const dbid=id=>id?BANK[id-1].dbid:null;
function sync(){const out={maps:[],cards:[],pays:[],opts:NEWOPT.splice(0),notes:Object.entries(NOTEQ).map(([page,body])=>({page,body}))};for(const k in NOTEQ)delete NOTEQ[k];
  for(const id of new Set([...Object.keys(SNAP.m),...Object.keys(ALLOC)])){const cur=ALLOC[id]?serM(ALLOC[id]):null;if(cur!==(SNAP.m[id]??null))out.maps.push({bank:dbid(+id),map:ALLOC[id]||null})}
  for(const c of CARD)if(serC(c)!==SNAP.c[c.id])out.cards.push({id:c.id,bu:c.bu,dept:c.dept,cat:c.cat,am:c.am,paid:dbid(c.paid),note:c.note,gst:+c.gst||0,split:c.split||null});
  for(const p of PAY)if(serP(p)!==SNAP.p[p.id]){const o={id:p.id};PF.forEach(k=>o[k]=p[k]??null);o.bank=dbid(p.bank);out.pays.push(o)}
  if(!out.maps.length&&!out.cards.length&&!out.pays.length&&!out.opts.length&&!out.notes.length)return;snapshot();
  API.save(out).then(()=>{},err=>toast('Not saved: '+(err.message||'connection problem')+' — reload and try again'))}
const DK=[['fee','Fee receipt (revenue)','#0F7A45'],['internal','Internal transfer (not revenue)','#6B7388'],['transfer','Other transfer (not revenue)','#6B7388'],['tax','Tax refund (not revenue)','#6B7388'],['interest','Interest (not revenue)','#6B7388'],['loan','Loan or capital (not revenue)','#6B7388'],['other','Other (not revenue)','#6B7388']],DKM=Object.fromEntries(DK.map(x=>[x[0],x])),isRz=b=>/razorpay/i.test(b.p||''),isDirect=b=>b.dep>0&&!isRz(b);
const toast=t=>{const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(e._t);e._t=setTimeout(()=>e.hidden=true,3000)};
function sel(id,label,opts,val,on){return `<label class="sel ${on?'on':''}" for="${id}"><span>${label}</span><select id="${id}">${opts.map(([v,l])=>`<option value="${esc(v)}"${String(v)===String(val)?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`}
const monthOpts=[['','All months'],...MONTHS.map(m=>[m,ml(m)])];
const fyOf=d=>{const y=+d.slice(0,4),s=+d.slice(5,7)>=4?y:y-1;return `FY${String(s).slice(2)}-${String(s+1).slice(2)}`},fyLabel=f=>f==='all'?'All years':`FY 20${f.slice(2,4)}-${f.slice(5)}`;
const FYS=[...new Set([CURFY,...BANK.map(b=>fyOf(b.d))])].sort().reverse();
const fyOpts=[...FYS.map(f=>[f,fyLabel(f)]),['all','All years']];
const opt=(list,v,blank)=>(blank?`<option value="">${blank}</option>`:'')+list.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
const POOL='Shared pool',META_CAT='Meta Advertising',META_BU='Meta wallet',META=DATA.META||[],RZ=DATA.RZ||[];
const isMeta=x=>x&&x.cat===META_CAT;
// Meta top-ups: cash is the month the money left the bank (a card top-up counts when the card bill is paid); key = cash month|spend month
const metaFund=()=>{const f={},add=(cm,am,x,src)=>{if(!cm)return;const k=cm+'|'+am+'|'+src;f[k]=(f[k]||0)+x};for(const [id,a] of Object.entries(ALLOC))if(a&&(a.cls==='op'||a.cls==='non')&&BANK[id-1])for(const l of a.lines||[])if(isMeta(l))add(mo(BANK[id-1].d),l.am,+l.amt||0,'bank');for(const c of CARD)if(isMeta(c)){const pb=c.paid?BANK[c.paid-1]:null;add(pb?mo(pb.d):null,c.am,c.dr-c.cr,'card')}return f};
const metaTot=r=>{const t=Math.round(r.rows.reduce((a,x)=>a+(+x.amt||0),0)*100)/100;const g=r.gst!=null?+r.gst:Math.round(t*r.rate/(100+r.rate)*100)/100;return{t,g}};
const vendC=c=>{const p=(c.p||'');if(/meta|facebook/i.test(p))return 'Meta';if(/zoho/i.test(p))return 'Zoho';if(/openai|chatgpt/i.test(p))return 'OpenAI';if(/anthropic|claude/i.test(p))return 'Anthropic';if(/google/i.test(p))return 'Google';return p.replace(/^(PYU\*|RAZ\*|PAYU\*)/i,'').split(/\s+/).slice(0,2).join(' ')||'Other'};
const vendB=b=>{const p=(b.p||'');if(/facebook|meta/i.test(p))return 'Meta';if(/zoho/i.test(p))return 'Zoho';if(/openai/i.test(p))return 'OpenAI';return p.replace(/^(NFT|FN|TO)[\/\s]*/i,'').split(/[\/\s]+/).slice(0,2).join(' ')||'Other'};
const buOpts=v=>v===META_BU?opt([META_BU],v,''):opt([POOL,...BUS],v,'Choose…'),deptOpts=v=>v===POOL?opt([POOL],v,'Choose…'):v===META_BU?opt([META_BU],v,''):dOpt(v);
const pSplitOk=c=>Array.isArray(c.split)&&c.split.length&&spSum(c.split)===100;
const bankPool=()=>{const out=[];for(const [id,a] of Object.entries(ALLOC)){if(!(a.cls==='op'||a.cls==='non')||!BANK[id-1])continue;const b=BANK[id-1];(a.lines||[]).forEach((l,i)=>{if(l.bu!==POOL)return;out.push(Object.defineProperties({src:'bank',id:'B'+id+'.'+i,d:b.d,p:b.p,dr:+l.amt||0,cr:0,cat:l.cat,am:l.am,bu:POOL},{split:{get:()=>l.split,set:v=>{l.split=v},enumerable:true},gst:{get:()=>l.gst,set:v=>{l.gst=v},enumerable:true}}))})}return out};
const poolGroups=()=>{const m={};[...CARD.filter(c=>c.bu===POOL),...bankPool()].filter(c=>!isMeta(c)).forEach(c=>{const k=(c.cat||'')+'|'+(c.am||'');(m[k]=m[k]||{key:k,cat:c.cat||'No category',am:c.am,cs:[]}).cs.push(c)});return Object.values(m).map(g=>({...g,amt:r2(sum(g.cs,c=>c.dr-c.cr)),done:g.cs.every(pSplitOk),sp:(g.cs.find(pSplitOk)||{}).split})).sort((a,b)=>(a.am||'')<(b.am||'')?1:-1)};
const catOpts=v=>opt(v&&!CATS.includes(v)?[...CATS,v]:CATS,v||'','Choose…')+'<option value="__add">＋ Add new category…</option>';
const amOpts=v=>['2026-02','2026-03',...FYM].map(m=>`<option value="${m}"${m===v?' selected':''}>${ml(m)}</option>`).join('');
const hh=(ic,t,tag)=>`<div class="hh"><span class="ic" aria-hidden="true">${ic}</span><h2>${t}</h2>${tag?`<span class="tg">${tag}</span>`:''}</div>`;
const kmx=items=>`<div class="km">${items.map(([l,v,s])=>`<div><span>${l}</span><b>${v}${s?`<small>${s}</small>`:''}</b></div>`).join('')}</div>`;
const tabs=(key,list)=>`<div class="seg">${list.map(([k,l])=>`<button type="button" data-tab="${key}:${k}" class="${S[key]===k?'on':''}">${l}</button>`).join('')}</div>`;
const PAL=['#172F82','#00C3FF','#E05AA0','#E5A23A','#8E74E6','#14A38B','#9AA6BF'];
const topN=(arr,n=5)=>arr.length<=n?arr:arr.slice(0,n).concat([['Other',sum(arr.slice(n),x=>x[1])]]);
function ring(segs,center,sub){const tot=sum(segs,s=>s.v)||1,R=70,C=2*Math.PI*R;let off=0,o=`<svg viewBox="0 0 180 180" role="img" aria-label="${esc(sub)}"><circle cx="90" cy="90" r="${R}" fill="none" stroke="#EDF0F6" stroke-width="18"/>`;
  segs.forEach(s=>{const l=s.v/tot*C;if(l>0.5)o+=`<circle cx="90" cy="90" r="${R}" fill="none" stroke="${s.c}" stroke-width="18" stroke-dasharray="${Math.max(0.5,l-1.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"><title>${esc(s.n)}: ${W(s.v)}</title></circle>`;off+=l});
  return `<div class="ring">${o}</svg><div><b>${center}</b><span>${sub}</span></div></div>`}
const legend=segs=>{const t=sum(segs,s=>s.v)||1;return `<div class="lg">${segs.map(s=>`<div><i style="background:${s.c}"></i><span>${esc(s.n)}</span><b>${W(s.v)}</b><small>${pct(s.v/t)}</small></div>`).join('')}</div>`};
const rbars=(arr,lim=6)=>{const mx=Math.max(1,...arr.map(x=>x[1])),t=sum(arr,x=>x[1])||1;return arr.length?`<div class="rb">${arr.slice(0,lim).map(([k,v],i)=>`<div><div class="t"><span>${esc(k)}</span><b>${W(v)}</b></div><div class="tr"><div style="width:${Math.max(2,v/mx*100)}%;background:${PAL[i%PAL.length]}">${i===0?`<em>${pct(v/t)}</em>`:''}</div></div></div>`).join('')}</div>`:'<div class="small muted" style="margin-top:14px">Nothing mapped yet.</div>'};
function bars(cats,series,H=260,Wd=1100){const L=62,R=10,T=10,B=26;let mx=1;series.forEach(s=>s.v.forEach(x=>{if(x>mx)mx=x}));const p=Math.pow(10,Math.floor(Math.log10(mx))),n=mx/p;mx=(n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p;
  const iw=Wd-L-R,ih=H-T-B,gw=iw/cats.length,bw=Math.min(24,gw*.72/series.length),y=v=>T+ih-v/mx*ih,s2=v=>v>=1e7?`₹${(v/1e7).toFixed(1)}Cr`:v>=1e5?`₹${(v/1e5).toFixed(1)}L`:v>=1e3?`₹${Math.round(v/1e3)}k`:`₹${v}`;
  let o=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Monthly chart">`;for(let t=0;t<=4;t++){const v=mx*t/4;o+=`<line x1="${L}" x2="${Wd-R}" y1="${y(v)}" y2="${y(v)}" stroke="#E8ECF6"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="#7A8196">${s2(v)}</text>`}
  cats.forEach((c,i)=>{const cx=L+gw*i+gw/2;o+=`<text x="${cx}" y="${H-8}" text-anchor="middle" font-size="11.5" fill="#46506F">${c}</text>`;series.forEach((s,j)=>{const v=s.v[i];if(!v||v<0)return;const x=cx-series.length*bw/2+j*bw;o+=`<rect x="${x}" y="${y(v)}" width="${bw-3}" height="${T+ih-y(v)}" rx="3" fill="${s.c}"><title>${c} · ${s.n}: ${W(v)}</title></rect>`})});
  return o+`</svg><div class="legend">${series.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')}</div>`}

// ---------- derived numbers shared by every module ----------
const advGiven=sid=>sum(Object.entries(ALLOC).filter(([,a])=>a.cls==='adv'&&a.sid===sid),([id])=>BANK[id-1].wd)+sum(Object.values(ALLOC).filter(a=>a.advx&&a.advx.sid===sid),a=>a.advx.amt);
// A salary advance is mapped to the payroll month(s) it is recovered from (ALLOC[bank].advm). Those payslips then owe that much less.
let _am=null;
const advMap=()=>{if(_am)return _am;_am={};for(const a of Object.values(ALLOC))if(a.cls==='adv'&&a.sid&&a.advm)for(const x of a.advm){const k=a.sid+'|'+x.m;_am[k]=(_am[k]||0)+(+x.amt||0)}return _am};
const advAuto=p=>advMap()[p.sid+'|'+p.m]||0,advX=p=>p.net>0?Math.min(+p.net,Math.max(0,r2(advAuto(p)-(+p.adv||0)))):0,advE=p=>(+p.adv||0)+advX(p),netDue=p=>r2((p.net||0)-advX(p));
const advRec=sid=>sum(PAY.filter(p=>p.sid===sid),advE);
// A payslip can be paid in parts: each bank payment records how much of the payslip it settles (ALLOC[bank].pamt[payslip]).
let _pm=null;
const payMap=()=>{if(_pm)return _pm;_pm={};for(const [k,x] of Object.entries(ALLOC))if(x.cls==='pay')for(const i of x.pay){_pm[i]=(_pm[i]||0)+(x.pamt&&x.pamt[i]!=null?+x.pamt[i]:PAYX[i]?netDue(PAYX[i]):0)}return _pm};
const payApp=(p,except)=>{if(except===undefined)return r2(payMap()[p.id]||0);return r2(sum(Object.entries(ALLOC).filter(([k,x])=>x.cls==='pay'&&+k!==except&&x.pay.includes(p.id)),([,x])=>x.pamt&&x.pamt[p.id]!=null?+x.pamt[p.id]:netDue(p)))};
const payBal=(p,except)=>r2(netDue(p)-payApp(p,except));
const payPaid=p=>Math.min(netDue(p),payApp(p));
// every expense line, with an accrual month and (if paid) a cash month
// GST inside a payment is booked once, to Chapterone Academy · Finance & Statutory Compliance · GST; the rest stays with its own vertical, department and category (the total is unchanged). sb/sd/sc remember where the GST came from, for the GST report.
const GST_BU='Chapterone Academy',GST_DEPT='Finance & Statutory Compliance',GST_CAT='GST';
function lines(){const out=[];for(const l of rawLines()){const g=r2(+l.gst||0),a=+l.amt||0;if(g>0&&a>=g){out.push({...l,amt:r2(a-g),gst:0,sgst:g});out.push({...l,bu:GST_BU,dept:GST_DEPT,cat:GST_CAT,amt:g,gst:0,g:1,sb:l.bu,sd:l.dept,sc:l.cat})}else out.push({...l,gst:0,sgst:0})}return out}
function rawLines(){const out=[];
  for(const [id,a] of Object.entries(ALLOC)){if(a.cls==='dep')continue;const b=BANK[id-1],cm=mo(b.d);
    if(LN(a.cls))for(const l of a.lines){if(isMeta(l))continue;const lt_=l.t||a.cls,bs={k:lt_==='op'?'op':'non',cat:l.cat,am:l.am,cm,note:l.note||'',int:lt_==='int',v:(l.note&&l.note.trim())||vendB(b)},amt=+l.amt||0,gs=+l.gst||0;if(l.bu===POOL){if(pSplitOk(l)){for(const x of l.split)out.push({...bs,bu:x.bu,dept:x.dept,amt:amt*(+x.pct)/100,gst:gs*(+x.pct)/100})}else out.push({...bs,bu:'Unassigned',dept:'Pool not split',amt,gst:gs})}else out.push({...bs,bu:l.bu,dept:l.dept,amt,gst:gs})}
    if(a.cls==='pay'){const ps=a.pay.map(i=>PAYX[i]),wt=p=>a.pamt&&a.pamt[p.id]!=null?+a.pamt[p.id]:netDue(p),t=sum(ps,wt)||1,xAmt=(a.advx?a.advx.amt:0)+sum(a.xl||[],l=>+l.amt||0),paidAmt=b.wd-xAmt;
      for(const l of (a.xl||[]))out.push({k:a.xk==='non'?'non':'op',bu:l.bu,dept:l.dept,cat:l.cat,am:l.am,cm,amt:+l.amt||0});
      if(!ps.length)out.push({k:'pay',bu:'Unassigned',dept:'Payroll (not linked)',cat:'Payroll',am:null,cm,amt:paidAmt,cashOnly:1});
      for(const p of ps)for(const l of (a.psplit&&a.psplit[p.id])||p.split)out.push({k:'pay',bu:l.bu,dept:l.dept,cat:'Payroll',am:null,cm,pm:p.m,amt:paidAmt*wt(p)/t*(+l.pct||0)/100,cashOnly:1})}
    if(a.cls==='adv'||a.advx)out.push({k:'pay',isAdv:1,bu:EMP[a.sid||a.advx.sid]?.bu||'Unassigned',dept:'Salary advance',cat:'Salary advance',am:null,cm,amt:a.cls==='adv'?b.wd:a.advx.amt,cashOnly:1});
  }
  // payroll accrual comes from the register itself (cost of the month = gross pay)
  for(const p of PAY)if(p.fy==='FY26-27'&&!p.nc&&p.gross)for(const l of p.split)out.push({k:'pay',bu:l.bu,dept:l.dept,cat:'Payroll',am:p.m,cm:null,amt:p.gross*(+l.pct||0)/100,accOnly:1});
  // card purchases: accrual in their accrual month, cash when the bank paid the bill
  for(const c of CARD){if(isMeta(c))continue;const amt=c.dr-c.cr,pb=c.paid?BANK[c.paid-1]:null,cp=cardParts(c),pc=o=>{if(!cp){out.push(o);return}out.push({...o,cm:null,accOnly:1});for(const q of cp)out.push({...o,am:null,cm:q.cm,amt:o.amt*q.f,gst:(o.gst||0)*q.f,cashOnly:1})};if(c.bu===POOL){if(pSplitOk(c)){for(const l of c.split)pc({k:'cardp',bu:l.bu,dept:l.dept,cat:c.cat||'Not mapped',am:c.am,cm:pb?mo(pb.d):null,amt:amt*(+l.pct)/100,gst:(+c.gst||0)*(+l.pct)/100,note:c.note||'',v:vendC(c)})}else pc({k:'cardp',bu:'Unassigned',dept:'Pool not split',cat:c.cat||'Not mapped',am:c.am,cm:pb?mo(pb.d):null,amt,gst:+c.gst||0,note:c.note||'',v:vendC(c)});continue}pc({k:'cardp',bu:c.bu||'Unassigned',dept:c.dept||'Not mapped',cat:c.cat||'Not mapped',am:c.am,cm:pb?mo(pb.d):null,amt,gst:+c.gst||0,note:c.note||'',v:vendC(c)})}
  // Facebook wallet: Meta Advertising top-ups are not expenses themselves. Accrual = Meta's spend of the month (GST included) split by vertical and department;
  // cash = the month's top-ups split in the same proportions.
  const FD=metaFund(),MM=Object.fromEntries(META.map(r=>[r.m,r]));
  const FS={};for(const [k,F] of Object.entries(FD)){const [,am,src]=k.split('|');(FS[am]=FS[am]||{card:0,bank:0})[src]+=F}
  for(const r of META){const T=metaTot(r),fs=FS[r.m]||{card:0,bank:0},ft=fs.card+fs.bank,cs=ft>0?fs.card/ft:0;for(const x of r.rows){if(!(+x.amt))continue;const b={k:'op',bu:x.bu||'Unassigned',dept:x.dept||'Not mapped',cat:META_CAT,am:r.m,cm:null,note:'Facebook wallet',v:'Meta',accOnly:1},a=+x.amt,g=T.t?T.g*a/T.t:0;if(cs>0)out.push({...b,amt:a*cs,gst:g*cs,src:'card'});if(cs<1)out.push({...b,amt:a*(1-cs),gst:g*(1-cs)})}}
  for(const [k,F] of Object.entries(FD)){if(!F)continue;const [m,am,src]=k.split('|'),sc=src==='card'?{src:'card'}:{},r=MM[am],T=r?metaTot(r):null;
    if(r&&T.t>0){for(const x of r.rows){if(!(+x.amt))continue;const sh=F*(+x.amt)/T.t;out.push({k:'op',bu:x.bu||'Unassigned',dept:x.dept||'Not mapped',cat:META_CAT,am:null,cm:m,amt:sh,gst:sh*T.g/T.t,note:'Facebook wallet',v:'Meta',cashOnly:1,...sc})}}
    else out.push({k:'op',bu:'Unassigned',dept:'Meta spend not entered',cat:META_CAT,am:null,cm:m,amt:F,gst:0,note:'Facebook wallet',v:'Meta',cashOnly:1,...sc})}
  // Razorpay charges are deducted from each settlement, so the bank never shows them: booked once, from the Razorpay report (fee incl. GST; lines() splits the GST out).
  // Razorpay charges are deducted at source. The total (fee incl. GST) is booked once a month, in two parts:
  // the gateway fee excl. GST as "Razorpay Charges" and the GST on it as "Razorpay GST", both Chapterone Academy · Finance.
  for(const x of RZ){const tot=+x.fee||0;if(!tot)continue;const g=r2(+x.gst||0),f=r2(tot-g),b={k:'op',bu:'Chapterone Academy',dept:'Finance & Statutory Compliance',am:x.m,cm:x.m,gst:0,note:'Razorpay · deducted at source',v:'Razorpay'};if(f>0)out.push({...b,cat:'Razorpay Charges',amt:f});if(g>0)out.push({...b,cat:'Razorpay GST',amt:g})}
  return out}

// ================= BANKING =================
function banking(){
  const rows=BANK.filter(b=>(S.bfy==='all'||fyOf(b.d)===S.bfy)&&(!S.m||mo(b.d)===S.m)),wdr=rows.filter(b=>b.wd);
  const bMonths=[...new Set(BANK.filter(b=>S.bfy==='all'||fyOf(b.d)===S.bfy).map(b=>mo(b.d)))].sort();
  const dep=sum(rows,b=>b.dep),wd=sum(wdr,b=>b.wd),net=dep-wd,last=rows[rows.length-1];
  const by=k=>sum(wdr.filter(b=>ALLOC[b.id]?ALLOC[b.id].cls===k:k==='un'),b=>b.wd);
  const nUn=wdr.filter(b=>!ALLOC[b.id]).length;
  const parts=[...CLS.map(([k,n,c])=>({k,n,c,v:by(k)})),{k:'un',n:'Unmapped',c:'#DCE1EC',v:by('un')}];
  const mD=MONTHS.map(m=>{const r=BANK.filter(b=>mo(b.d)===m);return {m,dep:sum(r,b=>b.dep),wd:sum(r,b=>b.wd)}});
  let list=rows.filter(b=>S.dir==='all'||(S.dir==='wd'?b.wd:b.dep));
  if(S.st==='un')list=list.filter(b=>(b.wd||isDirect(b))&&!ALLOC[b.id]);else if(S.st==='mapped')list=list.filter(b=>ALLOC[b.id]);else if(S.st!=='all')list=list.filter(b=>ALLOC[b.id]&&ALLOC[b.id].cls===S.st);
  if(S.q){const q=S.q.toLowerCase();list=list.filter(b=>(b.p||'').toLowerCase().includes(q)||String(b.wd||b.dep).includes(q)||(b.ref||'').toLowerCase().includes(q))}
  list=list.slice().reverse();const per=40,pages=Math.max(1,Math.ceil(list.length/per));S.page=Math.min(S.page,pages-1);const pg=list.slice(S.page*per,S.page*per+per);
  const period=S.m?ml(S.m):bMonths.length?`${ml(bMonths[0])} – ${ml(bMonths[bMonths.length-1])}`:fyLabel(S.bfy);
  const descr=(b,a)=>{if(!a)return '';if(a.cls==='dep')return esc(a.note||'');if(LN(a.cls))return (a.cls==='int'&&a.purpose?`<b>${esc(a.purpose)}</b> · `:'')+(mixed(a)?`<b>${['op','non','int'].filter(x=>a.lines.some(l=>lt(a,l)===x)).map(x=>TN[x]+' '+W2(sum(a.lines.filter(l=>lt(a,l)===x),l=>+l.amt||0))).join(' + ')}</b> · `:'')+(a.lines.length>1?`<b>${a.lines.length} splits</b> · ${[...new Set(a.lines.map(l=>l.dept))].join(', ')}`:`${esc(a.lines[0].bu)} · ${esc(a.lines[0].dept)} · ${esc(a.lines[0].cat)}${a.lines[0].note?' · <i>'+esc(a.lines[0].note)+'</i>':''}${+a.lines[0].gst?' · GST '+W2(+a.lines[0].gst):''}`);
    if(a.cls==='pay')return a.pay.length?`${a.pay.length===1?esc(PAYX[a.pay[0]].name)+' · '+ml(PAYX[a.pay[0]].m):a.pay.length+' payslips'}${a.advx?` · +${W(a.advx.amt)} advance`:''}${a.xl&&a.xl.length?` · +${W(sum(a.xl,l=>+l.amt))} ${a.xk==='non'?'non-operating':'expense'}`:''}`:'<span class="neg">No payslip linked</span>';
    if(a.cls==='card')return a.stm?a.stm.map(x=>`${gName(x.grp)} · ${W2(x.amt)}`).join('<br>'):`${a.cards.length} card transactions · ${[...new Set(a.cards.map(i=>CARDX[i].grp.replace('YESBANK-','')))].join(', ')}${a.adj?` · <span class="muted">${a.adj>0?'+':'−'}${W2(Math.abs(a.adj))} difference</span>`:''}`;
    if(a.cls==='adv')return `Advance to ${esc(EMP[a.sid]?.name||'—')}${a.advm&&a.advm.length?' · recovered '+a.advm.map(x=>ml(x.m)+' '+W2(x.amt)).join(', '):''}`;return esc(a.note||'')};
  return `<div class="bar"><h1>Banking</h1><div class="filters">${sel('f-acc','Account',[['llp','LLP · Federal Bank ··6093']],'llp',1)}${sel('f-fy','Fiscal year',fyOpts,S.bfy,1)}${sel('f-m','Month',[['','All months'],...bMonths.map(m=>[m,ml(m)])],S.m,!!S.m)}</div></div>
  ${(()=>{const f=rows[0],open=f?f.bal-f.dep+f.wd:0,close=last?last.bal:0,nM=new Set(rows.map(b=>mo(b.d))).size||1;
    const fyRows=BANK.filter(b=>S.bfy==='all'||fyOf(b.d)===S.bfy),M=bMonths.map(m=>{const r=fyRows.filter(b=>mo(b.d)===m);return {m,dep:sum(r,b=>b.dep),wd:sum(r,b=>b.wd),bal:r.length?r[r.length-1].bal:null}});
    const ci=S.m?bMonths.indexOf(S.m):-1,pv=ci>0?M[ci-1]:null;
    const dlt=(cur,prev,goodUp)=>{if(prev==null||!prev)return '';const g=cur/prev-1,good=goodUp?g>=0:g<=0;return `<span class="kd ${good?'up':'dn'}">${g>=0?'▲':'▼'} ${pct(Math.abs(g))}</span><span class="kv">vs ${mm(pv.m)}</span>`};
    const spark=(vals,neg)=>{const n=vals.length;if(n<2)return '';const Wd=220,H=44,mx=Math.max(...vals),mn=Math.min(0,...vals),rg=(mx-mn)||1,x=i=>i*(Wd/(n-1)),y=v=>H-3-(v-mn)/rg*(H-8);
      const d=vals.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');const sel=S.m?bMonths.indexOf(S.m):n-1;
      return `<svg class="ksp" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" aria-hidden="true">${neg&&mn<0?`<line x1="0" x2="${Wd}" y1="${y(0)}" y2="${y(0)}" stroke="#D5DBE8" stroke-dasharray="3 3"/>`:''}<path d="${d}L${Wd},${H}L0,${H}Z" fill="#13296F" opacity=".06"/><path d="${d}" fill="none" stroke="#13296F" stroke-width="1.8" vector-effect="non-scaling-stroke"/>${sel>=0?`<circle cx="${x(sel)}" cy="${y(vals[sel])}" r="3.2" fill="#13296F"/>`:''}</svg>`};
    const kpi=(label,val,foot,delta,sp)=>`<div class="kp"><div class="kl">${label}</div><div class="kn">${val}</div><div class="kf">${delta||`<span class="kv">${foot}</span>`}</div>${sp}</div>`;
    const payee=b=>{const s=b.p.split('/');if(/OPENAI/.test(b.p))return 'OpenAI (ChatGPT)';if(/YESBANKCARD/.test(b.p))return 'Yes Bank card bill';if(s[1]==='SHP')return ((s[3]||'').split('_')[0].trim())||'Online merchant';if(s[0]==='CHRG')return 'Bank charges';return (s[1]||b.p).trim()};
    const grp=(arr,f,v)=>{const m={};arr.forEach(b=>{const k=f(b);(m[k]=m[k]||{v:0,n:0}).v+=v(b);m[k].n++});return Object.entries(m).map(([k,o])=>[k,o.v,o.n]).sort((a,b)=>b[1]-a[1])};
    const src=b=>/RAZORPAY/.test(b.p)?'Razorpay settlements':b.t.trim()==='UPI'?'UPI receipts':b.t.trim()==='IMPS'?'IMPS transfers':b.t.trim()==='MB'?'Mobile banking':'Other transfers';
    const lo=rows.reduce((a,b)=>!a||b.bal<a.bal?b:a,null),hi=rows.reduce((a,b)=>!a||b.bal>a.bal?b:a,null),big=wdr.reduce((a,b)=>!a||b.wd>a.wd?b:a,null),r=wd/(dep||1);
    const srcs=grp(rows.filter(b=>b.dep),src,b=>b.dep),pays=grp(wdr,payee,b=>b.wd).slice(0,8);
    const wparts=parts.filter(p=>p.v);
    const tbl=(head,list,tot)=>`<table class="ptab"><thead><tr>${head.map((h,i)=>`<th class="${i>1?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${list.map(([k,v,n],i)=>`<tr><td class="rk">${i+1}</td><td><div class="pn">${esc(k)}</div><div class="pbar"><i style="width:${Math.max(1.5,v/(list[0][1]||1)*100)}%"></i></div></td><td class="num">${n}</td><td class="num"><b>${W(v)}</b></td><td class="num muted">${pct(v/(tot||1))}</td></tr>`).join('')}</tbody></table>`;
    return `<div class="row" style="align-items:center;margin-bottom:12px"><div class="acts"><span class="upd"><i></i>${UPD}</span><span class="small muted">${period} · ${rows.length} transactions</span></div><div class="acts"><button class="btn ghost" type="button" data-act="import">＋ Import statement</button>${nUn?`<button class="btn" type="button" data-act="start">Start mapping · ${nUn} left →</button>`:''}</div></div>
    <div class="kps">
      ${kpi('Deposits',W(dep),`${rows.filter(b=>b.dep).length} credits · avg ${sh(dep/nM)} / month`,pv?dlt(dep,pv.dep,1):'',spark(M.map(x=>x.dep)))}
      ${kpi('Withdrawals',W(wd),`${wdr.length} debits · avg ${sh(wd/nM)} / month`,pv?dlt(wd,pv.wd,0):'',spark(M.map(x=>x.wd)))}
      ${kpi('Net cash flow',`<span class="${net>=0?'pos':'neg'}">${net>=0?'+':'−'}${W(Math.abs(net))}</span>`,`Withdrawals are ${pct(r)} of deposits`,'',spark(M.map(x=>x.dep-x.wd),1))}
      ${kpi('Closing balance',W(close),`Opening ${W(open)} · ${last?fd(last.d):''}`,'',spark(M.map(x=>x.bal||0)))}
    </div>
    <div class="g2">
      <div class="card pad">${hh('≡','Cash summary',period)}
        <table class="stmt"><tbody>
          <tr class="sub"><td>Opening balance</td><td class="num">${W(open)}</td></tr>
          <tr class="grp"><td>Deposits</td><td class="num pos">+${W(dep)}</td></tr>
          ${srcs.map(([k,v])=>`<tr class="ln"><td>${esc(k)}</td><td class="num">${W(v)}</td></tr>`).join('')}
          <tr class="grp"><td>Withdrawals</td><td class="num neg">−${W(wd)}</td></tr>
          ${wparts.map(p=>`<tr class="ln"><td><i class="sw" style="background:${p.c}"></i>${p.n}</td><td class="num">${W(p.v)}</td></tr>`).join('')}
          <tr class="sub"><td>Net cash flow</td><td class="num ${net>=0?'pos':'neg'}">${net>=0?'+':'−'}${W(Math.abs(net))}</td></tr>
          <tr class="tot2"><td>Closing balance</td><td class="num">${W(close)}</td></tr>
        </tbody></table></div>
      <div class="card pad">${hh('◎','Key metrics',period)}${kmx([
        ['Average deposits / month',W(dep/nM),''],
        ['Average withdrawals / month',W(wd/nM),''],
        ['Withdrawals to deposits',pct(r),r>1?'Spending more than received':r>.85?'Close to break-even':'Healthy surplus'],
        ['Lowest balance',W(lo?lo.bal:null),lo?fd(lo.d)+' '+lo.d.slice(0,4):''],
        ['Highest balance',W(hi?hi.bal:null),hi?fd(hi.d)+' '+hi.d.slice(0,4):''],
        ['Largest withdrawal',W(big?big.wd:null),big?esc(payee(big))+' · '+fd(big.d):''],
        ['Mapped withdrawals',`${wdr.length-nUn} / ${wdr.length}`,pct((wd-by('un'))/(wd||1))+' of value']])}</div>
    </div>
    <div class="g2" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)">
      <div class="card pad">${hh('↘','Top payees',period)}${tbl(['#','Payee','Txns','Amount','Share'],pays,wd)}</div>
      <div class="card pad">${hh('↙','Deposit sources',period)}${tbl(['#','Source','Txns','Amount','Share'],srcs,dep)}</div>
    </div>`})()}
  <div class="card pad" style="margin-top:14px">${hh('↗','Deposits vs withdrawals',fyLabel(S.bfy))}${(()=>{const cats=MONTHS.map(mm),ser=[{n:'Deposits',c:'#0F8A4F',v:mD.map(x=>x.dep)},{n:'Withdrawals',c:'#C4332B',v:mD.map(x=>x.wd)}],Wd=1100,H=280,L=62,R=16,T=24,B=28;
    let mx=1;ser.forEach(s=>s.v.forEach(v=>{if(v>mx)mx=v}));const p=Math.pow(10,Math.floor(Math.log10(mx))),q=mx/p;mx=(q<=1?1:q<=2?2:q<=2.5?2.5:q<=5?5:10)*p;
    const iw=Wd-L-R,ih=H-T-B,gx=i=>L+iw*(cats.length>1?i/(cats.length-1):.5),gy=v=>T+ih-v/mx*ih,s2=v=>v>=1e7?`₹${(v/1e7).toFixed(1)}Cr`:v>=1e5?`₹${(v/1e5).toFixed(1)}L`:v>=1e3?`₹${Math.round(v/1e3)}k`:`₹${v}`;
    const path=v=>v.map((y,i)=>{const x=gx(i),yy=gy(y);if(!i)return `M${x},${yy}`;const px=gx(i-1),py=gy(v[i-1]),cx=(px+x)/2;return `C${cx},${py} ${cx},${yy} ${x},${yy}`}).join('');
    let o=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Deposits and withdrawals by month"><defs>${ser.map((s,j)=>`<linearGradient id="dvw${j}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${s.c}" stop-opacity=".28"/><stop offset="1" stop-color="${s.c}" stop-opacity="0"/></linearGradient>`).join('')}</defs>`;
    for(let t=0;t<=4;t++){const v=mx*t/4;o+=`<line x1="${L}" x2="${Wd-R}" y1="${gy(v)}" y2="${gy(v)}" stroke="#E8ECF6"/><text x="${L-8}" y="${gy(v)+4}" text-anchor="end" font-size="11" fill="#7A8196">${s2(v)}</text>`}
    cats.forEach((c,i)=>{o+=`<text x="${gx(i)}" y="${H-8}" text-anchor="middle" font-size="11.5" fill="${MONTHS[i]===S.m?'#13296F':'#46506F'}" font-weight="${MONTHS[i]===S.m?700:400}">${c}</text>`});
    ser.forEach((s,j)=>{const d=path(s.v);o+=`<path d="${d}L${gx(s.v.length-1)},${T+ih}L${gx(0)},${T+ih}Z" fill="url(#dvw${j})"/><path d="${d}" fill="none" stroke="${s.c}" stroke-width="3" stroke-linecap="round"/>`;
      s.v.forEach((v,i)=>{o+=`<circle cx="${gx(i)}" cy="${gy(v)}" r="5" fill="#fff" stroke="${s.c}" stroke-width="2.5"><title>${cats[i]} · ${s.n}: ${W(v)}</title></circle>`})});
    mD.forEach((x,i)=>{const n=x.dep-x.wd;o+=`<text x="${gx(i)}" y="${Math.min(gy(x.dep),gy(x.wd))-12}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${n>=0?'#0F8A4F':'#C4332B'}">${n>=0?'+':'−'}${s2(Math.abs(Math.round(n)))}</text>`});
    return o+`</svg><div class="legend">${ser.map(s=>`<span><i style="background:${s.c}"></i>${s.n}</span>`).join('')}<span class="muted">Label above each month = net movement</span></div>`})()}</div>
  ${(()=>{const k5=(l,v,f)=>`<div class="kp"><div class="kl">${l}</div><div class="kn">${v}</div><div class="kf"><span class="kv">${f}</span></div></div>`,dr=rows.filter(b=>b.dep>0),rzs=sum(dr.filter(isRz),b=>b.dep),di=dr.filter(isDirect),fee=sum(di.filter(b=>ALLOC[b.id]&&ALLOC[b.id].dk==='fee'),b=>b.dep),non=sum(di.filter(b=>ALLOC[b.id]&&ALLOC[b.id].cls==='dep'&&ALLOC[b.id].dk!=='fee'),b=>b.dep),pend=sum(di.filter(b=>!ALLOC[b.id]),b=>b.dep),nP=di.filter(b=>!ALLOC[b.id]).length;
    return `<div class="card pad" style="margin-top:14px"><div class="row" style="align-items:center"><b>Deposit mapping</b><span class="small muted">${period}</span></div><div class="kps" style="margin-top:10px">${k5('Total deposits',W(sum(dr,b=>b.dep)),dr.length+' credits')}${k5('Razorpay (auto-mapped)',W(rzs),'matched by UTR')}${k5('Direct fee receipts',W(fee),'revenue · shown in Cash flow')}${k5('Non-revenue',W(non),'transfers, refunds, interest…')}${k5('Still to classify',W(pend),nP?nP+' deposits · click a deposit to map':'all mapped')}</div></div>`})()}
  <div class="card pad" style="margin-top:14px" id="tables">
    <div class="tbar"><div class="seg">${[['all','All'],['dep','Deposits'],['wd','Withdrawals']].map(([k,l])=>`<button type="button" data-dir="${k}" class="${S.dir===k?'on':''}">${l}</button>`).join('')}</div>
      <label class="sel txt" for="f-q" style="background:#F6F8FC;margin-left:auto"><span>Search</span><input id="f-q" value="${esc(S.q)}" placeholder="Name, amount, ref…"></label></div>
    <div class="tbar" style="margin-top:8px"><div class="seg">${[['all','Any status'],['un','Unmapped'],['mapped','Mapped'],...CLS.map(c=>[c[0],c[1]])].map(([k,l])=>`<button type="button" data-st="${k}" class="${S.st===k?'on':''}">${l}</button>`).join('')}</div></div>
    <div class="tw"><table><thead><tr><th>Date</th><th>Particulars</th><th class="num">Withdrawal</th><th class="num">Deposit</th><th class="num">Balance</th><th>Mapped as</th><th>Details</th><th>Accrual</th></tr></thead><tbody>
    ${pg.map(b=>{const a=ALLOC[b.id];return `<tr class="click" data-id="${b.id}"><td class="small">${fd(b.d)}</td><td class="part"><b>${esc(b.p)}</b><small>${esc(b.t)} · ${esc(b.ref)}</small></td>
      <td class="num">${W2(b.wd)}</td><td class="num pos">${W2(b.dep)}</td><td class="num small muted">${W(b.bal)}</td>
      <td>${b.dep?(isRz(b)?'<span class="pill" style="background:#EAF3FF;color:#0B3A8C">Razorpay · auto</span>':a&&a.cls==='dep'?`<span class="pill" style="background:${DKM[a.dk].c||DKM[a.dk][2]}1F;color:${DKM[a.dk][2]}">${DKM[a.dk][1].replace(/ \(.*\)/,'')}</span>`:'<span class="pill un">Unmapped</span>'):a?`<span class="pill" style="background:${CL[a.cls].c}1F;color:${CL[a.cls].c}">${CL[a.cls].n}</span>`:`<span class="pill un">Unmapped</span>${isCardPay(b)?' <span class="pill card">looks like card bill</span>':''}`}</td>
      <td class="small">${descr(b,a)}</td><td class="small">${a?accLabel(a):''}</td></tr>`}).join('')||'<tr><td colspan="8" class="muted">No transactions match these filters.</td></tr>'}
    </tbody></table></div>
    <div class="pager">${list.length} transactions · page ${S.page+1} of ${pages} <button class="btn sm ghost" type="button" data-pg="-1" ${S.page?'':'disabled'}>‹</button><button class="btn sm ghost" type="button" data-pg="1" ${S.page<pages-1?'':'disabled'}>›</button></div>
  </div>`;
}
function accLabel(a){const ms=a.cls==='pay'?a.pay.map(i=>PAYX[i].m):a.cls==='card'?a.cards.map(i=>CARDX[i].am):LN(a.cls)?a.lines.map(l=>l.am):[];return [...new Set(ms)].sort().map(mm).join(', ')}

function allocTag(b,a){if(!a||b.dep)return '';let al=null;
  if(a.cls==='pay'){al=sum(a.pay,i=>a.pamt&&a.pamt[i]!=null?+a.pamt[i]:netDue(PAYX[i]))+(a.advx?a.advx.amt:0)+sum(a.xl||[],l=>+l.amt)}
  else if(a.cls==='card'){al=a.stm?sum(a.stm,x=>x.amt):sum((a.cards||[]).map(i=>CARDX[i]),c=>c.dr-c.cr)}
  else return '<div class="alc ok">✓ Fully allocated</div>';
  const d=r2(b.wd-al);if(a.cls==='pay'&&d<=-1)return `<div class="alc adv">${W2(-d)} less than the payslip · advance recovered</div>`;return Math.abs(d)<(a.cls==='card'?TOL:1)?'<div class="alc ok">✓ Fully allocated</div>':`<div class="alc bad">${d>0?W2(d)+' not allocated':W2(-d)+' over-allocated'}</div>`}
// ---------- the one mapping drawer: opened from Banking, Card or Payroll ----------
function depDrawer(id){const b=BANK[id-1],cur=ALLOC[id];let k=cur&&cur.cls==='dep'?cur.dk:'',note=cur&&cur.cls==='dep'?cur.note||'':'';
  const draw=()=>{$('dbody').innerHTML=`<div class="lbl">What is this deposit?</div><div class="pick">${DK.map(x=>`<button type="button" class="${k===x[0]?'on':''}" data-dk="${x[0]}"><b><span class="dot" style="background:${x[2]}"></span>${x[1]}</b><small>${x[0]==='fee'?'Counts as revenue cash and appears in Direct fee receipts on Revenue · Cash flow':'Not revenue, stays out of Direct fee receipts'}</small></button>`).join('')}</div><div class="lbl">Remarks</div><textarea id="note" placeholder="Who paid, what for">${esc(note)}</textarea>`;
    $('dfoot').innerHTML=`${cur?'<button class="btn ghost" type="button" data-clear style="border-color:var(--bad);color:var(--bad)">Unmap</button>':''}<span style="flex:1"></span><button class="btn" type="button" data-save ${k?'':'disabled'}>Save</button>`};
  openDrawer(`Map deposit · ${W2(b.dep)}`,`${fd(b.d)} · ${esc((b.p||'').slice(0,70))}`,draw);
  const D=$('drawer');D.onclick=e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
    if(d.dk){note=($('note')||{}).value||note;k=d.dk;draw()}
    else if('save' in d&&k){note=($('note')||{}).value||'';ALLOC[id]={cls:'dep',dk:k,note};closeDrawer();render();toast('Saved · '+DKM[k][1])}
    else if('clear' in d){delete ALLOC[id];closeDrawer();render();toast('Mapping removed')}}}
function nextUnmapped(after){const u=BANK.filter(b=>b.wd&&!ALLOC[b.id]&&(!S.m||mo(b.d)===S.m));return u.find(b=>b.id>after)||u[0]}
function mapDrawer(id){
  if(ALLOC[id]&&ALLOC[id].stm)return reconDrawer(id);
  const b=BANK[id-1];if(!b.wd){if(isRz(b)){toast('Razorpay settlements are mapped automatically by UTR');return}return depDrawer(id)}
  const cur=ALLOC[id];
  const a=cur?JSON.parse(JSON.stringify(cur)):{cls:isCardPay(b)?'card':'',lines:[{bu:'Chapterone Academy',dept:'',cat:'',am:mo(b.d),amt:b.wd}],pay:[],cards:[],sid:'',advx:null,note:''};a.pamt=a.pamt||{};
  if(cur&&cur.cls==='int')a.purpose=cur.purpose||'';
  if(cur&&cur.cls==='pay'){a.xk=cur.advx?'adv':(cur.xl&&cur.xl.length?cur.xk||'op':'');a.xl=cur.xl?JSON.parse(JSON.stringify(cur.xl)):null}
  if(!a.lines||!a.lines.length)a.lines=[{bu:'Chapterone Academy',dept:'',cat:'',am:mo(b.d),amt:b.wd}];a.pay=a.pay||[];a.cards=a.cards||[];
  const cedit={};for(const i of a.cards)cedit[i]={...CARDX[i]};const psplit={},spOpen={};if(cur&&cur.psplit)for(const [k,v] of Object.entries(cur.psplit))if(PAYX[k])psplit[k]=v.map(l=>({...l}));const gsp=pid=>psplit[pid]=psplit[pid]||PAYX[pid].split.map(l=>({...l}));
  let pq='',grpSel=a.cards.length?CARDX[a.cards[0]].grp:null;
  const freeCard=c=>!c.paid||c.paid===id;
  const appOf=i=>+a.pamt[i]||0,appTot=()=>r2(sum(a.pay,appOf)),addPay=i=>{const p=PAYX[i],bal=payBal(p,id),rem=r2(b.wd-appTot());a.pamt[i]=r2(Math.max(0,Math.min(bal,rem>=1?rem:bal)));a.pay.push(i)};
  const extraAmt=()=>{const d=r2(b.wd-appTot());return d>=1&&a.pay.length?d:0};
  const arrOf=k=>k==='x'?(a.xl=a.xl||[]):a.lines,totOf=k=>k==='x'?extraAmt():b.wd,lnOk=(ar,t)=>Math.abs(t-sum(ar,l=>+l.amt||0))<0.01&&ar.length>0&&ar.every(l=>l.dept&&l.cat&&(+l.gst||0)>=0&&(+l.gst||0)<=(+l.amt||0));
  const defLine=(am)=>({bu:(a.pay.length?PAYX[a.pay[0]].split[0].bu:'Chapterone Academy'),dept:'',cat:'',am:am||mo(b.d),amt:0});
  const syncX=()=>{if(a.xk==='op'||a.xk==='non'){const x=extraAmt();a.xl=a.xl&&a.xl.length?a.xl:[defLine()];if(a.xl.length===1)a.xl[0].amt=x}};
  function okToSave(){if(!a.cls)return false;if(a.cls==='int'&&!a.purpose)return false;if(LN(a.cls))return lnOk(a.lines,b.wd);
    if(a.cls==='adv')return !!a.sid&&!!a.advm&&a.advm.every(x=>x.m&&+x.amt>0)&&Math.abs(r2(sum(a.advm,x=>+x.amt||0)-b.wd))<1;if(a.cls==='card')return a.cards.length>0;if(a.cls==='pay'){const x=extraAmt();return a.pay.length>0&&a.pay.every(i=>spSum(psplit[i]||PAYX[i].split)===100&&appOf(i)>0)&&appTot()<=b.wd+1&&(!x||a.xk==='adv'||((a.xk==='op'||a.xk==='non')&&lnOk(a.xl||[],x)))}return true}
  const payCands=q=>{const pe=payeeOf(b);return PAY.filter(p=>p.net&&!a.pay.includes(p.id)&&payBal(p,id)>=1).map(p=>[p,q?((p.name+' '+p.sid).toLowerCase().includes(q)?1:0):payeeScore(pe,p.name)]).filter(x=>x[1]>0)
    .sort((x,y)=>y[1]-x[1]||(Math.abs(payBal(y[0],id)-b.wd)<1)-(Math.abs(payBal(x[0],id)-b.wd)<1)||Math.abs(mi(x[0].m)-(mi(mo(b.d))-1))-Math.abs(mi(y[0].m)-(mi(mo(b.d))-1))).map(x=>x[0])};
  const payAuto=()=>{if(a.pay.length||cur)return;const pe=payeeOf(b),c=payCands('').find(p=>Math.abs(payBal(p,id)-b.wd)<1&&payeeScore(pe,p.name)>=3);if(c)addPay(c.id)};
  const lineTable=(k,total)=>{const ar=arrOf(k),tot=sum(ar,l=>+l.amt||0),diff=r2(total-tot);
    return `<div class="tw" style="margin-top:0"><table class="lines"><thead><tr><th style="width:15%">Vertical</th><th style="width:13%">Department</th>${k==='main'?'<th style="width:11%">Type</th>':''}<th style="width:15%">Category</th><th style="width:12%">Details (what for)</th><th style="width:10%">Accrual month</th><th style="width:10%" class="num">Amount paid</th><th style="width:8%" class="num">GST in it</th><th></th></tr></thead><tbody>
      ${ar.map((l,i)=>`<tr><td><select data-lk="${k}" data-i="${i}" data-k="bu">${buOpts(l.bu)}</select></td><td><select data-lk="${k}" data-i="${i}" data-k="dept">${l.bu===POOL?opt([POOL],POOL,''):l.bu===META_BU?opt([META_BU],META_BU,''):dOpt(l.dept)}</select></td>${k==='main'?`<td><select data-lk="${k}" data-i="${i}" data-k="t">${['op','non','int'].map(x=>`<option value="${x}"${lt(a,l)===x?' selected':''}>${TN[x]}</option>`).join('')}</select></td>`:''}
        <td><select data-lk="${k}" data-i="${i}" data-k="cat">${catOpts(l.cat)}</select></td><td><input type="text" data-lk="${k}" data-i="${i}" data-k="note" value="${esc(l.note||'')}" placeholder="e.g. Zoho CRM"></td><td><select data-lk="${k}" data-i="${i}" data-k="am">${amOpts(l.am)}</select></td>
        <td><input class="amt" inputmode="decimal" data-lk="${k}" data-i="${i}" data-k="amt" value="${l.amt}"></td><td><input class="amt" inputmode="decimal" data-lk="${k}" data-i="${i}" data-k="gst" value="${l.gst||''}" placeholder="0"></td><td>${ar.length>1?`<button type="button" class="rem" data-rm="${k}:${i}" aria-label="Remove line">×</button>`:''}</td></tr>`).join('')}
      </tbody></table></div>
      <div style="display:flex;gap:10px;align-items:center;margin-top:8px"><button class="btn sm ghost" type="button" data-add="${k}">＋ Add split</button><span id="alloc-${k}" class="${diff===0?'ok-b':'bad-b'}">${diff===0?'✓ Fully allocated':(diff>0?W2(diff)+' left to allocate':W2(-diff)+' over')}</span>${sum(ar,l=>+l.gst||0)?`<span class="small muted">Base ${W2(tot-sum(ar,l=>+l.gst||0))} + GST ${W2(sum(ar,l=>+l.gst||0))} = ${W2(tot)}</span>`:''}</div>`};

  const SC=[['tds','TDS','TDS Payment','tds'],['epf','Employee PF','PF / ESI Payment','epf'],['erpf','Employer PF','PF / ESI Payment','erpf'],['pt','Professional tax','Professional Tax Payment','pt']];
  let stp={open:false,sel:{}};
  const stDue=(c,m)=>r2(sum(PAY.filter(p=>p.m===m&&!p.nc),p=>+p[c[3]]||0));
  const stG=(m,f)=>{let s=0;for(const [k,x] of Object.entries(ALLOC)){if(String(k)===String(id)||!x||!(x.cls==='op'||x.cls==='non'))continue;for(const l of x.lines||[])if(l.am===m&&f(l))s+=+l.amt||0}return s};
  const stPaid=(c,m)=>{if(c[0]==='tds')return r2(stG(m,l=>l.sc==='tds'||(!l.sc&&l.cat==='TDS Payment')));if(c[0]==='pt')return r2(stG(m,l=>l.sc==='pt'||(!l.sc&&l.cat==='Professional Tax Payment')));
    const lg=stG(m,l=>!l.sc&&l.cat==='PF / ESI Payment'),ep=stG(m,l=>l.sc==='epf'),er=stG(m,l=>l.sc==='erpf'),toE=Math.min(lg,Math.max(0,stDue(SC[1],m)-ep));return r2(c[0]==='epf'?ep+toE:er+(lg-toE))};
  const stMonths=()=>[...new Set(PAY.filter(p=>!p.nc&&p.m>='2026-04'&&(p.tds||p.epf||p.erpf||p.pt)).map(p=>p.m))].sort();
  const statPanel=()=>{const ms=stMonths(),sel=stp.sel,selT=r2(sum(Object.keys(sel),k=>+sel[k]||0));
    const cell=(c,m)=>{const due=stDue(c,m),paid=stPaid(c,m),rem=r2(due-paid),k=c[0]+'|'+m,on=k in sel;
      if(due<=0)return '<td class="num muted">—</td>';
      if(rem<=0.5&&!on)return `<td class="num"><span class="ok-b small">✓ paid</span><small class="muted" style="display:block">${W2(due)}</small></td>`;
      return `<td class="num"><div style="display:flex;gap:6px;align-items:center;justify-content:flex-end"><input type="checkbox" style="width:18px;height:18px;flex:none" data-stpc="${k}" aria-label="${c[1]} ${ml(m)}"${on?' checked':''}>${on?`<input class="amt" style="width:96px" inputmode="decimal" data-stpa="${k}" value="${sel[k]}">`:`<span>${W2(rem)}</span>`}</div><small class="muted" style="display:block">due ${W2(due)}${paid?` · paid ${W2(paid)}`:''}</small></td>`};
    if(!stp.open)return `<div style="margin-top:12px"><button class="btn sm ghost" type="button" data-stp="open">Statutory payment: pick payroll months (TDS / PF / Professional tax)</button></div>`;
    return `<div class="lbl">Statutory payment · tick what this payment covers. Amounts come from the payslips; edit any amount if the challan differs</div>
      <div class="tw" style="margin-top:0"><table class="lines"><thead><tr><th>Payroll month</th>${SC.map(c=>`<th class="num">${c[1]}</th>`).join('')}</tr></thead><tbody>${ms.map(m=>`<tr><td>${ml(m)} payroll</td>${SC.map(c=>cell(c,m)).join('')}</tr>`).join('')||'<tr><td colspan="5" class="muted">No payslips with TDS, PF or professional tax yet.</td></tr>'}</tbody></table></div>
      <div style="display:flex;gap:10px;align-items:center;margin-top:8px;flex-wrap:wrap"><span class="${Math.abs(selT-b.wd)<0.01?'ok-b':'bad-b'}">Selected ${W2(selT)} of ${W2(b.wd)}</span><button class="btn sm" type="button" data-stp="apply"${selT>0?'':' disabled'}>Use these as the split lines</button><button class="btn sm ghost" type="button" data-stp="close">Close</button></div>`};
  function draw(){
    let body=`<div class="facts"><div><span>Paid on (cash month)</span><b>${fd(b.d)} ${b.d.slice(0,4)}</b></div><div><span>Amount</span><b>${W2(b.wd)}</b></div><div><span>Type · Ref</span><b>${esc(b.t)} · ${esc(b.ref)}</b></div><div><span>Balance after</span><b>${W(b.bal)}</b></div></div>
    <div class="small" style="background:#F6F8FC;border-radius:12px;padding:10px 12px">${esc(b.p)}</div>
    <div class="lbl">What is this payment?</div><div class="pick">${CLS.map(([k,n,c,d])=>`<button type="button" data-cls="${k}" class="${a.cls===k?'on':''}"><b><span class="dot" style="background:${c}"></span>${n}</b><small>${d}</small></button>`).join('')}</div>`;
    if(LN(a.cls)){body+=`<div class="lbl">Where does it belong? Split it if it covers more than one vertical, department or month</div>${lineTable('main',b.wd)}${a.cls==='op'?statPanel():''}
      <div class="flow">Cash: <b>${ml(mo(b.d))}</b> → Accrual: <b>${[...new Set(a.lines.map(l=>ml(l.am)))].join(', ')}</b>${a.lines.some(l=>l.am!==mo(b.d))?' · paid in a different month from the one it belongs to':''}</div>${a.cls==='int'?`<div class="lbl">Purpose of this transfer</div><div class="pick">${[['Salary','Paid as salary. Linked to the payroll register later.'],['Labour fund','Labour fund contribution.'],['Owner drawings','Money taken by the owners.'],['Own account transfer','Between your own bank accounts.'],['Tax saving','Tax saving investment or payment (not an expense).']].map(([k,d])=>`<button type="button" data-purpose="${k}" class="${a.purpose===k?'on':''}"><b>${k}</b><small>${d}</small></button>`).join('')}</div>`:''}${a.cls==='int'?'<div class="hint">An internal transfer is non-operating: it is not running cost, but it shows in Expenses (Non-operating) and Banking so you can see how much was moved. Later it can be linked to the payroll register.</div>':''}`}
    if(a.cls==='pay'){const linked=a.pay.map(i=>PAYX[i]),tot=appTot(),diff=r2(b.wd-tot),xamt=extraAmt(),pe=payeeOf(b),q=pq.trim().toLowerCase();
      const cand=payCands(q).slice(0,8);
      body+=`<div class="lbl">Which payslips does this pay?</div>
      ${linked.map(p=>{const sp=psplit[p.id]||p.split;return `<div class="match on" style="display:block;cursor:default"><div style="display:flex;gap:12px;align-items:center"><span class="pill pay">${p.sid}</span><span style="flex:1"><b style="font-weight:500">${esc(p.name)}</b> · ${ml(p.m)} payroll<br><span class="small muted">${spTxtA(sp,appOf(p.id)||p.net)}</span><br><span class="small" style="color:${r2(payBal(p,id)-appOf(p.id))>=1?'#B45309':'#0E7C3A'}">Payslip ${W2(netDue(p))}${advX(p)?' (after '+W2(advX(p))+' advance recovery)':''} · paid before ${W2(payApp(p,id))} · ${r2(payBal(p,id)-appOf(p.id))>=1?'balance still to pay '+W2(payBal(p,id)-appOf(p.id)):'fully paid with this payment'}</span></span><span style="text-align:right"><span class="small muted">this payment</span><br><input class="amt" style="width:120px" inputmode="decimal" data-pamt="${p.id}" value="${a.pamt[p.id]??''}"></span><button type="button" class="btn sm ghost" data-spopen="${p.id}">${spOpen[p.id]?'Done':'Split this payment by department'}</button><button type="button" class="rem" data-unpay="${p.id}" aria-label="Remove payslip">×</button></div>${spOpen[p.id]?spEditor(p.id,sp,appOf(p.id)||p.net):''}</div>`}).join('')}
      <input class="srch" id="pq" placeholder="Search employee name or staff ID" value="${esc(pq)}">
      <div class="small muted" style="margin-top:6px">${q?'Payslips matching your search:':pe?`Payslips in the payroll register for “${esc(pe)}” (the name on the bank line):`:'Search by employee name'}</div>
      ${cand.map(p=>{const pa=payApp(p,id);return `<button type="button" class="match" data-pay="${p.id}"><span class="pill">${p.sid}</span><span style="flex:1">${esc(p.name)} · ${ml(p.m)} payroll${pa>=1?` · part paid ${W2(pa)} already`:''}</span><b>${W2(payBal(p,id))}</b>${pa>=1?'<span class="small muted" style="margin-left:6px">balance</span>':''}</button>`}).join('')}
      ${cand.length?'':`<div class="notreg"><b>Not found in the payroll register.</b> ${q?'No payslip matches that search.':`No employee in the register matches “${esc(pe)}”.`} A payment can only be marked as payroll when the person's payslip is in the register — upload the register in the People workspace (Payroll), then come back to this payment.<div style="margin-top:8px"><a class="btn sm ghost" href="/payroll?import=1">Open People · Payroll</a></div></div>`}
      <div class="sumbar"><span>Payment <b>${W2(b.wd)}</b></span><span>Applied to payslips <b>${W2(tot)}</b></span><span class="${Math.abs(diff)<1?'ok-b':'bad-b'}">${Math.abs(diff)<1?'✓ Matches':diff>0?W2(diff)+' paid on top of the payslips':W2(-diff)+' more applied than this payment — reduce an amount above'}</span></div>
      ${xamt?`<div class="lbl">${W2(xamt)} was paid on top of the payslips. What is it?</div><div class="pick">${[['op','Operating expense','Bonus, reimbursement, a bill paid together with salary. Split it.'],['non','Non-operating expense','Not running cost. Split it.'],['adv','Salary advance','Recovered later from payslips.']].map(([k,n,d])=>`<button type="button" data-xk="${k}" class="${a.xk===k?'on':''}"><b>${n}</b><small>${d}</small></button>`).join('')}</div>
        ${a.xk==='op'||a.xk==='non'?`<div class="lbl">Split the ${W2(xamt)}</div>${lineTable('x',xamt)}`:''}
        ${a.xk==='adv'?`<div class="hint">An advance to ${esc(linked[0].name)}, recovered from later payslips (enter "Advance recovery" on the payslip in Payroll). It is not an expense when paid.</div>`:''}`:''}
`}
    if(a.cls==='card'){const G={};CARD.forEach(c=>{(G[c.grp]=G[c.grp]||[]).push(c)});
      body+=`<div class="lbl">Which card statement does this pay?</div><div class="pick">${Object.entries(G).map(([g,cs])=>{const open=cs.filter(freeCard);return `<button type="button" data-grp="${g}" class="${grpSel===g?'on':''}"><b>${g.replace('YESBANK-','')}</b><small>${cs.length} transactions · ${W(sum(cs,c=>c.dr-c.cr))} · ${(()=>{const t=stmTotal(g),pd=SL.some(x=>x.grp===g)?stmPaid(g):r2(sum(cs.filter(c=>(c.paid&&c.paid!==id)||a.cards.includes(c.id)),c=>c.dr-c.cr));return pd===0?'<b style="color:#C2413A">Not paid yet</b>':Math.abs(t-pd)<=TOL?'<b style="color:#14A38B">Paid in full</b>':`<b style="color:#E5A23A">${W(pd)} paid, ${W(t-pd)} due</b>`})()}${open.length<cs.length?` · ${cs.length-open.length} txns already linked to a payment`:''}</small></button>`}).join('')}</div>`;
      if(grpSel){const cs=G[grpSel],sel=sum(a.cards.map(i=>CARDX[i]),c=>c.dr-c.cr),diff=r2(b.wd-sel);
        body+=`<div class="lbl">Tick what this payment covers and map each transaction</div>
        <div class="tw" style="margin-top:0"><table class="cardrows"><thead><tr><th></th><th>Date</th><th>Merchant</th><th class="num">Amount</th><th style="width:16%">Vertical</th><th style="width:14%">Department</th><th style="width:15%">Category</th><th style="width:12%">Details</th><th style="width:8%">GST in it</th><th style="width:10%">Accrual</th></tr></thead><tbody>
        ${cs.map(c=>{const on=a.cards.includes(c.id),e=cedit[c.id]||c,dis=!freeCard(c);return `<tr class="${on?'':'off'}"><td><input type="checkbox" data-ck="${c.id}" ${on?'checked':''} ${dis?'disabled title="Paid by another bank payment"':''}></td><td class="small">${fd(c.d)}</td><td class="part"><b>${esc(c.p)}</b><small>${c.id}${dis?' · paid '+fd(BANK[c.paid-1].d):''}</small></td><td class="num">${c.cr?'−'+W2(c.cr):W2(c.dr)}</td>
          <td><select data-c="${c.id}" data-k="bu" ${on?'':'disabled'}>${buOpts(e.bu)}</select></td><td><select data-c="${c.id}" data-k="dept" ${on?'':'disabled'}>${deptOpts(e.dept)}</select></td>
          <td><select data-c="${c.id}" data-k="cat" ${on?'':'disabled'}>${catOpts(e.cat)}</select></td><td><input type="text" data-c="${c.id}" data-k="note" value="${esc(e.note||'')}" ${on?'':'disabled'} placeholder="what for"></td><td><input class="amt" inputmode="decimal" data-c="${c.id}" data-k="gst" value="${e.gst||''}" ${on?'':'disabled'} placeholder="0"></td><td><select data-c="${c.id}" data-k="am" ${on?'':'disabled'}>${amOpts(e.am)}</select></td></tr>`}).join('')}
        </tbody></table></div>
        <div class="sumbar"><span>Payment <b>${W2(b.wd)}</b></span><span>Ticked <b>${a.cards.length}</b> · <b>${W2(sel)}</b></span><span class="${Math.abs(diff)<1?'ok-b':Math.abs(diff)<10?'':'bad-b'}">${Math.abs(diff)<1?'✓ Matches':Math.abs(diff)<10?'✓ Paid · '+W2(Math.abs(diff))+' difference recorded (rounding)':diff>0?W2(diff)+' more than ticked (pays other statements too?)':W2(-diff)+' less than ticked (part payment)'}</span><button class="btn sm ghost" type="button" data-all="${grpSel}">Tick all open</button><button class="btn sm ghost" type="button" data-recon="1">⇄ Reconcile by statement instead</button></div>
        ${(()=>{const tk=a.cards.map(i=>cedit[i]||CARDX[i]),bm={};tk.forEach(c=>{bm[c.am]=(bm[c.am]||0)+(c.dr-c.cr)});const un=tk.filter(c=>!c.dept||!c.cat).length;return a.cards.length?`<div class="flow">Accrual by month: ${Object.entries(bm).sort().map(([m,v])=>`<b>${ml(m)}</b> ${W2(v)}`).join(' · ')} → paid in cash <b>${ml(mo(b.d))}</b>${un?` · <span class="bad-b">${un} ticked transaction${un>1?'s':''} still need a department and category</span>`:' · every ticked transaction is mapped'}</div>`:''})()}
        <div class="hint">Each card purchase is expense in its accrual month. Its cash month is when this bank payment was made (${ml(mo(b.d))}). The same mapping shows in the card view (Banking → account: credit card).</div>`}}
    if(a.cls==='adv'){const emps=Object.values(EMP).sort((x,y)=>x.name.localeCompare(y.name));
      body+=`<div class="lbl">Advance to which employee?</div><div class="field"><select id="advsid"><option value="">Choose employee…</option>${emps.map(e=>`<option value="${e.sid}"${e.sid===a.sid?' selected':''}>${esc(e.name)} · ${e.sid} · ${esc(e.bu||'')}</option>`).join('')}</select></div>
      ${(()=>{a.advm=a.advm&&a.advm.length?a.advm:[{m:mo(b.d),amt:b.wd}];const pm=[...new Set([...PAY.map(p=>p.m),mo(b.d),nextM(mo(b.d)),nextM(nextM(mo(b.d)))])].sort(),tot=r2(sum(a.advm,x=>+x.amt||0)),df=r2(b.wd-tot);
        return `<div class="lbl">Which payroll month(s) is it recovered from? Split it if it covers more than one month</div><div class="tw" style="margin-top:0"><table class="lines"><thead><tr><th>Payroll month</th><th style="width:30%" class="num">Amount recovered</th><th></th></tr></thead><tbody>
        ${a.advm.map((x,i)=>`<tr><td><select data-advk="m" data-i="${i}">${pm.map(m=>`<option value="${m}"${m===x.m?' selected':''}>${ml(m)} payroll</option>`).join('')}</select></td><td><input class="amt" inputmode="decimal" data-advk="amt" data-i="${i}" value="${x.amt}"></td><td>${a.advm.length>1?`<button type="button" class="rem" data-advrm="${i}" aria-label="Remove month">×</button>`:''}</td></tr>`).join('')}
        </tbody></table></div><div style="display:flex;gap:10px;align-items:center;margin-top:8px"><button class="btn sm ghost" type="button" data-advadd="1">＋ Add month</button><span class="${Math.abs(df)<1?'ok-b':'bad-b'}">${Math.abs(df)<1?'✓ Fully allocated':(df>0?W2(df)+' left to allocate':W2(-df)+' over')}</span></div>`})()}
      ${a.sid?`<div class="sumbar"><span>Advances given <b>${W(advGiven(a.sid)+(cur&&cur.cls==='adv'&&cur.sid===a.sid?0:b.wd))}</b></span><span>Recovered in payroll <b>${W(advRec(a.sid))}</b></span><span>Outstanding after this <b>${W(advGiven(a.sid)+(cur&&cur.cls==='adv'&&cur.sid===a.sid?0:b.wd)-advRec(a.sid))}</b></span></div>`:''}
      <div class="hint">An advance is not a separate cost: the salary still books in each payroll month. In the month(s) above, that payslip's net payable drops by the amount recovered, so the salary payment you map is smaller and cash matches the bank. The advance itself counts as payroll cash in the month it left the bank.</div>`}
    if(a.cls==='int')body+=`<div class="hint" style="margin-top:14px">Left out of expenses and cash flow analysis by department.</div>`;
    if(a.cls)body+=`<div class="lbl">Remarks</div><textarea id="note" placeholder="Anything to remember about this payment">${esc(a.note)}</textarea>`;
    $('dbody').innerHTML=body;
    $('dfoot').innerHTML=`${cur?'<button class="btn ghost" type="button" data-clear style="border-color:var(--bad);color:var(--bad)">Unmap</button>':''}<button class="btn ghost" type="button" data-delone="bank:${b.id}" style="color:#B42318">Delete</button><span style="flex:1"></span><button class="btn ghost" type="button" data-skip>Skip →</button><button class="btn" type="button" data-save ${okToSave()?'':'disabled'}>Save</button><button class="btn light" type="button" data-savenext ${okToSave()?'':'disabled'}>Save & next unmapped</button>`;
    const pqi=$('pq');if(pqi&&pq){pqi.focus();pqi.setSelectionRange(pq.length,pq.length)}
  }
  function save(){a.note=($('note')||{}).value||'';
    // undo previous links
    if(cur){for(const p of PAY)if(p.bank===id)p.bank=null;for(const c of CARD)if(c.paid===id)c.paid=null}
    const keep={cls:a.cls,note:a.note};
    if(LN(a.cls)){keep.lines=a.lines.map(l=>{const x={...l,amt:+l.amt,gst:+l.gst||0};if(!x.t||x.t===a.cls)delete x.t;return x});if(a.cls==='int')keep.purpose=a.purpose||''}
    if(a.cls==='pay'){{const ps={};for(const i of a.pay)if(psplit[i]){const s=psplit[i].map(l=>({bu:l.bu,dept:l.dept,pct:+l.pct}));if(JSON.stringify(s)!==JSON.stringify(PAYX[i].split.map(l=>({bu:l.bu,dept:l.dept,pct:+l.pct}))))ps[i]=s}if(Object.keys(ps).length)keep.psplit=ps}keep.pay=a.pay.slice();keep.pamt={};a.pay.forEach(i=>{keep.pamt[i]=appOf(i);PAYX[i].bank=id});const x=extraAmt();keep.advx=x&&a.xk==='adv'?{sid:PAYX[a.pay[0]].sid,amt:x}:null;if(x&&(a.xk==='op'||a.xk==='non')){keep.xk=a.xk;keep.xl=(a.xl||[]).map(l=>({...l,amt:+l.amt,gst:+l.gst||0}))}}
    if(a.cls==='card'){keep.cards=a.cards.slice();{const sel=sum(a.cards.map(i=>CARDX[i]),c=>c.dr-c.cr),df=r2(b.wd-sel);keep.adj=Math.abs(df)>=0.005&&Math.abs(df)<TOL?df:0}for(const i of a.cards){Object.assign(CARDX[i],{bu:cedit[i].bu,dept:cedit[i].dept,cat:cedit[i].cat,am:cedit[i].am,note:cedit[i].note||'',gst:+String(cedit[i].gst||0).replace(/[₹,\s]/g,'')||0,paid:id})}}
    if(a.cls==='adv'){keep.sid=a.sid;keep.advm=(a.advm||[]).map(x=>({m:x.m,amt:r2(+x.amt)}))}
    ALLOC[id]=keep}
  openDrawer(`Map withdrawal · ${W2(b.wd)}`,`${fd(b.d)} · ${esc((b.p||'').slice(0,70))}`,draw);
  const D=$('drawer');
  D.onclick=e=>{if(spEvent(e,gsp,draw))return;const t=e.target.closest('button');if(!t)return;const d=t.dataset;if(d.stp){if(d.stp==='open')stp.open=true;else if(d.stp==='close')stp={open:false,sel:{}};else if(d.stp==='apply'){const ks=Object.keys(stp.sel).filter(k=>+stp.sel[k]>0).sort((x,y)=>SC.findIndex(c=>c[0]===x.split('|')[0])-SC.findIndex(c=>c[0]===y.split('|')[0])||x.split('|')[1].localeCompare(y.split('|')[1]));const nl=ks.map(k=>{const [c,m]=k.split('|'),C=SC.find(x=>x[0]===c);return {bu:GST_BU,dept:GST_DEPT,cat:C[2],am:m,amt:r2(+stp.sel[k]),gst:0,sc:c,note:C[1]+' · '+ml(m)+' payroll'}});a.lines=[...a.lines.filter(l=>l.cat),...nl];stp={open:false,sel:{}}}draw();$('dfoot').querySelectorAll('[data-save],[data-savenext]').forEach(x=>x.disabled=!okToSave());return}if(d.advadd){const last=a.advm[a.advm.length-1];a.advm.push({m:nextM(last?last.m:mo(b.d)),amt:Math.max(0,r2(b.wd-sum(a.advm,x=>+x.amt||0)))});draw();return}if(d.advrm!=null&&d.advrm!==''){a.advm.splice(+d.advrm,1);draw();return}
    if(d.spopen){gsp(d.spopen);spOpen[d.spopen]=!spOpen[d.spopen];draw();return}
    if(d.cls){a.cls=d.cls;if(a.cls==='pay')payAuto();if(a.cls==='int'){a.lines.forEach(l=>{if(!l.cat)l.cat='Internal transfer'})}draw()}
    else if(d.xk){a.xk=d.xk;if(d.xk!=='adv'){a.xl=a.xl&&a.xl.length?a.xl:[defLine()];syncX()}draw()}
    else if(d.purpose){a.purpose=d.purpose;draw()}
    
    else if(d.recon){reconDrawer(id)}
    else if(d.add){const ar=arrOf(d.add),f=ar[0]||defLine();ar.push({bu:f.bu,dept:f.dept,cat:f.cat,am:f.am,amt:r2(totOf(d.add)-sum(ar,l=>+l.amt||0))});draw()}
    else if(d.rm){const [k,i]=d.rm.split(':');arrOf(k).splice(+i,1);if(k==='x'&&a.xl.length===1)a.xl[0].amt=extraAmt();draw()}
    else if(d.pay){addPay(d.pay);pq='';syncX();draw()}else if(d.unpay){a.pay=a.pay.filter(x=>x!==d.unpay);delete a.pamt[d.unpay];syncX();draw()}
    else if(d.grp){grpSel=d.grp;draw()}
    else if(d.all){CARD.filter(c=>c.grp===d.all&&(!c.paid||c.paid===id)).forEach(c=>{if(!a.cards.includes(c.id)){a.cards.push(c.id);cedit[c.id]=cedit[c.id]||{...c}}});draw()}
    else if('save' in d||'savenext' in d){save();render();toast('Saved · '+CL[a.cls].n);if('savenext' in d){const n=nextUnmapped(id);n?mapDrawer(n.id):closeDrawer()}else closeDrawer()}
    else if('skip' in d){const n=nextUnmapped(id);n&&n.id!==id?mapDrawer(n.id):closeDrawer()}
    else if('clear' in d){for(const p of PAY)if(p.bank===id)p.bank=null;for(const c of CARD)if(c.paid===id)c.paid=null;delete ALLOC[id];closeDrawer();render();toast('Mapping removed')}};
  D.onchange=e=>{if(spEvent(e,gsp,draw))return;const t=e.target,d=t.dataset;if(d.stpc){const k=d.stpc,[c,m]=k.split('|'),C=SC.find(x=>x[0]===c);if(t.checked)stp.sel[k]=r2(stDue(C,m)-stPaid(C,m));else delete stp.sel[k];draw();return}if(d.stpa){stp.sel[d.stpa]=t.value.replace(/[₹,\s]/g,'');draw();return}if(d.advk){const L=a.advm[+d.i];L[d.advk]=d.advk==='amt'?t.value.replace(/[₹,\s]/g,''):t.value;draw();return}
    if(t.value==='__add'&&d.k==='cat'){const n=addCat();if(!n){draw();return}t.innerHTML=catOpts(n);t.value=n}
    if(d.pamt){a.pamt[d.pamt]=r2(+t.value.replace(/[₹,\s]/g,'')||0);syncX();draw();return}
    if(d.k&&d.i!=null&&d.lk){const L=arrOf(d.lk)[+d.i];L[d.k]=d.k==='amt'||d.k==='gst'?t.value.replace(/[₹,\s]/g,''):t.value;if(d.k==='t'&&t.value==='int'&&!L.cat)L.cat='Internal transfer';if(d.k==='bu'){if(t.value===POOL){L.dept=POOL}else if(L.dept===POOL)L.dept='';delete L.split}if(d.k==='cat'){if(t.value===META_CAT){L.bu=META_BU;L.dept=META_BU;delete L.split}else if(L.bu===META_BU){L.bu='';L.dept=''}}draw()}
    else if(d.ck){const c=CARDX[d.ck];if(t.checked){a.cards.push(c.id);cedit[c.id]=cedit[c.id]||{...c}}else a.cards=a.cards.filter(x=>x!==c.id);draw()}
    else if(d.c){cedit[d.c][d.k]=t.value;if(d.k==='cat'){const E=cedit[d.c];if(t.value===META_CAT){E.bu=META_BU;E.dept=META_BU;draw();return}else if(E.bu===META_BU){E.bu='';E.dept='';draw();return}}if(d.k==='bu'){if(t.value===POOL)cedit[d.c].dept=POOL;else if(cedit[d.c].dept===POOL)cedit[d.c].dept='';draw();return}$('dfoot').querySelectorAll('[data-save],[data-savenext]').forEach(x=>x.disabled=!okToSave())}
    else if(t.id==='advsid'){a.sid=t.value;draw()}
    else if(t.id==='note')a.note=t.value};
  D.oninput=e=>{const t=e.target,d=t.dataset;if(d.advk==='amt'){a.advm[+d.i].amt=t.value.replace(/[₹,\s]/g,'');return}if(d.sp){spEvent(e,gsp,()=>{});return}
    if(t.id==='pq'){pq=t.value;clearTimeout(D._q);D._q=setTimeout(draw,200)}
    else if(d.k==='amt'&&d.i!=null&&d.lk){arrOf(d.lk)[+d.i].amt=t.value.replace(/[₹,\s]/g,'');const diff=r2(totOf(d.lk)-sum(arrOf(d.lk),l=>+l.amt||0)),s=$('alloc-'+d.lk);s.className=diff===0?'ok-b':'bad-b';s.textContent=diff===0?'✓ Fully allocated':(diff>0?W2(diff)+' left to allocate':W2(-diff)+' over');$('dfoot').querySelectorAll('[data-save],[data-savenext]').forEach(x=>x.disabled=!okToSave())}
    else if(d.k==='cat'&&d.i!=null&&d.lk){arrOf(d.lk)[+d.i].cat=t.value;$('dfoot').querySelectorAll('[data-save],[data-savenext]').forEach(x=>x.disabled=!okToSave())}
    else if(d.c&&d.k==='cat'){cedit[d.c].cat=t.value}
    else if(t.id==='note')a.note=t.value};
}
function openDrawer(t,s,draw){$('dt').textContent=t;$('ds').innerHTML=s;draw();$('scrim').hidden=false;$('drawer').hidden=false;$('dbody').scrollTop=0}
function closeDrawer(){$('scrim').hidden=true;$('drawer').hidden=true;const D=$('drawer');D.onclick=D.oninput=D.onchange=null}

const payStatus=p=>{if(p.nc)return 'nc';const ap=payApp(p);if(p.net&&ap>=netDue(p)-1)return 'paid';if(ap>=1)return 'part';if(p.bank)return 'paid';return p.fy==='FY25-26'?'hist':p.net?'open':'blank'};
// ================= shared building blocks — same structure as Banking =================
const BP={s2:v=>Math.abs(v)>=1e7?`₹${(v/1e7).toFixed(2)}Cr`:Math.abs(v)>=1e5?`₹${(v/1e5).toFixed(1)}L`:Math.abs(v)>=1e3?`₹${Math.round(v/1e3)}k`:`₹${Math.round(v)}`};
BP.spark=(vals,c,si)=>{if(!vals.length)return '';const Wd=220,H=44,mx=Math.max(1,...vals),mn=Math.min(0,...vals),x=i=>vals.length>1?4+i*(Wd-8)/(vals.length-1):Wd/2,y=v=>H-4-(v-mn)/(mx-mn||1)*(H-10);
  const pts=vals.map((v,i)=>`${x(i)},${y(v)}`).join(' ');if(si==null||si<0)si=vals.length-1;
  return `<svg class="bp-spark" viewBox="0 0 ${Wd} ${H}" aria-hidden="true"><polygon points="${x(0)},${H} ${pts} ${x(vals.length-1)},${H}" fill="${c}" opacity=".08"/><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(si)}" cy="${y(vals[si])}" r="3.5" fill="#fff" stroke="${c}" stroke-width="2"/></svg>`};
BP.kpi=(label,val,cls,sub,sp)=>`<div class="bp-kpi"><div class="bp-kl">${label}</div><div class="bp-kv ${cls||''}">${val}</div><div class="bp-ks">${sub}</div>${sp||''}</div>`;
BP.rank=(arr,lim,tot,empty)=>arr.length?`<div class="bp-rank">${arr.slice(0,lim).map(([k,v],i)=>`<div class="bp-rr"><span class="bp-rn">${i+1}</span><div class="bp-rm"><div class="bp-rt"><span>${esc(k)}</span><b>${W(v)}</b></div><div class="bp-rb"><div style="width:${Math.max(2,v/arr[0][1]*100)}%;background:${PAL[i%PAL.length]}"></div></div></div><span class="bp-rp">${pct(v/(tot||1))}</span></div>`).join('')}</div>`:`<div class="muted small">${empty||'Nothing mapped yet.'}</div>`;
BP.mrow=(c,l,v,s)=>`<tr><td><i class="bp-dot" style="background:${c}"></i>${l}</td><td class="num"><b>${v}</b>${s?`<small>${s}</small>`:''}</td></tr>`;
BP.card=(title,sub,body,extra)=>`<div class="bp-card"${extra||''}><div class="bp-ch"><div><h2>${title}</h2><div class="bp-sub">${sub}</div></div></div>${body}</div>`;
BP.head=(eyebrow,h1,meta,tools)=>`<div class="bp-head"><div><div class="bp-eyebrow">${eyebrow}</div><h1>${h1}</h1><div class="bp-meta">${meta.map(x=>`<span${x.live?' class="bp-live"':''}>${x.live?'<i></i>':''}${x.t||x}</span>`).join('')}</div></div><div class="bp-tools">${tools}</div></div>`;
BP.stmt=rows=>`<table class="stmt"><tbody>${rows.map(([cls,l,v,vc])=>`<tr class="${cls}"><td>${l}</td><td class="num ${vc||''}">${v}</td></tr>`).join('')}</tbody></table>`;
// line chart in the banking style: area lines, dots, optional net label above each month
BP.chart=(cats,ser,selIdx,netLbl)=>{const Wd=1100,H=290,L=64,R=18,T=28,B=30;if(!cats.length)return '<div class="muted small">No data in this period.</div>';
  let mx=1;ser.forEach(s=>s.v.forEach(v=>{if(v>mx)mx=v}));const p=Math.pow(10,Math.floor(Math.log10(mx))),q=mx/p;mx=(q<=1?1:q<=2?2:q<=2.5?2.5:q<=5?5:10)*p;
  const iw=Wd-L-R,ih=H-T-B,gw=iw/cats.length,gx=i=>L+gw*i+gw/2,gy=v=>T+ih-Math.max(0,v)/mx*ih;
  let o=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Monthly chart">`;
  for(let t=0;t<=4;t++){const v=mx*t/4;o+=`<line x1="${L}" x2="${Wd-R}" y1="${gy(v)}" y2="${gy(v)}" stroke="#EEF1F6"/><text x="${L-10}" y="${gy(v)+4}" text-anchor="end" font-size="11" fill="#8A93A6">${BP.s2(v)}</text>`}
  cats.forEach((c,i)=>{if(i===selIdx)o+=`<rect x="${gx(i)-gw/2+4}" y="${T-6}" width="${gw-8}" height="${ih+6}" rx="8" fill="#F3F6FB"/>`;
    if(netLbl){const n=netLbl[i];if(n)o+=`<text x="${gx(i)}" y="${Math.min(...ser.map(s=>gy(s.v[i])))-9}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${n>0?'#C2413A':'#1F8A5B'}">${n>0?'+':'−'}${BP.s2(Math.abs(n))}</text>`}
    o+=`<text x="${gx(i)}" y="${H-9}" text-anchor="middle" font-size="11.5" fill="${i===selIdx?'#0F1B3D':'#5B6478'}" font-weight="${i===selIdx?700:500}">${c}</text>`});
  ser.forEach(s=>{const pts=s.v.map((v,i)=>`${gx(i)},${gy(v)}`).join(' ');o+=`${s.dash?'':`<polygon points="${gx(0)},${T+ih} ${pts} ${gx(s.v.length-1)},${T+ih}" fill="${s.c}" opacity=".09"/>`}<polyline points="${pts}" fill="none" stroke="${s.c}" stroke-width="${s.dash?2:2.5}" ${s.dash?'stroke-dasharray="5 4"':''} stroke-linejoin="round"/>`+s.v.map((v,i)=>`<circle cx="${gx(i)}" cy="${gy(v)}" r="4" fill="#fff" stroke="${s.c}" stroke-width="2"><title>${cats[i]} · ${s.n}: ${W(v)}</title></circle>`).join('')});
  return o+`</svg><div class="bp-legend">${ser.map(s=>`<span><i ${s.dash?'class="ln" style="border-color:'+s.c+'"':`style="background:${s.c}"`}></i>${s.n}</span>`).join('')}${netLbl?'<span class="muted">Figure above each month = accrual − cash</span>':''}</div>`};
const grpN=(arr,f,v)=>{const m={};arr.forEach(x=>{const k=f(x);m[k]=(m[k]||0)+v(x)});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
const unmappedN=()=>BANK.filter(b=>b.wd&&!ALLOC[b.id]).length;
const startBtn=()=>{const n=unmappedN();return n?`<button class="btn" type="button" data-act="start">Start mapping · ${n} left</button>`:''};

// ================= v6 design: clean finance dashboard (tiles · area chart · table + side panel) =================
const VC={'Connectadot Learning':'#2B4BB8','Artico The School':'#8E4FB8','Clef Music Learning':'#F59E0B','Pitone':'#E05AA0','Chapterone Academy':'#00B5E2'};
const V6={COL:['#2B4BB8','#00B5E2','#F59E0B','#8E4FB8','#E05AA0','#13296F','#9AA6BF']};
V6.s2=v=>Math.abs(v)>=1e7?`₹${(v/1e7).toFixed(1)}Cr`:Math.abs(v)>=1e5?`₹${(v/1e5).toFixed(1)}L`:Math.abs(v)>=1e3?`₹${Math.round(v/1e3)}k`:`₹${Math.round(v)}`;
V6.delta=(cur,prev,goodUp)=>{if(prev==null||!prev||cur==null)return '';const g=(cur-prev)/Math.abs(prev),good=goodUp?g>=0:g<=0;return `<span class="d6 ${good?'up':'dn'}">${g>=0?'↑':'↓'} ${Math.abs(g*100).toFixed(2)}%</span>`};
V6.tile=(l,v,d,sub,col)=>`<div class="t6"><div class="t6l">${l}</div><div class="t6v"><b${col?` style="color:${col}"`:''}>${v}</b>${d||''}</div>${sub?`<div class="t6s">${sub}</div>`:''}</div>`;
V6.head=(title,meta,tools)=>`<div class="h6"><div><h1>${title}</h1><div class="h6m">${meta}</div></div><div class="h6t">${tools}</div></div>`;
V6.legend=items=>`<div class="lg6">${items.map(x=>`<div><div class="lg6n"><i style="background:${x.c}"></i>${x.n}</div><div class="lg6v"><b>${x.v}</b>${x.d||''}</div></div>`).join('<span class="lg6sep"></span>')}</div>`;
const CH6={};let CH6N=0;
const VBC=['#2B4BB8','#14A38B','#F59E0B','#E05AA0','#8E74E6','#0EA5E9','#F97316','#22C55E','#EF4444','#6366F1','#EAB308','#06B6D4'];
V6.chart=(cats,A,B,vol)=>{if(!cats.length)return '<div class="muted small" style="padding:30px 0">No data in this period.</div>';
  const id='x'+(++CH6N),Wd=1000,H=330,L=62,R=12,T=14,VB=46,B0=26,ih=H-T-VB-B0-8;
  let mx=1;[A,B].forEach(s=>s&&s.v.forEach(v=>{if(v>mx)mx=v}));const p=Math.pow(10,Math.floor(Math.log10(mx))),q=mx/p;mx=(q<=1?1:q<=2?2:q<=2.5?2.5:q<=5?5:10)*p;
  const n=cats.length,gw=(Wd-L-R)/n,gx=i=>L+gw*i+gw/2,gy=v=>T+ih-Math.max(0,v)/mx*ih;
  const path=v=>v.map((y,i)=>{const x=gx(i),yy=gy(y);if(!i)return `M${x},${yy}`;const px=gx(i-1),py=gy(v[i-1]),cx=(px+x)/2;return `C${cx},${py} ${cx},${yy} ${x},${yy}`}).join('');
  let o=`<div class="c6" data-ch="${id}"><svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Monthly chart"><defs><linearGradient id="g${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${A.c}" stop-opacity=".22"/><stop offset="1" stop-color="${A.c}" stop-opacity="0"/></linearGradient></defs>`;
  for(let t=0;t<=4;t++){const v=mx*t/4;o+=`<line x1="${L}" x2="${Wd-R}" y1="${gy(v)}" y2="${gy(v)}" stroke="#EEF0F4"/><text x="${L-10}" y="${gy(v)+4}" text-anchor="end" font-size="12" fill="#8B93A3">${V6.s2(v)}</text>`}
  if(vol){const vm=Math.max(1,...vol),vy=H-B0;vol.forEach((v,i)=>{const h=Math.max(2,v/vm*VB),bw=Math.min(26,gw*.4);o+=`<rect class="vb6" data-b="${i}" x="${gx(i)-bw/2}" y="${vy-h}" width="${bw}" height="${h}" rx="4" fill="#B4DCFC" style="animation-delay:${i*45}ms"/>`})}
  if(B)o+=`<path d="${path(B.v)}" fill="none" stroke="${B.c}" stroke-width="2.2"/>`;
  o+=`<path d="${path(A.v)}L${gx(n-1)},${T+ih}L${gx(0)},${T+ih}Z" fill="url(#g${id})"/><path d="${path(A.v)}" fill="none" stroke="${A.c}" stroke-width="2.6"/>`;
  o+=`<circle cx="${gx(n-1)}" cy="${gy(A.v[n-1])}" r="5" fill="${A.c}" stroke="#fff" stroke-width="2"/>`+(B?`<circle cx="${gx(n-1)}" cy="${gy(B.v[n-1])}" r="4.5" fill="${B.c}" stroke="#fff" stroke-width="2"/>`:'');
  cats.forEach((c,i)=>{o+=`<text x="${gx(i)}" y="${H-6}" text-anchor="middle" font-size="12.5" fill="#6B7280">${c}</text><rect class="hz" data-i="${i}" x="${L+gw*i}" y="${T}" width="${gw}" height="${H-T-B0}" fill="transparent"/>`});
  o+=`<line class="gl" x1="0" x2="0" y1="${T}" y2="${T+ih}" stroke="#C7CCD6" stroke-dasharray="3 3" visibility="hidden"/></svg><div class="tp6" hidden></div></div>`;
  CH6[id]={cats,A,B,Wd,H,gx,gy,vol};return o};
V6.list=(rows,total,cols)=>{if(!rows.length)return '<div class="muted small" style="padding:10px 0">Nothing mapped yet.</div>';const mx=rows[0][1]||1;return `<div class="l6">${rows.map(([k,v],i)=>`<div class="l6r"><div class="l6t"><span>${esc(k)}</span><b>${W(v)}</b></div><i style="width:${Math.max(4,v/mx*100)}%;background:${(cols&&cols[i])||VC[k]||V6.COL[i%V6.COL.length]}"></i></div>`).join('')}</div>`};
V6.spark=(vals,c,avg)=>{if(vals.length<2)return '';const Wd=320,H=70,mx=Math.max(...vals,1),mn=Math.min(...vals,0),x=i=>i*(Wd-8)/(vals.length-1)+4,y=v=>H-6-(v-mn)/(mx-mn||1)*(H-14);
  const d=vals.map((v,i)=>`${i?'L':'M'}${x(i)},${y(v)}`).join(''),a=avg!=null?y(avg):null;
  return `<svg class="sp6" viewBox="0 0 ${Wd} ${H}" aria-hidden="true">${a!=null?`<line x1="0" x2="${Wd}" y1="${a}" y2="${a}" stroke="#9AA3B2" stroke-dasharray="3 3"/>`:''}<path d="${d}" fill="none" stroke="${c}" stroke-width="2"/><circle cx="${x(vals.length-1)}" cy="${y(vals[vals.length-1])}" r="3.5" fill="${c}"/></svg>`};
V6.side=o=>`<aside class="p6"><div class="p6in"><div class="p6h"><h2>${o.title}</h2></div>${o.tabs||''}<div class="p6big">${o.big}</div><div class="p6sub">${o.sub||''}</div>${o.spark||''}${o.sparkLbl?`<div class="p6sl">${o.sparkLbl}</div>`:''}
  <div class="p6lh"><h3>${o.listTitle}</h3></div>${o.list}<div class="p6f">${o.foot||''}</div></div></aside>`;
V6.shell=(main,side)=>`<div class="s6"><section class="m6">${main}</section>${side}</div>`;
V6.av=name=>{const t=String(name||'?').replace(/[^A-Za-z ]/g,' ').trim(),c=['#E8EAFE','#FDF1DE','#E3F6FB','#F6E8FB','#FCE7F1'][t.length%5],f=['#2B4BB8','#B7791F','#0B7FA6','#8E4FB8','#B8326E'][t.length%5];return `<span class="av6" style="background:${c};color:${f}">${esc((t[0]||'?').toUpperCase())}</span>`};
V6.pager=(key,page,pages)=>`<div class="pg6"><span>Page ${page+1} of ${pages}</span><button class="b6 ghost sm" type="button" data-pg6="${key}:-1" ${page?'':'disabled'}>‹</button><button class="b6 ghost sm" type="button" data-pg6="${key}:1" ${page<pages-1?'':'disabled'}>›</button></div>`;
V6.seg=(items,key,cur)=>`<div class="sg6">${items.map(([k,l])=>`<button type="button" data-${key}="${k}" class="${cur===k?'on':''}">${l}</button>`).join('')}</div>`;
V6.payee=b=>{const s=(b.p||'').split('/');if(/OPENAI/.test(b.p))return 'OpenAI (ChatGPT)';if(/YESBANKCARD/.test(b.p))return 'Yes Bank card bill';if(/RAZORPAY/.test(b.p))return 'Razorpay settlement';if(s[1]==='SHP')return ((s[3]||'').split('_')[0].trim())||'Online merchant';if(s[0]==='CHRG')return 'Bank charges';if(/^FT IMPS/.test(b.p))return (s[3]||s[1]||b.p).trim();return (s[1]||b.p).trim()};

// ================= EXPENSES =================
// Operating = running cost. Accrual = the month the cost belongs to: mapped expenses + payroll at employer CTC of the payroll month.
// Cash = the month money left the bank: expenses paid + net salary released (the next month) + TDS / PF paid to the government.
// TDS and PF payments are already inside the payroll cost, so they count in cash only. Only mapped transactions are shown.
const STAT_CATS=['TDS Payment','PF / ESI Payment','Professional Tax Payment'],QM={Q1:['04','05','06'],Q2:['07','08','09'],Q3:['10','11','12'],Q4:['01','02','03']};
const fyMonths=fy=>{const s=2000+ +fy.slice(2,4);return Array.from({length:12},(_,i)=>{const k=(3+i)%12+1;return `${k<4?s+1:s}-${String(k).padStart(2,'0')}`})};
const nextM=m=>{const y=+m.slice(0,4),k=+m.slice(5,7);return k===12?`${y+1}-01`:`${y}-${String(k+1).padStart(2,'0')}`},prevM=m=>{const y=+m.slice(0,4),k=+m.slice(5,7);return k===1?`${y-1}-12`:`${y}-${String(k-1).padStart(2,'0')}`};
const ctcOf=p=>p.ctc||((p.gross||0)+(p.erpf||0));
function expLines(){const out=[];
  for(const l of lines()){if(l.k==='pay'&&l.accOnly)continue;if(l.k==='op'&&STAT_CATS.includes(l.cat)){out.push({...l,k:'stat',cashOnly:1,sam:l.am});continue}out.push(l)}
  for(const p of PAY)if(p.fy==='FY26-27'&&!p.nc&&p.gross)for(const l of p.split)out.push({k:'pay',bu:l.bu,dept:l.dept,cat:'Payroll',am:p.m,cm:null,amt:ctcOf(p)*(+l.pct||0)/100,accOnly:1});
  return out}
function expenses(){S.esrc=S.esrc||'all';
  const nonS=S.scope==='non',acc=!nonS&&S.basis==='accrual',fy=S.efy||CURFY,all=expLines(),fm=fyMonths(fy),qs=S.eq&&QM[S.eq]?fm.filter(m=>QM[S.eq].includes(m.slice(5))):fm;
  const upto=qs.filter(m=>m<=LASTM),em=S.em&&upto.includes(S.em)?S.em:'';
  const unB=m=>BANK.filter(b=>b.wd&&!isHist(b)&&!ALLOC[b.id]&&mo(b.d)===m).length,unC=m=>CARD.filter(c=>!c.dept&&(c.am||c.d.slice(0,7))===m).length,done=m=>!unB(m)&&!unC(m);
  const cats=(em?[em]:upto).filter(m=>!S.edone||done(m)),inP=m=>cats.includes(m);
  const A=l=>!l.cashOnly&&l.am,C=l=>!l.accOnly&&l.cm,isOp=l=>l.k==='op'||l.k==='cardp';
  const bk=(f,key)=>{const o={};for(const l of all)if(f(l)&&l[key])o[l[key]]=(o[l[key]]||0)+l.amt;return o};
  const isCardL=l=>l.k==='cardp'||l.src==='card',srcOK=l=>S.esrc==='bank'?!isCardL(l):S.esrc==='card'?isCardL(l):true,bkS=(f,key)=>bk(l=>f(l)&&srcOK(l),key),both=!S.esrc||S.esrc==='all';
  const oaO=bk(l=>A(l)&&isOp(l),'am'),oaP=bk(l=>A(l)&&l.k==='pay','am'),ocO=bk(l=>C(l)&&isOp(l),'cm'),ocP=bk(l=>C(l)&&l.k==='pay','cm');
  const ocT=bk(l=>C(l)&&l.k==='stat'&&l.cat==='TDS Payment','cm'),ocF=bk(l=>C(l)&&l.k==='stat'&&(l.cat==='PF / ESI Payment'||l.cat==='Professional Tax Payment'),'cm');
  const nC=bk(l=>C(l)&&l.k==='non','cm'),nI=bk(l=>C(l)&&l.int,'cm');
  // which payroll month(s) the salary paid in a month belongs to
  const pfor={};for(const l of all)if(l.k==='pay'&&l.cm&&l.pm)(pfor[l.cm]=pfor[l.cm]||new Set()).add(l.pm);
  const payFor=m=>pfor[m]?[...pfor[m]].sort().map(x=>mm(x)).join(' + ')+' payroll':'';
  const oaOs=bkS(l=>A(l)&&isOp(l),'am'),oaPs=bkS(l=>A(l)&&l.k==='pay','am'),ocOs=bkS(l=>C(l)&&isOp(l),'cm'),ocPs=bkS(l=>C(l)&&l.k==='pay','cm'),ocTs=bkS(l=>C(l)&&l.k==='stat'&&l.cat==='TDS Payment','cm'),ocFs=bkS(l=>C(l)&&l.k==='stat'&&(l.cat==='PF / ESI Payment'||l.cat==='Professional Tax Payment'),'cm'),nCs=bkS(l=>C(l)&&l.k==='non','cm'),nIs=bkS(l=>C(l)&&l.int,'cm');
  const g=(o,m)=>o[m]||0,tt=o=>sum(cats,m=>g(o,m));
  const accS=cats.map(m=>nonS?g(nC,m):g(oaO,m)+g(oaP,m)),cashS=cats.map(m=>nonS?g(nC,m):g(ocO,m)+g(ocP,m)+g(ocT,m)+g(ocF,m));
  const aT=sum(accS,x=>x),cT=sum(cashS,x=>x),tot=acc?aT:cT;
  const dl=f=>{const m=em||[...cats].reverse().find(x=>f(x)>0&&!(x===LASTM&&+LASTD.slice(8)<28));if(!m)return '';const q=prevM(m);if(!(f(q)>0))return '';return V6.delta(f(m),f(q),0).replace('<span ',`<span title="${ml(m)} compared with ${ml(q)}" `)};
  const totF=m=>nonS?g(nC,m):acc?g(oaO,m)+g(oaP,m):g(ocO,m)+g(ocP,m)+g(ocT,m)+g(ocF,m);
  // scope lines in the period, for the breakdown tables and "where it went"
  const inScope=l=>nonS?l.k==='non':(acc?(isOp(l)||l.k==='pay'):(isOp(l)||l.k==='pay'||l.k==='stat')),mkey=l=>acc?l.am:l.cm;
  const cur=all.filter(l=>inScope(l)&&srcOK(l)&&(acc?A(l):C(l))&&inP(mkey(l)));
  const depts=grpN(cur,l=>l.dept,l=>l.amt),bus=grpN(cur,l=>l.bu,l=>l.amt),catg=grpN(cur,l=>l.cat,l=>l.amt);
  const unBn=sum(cats,unB),unCn=sum(cats,unC),period=em?ml(em):(S.eq?`${S.eq} · ${fyLabel(fy)}`:fyLabel(fy)),scopeL=nonS?'Non-operating expense':'Operating expense';
  const nM=cats.filter((m,i)=>(acc?accS:cashS)[i]).length||1;
  const open=m=>unB(m)>0?`<button type="button" class="wn6 lk" data-tomap="${m}" title="Open these in Banking and map them">${unB(m)+unC(m)} to map</button>`:`<button type="button" class="wn6 lk" data-tomap="${m}" data-card="" title="Open these in Banking and map them">${unC(m)} to map</button>`;
  const mstat=m=>done(m)?'':open(m);
  const sh=['dept','cat','bu','gst'],isMonthTab=!sh.includes(S.etab);
  let th,tr,gx='';
  if(isMonthTab){
    if(nonS){th=['Month','Mapping','Non-operating expense','of which internal transfers'];
      tr=cats.map(m=>[`<span style="white-space:nowrap">${ml(m)}</span>`,mstat(m),`<b>${W(g(nCs,m))}</b>`,W(g(nIs,m))]);if(tr.length)tr.push(['<b>Total</b>','',`<b>${W(tt(nCs))}</b>`,W(tt(nIs))])}
    else{th=['Month','Mapping','Operating','Payroll CTC','Total','Operating','Net salary','TDS','PF & PT','Total','Accrual − cash'];
      const row=m=>{const a=g(oaOs,m)+g(oaPs,m),c=g(ocOs,m)+g(ocPs,m)+g(ocTs,m)+g(ocFs,m),pf=payFor(m);return [`<span style="white-space:nowrap">${ml(m)}</span>`,mstat(m),W(g(oaOs,m)),W(g(oaPs,m)),`<b>${W(a)}</b>`,W(g(ocOs,m)),`${W(g(ocPs,m))}${pf?`<small>${pf}</small>`:''}`,W(g(ocTs,m)),W(g(ocFs,m)),`<b>${W(c)}</b>`,`<span class="${a-c>0?'neg':''}">${W(a-c)}</span>`]};
      tr=cats.map(row);if(tr.length)tr.push(['<b>Total</b>','',W(tt(oaOs)),W(tt(oaPs)),`<b>${W(tt(oaOs)+tt(oaPs))}</b>`,W(tt(ocOs)),W(tt(ocPs)),W(tt(ocTs)),W(tt(ocFs)),`<b>${W(cT)}</b>`,W(aT-cT)])}}
  else if(S.etab==='gst'){const gl=cur.filter(l=>(+l.sgst||0)>0),gT=sum(gl,l=>l.sgst),m={};gl.forEach(l=>{const k=l.dept+'|'+l.cat;(m[k]=m[k]||{d:l.dept,cat:l.cat,g:0,a:0,pb:0,pc:0}).g+=+l.sgst;m[k].a+=l.amt;m[k][isCardL(l)?'pc':'pb']+=l.amt+(+l.sgst||0)});
    gx=`<div class="note6">GST inside payments is booked once, to ${GST_DEPT}. ${gl.length} payment${gl.length===1?'':'s'} carried GST in this period: ${W(gT)} in total.</div>`;
    th=['Department','Category','Base (excl. GST)','GST','Total paid',...(both?['From bank','From card']:[]),'Share of GST'];tr=Object.values(m).sort((x,y)=>y.g-x.g).map(r=>[esc(r.d),esc(r.cat),W(r.a),W(r.g),W(r.a+r.g),...(both?[r.pb?W(r.pb):'—',r.pc?W(r.pc):'—']:[]),pct(r.g/(gT||1))]);if(tr.length)tr.push(['<b>Total</b>','',W(sum(gl,l=>l.amt)),`<b>${W(gT)}</b>`,W(sum(gl,l=>l.amt)+gT),...(both?[W(sum(gl.filter(l=>!isCardL(l)),l=>l.amt+(+l.sgst||0))),W(sum(gl.filter(l=>isCardL(l)),l=>l.amt+(+l.sgst||0)))]:[]),'100%'])}
  else{const key=S.etab;th=[{dept:'Department',cat:'Category',bu:'Vertical'}[key],'Amount',...(both?['From bank','From card']:[]),'Share','GST (incl.)',...(key==='bu'?[]:BUS.map(x=>x.split(' ')[0]))];
    tr=grpN(cur,l=>l[key],l=>l.amt).map(([k,v])=>{const kl=cur.filter(l=>l[key]===k),r=[esc(k),W(v),...(both?[(x=>x?W(x):'—')(sum(kl.filter(l=>!isCardL(l)),l=>l.amt)),(x=>x?W(x):'—')(sum(kl.filter(l=>isCardL(l)),l=>l.amt))]:[]),pct(v/((both?tot:sum(cur,l=>l.amt))||1)),W(sum(cur.filter(l=>l[key]===k),l=>l.sgst||0))||'—'];if(key!=='bu')BUS.forEach(bu=>r.push(W(sum(cur.filter(l=>l[key]===k&&l.bu===bu),l=>l.amt))||'—'));return r})}
  const nTxt=isMonthTab?2:1;
  const thead=isMonthTab&&!nonS?`<tr class="gh6"><th rowspan="2">Month</th><th rowspan="2">Mapping</th><th colspan="3" class="gc6">Accrual</th><th colspan="5" class="gc6">Cash</th><th rowspan="2" class="num">Accrual − cash</th></tr><tr>${th.slice(2,10).map(h=>`<th class="num">${h}</th>`).join('')}</tr>`:`<tr>${th.map((h,i)=>`<th class="${i>=nTxt?'num':''}">${h}</th>`).join('')}</tr>`;
  const lack=cats.filter(m=>!done(m));
  const mapNote=lack.length?`<div class="note6 xmap">Mapping is not finished for ${lack.length} month${lack.length===1?'':'s'}, so these figures leave out what is not mapped yet. Click a “to map” tag to open those transactions in Banking.<span class="xnb"><button class="b6 ghost sm${S.edone?' blu':''}" type="button" data-edone="1" aria-pressed="${!!S.edone}">${S.edone?'Showing fully mapped months only':'Show fully mapped months only'}</button>${startBtn().replace('class="btn"','class="b6 sm"')}</span></div>`:'';
  // ----- payroll table (operating only): every register column, then the bank payments that settle it
  const pms=[...new Set([...PAY.filter(p=>p.fy==='FY26-27'&&inP(p.m)).map(p=>p.m),...cats.flatMap(m=>[...(pfor[m]||[])])])].filter(m=>PAY.some(p=>p.m===m)).sort();
  const stat=cat=>all.filter(l=>l.k==='stat'&&l.cat===cat),tdsL=stat('TDS Payment'),pfL=stat('PF / ESI Payment'),ptL=stat('Professional Tax Payment');
  const sp=(L,m)=>{const x=L.filter(l=>l.sam===m);return {a:sum(x,l=>l.amt),cm:x.map(l=>l.cm).filter(Boolean).sort()[0]}};
  const pRow=m=>{const r=PAY.filter(p=>p.m===m),f=k=>sum(r,p=>+p[k]||0),gross=f('gross'),retCash=sum(r,p=>p.rett==='CTC Provision'?0:(+p.ret||0)),calc=gross-f('oded')-f('tds')-retCash-f('epf')-f('pt')-f('lwf')-f('oc')-f('hold')-sum(r,advE)-f('fnf')+f('rel'),srcCtc=r.some(p=>p.ctc);
    const nb=r.filter(p=>p.bank),notes=[...new Set([...nb.map(p=>(ALLOC[p.bank]&&ALLOC[p.bank].note)||''),...r.map(p=>p.rem||''),...r.map(p=>FLAGS['pay:'+p.id]&&FLAGS['pay:'+p.id]!=='(no note)'?`⚑ ${p.name}: ${FLAGS['pay:'+p.id]}`:'')].map(x=>String(x).trim()).filter(x=>x&&x!=='x'))];
    return {m,n:new Set(r.map(p=>p.sid)).size,gross,erpf:f('erpf'),ctc:sum(r,ctcOf),srcCtc,oded:f('oded'),tds:f('tds'),ret:f('ret'),epf:f('epf'),pt:f('pt'),lwf:f('lwf'),oc:f('oc'),hold:f('hold'),adv:sum(r,advE),rel:f('rel'),net:calc,calc,paid:sum(r,payPaid),lk:nb.length,cnt:r.length,dates:[...new Set(nb.map(p=>BANK[p.bank-1].d))].sort(),notes}};
  const PR=pms.map(pRow),PT=f=>sum(PR,f),pp=(a,b)=>b?pct(a/b):'—';
  const payHtml=nonS||S.esrc==='card'?'':`<div class="sec6"><div class="sec6h"><h2>Payroll</h2></div>
    <div class="tw xpw"><table class="tb6 wide"><thead><tr class="gh6"><th rowspan="2" class="stk">Payroll month</th><th rowspan="2" class="num">People</th><th colspan="3" class="gc6">Earnings</th><th colspan="11" class="gc6">Deductions</th><th rowspan="2" class="num">Retention release</th><th rowspan="2" class="num">Net payable</th><th colspan="5" class="gc6">Bank payment</th><th colspan="3" class="gc6">Statutory payments</th></tr>
    <tr><th class="num">Gross pay</th><th class="num">Employer PF</th><th class="num">Employer CTC</th><th class="num">Other deductions</th><th class="num">TDS %</th><th class="num">TDS amount</th><th class="num">Retention %</th><th class="num">Retention amount</th><th class="num">Employee PF</th><th class="num">Professional tax</th><th class="num">Welfare / LWF</th><th class="num">Other compliance</th><th class="num">Retention benefit hold</th><th class="num">Advance recovery</th><th>Released in</th><th class="num">Net matched to bank</th><th class="num">Still to pay</th><th>Bank mapping</th><th>Note from Banking</th><th class="num">TDS paid</th><th class="num">PF due</th><th class="num">PF paid</th><th class="num">PT paid</th></tr></thead><tbody>
    ${PR.map(x=>{const t=sp(tdsL,x.m),f=sp(pfL,x.m),q=sp(ptL,x.m),bal=Math.round((x.net-x.paid)*100)/100,bad=Math.abs(x.calc-x.net)>1,inm=y=>y.cm?`<small>paid in ${mm(y.cm)}</small>`:'';
      return `<tr><td class="stk"><b>${ml(x.m)}</b></td><td class="num">${x.n}</td><td class="num">${W(x.gross)}</td><td class="num">${W(x.erpf)}</td><td class="num"><b>${W(x.ctc)}</b>${x.srcCtc?'':'<small title="The register has no employer CTC for this month, so gross pay plus employer PF is used">†</small>'}</td>
      <td class="num">${W(x.oded)}</td><td class="num">${pp(x.tds,x.gross)}</td><td class="num">${W(x.tds)}</td><td class="num">${pp(x.ret,x.gross)}</td><td class="num">${W(x.ret)}</td><td class="num">${W(x.epf)}</td><td class="num">${W(x.pt)}</td><td class="num">${W(x.lwf)}</td><td class="num">${W(x.oc)}</td><td class="num">${W(x.hold)}</td><td class="num">${W(x.adv)}</td>
      <td class="num">${W(x.rel)}</td><td class="num"><b>${W(x.net)}</b></td>
      <td>${ml(nextM(x.m))}</td><td class="num">${W(x.paid)}</td><td class="num"><span class="${bal>0?'neg':''}">${W(bal)}</span></td>
      <td class="small">${x.lk===x.cnt&&x.cnt?'<span class="ok6">All linked</span>':`<span class="wn6">${x.lk} of ${x.cnt} linked</span>`}${x.dates.length?`<small>${x.dates.map(fd).join(', ')}</small>`:''}</td>
      <td class="xnt">${x.notes.length?esc(x.notes.join(' · ')):'<span class="muted">—</span>'}</td>
      <td class="num">${W(t.a)}${inm(t)}</td><td class="num">${W(x.epf+x.erpf)}</td><td class="num">${W(f.a)}${inm(f)}</td><td class="num">${W(q.a)}${inm(q)}</td></tr>`}).join('')||'<tr><td colspan="27" class="muted">No payroll register for this period.</td></tr>'}
    ${PR.length?`<tr class="tot"><td class="stk"><b>Total</b></td><td></td><td class="num">${W(PT(x=>x.gross))}</td><td class="num">${W(PT(x=>x.erpf))}</td><td class="num"><b>${W(PT(x=>x.ctc))}</b></td><td class="num">${W(PT(x=>x.oded))}</td><td class="num">${pp(PT(x=>x.tds),PT(x=>x.gross))}</td><td class="num">${W(PT(x=>x.tds))}</td><td class="num">${pp(PT(x=>x.ret),PT(x=>x.gross))}</td><td class="num">${W(PT(x=>x.ret))}</td><td class="num">${W(PT(x=>x.epf))}</td><td class="num">${W(PT(x=>x.pt))}</td><td class="num">${W(PT(x=>x.lwf))}</td><td class="num">${W(PT(x=>x.oc))}</td><td class="num">${W(PT(x=>x.hold))}</td><td class="num">${W(PT(x=>x.adv))}</td><td class="num">${W(PT(x=>x.rel))}</td><td class="num"><b>${W(PT(x=>x.net))}</b></td><td></td><td class="num">${W(PT(x=>x.paid))}</td><td class="num">${W(PT(x=>x.net-x.paid))}</td><td></td><td></td><td class="num">${W(sum(PR,x=>sp(tdsL,x.m).a))}</td><td class="num">${W(PT(x=>x.epf+x.erpf))}</td><td class="num">${W(sum(PR,x=>sp(pfL,x.m).a))}</td><td class="num">${W(sum(PR,x=>sp(ptL,x.m).a))}</td></tr>`:''}
    </tbody></table></div>${PR.some(x=>!x.srcCtc)?'<div class="p6sub" style="margin-top:8px">† The register has no employer CTC before it was added, so gross pay plus employer PF is used for those months.</div>':''}</div>`;
  // ----- the total card and the two cards beside it
  const sfx=em&&payFor(em)?` · ${payFor(em)}`:'';
  const heroParts=nonS?[]:acc?[{n:'Payroll - Employer CTC',c:'#2B4BB8',v:tt(oaP)},{n:'Operating Expense',c:'#00B5E2',v:tt(oaO)}]:[{n:'Net salary paid'+sfx,c:'#2B4BB8',v:tt(ocP)},{n:'TDS paid',c:'#8E74E6',v:tt(ocT)},{n:'PF & PT paid',c:'#E05AA0',v:tt(ocF)},{n:'Operating Expense',c:'#00B5E2',v:tt(ocO)}];
  const hero=`<div class="xh6"><div class="xh6l"><span>${nonS?'Total non-operating expense':'Total operating expense'}</span>${nonS?'':`<em>${acc?'Accrual':'Cash'}</em>`}</div>
    <div class="xh6v"><b>${W(tot)}</b>${dl(totF)}</div>
    ${heroParts.length?`<div class="xbar">${heroParts.map(x=>`<i style="flex:${Math.max(x.v,0)};background:${x.c}" title="${esc(x.n)}: ${W(x.v)}"></i>`).join('')}</div><div class="xleg">${heroParts.map(x=>`<div><i style="background:${x.c}"></i><span>${x.n}</span><b>${W(x.v)}</b></div>`).join('')}</div>`:''}</div>`;
  const KT=(l,v,d)=>V6.tile(l,v,d,'');
  const tiles=nonS?[]:acc?[
      KT('Operating Expense',W(tt(oaO)),dl(m=>g(oaO,m))),
      KT('Payroll - Employer CTC',W(tt(oaP)),dl(m=>g(oaP,m)))]
    :[
      KT('Operating Expense',W(tt(ocO)),dl(m=>g(ocO,m))),
      KT('Payroll paid · net salary, TDS, PF and PT'+sfx,W(tt(ocP)+tt(ocT)+tt(ocF)),dl(m=>g(ocP,m)+g(ocT,m)+g(ocF,m)))];
  // ----- cash out of the bank (cash view): what Banking shows as withdrawn + charges deducted at source
  const bkRows=BANK.filter(b=>b.wd&&!isHist(b)&&inP(mo(b.d))),bkW=sum(bkRows,b=>b.wd),unW=sum(bkRows.filter(b=>!ALLOC[b.id]),b=>b.wd);
  const rzC=sum(all.filter(l=>l.v==='Razorpay'&&C(l)&&inP(l.cm)),l=>l.amt),opC=tt(ocO)+tt(ocP)+tt(ocT)+tt(ocF)-rzC,nonC=tt(nC),oth=Math.round((bkW-opC-nonC-unW)*100)/100;
  const cashOut=nonS||acc?'':`<div class="sec6"><div class="sec6h"><h2>Total cash out · ${period}</h2></div>
    <div class="tw"><table class="tb6"><tbody>
    <tr><td>Withdrawn from the bank <small>all withdrawals in Banking for this period</small></td><td class="num"><b>${W(bkW)}</b></td></tr>
    <tr><td style="padding-left:22px" class="muted">Mapped to operating expense, salary, TDS and PF</td><td class="num">${W(opC)}</td></tr>
    <tr><td style="padding-left:22px" class="muted">Mapped to non-operating expense</td><td class="num">${W(nonC)}</td></tr>
    <tr><td style="padding-left:22px" class="muted">Not mapped yet</td><td class="num"><span class="${unW?'neg':''}">${W(unW)}</span></td></tr>
    ${Math.abs(oth)>1?`<tr><td style="padding-left:22px" class="muted">Other / difference</td><td class="num"><span class="neg">${W(oth)}</span></td></tr>`:''}
    <tr><td>Deducted at source <small>Razorpay charges and GST, never a bank withdrawal</small></td><td class="num"><b>${W(rzC)}</b></td></tr>
    <tr class="tot"><td><b>Total cash paid</b></td><td class="num"><b>${W(bkW+rzC)}</b></td></tr>
    </tbody></table></div>
    <div class="note6">Operating cash in the totals above is ${W(opC+rzC)}: the mapped bank payments plus the Razorpay charges.</div></div>`;
  const monthOptsE=[['','All months'],...upto.map(m=>[m,ml(m)])];
  const side=S.eside||'dept',sideRows=side==='bu'?bus:side==='cat'?catg:depts;
  return V6.shell(`
  ${V6.head('Expenses',`<span class="live6"><i></i>${UPD}</span>`,
    `${V6.seg([['op','Operating'],['non','Non-operating']],'scope',nonS?'non':'op')}${nonS?'':V6.seg([['accrual','Accrual'],['cash','Cash']],'basis',S.basis)}<div class="filters">${sel('e-fy','Financial year',FYS.map(f=>[f,fyLabel(f)]),fy,1)}${sel('e-q','Quarter',[['','All quarters'],['Q1','Q1 · Apr–Jun'],['Q2','Q2 · Jul–Sep'],['Q3','Q3 · Oct–Dec'],['Q4','Q4 · Jan–Mar']],S.eq||'',!!S.eq)}${sel('e-m','Month',monthOptsE,em,!!em)}</div>`)}
  <div class="xg6${nonS?' one':''}">${hero}${nonS?'':`<div class="xt6">${tiles.join('')}</div>`}</div>
  ${cashOut}
  ${nonS?`<div class="sec6"><div class="sec6h"><h2>Non-operating expense by month</h2></div>
    <div class="sec6r">${V6.legend([{n:'Non-operating expense',c:'#2B4BB8',v:W(cT)}])}</div>
    ${V6.chart(cats.map(mm),{n:'Non-operating expense',c:'#2B4BB8',v:cashS},null,null)}</div>`:`<div class="sec6"><div class="sec6h"><h2>Accrual vs cash</h2></div>
    <div class="sec6r">${V6.legend([{n:'Accrual',c:'#2B4BB8',v:W(aT)},{n:'Cash paid',c:'#B8BEC9',v:W(cT)},{n:'Gap',c:'#F59E0B',v:`${aT-cT>=0?'+':'−'}${W(Math.abs(aT-cT))}`}])}</div>
    ${V6.chart(cats.map(mm),{n:'Accrual',c:'#2B4BB8',v:accS},{n:'Cash paid',c:'#B8BEC9',v:cashS},null)}</div>`}
  <div class="sec6" id="tables"><div class="sec6h"><h2>Breakdown</h2><div class="sec6t">${tabs('esrc',[['all','All'],['bank','From bank'],['card','From card']])}${tabs('etab',[['month','Month'],['dept','Department'],['cat','Category'],['bu','Vertical'],['gst','GST']])}</div></div>
    ${mapNote}${gx}<div class="tw"><table class="tb6"><thead>${thead}</thead><tbody>${tr.map(r=>`<tr>${r.map((c,i)=>`<td class="${i>=nTxt?'num':''}">${i?c:`<b>${c}</b>`}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${th.length}" class="muted">Nothing mapped in this period yet.</td></tr>`}</tbody></table></div></div>
  ${payHtml}`,
  V6.side({title:'Where it went',tabs:V6.seg([['dept','Department'],['bu','Vertical'],['cat','Category']],'eside',side),
    big:W(tot),sub:`${scopeL}${nonS?'':` · ${acc?'accrual':'cash'}`} · ${period}`,spark:V6.spark(cats.map(m=>totF(m)),'#2B4BB8',tot/nM),sparkLbl:cats.length?`<span>${ml(cats[0])}</span><span>${ml(cats[cats.length-1])}</span>`:'',
    listTitle:`By ${side==='bu'?'vertical':side==='cat'?'category':'department'}`,list:V6.list(sideRows.slice(0,8),tot),
    foot:`<button class="b6 ghost" type="button" data-exp6="exp">Export</button><span class="muted small">${unBn} bank · ${unCn} card to map</span>`}));
}

// ================= CREDIT CARD =================
function card(){
  const inM=c=>!S.m||c.d.slice(0,7)===S.m,base=CARD.filter(inM);let rows=base;
  // payments received on the card are shown in the list (credits), but are not spend or refunds
  const gOf=b=>{const a=ALLOC[b.id],st=a&&a.stm&&a.stm[0];if(st&&st.grp)return st.grp;const c=a&&a.cards&&a.cards[0]&&CARDX[a.cards[0]];return c?c.grp:''};
  const cpayB=BANK.filter(b=>b.wd&&isCardPay(b)).map(b=>({id:'bp'+b.id,d:b.d,p:b.p,dr:0,cr:b.wd,grp:gOf(b),pay:1,bk:b,fromBank:1})),usedB=new Set(cpayB.map(x=>x.bk.id));
  const cpayR=CARDPAY.map(c=>{const t=Date.parse(c.d),b=BANK.find(x=>x.wd&&Math.abs(x.wd-c.cr)<=1&&Math.abs(Date.parse(x.d)-t)<=5*864e5);return {...c,pay:1,bk:b||null}}).filter(c=>!(c.bk&&usedB.has(c.bk.id)));
  const cpay=cpayB.concat(cpayR).filter(inM);
  const pur=sum(base,c=>c.dr),ref=sum(base,c=>c.cr),netc=pur-ref,paidV=sum(base.filter(c=>c.paid),c=>c.dr-c.cr),mapped=base.filter(c=>c.dept).length;
  const mi=S.m?MONTHS.indexOf(S.m):-1,ms=f=>MONTHS.map(m=>sum(CARD.filter(c=>c.d.slice(0,7)===m),f));
  const sN=ms(c=>c.dr-c.cr),sP=ms(c=>c.dr),sR=ms(c=>c.cr),sB=MONTHS.map(m=>sum(CARD.filter(c=>c.paid&&mo(BANK[c.paid-1].d)===m),c=>c.dr-c.cr));
  const G={};CARD.forEach(c=>{(G[c.grp]=G[c.grp]||{grp:c.grp,cs:[]}).cs.push(c)});
  const gs=Object.values(G).map(g=>{const pays=[...new Set(g.cs.filter(c=>c.paid).map(c=>c.paid))];return {...g,net:sum(g.cs,c=>c.dr-c.cr),paidAmt:SL.some(x=>x.grp===g.grp)?stmPaid(g.grp):sum(g.cs.filter(c=>c.paid),c=>c.dr-c.cr),pays:SL.some(x=>x.grp===g.grp)?[...new Set(SL.filter(x=>x.grp===g.grp).map(x=>x.bank))]:pays}});
  const merch=c=>(c.p||'').replace(/^(PYU\*|RAZ\*|PAYU\*)/i,'').split(/\s+/).slice(0,2).join(' ');
  const depts=grpN(base.filter(c=>c.dept),c=>c.dept,c=>c.dr-c.cr),mers=grpN(base.filter(c=>c.dr),merch,c=>c.dr);
  const big=base.reduce((a,c)=>!a||c.dr>a.dr?c:a,null),nC=base.filter(c=>c.dr).length,nM=S.m?1:(sN.filter(x=>x).length||1);
  const period=S.m?ml(S.m):PERIOD;
  if(S.cst==='un')rows=rows.filter(c=>!c.dept);else if(S.cst==='unpaid')rows=rows.filter(c=>!c.paid);else if(S.cst==='done')rows=rows.filter(c=>c.dept&&c.paid);
  const ci6=S.m?MONTHS.indexOf(S.m):MONTHS.findLastIndex(m=>sN[MONTHS.indexOf(m)]),pi6=ci6>0?ci6-1:-1;
  const stl6=g=>{const p=SL.some(x=>x.grp===g.grp)?stmPaid(g.grp):g.paidAmt;return Math.abs(g.net-p)<=TOL?'#2B4BB8':p?'#F59E0B':'#E05AA0'};
  const outst=sum(gs,g=>Math.max(0,g.net-g.paidAmt)),cnt=MONTHS.map(m=>CARD.filter(c=>c.d.slice(0,7)===m).length);
  const accts=sel('f-acct','Account',[['bank','Federal Bank ··6093'],['card','YES Bank credit card']],S.acct,1)+sel('f-m','Month',monthOpts,S.m,!!S.m);
  if(S.cst==='all')rows=rows.concat(cpay).sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);const pages=Math.max(1,Math.ceil(rows.length/20));S.cpage=Math.min(S.cpage||0,pages-1);const cso=S.csort||'new',srt=rows.slice();if(cso==='new')srt.reverse();else if(cso==='hi')srt.sort((a,b)=>(b.dr||b.cr)-(a.dr||a.cr));else if(cso==='lo')srt.sort((a,b)=>(a.dr||a.cr)-(b.dr||b.cr));const pgr=srt.slice(S.cpage*20,S.cpage*20+20);S._del={kind:'card',ids:rows.map(c=>c.id),n:rows.length,mapped:rows.filter(c=>c.bu&&c.dept).length};
  return V6.shell(`
  ${V6.head('Banking',`<span class="live6"><i></i>${CARD.length?`Statements ${ml(CARD.reduce((m,c)=>c.d<m?c.d:m,'9999').slice(0,7))} – ${ml(CARD.reduce((m,c)=>c.d>m?c.d:m,'').slice(0,7))}`:'No card statement imported yet'}</span>`,`<div class="filters">${accts}</div><button class="b6" type="button" data-act="importcard">＋ Import statement</button>`)}
  <div class="tl6">
    ${V6.tile('Net card spend',W(netc),ci6>0?V6.delta(sN[ci6],sN[pi6],0):'','','')}
    ${V6.tile('Purchases',W(pur),'','','')}
    ${V6.tile('Refunds & waivers',W(ref),'','','')}
    ${V6.tile('Paid from bank',W(paidV),'','','')}
  </div>
  <div class="sec6"><div class="sec6h"><h2>Card spend</h2></div>
    <div class="sec6r">${V6.legend([{n:'Net card spend',c:'#2B4BB8',v:W(netc)},{n:'Paid from Federal Bank',c:'#14A38B',v:W(sum(sB,x=>x))}])}<span class="tag6">${PERIOD}</span></div>
    ${V6.chart(MONTHS.map(mm),{n:'Net card spend',c:'#2B4BB8',v:sN},{n:'Paid from bank',c:'#14A38B',v:sB},cnt)}</div>
  ${remarks('card')}
  <div class="sec6"><div class="sec6h"><h2>Statements</h2><div class="sec6t"><button class="b6 blu" type="button" data-act="recon">⇄ Reconcile statements with bank</button></div></div>
    <div class="p6sub" style="margin-top:6px">Card bills are paid in bulk from Federal Bank. Reconcile links each statement total to the bank payment(s) that settled it — auto-match, split one payment across statements, or pay one statement in parts. To map a card transaction to a department, click it in the list below.</div>
    <div class="tw"><table class="tb6"><thead><tr><th>Statement</th><th class="num">Txns</th><th class="num">Card total</th><th class="num">Paid from bank</th><th class="num" title="Card total minus paid from bank">Difference</th><th class="num" title="Manual adjustment entered when reconciling">Adjustment</th><th>Bank payment</th><th>Status</th></tr></thead><tbody>
    ${gs.map(g=>{const pd=SL.some(x=>x.grp===g.grp)?stmPaid(g.grp):g.paidAmt,bl=r2(g.net-pd),st=Math.abs(bl)<=TOL&&pd?['in','Paid']:pd?['wt','Part paid']:['un','Open'],pays=SL.filter(x=>x.grp===g.grp).map(x=>`${fd(BANK[x.bank-1].d)} · ${W(x.amt)}`).concat(SL.some(x=>x.grp===g.grp)?[]:g.pays.map(i=>fd(BANK[i-1].d)));
      return `<tr><td><b>${gName(g.grp)}</b></td><td class="num">${g.cs.length}</td><td class="num">${W2(g.net)}</td><td class="num">${pd?W2(pd):'—'}</td><td class="num"><b class="${Math.abs(bl)<=TOL?'':'neg'}">${pd||Math.abs(bl)>TOL?(Math.abs(bl)<0.005?'₹0.00':W2(bl)):'—'}</b></td><td class="num">${adjOf(g.grp)?(adjOf(g.grp)>0?'+':'−')+W2(Math.abs(adjOf(g.grp))):'—'}</td><td class="small">${pays.join('<br>')||'—'}</td><td><span class="st6 ${st[0]}">${st[1]}</span></td></tr>`}).join('')}
    </tbody></table></div></div>
  ${(()=>{const pgs=poolGroups();return pgs.length?`<div class="sec6"><div class="sec6h"><h2>Shared pools</h2></div><div class="p6sub" style="margin-top:6px">Bulk spends like Meta top-ups are topped up many times in a month. Tag each charge as Shared pool, then split the month's total here.</div><div class="tw"><table class="tb6"><thead><tr><th>Category</th><th>Month</th><th class="num">Charges</th><th class="num">Pool total</th><th class="num">GST</th><th>Split (₹)</th><th>Status</th></tr></thead><tbody>${pgs.map(g=>`<tr class="click"><td><b>${esc(g.cat)}</b></td><td class="small">${g.am?ml(g.am):'—'}</td><td class="num">${g.cs.length}</td><td class="num">${W2(g.amt)}</td><td class="num small">${sum(g.cs,c=>+c.gst||0)?W2(sum(g.cs,c=>+c.gst||0)):'—'}</td><td class="small">${g.sp?g.sp.map(l=>`${esc(l.bu.split(' ')[0])} · ${esc(l.dept)} ${W2(g.amt*(+l.pct)/100)}`).join('<br>'):'—'}</td><td><button class="b6 ${g.done?'ghost':''}" type="button" data-pool="${esc(g.key)}">${g.done?'Edit split':'Split now'}</button></td></tr>`).join('')}</tbody></table></div></div>`:''})()}
  <div class="sec6" id="tables"><div class="sec6h"><h2>Card transactions</h2><div class="sec6t"><label class="sel" for="f-csort"><span>Sort</span><select id="f-csort">${[['new','Newest first'],['old','Oldest first'],['hi','Amount: high to low'],['lo','Amount: low to high']].map(([k,l])=>`<option value="${k}"${(S.csort||'new')===k?' selected':''}>${l}</option>`).join('')}</select></label>${(()=>{const pg=poolGroups().filter(g=>!g.done);return pg.length?`<button class="b6 amb" type="button" data-pool="${esc(pg[0].key)}">Shared pool · ${pg.length} to split</button>`:''})()}${V6.seg([['all','All'],['un','Not mapped'],['unpaid','Not linked'],['done','Done']],'cst',S.cst)}${rows.length?`<button class="b6 ghost" type="button" data-delshown style="color:#B42318">Delete ${rows.length} shown</button>`:''}</div></div>
    <div class="tw"><table class="tb6"><thead><tr><th>Merchant</th><th>Vertical</th><th>Department</th><th>Category</th><th>Details</th><th class="num">GST</th><th>Paid from bank</th><th>Date</th><th class="num">Amount</th></tr></thead><tbody>
    ${pgr.map(c=>c.pay?`<tr><td><div class="who6">${V6.av('Payment')}<div><b>Payment received</b><small>${c.fromBank?'Paid from Federal Bank':esc((c.p||'').slice(0,60))}${c.grp?' · '+gName(c.grp):''}</small></div></div></td><td class="small" colspan="4"><span class="st6 in">Card bill payment</span> <button type="button" class="b6 ghost sm" data-act="recon">Match to statement</button></td><td></td><td class="small">${c.bk?`${fd(c.bk.d)} · ${W(c.bk.wd)}`:'<span class="st6 wt">Not found in bank</span>'}</td><td class="small nowrap">${fd(c.d)} ${c.d.slice(2,4)}</td><td class="num"><b class="in6">+${W2(c.cr)}</b></td></tr>`:`<tr class="click" data-card="${c.id}"><td><div class="who6">${flagBtn('card',c.id)}${V6.av(merch(c))}<div><b>${esc(merch(c))}</b><small>${gName(c.grp)} · ${c.id}</small></div></div></td>
      <td class="small">${c.bu?esc(c.bu):'<span class="st6 un">Not mapped</span>'}</td><td>${c.dept?`<span class="st6 ${c.bu===POOL&&!pSplitOk(c)?'wt':'in'}">${c.bu===POOL?(pSplitOk(c)?'Pool · split':'Pool · not split'):esc(c.dept)}</span>`:'<span class="st6 un">Not mapped</span>'}</td><td class="small">${esc(c.cat||'')}</td><td class="small">${esc(c.note||'')}</td><td class="num small">${c.gst?W2(c.gst):'—'}</td>
      <td class="small">${c.paid?`${fd(BANK[c.paid-1].d)} · ${W(BANK[c.paid-1].wd)}`:'<span class="st6 wt">Not linked</span>'}</td><td class="small nowrap">${fd(c.d)} ${c.d.slice(2,4)}</td><td class="num"><b class="${c.cr?'in6':''}">${c.cr?'+'+W2(c.cr):'−'+W2(c.dr)}</b></td></tr>`).join('')||'<tr><td colspan="9" class="muted">No card transactions match.</td></tr>'}
    </tbody></table></div>${V6.pager('cpage',S.cpage,pages)}</div>

`,
  `<aside class="p6"><div class="p6in"><div class="p6h"><h2>Key metrics</h2><div class="p6sub" style="margin-top:4px">${period}</div></div>
    <div class="km6">${[['#13296F','Mapped to a department',`${mapped} / ${base.length}`,pct(mapped/(base.length||1))],['#DC2626','Not linked to a bank payment',W(netc-paidV),''],
      ['#F59E0B','Largest charge',big?W(big.dr):'—',big?esc((big.p||'').slice(0,24))+' · '+fd(big.d):''],['#2B4BB8','Average charge',W(pur/(nC||1)),''],
      ['#00B5E2','Refund rate',pct(ref/(pur||1)),W(ref)]]
      .map(([c,l,v,x])=>`<div><span><i style="background:${c}"></i>${l}</span><b>${v}${x?`<small>${x}</small>`:''}</b></div>`).join('')}</div>
    <div class="p6lh"><h3>Top merchants</h3><div class="p6sub">Share of purchases</div></div>${V6.list(mers.slice(0,7),pur)}
    <div class="p6lh"><h3>Departments</h3><div class="p6sub">Share of net card spend</div></div>${depts.length?V6.list(depts.slice(0,7),netc):'<div class="muted small" style="padding:10px 0">Click a card transaction to map it to a department.</div>'}
    <div class="p6f"><button class="b6 ghost" type="button" data-exp6="card">Export</button><button class="b6 blu" type="button" data-act="recon">⇄ Reconcile</button></div></div></aside>`);

}

// ================= PAYROLL =================
function payroll(){
  const fyAll=PAY.filter(p=>p.fy===S.pfy),months=[...new Set(fyAll.map(p=>p.m))].sort(),hist=S.pfy==='FY25-26';
  const all=fyAll.filter(p=>(!S.pm||p.m===S.pm)&&(!S.pbu||p.bu===S.pbu));
  let rows=all;if(S.pq){const q=S.pq.toLowerCase();rows=rows.filter(p=>(p.name+' '+p.sid+' '+(p.role||'')).toLowerCase().includes(q))}if(S.pst!=='all')rows=rows.filter(p=>payStatus(p)===S.pst);
  const s=f=>sum(all,f),gross=s(p=>p.gross),net=s(netDue),paid=s(p=>payPaid(p)),open=all.filter(p=>payStatus(p)==='open');
  const ded=s(p=>(p.tds||0)+(p.ret||0)+(p.epf||0)+(p.pt||0)+(p.lwf||0)+(p.oded||0)+advE(p)),rel=s(p=>p.rel),diff=net-(gross-ded+rel);
  const sids=[...new Set(PAY.map(p=>p.sid))],advOut=sum(sids,x=>Math.max(0,advGiven(x)-advRec(x))),held=sum(fyAll,p=>p.ret)-sum(fyAll,p=>p.rel);
  const mser=months.map(m=>{const r=fyAll.filter(p=>p.m===m&&(!S.pbu||p.bu===S.pbu));return {m,g:sum(r,p=>p.gross),n:sum(r,netDue),pd:sum(r,p=>payPaid(p)),h:new Set(r.map(p=>p.sid)).size,ret:sum(r,p=>p.ret)-sum(r,p=>p.rel)}});
  const ci=S.pm?months.indexOf(S.pm):months.length-1,cm=mser[ci],pv=ci>0?mser[ci-1]:null,mi=S.pm?ci:-1;
  let cum=0;const retCum=mser.map(x=>cum+=x.ret);
  const split=f=>{const o={};all.forEach(p=>p.split.forEach(l=>{o[l[f]]=(o[l[f]]||0)+(p.gross||0)*(+l.pct||0)/100}));return Object.entries(o).sort((a,b)=>b[1]-a[1])};
  const stl={paid:['ok','Paid · linked'],part:['wait','Part paid'],open:['wait','Not linked'],nc:['','Not considered'],hist:['','Historical'],blank:['','No pay']};
  const period=(S.pm?ml(S.pm):S.pfy.replace('FY','FY 20'))+(S.pbu?' · '+S.pbu.split(' ')[0]:'');
  const emps=sids.map(x=>{const ps=PAY.filter(p=>p.sid===x),e=EMP[x];return {...e,n:ps.filter(p=>p.fy===S.pfy).length,gross:sum(ps.filter(p=>p.fy===S.pfy),p=>p.gross),ret:sum(ps,p=>p.ret)-sum(ps,p=>p.rel),ag:advGiven(x),ar:advRec(x)}}).filter(e=>!S.pq||(e.name+e.sid).toLowerCase().includes(S.pq.toLowerCase())).sort((a,b)=>a.sid.localeCompare(b.sid));
  const cons=all.filter(p=>p.net&&!p.nc),mt=cons.filter(p=>payStatus(p)==='paid').length,himo=mser.slice().sort((a,b)=>b.g-a.g)[0];
  const side=S.palloc==='dept'?'dept':'bu',alloc=split(side).map(([k,v])=>[k,v]);
  const pages=Math.max(1,Math.ceil(rows.length/20));S.ppage=Math.min(S.ppage||0,pages-1);const pgr=rows.slice(S.ppage*20,S.ppage*20+20);S._del={kind:'pay',ids:rows.map(p=>p.id),n:rows.length,mapped:rows.filter(p=>p.bank).length};
  return V6.shell(`
  ${V6.head('Payroll',`<span class="live6"><i></i>Register as uploaded · ${fyAll.length} payslips</span><span>${hist?'FY 2025-26 · historical register':'FY 2026-27 · linked to bank'}</span><span>${period}</span>`,
    `${V6.seg([...new Set([CURFY,'FY'+String(+CURFY.slice(2,4)-1).padStart(2,'0')+'-'+CURFY.slice(2,4)])].map(f=>[f,fyLabel(f)]),'pfy',S.pfy)}<div class="filters">${sel('p-m','Month',[['','All months'],...months.map(m=>[m,ml(m)])],S.pm,!!S.pm)}${sel('p-bu','Vertical',[['','All'],...BUS.map(b=>[b,b])],S.pbu,!!S.pbu)}</div><button class="b6" type="button" data-act="importpay">＋ Import payroll register</button>${hist?'':startBtn().replace('class="btn"','class="b6"')}`)}
  ${hist?'<div class="note6">FY 2025-26 is kept as the historical register. Linking to the bank starts from April 2026.</div>':''}
  <div class="tl6">
    ${V6.tile('Gross pay',W(gross),cm&&pv?V6.delta(cm.g,pv.g,0):'',`${all.length} payslips · ${new Set(all.map(p=>p.sid)).size} people`)}
    ${V6.tile('Net payable',W(net),cm&&pv?V6.delta(cm.n,pv.n,0):'',`after ${W(ded)} deductions`)}
    ${V6.tile('Paid through bank',hist?'—':W(paid),'',hist?'historical year':`${mt} of ${cons.length} payslips linked`)}
    ${V6.tile('Retention held',W(held),'',`advances outstanding ${W(advOut)}`)}
  </div>
  <div class="sec6"><div class="sec6h"><h2>Payroll by month</h2></div>
    <div class="sec6r">${V6.legend([{n:'Gross pay',c:'#2B4BB8',v:W(gross)},{n:'Net payable',c:'#B8BEC9',v:W(net)}])}<span class="tag6">${S.pfy.replace('FY','FY ')}</span></div>
    ${V6.chart(months.map(mm),{n:'Gross pay',c:'#2B4BB8',v:mser.map(x=>x.g)},{n:'Net payable',c:'#B8BEC9',v:mser.map(x=>x.n)},mser.map(x=>x.h))}</div>
  <div class="sec6" id="tables"><div class="sec6h"><h2>${S.ptab==='reg'?'Payslips':'Employees'}</h2><div class="sec6t">${tabs('ptab',[['reg','Register'],['emp','Employees · advances']])}${S.ptab==='reg'&&rows.length?`<button class="b6 ghost" type="button" data-delshown style="color:#B42318">Delete ${rows.length} shown</button>`:''}
      ${S.ptab==='reg'?`<label class="sel" for="p-st"><span>Status</span><select id="p-st">${[['all','All'],['paid','Linked'],['part','Part paid'],['open','Not linked'],['nc','Not considered']].map(([k,l])=>`<option value="${k}"${S.pst===k?' selected':''}>${l}</option>`).join('')}</select></label>`:''}
      <label class="sel txt" for="p-q"><span>Search</span><input id="p-q" value="${esc(S.pq)}" placeholder="Name or staff ID"></label></div></div>
    ${S.ptab==='reg'?`<div class="tw"><table class="tb6"><thead><tr><th>Employee</th><th>Month</th><th>Allocation</th><th class="num">Gross</th><th class="num">Deductions</th><th class="num">Net payable</th><th>Bank payment</th><th>Status</th></tr></thead><tbody>
    ${pgr.map(p=>{const b=p.bank?BANK[p.bank-1]:null,[c,l]=stl[payStatus(p)],dd=(p.tds||0)+(p.ret||0)+(p.epf||0)+(p.pt||0)+(p.lwf||0)+(p.oded||0)+advE(p);return `<tr class="click" data-p="${p.id}"><td><div class="who6">${flagBtn('pay',p.id)}${V6.av(p.name)}<div><b>${esc(p.name)}</b><small>${p.sid} · ${esc(p.role||p.wt||'')}</small></div></div></td><td class="small nowrap">${ml(p.m)}</td><td class="small">${spTxt(p.split)}</td>
      <td class="num">${W2(p.gross)}</td><td class="num">${W2(dd)}${p.rel?`<div class="muted small">+${W(p.rel)} released</div>`:''}</td><td class="num"><b>${W2(netDue(p))}</b>${advX(p)?`<div class="muted small">after ${W(advX(p))} advance</div>`:''}</td><td class="small">${b?`${fd(b.d)} · ${W(b.wd)}`:''}${p.rem?`<div class="muted">“${esc(p.rem)}”</div>`:''}</td><td><span class="st6 ${c==='ok'?'in':c==='wait'?'wt':''}">${l}</span></td></tr>`}).join('')||'<tr><td colspan="8" class="muted">No payslips match.</td></tr>'}
    </tbody></table></div>${V6.pager('ppage',S.ppage,pages)}`
    :`<div class="tw"><table class="tb6"><thead><tr><th>Employee</th><th>Vertical</th><th class="num">Payslips</th><th class="num">Gross</th><th class="num">Retention held</th><th class="num">Advances given</th><th class="num">Recovered</th><th class="num">Outstanding</th></tr></thead><tbody>
    ${emps.map(e=>`<tr><td><div class="who6">${V6.av(e.name)}<div><b>${esc(e.name)}</b><small>${e.sid} · ${esc(e.role||'')}</small></div></div></td><td class="small">${esc(e.bu||'')}</td><td class="num">${e.n}</td><td class="num">${W(e.gross)}</td><td class="num">${W(e.ret)}</td><td class="num">${W2(e.ag)}</td><td class="num">${W2(e.ar)}</td><td class="num ${e.ag-e.ar>0?'neg':''}">${W2(e.ag-e.ar)}</td></tr>`).join('')}</tbody></table></div>`}</div>
    <div class="sec6"><div class="sec6h"><h2>Month-wise payroll</h2></div>
    <div class="p6sub" style="margin-top:6px">Net payroll is earned in the payroll month and released in the next month (April payroll is paid in May). "Paid out of bank" shows the cash that actually left in each month.</div>
    <div class="tw"><table class="tb6"><thead><tr><th>Payroll month</th><th class="num">People</th><th class="num">Gross pay</th><th class="num">Employer CTC</th><th class="num">Other compensation</th><th class="num">Other deductions</th><th class="num">Net payroll</th><th>Released in</th><th class="num">Paid so far</th><th class="num">Balance</th><th class="num">Paid out of bank this month</th></tr></thead><tbody>
    ${(()=>{const nx=m=>{const y=+m.slice(0,4),k=+m.slice(5,7);return k===12?`${y+1}-01`:`${y}-${String(k+1).padStart(2,'0')}`};const cashBy={};for(const [k,a] of Object.entries(ALLOC))if(a.cls==='pay'&&BANK[k-1]){const mm_=mo(BANK[k-1].d);cashBy[mm_]=(cashBy[mm_]||0)+sum(a.pay,i=>a.pamt&&a.pamt[i]!=null?+a.pamt[i]:(PAYX[i]?PAYX[i].net:0))}
      const R=months.map(m=>{const r=fyAll.filter(p=>p.m===m&&(!S.pbu||p.bu===S.pbu));return {m,n:new Set(r.map(p=>p.sid)).size,g:sum(r,p=>p.gross),c:sum(r,p=>p.ctc||((p.gross||0)+(p.erpf||0))),a:sum(r,p=>p.allow),o:sum(r,p=>p.oded),net:sum(r,p=>p.net),pd:sum(r,p=>payPaid(p)),cash:cashBy[m]||0}});
      const row=(lab,x,rel,b)=>`<tr><td>${b?'<b>'+lab+'</b>':'<b>'+lab+'</b>'}</td><td class="num">${x.n??''}</td><td class="num">${W(x.g)}</td><td class="num">${W(x.c)}</td><td class="num">${W(x.a)}</td><td class="num">${W(x.o)}</td><td class="num"><b>${W(x.net)}</b></td><td class="small">${rel}</td><td class="num">${hist?'—':W(x.pd)}</td><td class="num">${hist?'—':W(x.net-x.pd)}</td><td class="num">${W(x.cash)}</td></tr>`;
      const T={n:'',g:sum(R,x=>x.g),c:sum(R,x=>x.c),a:sum(R,x=>x.a),o:sum(R,x=>x.o),net:sum(R,x=>x.net),pd:sum(R,x=>x.pd),cash:sum(R,x=>x.cash)};
      return R.map(x=>row(ml(x.m),x,ml(nx(x.m)))).join('')+(R.length?row('Total',T,''):'<tr><td colspan="11" class="muted">No payslips.</td></tr>')})()}
    </tbody></table></div></div>`,
  V6.side({title:'Cost allocation',tabs:V6.seg([['bu','Vertical'],['dept','Department']],'palloc',side),big:W(gross),
    sub:cm?`${cm.h} people in ${ml(cm.m)} · ${W(cm.h?cm.g/cm.h:0)} per head`:'',spark:V6.spark(mser.map(x=>x.g),'#2B4BB8',gross/(mser.length||1)),sparkLbl:months.length?`<span>${ml(months[0])}</span><span>${ml(months[months.length-1])}</span>`:'',
    listTitle:`Gross pay by ${side==='dept'?'department':'vertical'}`,list:V6.list(alloc.slice(0,8),gross),
    foot:`<button class="b6 ghost" type="button" data-exp6="pay">Export</button>${hist?'':`<span class="muted small">${mt} of ${cons.length} linked to bank</span>`}`}));
}

const remarks=page=>{const l=flagList(page);return l?`<div class="sec6"><div class="sec6h"><h2>Important</h2><span class="tag6">${l.n} marked</span></div>${l.h}</div>`:''};
const flagBtn=(k,id)=>{const on=FLAGS[k+':'+id]!=null;return `<button type="button" data-flag="${k}:${id}" title="${on?'Important — click to edit the note':'Mark important'}" style="border:0;background:none;cursor:pointer;font-size:15px;line-height:1;padding:0 6px 0 0;color:${on?'#E0A800':'#C9CDD6'}">${on?'★':'☆'}</button>`};
function flagParts(key){const[k,id]=key.split(':');try{if(k==='bank'){const b=BANK[+id-1];return{k:'Bank',d:fd(b.d),w:V6.payee(b),a:(b.dep?'+':'−')+W2(b.wd||b.dep||0)}}if(k==='card'){const c=CARDX[id];return{k:'Card',d:fd(c.d),w:merch(c),a:(c.cr?'+':'−')+W2(c.dr||c.cr)}}const p=PAYX[id];return{k:'Payroll',d:ml(p.m),w:p.name,a:W2(p.net||0)}}catch(e){return{k:'',d:'',w:key,a:''}}}
function flagTitle(key){const x=flagParts(key);return `${x.d} · ${x.w} · ${x.a}`}
const flagMonth=k=>{const[t,id]=k.split(':');try{if(t==='bank')return mo(BANK[+id-1].d);if(t==='card')return mo(CARDX[id].d);return PAYX[id].m}catch(e){return ''}};
const flagList=page=>{const pre={bank:'bank:',card:'card:',payroll:'pay:'}[page],ks=Object.keys(FLAGS).filter(k=>(!pre||k.startsWith(pre))&&(!S.m||flagMonth(k)===S.m));if(!ks.length)return '';
  const row=(k,i)=>{const x=flagParts(k);return `<button type="button" data-flag="${k}" style="display:grid;grid-template-columns:34px 1fr auto;gap:12px;align-items:start;width:100%;text-align:left;border:0;${i?'border-top:1px solid #EEF0F5;':''}background:none;padding:14px 16px;cursor:pointer;font:inherit"><span style="width:30px;height:30px;border-radius:50%;background:#FFF4D6;color:#D99A00;display:grid;place-items:center;font-size:15px">★</span><span style="min-width:0"><b style="display:block">${esc(x.w)}</b><span class="small muted">${esc(x.k)} · ${esc(x.d)}</span><span style="display:block;margin-top:6px;color:#3B4252;white-space:pre-wrap">${esc(FLAGS[k])}</span></span><b style="white-space:nowrap">${esc(x.a)}</b></button>`},N=3,rest=ks.slice(N);
  return {n:ks.length,h:`<div style="background:#fff;border:1px solid #EEF0F5;border-radius:16px;overflow:hidden">${ks.slice(0,N).map(row).join('')}${rest.length?`<details style="border-top:1px solid #EEF0F5"><summary style="cursor:pointer;padding:12px 16px;font-weight:600;color:#2F6BFF;list-style:none">Show ${rest.length} more</summary>${rest.map((k,i)=>row(k,i+N)).join('')}</details>`:''}</div>`}};
function flagDrawer(key){const cur=FLAGS[key],[k,id]=key.split(':');
  openDrawer('Mark important',esc(flagTitle(key)),()=>{$('dbody').innerHTML=`<div class="lbl">Why is this important?</div><textarea id="f-note" placeholder="e.g. invoice pending, check GST, possible duplicate…">${esc(cur||'')}</textarea><div class="small muted" style="margin-top:8px">Marked items are listed under Important remarks on this page.</div>`;
    $('dfoot').innerHTML=`${cur!=null?'<button class="btn ghost" type="button" data-fdel>Remove mark</button>':''}<button class="btn ghost" type="button" data-fopen>Open transaction</button><span style="flex:1"></span><button class="btn" type="button" data-fsave>${cur!=null?'Save':'Mark important'}</button>`});
  $('drawer').onclick=ev=>{const t=ev.target.closest('button');if(!t)return;const d=t.dataset;
    if('fsave' in d){const v=($('f-note').value||'').trim()||'(no note)';FLAGS[key]=v;NOTES['f:'+key]=v;NOTEQ['f:'+key]=v;closeDrawer();sync();render();toast('Marked important')}
    else if('fdel' in d){delete FLAGS[key];delete NOTES['f:'+key];NOTEQ['f:'+key]='';closeDrawer();sync();render();toast('Mark removed')}
    else if('fopen' in d){closeDrawer();if(k==='bank')mapDrawer(+id);else if(k==='card')cardDrawer(id);else payDrawer(id)}}}
function pendStrip(){
  const pg=poolGroups().filter(g=>!g.done),pgAmt=sum(pg,g=>g.amt);
  const t=(l,v,sub)=>`<div class="t6"><div class="t6l">${l}</div><div class="t6v"><b style="color:#B45309">${v}</b></div><div class="t6s">${sub}</div></div>`;
  const tiles=[];
  if(pg.length)tiles.push(t('Shared pool not split',W(pgAmt),`${pg.length} pool${pg.length>1?'s':''} · <button class="b6 ghost" type="button" data-pool="${esc(pg[0].key)}" style="padding:1px 8px">Split now</button>`));
  return tiles.length?`<div class="tl6" style="margin-bottom:12px">${tiles.join('')}</div>`:''}
function poolDrawer(key){
  const g=poolGroups().find(x=>x.key===key);if(!g)return;
  let rows=g.sp?g.sp.map(l=>({bu:l.bu,dept:l.dept,amt:r2(g.amt*(+l.pct)/100)})):[{bu:BUS[0],dept:'',amt:g.amt}];
  let gst=r2(sum(g.cs,c=>+c.gst||0))||'';
  const calc=()=>{const used=r2(sum(rows,l=>+l.amt||0)),left=r2(g.amt-used),gn=+gst||0;return {used,left,gn,ok:Math.abs(left)<0.01&&rows.every(l=>l.bu&&l.dept&&(+l.amt)>0)&&gn>=0&&gn<=g.amt}};
  const upd=()=>{const c=calc();const e=$('pool-sum');if(e){e.className=Math.abs(c.left)<0.01?'ok-b':'bad-b';e.textContent=Math.abs(c.left)<0.01?`✓ ${W2(c.used)} fully allocated`:c.left>0?`${W2(c.left)} left to allocate`:`${W2(-c.left)} over-allocated`}const b=$('dfoot').querySelector('[data-savepool]');if(b)b.disabled=!c.ok;const bs=$('pool-base');if(bs)bs.textContent=`Base ${W2(g.amt-c.gn)} + GST ${W2(c.gn)} = ${W2(g.amt)}`};
  openDrawer(`Shared pool · ${esc(g.cat)}`,`${g.am?ml(g.am):''} · ${g.cs.length} charges · ${W2(g.amt)}`,function draw(){
    const prev=poolGroups().filter(x=>x.key!==key&&x.cat===g.cat&&x.done).sort((a,b)=>(b.am||'')<(a.am||'')?-1:1)[0];
    $('dbody').innerHTML=`<div class="flow">These charges are topped up several times in the month, so they are not tied to one department. Allocate the month's total in rupees below. Every charge follows this split.</div>
      <div class="lbl">Allocate ${W2(g.amt)} across verticals and departments</div>
      <div class="tw" style="margin-top:6px"><table class="lines"><thead><tr><th style="width:34%">Vertical</th><th style="width:32%">Department</th><th class="num">Amount (₹)</th><th></th></tr></thead><tbody>${rows.map((l,j)=>`<tr><td><select data-pr="${j}" data-k="bu">${opt(BUS,l.bu)}</select></td><td><select data-pr="${j}" data-k="dept">${dOpt(l.dept)}</select></td><td><input class="amt" inputmode="decimal" data-pr="${j}" data-k="amt" value="${l.amt}"></td><td>${rows.length>1?`<button type="button" class="rem" data-prrm="${j}" aria-label="Remove">×</button>`:''}</td></tr>`).join('')}</tbody></table></div>
      <div style="display:flex;gap:10px;align-items:center;margin-top:8px"><button class="btn sm ghost" type="button" data-pradd="1">＋ Add department</button><span id="pool-sum"></span>${prev?`<button class="btn sm ghost" type="button" data-copyprev="1">Copy ${ml(prev.am)} split (same proportions)</button>`:''}</div>
      <div class="lbl">GST included in this total (₹)</div>
      <div class="fgrid"><div class="field"><input id="pool-gst" inputmode="decimal" value="${gst}" placeholder="0"></div><div class="field"><span class="small muted" id="pool-base"></span></div></div>
      <div class="flow">The GST is split in the same proportion and stays under <b>${esc(g.cat)}</b> in each department. It shows in Expenses → GST by platform and category.</div>
      <div class="lbl">Charges in this pool</div><div class="tw"><table class="lines"><tbody>${g.cs.map(c=>`<tr><td class="small">${fd(c.d)}</td><td>${esc((c.p||'').slice(0,40))}</td><td class="num">${W2(c.dr-c.cr)}</td></tr>`).join('')}</tbody></table></div>`;
    $('dfoot').innerHTML=`<span style="flex:1"></span><button class="btn" type="button" data-savepool>Save split</button>`;upd();
    const D=$('drawer');
    D.oninput=e=>{const t=e.target,d=t.dataset;if(d.pr!=null&&d.k==='amt'){rows[+d.pr].amt=t.value.replace(/[₹,\s]/g,'');upd()}else if(t.id==='pool-gst'){gst=t.value.replace(/[₹,\s]/g,'');upd()}};
    D.onchange=e=>{const t=e.target,d=t.dataset;if(d.pr!=null&&d.k!=='amt'){rows[+d.pr][d.k]=t.value;upd()}};
    D.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
      if(d.pradd){const c=calc();rows.push({bu:rows[0]?rows[0].bu:BUS[0],dept:'',amt:c.left>0?c.left:0});return draw()}
      if(d.prrm!=null){rows.splice(+d.prrm,1);return draw()}
      if(d.copyprev){rows=prev.sp.map(l=>({bu:l.bu,dept:l.dept,amt:r2(g.amt*(+l.pct)/100)}));const used=r2(sum(rows,l=>l.amt));if(rows.length&&used!==g.amt)rows[rows.length-1].amt=r2(rows[rows.length-1].amt+g.amt-used);return draw()}
      if('savepool' in d){const c=calc();if(!c.ok)return;const sp=rows.map(l=>({bu:l.bu,dept:l.dept,pct:+((+l.amt)/g.amt*100).toFixed(6)}));let left=c.gn;g.cs.forEach((x,i)=>{const share=i===g.cs.length-1?left:r2(c.gn*(x.dr-x.cr)/g.amt);left=r2(left-share);x.split=sp.map(l=>({...l}));x.gst=share});closeDrawer();render();toast('Pool split saved')}}
  })}
function cardDrawer(cid){const c=CARDX[cid],e={bu:c.bu,dept:c.dept,cat:c.cat,am:c.am,note:c.note,gst:c.gst||''};
  openDrawer(`Card transaction · ${W2(c.dr||c.cr)}`,esc(c.p),()=>{const pb=c.paid?BANK[c.paid-1]:null;
    $('dbody').innerHTML=`<div class="facts"><div><span>Card date</span><b>${fd(c.d)} ${c.d.slice(0,4)}</b></div><div><span>Amount</span><b>${c.cr?'−'+W2(c.cr):W2(c.dr)}</b></div><div><span>Statement</span><b>${c.grp.replace('YESBANK-','')}</b></div><div><span>Paid from bank</span><b>${pb?fd(pb.d)+' · '+W(pb.wd):'Not linked'}</b></div></div>
    <div class="fgrid"><div class="field"><label for="c-bu">Vertical</label><select id="c-bu">${buOpts(e.bu)}</select></div><div class="field"><label for="c-dept">Department</label><select id="c-dept">${deptOpts(e.dept)}</select></div>
    <div class="field"><label for="c-cat">Category</label><select id="c-cat">${catOpts(e.cat)}</select></div><div class="field"><label for="c-am">Accrual month</label><select id="c-am">${amOpts(e.am)}</select></div><div class="field"><label for="c-gst">GST included in this charge (₹)</label><input id="c-gst" inputmode="decimal" value="${e.gst||''}" placeholder="0"></div></div>
    <div class="flow">Accrual: <b>${ml(e.am)}</b> · Cash: <b>${pb?ml(mo(pb.d)):'when the bill payment is mapped in Banking'}</b></div>
    <div class="flow" id="c-poolnote" ${e.bu===POOL?'':'hidden'}>Shared pool: this charge is not tied to one department. Split the whole month's total in <b>Shared pools</b> on this page.</div><div class="lbl">Details — what was this for? (e.g. which software, which campaign)</div><textarea id="c-note">${esc(e.note)}</textarea>`;
    $('c-cat').onchange=()=>{const t=$('c-cat');if(t.value==='__add'){const n=addCat();t.innerHTML=catOpts(n||'');t.value=n||''}if(t.value===META_CAT){$('c-bu').innerHTML=buOpts(META_BU);$('c-dept').innerHTML=deptOpts(META_BU);$('c-poolnote').hidden=true}else if($('c-bu').value===META_BU){$('c-bu').innerHTML=buOpts('');$('c-dept').innerHTML=deptOpts('');}};
    $('c-bu').onchange=()=>{const v=$('c-bu').value;$('c-dept').innerHTML=deptOpts(v===POOL?POOL:'');$('c-dept').value=v===POOL?POOL:'';$('c-poolnote').hidden=v!==POOL};
    $('dfoot').innerHTML=`${pb?`<button class="btn ghost" type="button" data-openbank="${c.paid}">Open the bank payment</button>`:''}<button class="btn ghost" type="button" data-delone="card:${c.id}" style="color:#B42318">Delete</button><span style="flex:1"></span><button class="btn" type="button" data-savec>Save</button>`});
  $('drawer').onclick=ev=>{const t=ev.target.closest('button');if(!t)return;if(t.dataset.openbank)return mapDrawer(+t.dataset.openbank);
    if('savec' in t.dataset){if($('c-bu').value===POOL)$('c-dept').value=POOL;if($('c-cat').value===META_CAT){$('c-bu').innerHTML=buOpts(META_BU);$('c-dept').innerHTML=deptOpts(META_BU)}Object.assign(c,{bu:$('c-bu').value,dept:$('c-dept').value,cat:$('c-cat').value,am:$('c-am').value,note:$('c-note').value,gst:+String($('c-gst').value||0).replace(/[₹,\s]/g,'')||0});closeDrawer();render();toast('Card transaction saved')}}}

function payDrawer(pid){const p=PAYX[pid],F=[['base','Base / earnings'],['allow','Allowances'],['gross','Gross pay'],['tds','TDS'],['ret','Retention'],['epf','Employee PF'],['erpf','Employer PF'],['pt','Professional tax'],['lwf','Welfare / LWF'],['oded','Other deductions'],['adv','Advance recovery'],['rel','Retention release'],['net','Net payable'],['ctc','Employer cost / CTC']];
  let pick=p.bank,fwd=false;const sp=p.split.map(l=>({...l}));const v={};F.forEach(([k])=>v[k]=p[k]);
  const calc=()=>r2((+v.gross||0)-(+v.tds||0)-(+v.ret||0)-(+v.epf||0)-(+v.pt||0)-(+v.lwf||0)-(+v.oded||0)-(+v.adv||0)+(+v.rel||0));
  function draw(){const cands=BANK.filter(b=>b.wd&&(b.id===pick||(!ALLOC[b.id]||ALLOC[b.id].cls==='pay'))&&p.net&&(Math.abs(b.wd-(+v.net||0))<1||b.id===pick)&&b.d>=p.m+'-01').slice(0,6),out=advGiven(p.sid)-advRec(p.sid);
    $('dbody').innerHTML=`<div class="fgrid">${F.map(([k,l])=>`<div class="field"><label for="pf-${k}">${l}</label><input id="pf-${k}" data-f="${k}" inputmode="decimal" value="${v[k]??''}"></div>`).join('')}
      </div>${advAuto(p)?`<div class="hint">${W2(advAuto(p))} advance paid earlier (mapped in Banking) is recovered in this month.${advX(p)?` After it, the balance to pay is <b>${W2(netDue(p))}</b>.`:' It is already in the advance recovery above.'}</div>`:''}<div class="lbl">Cost allocation — split this person's pay across verticals and departments</div>${spEditor(p.id,sp,+v.gross||0)}
    <label class="small" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="pf-fwd" ${fwd?'checked':''}> Use this split for ${esc(p.name.split(' ')[0])}'s later payslips too</label>
    <div class="sumbar"><span>Gross − deductions − advance recovery + release = <b id="calc">${W2(calc())}</b></span><span id="calcok" class="${Math.abs(calc()-(+v.net||0))<1?'ok-b':'bad-b'}">${Math.abs(calc()-(+v.net||0))<1?'✓ matches net payable':'differs from net payable'}</span><button class="btn sm ghost" type="button" data-usecalc>Set net payable to this</button>${out||advGiven(p.sid)?`<span>Advance outstanding for ${esc(p.name.split(' ')[0])}: <b>${W2(out)}</b></span>`:''}</div>
    <div class="lbl">Bank payment for this payslip</div>
    ${cands.map(b=>`<button type="button" class="match ${pick===b.id?'on':''}" data-pick="${b.id}"><span class="pill pay">${fd(b.d)}</span><span style="flex:1" class="small">${esc(b.p)}<br><span class="muted">${esc(b.t)} · ${esc(b.ref)}${ALLOC[b.id]&&b.id!==p.bank?' · already payroll for '+ALLOC[b.id].pay.length+' payslip(s)':''}</span></span><b>${W2(b.wd)}</b></button>`).join('')||'<div class="small muted">No withdrawal of exactly this net amount after the payroll month. Map the bank payment from Banking → Payroll instead.</div>'}
    <label class="small" style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" id="pf-nc" ${p.nc?'checked':''}> Not considered — not payable or paid outside the bank (explain below)</label>
    <div class="lbl">Remarks</div><textarea id="pf-rem" placeholder="e.g. ₹5,000 advance from September recovered this month">${esc(p.rem)}</textarea>`;
    $('dfoot').innerHTML='<button class="btn ghost" type="button" data-close>Cancel</button><span style="flex:1"></span><button class="btn" type="button" data-savep>Save payslip</button>'}
  openDrawer(`${esc(p.name)} · ${ml(p.m)} payroll`,`${p.sid} · ${esc(p.role||p.wt||'')} · ${esc(p.bu||'')}`,draw);
  const D=$('drawer');
  D.onchange=e=>{if(e.target.id==='pf-fwd'){fwd=e.target.checked;return}spEvent(e,()=>sp,draw)};
  D.oninput=e=>{if(e.target.dataset.sp){spEvent(e,()=>sp,()=>{});return}const k=e.target.dataset.f;if(!k)return;v[k]=e.target.value.replace(/[₹,\s]/g,'');$('calc').textContent=W2(calc());const ok=Math.abs(calc()-(+v.net||0))<1;$('calcok').className=ok?'ok-b':'bad-b';$('calcok').textContent=ok?'✓ matches net payable':'differs from net payable'};
  D.onclick=e=>{if(spEvent(e,()=>sp,draw))return;const t=e.target.closest('button');if(!t)return;
    if(t.dataset.pick){pick=+t.dataset.pick===pick?null:+t.dataset.pick;D.querySelectorAll('[data-pick]').forEach(x=>x.classList.toggle('on',+x.dataset.pick===pick))}
    if('close' in t.dataset)closeDrawer();
    if('usecalc' in t.dataset){v.net=calc();$('pf-net').value=v.net;$('calcok').className='ok-b';$('calcok').textContent='✓ matches net payable'}
    if('savep' in t.dataset){F.forEach(([k])=>{const x=String(v[k]??'').trim();p[k]=x===''?null:+x});p.adv=p.adv||0;if(spSum(sp)!==100){toast('Allocate the full amount before saving');return}p.split=sp.map(l=>({bu:l.bu,dept:l.dept,pct:+l.pct}));if(fwd)PAY.filter(x=>x.sid===p.sid&&x.m>p.m).forEach(x=>x.split=p.split.map(l=>({...l})));p.nc=$('pf-nc').checked;p.rem=$('pf-rem').value;
      if(p.bank&&p.bank!==pick&&ALLOC[p.bank]){ALLOC[p.bank].pay=ALLOC[p.bank].pay.filter(x=>x!==p.id);if(ALLOC[p.bank].pamt)delete ALLOC[p.bank].pamt[p.id]}
      p.bank=pick;if(pick){ALLOC[pick]=ALLOC[pick]&&ALLOC[pick].cls==='pay'?ALLOC[pick]:{cls:'pay',pay:[],note:''};if(!ALLOC[pick].pay.includes(p.id)){ALLOC[pick].pay.push(p.id);ALLOC[pick].pamt=ALLOC[pick].pamt||{};ALLOC[pick].pamt[p.id]=p.net}}
      closeDrawer();render();toast('Payslip saved')}}}

// ================= BANKING (professional layout) =================
function bankingPro(){
  const fyAll=BANK.filter(b=>S.bfy==='all'||fyOf(b.d)===S.bfy);
  const bMonths=[...new Set(fyAll.map(b=>mo(b.d)))].sort();
  const rows=fyAll.filter(b=>!S.m||mo(b.d)===S.m),wdr=rows.filter(b=>b.wd),drs=rows.filter(b=>b.dep);
  const dep=sum(drs,b=>b.dep),wd=sum(wdr,b=>b.wd),net=dep-wd,first=rows[0],last=rows[rows.length-1];
  const open=first?first.bal-first.dep+first.wd:null,close=last?last.bal:null;
  const nUnD=drs.filter(b=>isDirect(b)&&!ALLOC[b.id]).length;const nUn=wdr.filter(b=>!ALLOC[b.id]).length;
  const period=S.m?ml(S.m):bMonths.length?`${ml(bMonths[0])} – ${ml(bMonths[bMonths.length-1])}`:fyLabel(S.bfy);
  const M=bMonths.map(m=>{const r=fyAll.filter(b=>mo(b.d)===m);return {m,dep:sum(r,b=>b.dep),wd:sum(r,b=>b.wd),eom:r.length?r[r.length-1].bal:0}});
  const s2=v=>Math.abs(v)>=1e7?`₹${(v/1e7).toFixed(2)}Cr`:Math.abs(v)>=1e5?`₹${(v/1e5).toFixed(1)}L`:Math.abs(v)>=1e3?`₹${Math.round(v/1e3)}k`:`₹${Math.round(v)}`;
  const sgn=v=>v>=0?'+':'−';
  // thin sparkline
  const spark=(vals,c)=>{if(!vals.length)return '';const Wd=220,H=44,mx=Math.max(1,...vals),mn=Math.min(0,...vals),x=i=>vals.length>1?4+i*(Wd-8)/(vals.length-1):Wd/2,y=v=>H-4-(v-mn)/(mx-mn||1)*(H-10);
    const pts=vals.map((v,i)=>`${x(i)},${y(v)}`).join(' ');const si=S.m?bMonths.indexOf(S.m):vals.length-1;
    return `<svg class="bp-spark" viewBox="0 0 ${Wd} ${H}" aria-hidden="true"><polygon points="${x(0)},${H} ${pts} ${x(vals.length-1)},${H}" fill="${c}" opacity=".08"/><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${si>=0?`<circle cx="${x(si)}" cy="${y(vals[si])}" r="3.5" fill="#fff" stroke="${c}" stroke-width="2"/>`:''}</svg>`};
  const kpi=(label,val,cls,sub,sp)=>`<div class="bp-kpi"><div class="bp-kl">${label}</div><div class="bp-kv ${cls||''}">${val}</div>${sub?`<div class="bp-ks">${sub}</div>`:''}${sp||''}</div>`;
  // cash-flow chart
  const chart=()=>{const cats=M.map(x=>mm(x.m)),ser=[{n:'Deposits',c:'#1F8A5B',v:M.map(x=>x.dep)},{n:'Withdrawals',c:'#C2413A',v:M.map(x=>x.wd)}],Wd=1100,H=290,L=64,R=18,T=28,B=30;
    if(!cats.length)return '<div class="muted small">No transactions in this period.</div>';
    let mx=1;ser.forEach(s=>s.v.forEach(v=>{if(v>mx)mx=v}));const p=Math.pow(10,Math.floor(Math.log10(mx))),q=mx/p;mx=(q<=1?1:q<=2?2:q<=2.5?2.5:q<=5?5:10)*p;
    const iw=Wd-L-R,ih=H-T-B,gw=iw/cats.length,gx=i=>L+gw*i+gw/2,gy=v=>T+ih-v/mx*ih;
    let o=`<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Monthly deposits and withdrawals">`;
    for(let t=0;t<=4;t++){const v=mx*t/4;o+=`<line x1="${L}" x2="${Wd-R}" y1="${gy(v)}" y2="${gy(v)}" stroke="#EEF1F6"/><text x="${L-10}" y="${gy(v)+4}" text-anchor="end" font-size="11" fill="#8A93A6">${s2(v)}</text>`}
    M.forEach((x,i)=>{const on=!S.m||x.m===S.m,bw=Math.min(26,gw*.28),cx=gx(i);
      if(S.m&&x.m===S.m)o+=`<rect x="${cx-gw/2+4}" y="${T-6}" width="${gw-8}" height="${ih+6}" rx="8" fill="#F3F6FB"/>`;
      const n=x.dep-x.wd;o+=`<text x="${cx}" y="${Math.min(gy(x.dep),gy(x.wd))-9}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${n>=0?'#1F8A5B':'#C2413A'}" opacity="${on?1:.45}">${sgn(n)}${s2(Math.abs(n))}</text>`;
      o+=`<text x="${cx}" y="${H-9}" text-anchor="middle" font-size="11.5" fill="${x.m===S.m?'#0F1B3D':'#5B6478'}" font-weight="${x.m===S.m?700:500}">${cats[i]}</text>`});
    ser.forEach((s,j)=>{const pts=s.v.map((v,i)=>`${gx(i)},${gy(v)}`).join(' ');o+=`<polygon points="${gx(0)},${T+ih} ${pts} ${gx(s.v.length-1)},${T+ih}" fill="${s.c}" opacity=".10"/><polyline points="${pts}" fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round"/>`+s.v.map((v,i)=>`<circle cx="${gx(i)}" cy="${gy(v)}" r="4.5" fill="#fff" stroke="${s.c}" stroke-width="2.5" opacity="${!S.m||M[i].m===S.m?1:.4}"><title>${ml(M[i].m)} · ${s.n}: ${W(v)}</title></circle>`).join('')});
    // month-end balance line on top
    const bmx=Math.max(1,...M.map(x=>x.eom)),by=v=>T+ih-v/bmx*ih*.92,pts=M.map((x,i)=>`${gx(i)},${by(x.eom)}`).join(' ');
    o+=`<polyline points="${pts}" fill="none" stroke="#2B4BB8" stroke-width="2" stroke-dasharray="5 4"/>${M.map((x,i)=>`<circle cx="${gx(i)}" cy="${by(x.eom)}" r="3.5" fill="#fff" stroke="#2B4BB8" stroke-width="2"><title>${ml(x.m)} · Month-end balance: ${W(x.eom)}</title></circle>`).join('')}`;
    return o+`</svg><div class="bp-legend"><span><i style="background:#1F8A5B"></i>Deposits</span><span><i style="background:#C2413A"></i>Withdrawals</span><span><i class="ln"></i>Month-end balance (own scale)</span><span class="muted">Figure above each month = net movement</span></div>`};
  // breakdowns
  const payee=b=>{const s=b.p.split('/');if(/OPENAI/.test(b.p))return 'OpenAI (ChatGPT)';if(/YESBANKCARD/.test(b.p))return 'Yes Bank card bill';if(s[1]==='SHP')return ((s[3]||'').split('_')[0].trim())||'Online merchant';if(s[0]==='CHRG')return 'Bank charges';return (s[1]||b.p).trim()};
  const grp=(arr,f,v)=>{const m={};arr.forEach(b=>{const k=f(b);m[k]=(m[k]||0)+v(b)});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
  const src=b=>/RAZORPAY/.test(b.p)?'Razorpay settlements':b.t.trim()==='UPI'?'UPI receipts':b.t.trim()==='IMPS'?'IMPS transfers':b.t.trim()==='MB'?'Mobile banking':'Other transfers';
  const rank=(arr,lim,tot)=>arr.length?`<div class="bp-rank">${arr.slice(0,lim).map(([k,v],i)=>`<div class="bp-rr"><span class="bp-rn">${i+1}</span><div class="bp-rm"><div class="bp-rt"><span>${esc(k)}</span><b>${W(v)}</b></div><div class="bp-rb"><div style="width:${Math.max(2,v/arr[0][1]*100)}%;background:${PAL[i%PAL.length]}"></div></div></div><span class="bp-rp">${pct(v/(tot||1))}</span></div>`).join('')}</div>`:'<div class="muted small">No data for this period.</div>';
  const nM=new Set(rows.map(b=>mo(b.d))).size||1,lo=rows.reduce((a,b)=>!a||b.bal<a.bal?b:a,null),hi=rows.reduce((a,b)=>!a||b.bal>a.bal?b:a,null),big=wdr.reduce((a,b)=>!a||b.wd>a.wd?b:a,null),r=wd/(dep||1);
  const mrow=(c,l,v,s)=>`<tr><td><i class="bp-dot" style="background:${c}"></i>${l}</td><td class="num"><b>${v}</b>${s?`<small>${s}</small>`:''}</td></tr>`;
  // transactions
  let list=rows.filter(b=>S.dir==='all'||(S.dir==='wd'?b.wd:b.dep));
  if(S.st==='un')list=list.filter(b=>(b.wd||isDirect(b))&&!ALLOC[b.id]);else if(S.st==='mapped')list=list.filter(b=>ALLOC[b.id]);else if(S.st!=='all')list=list.filter(b=>ALLOC[b.id]&&ALLOC[b.id].cls===S.st);
  if(S.q){const q=S.q.toLowerCase();list=list.filter(b=>(b.p||'').toLowerCase().includes(q)||String(b.wd||b.dep).includes(q)||(b.ref||'').toLowerCase().includes(q))}
  list=list.slice();const so=S.sort||'new';if(so==='new')list.reverse();else if(so==='hi')list.sort((a,b)=>(b.wd||b.dep)-(a.wd||a.dep));else if(so==='lo')list.sort((a,b)=>(a.wd||a.dep)-(b.wd||b.dep));
  S._del={kind:'bank',ids:list.map(b=>b.dbid),n:list.length,mapped:list.filter(b=>ALLOC[b.id]).length};
  const per=20,pages=Math.max(1,Math.ceil(list.length/per));S.page=Math.min(S.page,pages-1);const pg=list.slice(S.page*per,S.page*per+per);
  const descr=(b,a)=>{if(!a)return '';if(a.cls==='dep')return esc(a.note||'');if(LN(a.cls))return (a.cls==='int'&&a.purpose?`<b>${esc(a.purpose)}</b> · `:'')+(mixed(a)?`<b>${['op','non','int'].filter(x=>a.lines.some(l=>lt(a,l)===x)).map(x=>TN[x]+' '+W2(sum(a.lines.filter(l=>lt(a,l)===x),l=>+l.amt||0))).join(' + ')}</b> · `:'')+(a.lines.length>1?`<b>${a.lines.length} splits</b> · ${[...new Set(a.lines.map(l=>l.dept))].join(', ')}`:`${esc(a.lines[0].bu)} · ${esc(a.lines[0].dept)} · ${esc(a.lines[0].cat)}${a.lines[0].note?' · <i>'+esc(a.lines[0].note)+'</i>':''}${+a.lines[0].gst?' · GST '+W2(+a.lines[0].gst):''}`);
    if(a.cls==='pay')return a.pay.length?`${a.pay.length===1?esc(PAYX[a.pay[0]].name)+' · '+ml(PAYX[a.pay[0]].m):a.pay.length+' payslips'}${a.advx?` · +${W(a.advx.amt)} advance`:''}${a.xl&&a.xl.length?` · +${W(sum(a.xl,l=>+l.amt))} ${a.xk==='non'?'non-operating':'expense'}`:''}`:'<span class="neg">No payslip linked</span>';
    if(a.cls==='card')return a.stm?a.stm.map(x=>`${gName(x.grp)} · ${W2(x.amt)}`).join('<br>'):`${a.cards.length} card transactions · ${[...new Set(a.cards.map(i=>CARDX[i].grp.replace('YESBANK-','')))].join(', ')}${a.adj?` · <span class="muted">${a.adj>0?'+':'−'}${W2(Math.abs(a.adj))} difference</span>`:''}`;
    if(a.cls==='adv')return `Advance to ${esc(EMP[a.sid]?.name||'—')}${a.advm&&a.advm.length?' · recovered '+a.advm.map(x=>ml(x.m)+' '+W2(x.amt)).join(', '):''}`;return esc(a.note||'')};
  const stOpts=[['all','Any status'],['un','Unmapped'],['mapped','Mapped'],...CLS.map(c=>[c[0],c[1]])];
  const ci6=S.m?bMonths.indexOf(S.m):Math.max(0,bMonths.length-2),cM=M[ci6],pM=ci6>0?M[ci6-1]:null,cls6=b=>ALLOC[b.id]?ALLOC[b.id].cls:'un';
  const sideMonth=S.bside==='month'&&cM,sw=sideMonth?wdr.filter(b=>mo(b.d)===cM.m):wdr;
  const wparts=[...CLS.map(([k,n])=>[n,sum(sw.filter(b=>cls6(b)===k),b=>b.wd)]),['Not mapped yet',sum(sw.filter(b=>!ALLOC[b.id]),b=>b.wd)]].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const wcol=wparts.map(([n])=>n==='Not mapped yet'?'#C9CED8':(CLS.find(c=>c[1]===n)||[])[2]);
  const avgW=M.length?sum(M,x=>x.wd)/M.length:0,cnt=bMonths.map(m=>fyAll.filter(b=>mo(b.d)===m).length);
  const accts=sel('f-acct','Account',[['bank','Federal Bank ··6093'],['card','YES Bank credit card']],S.acct,1)+sel('f-fy','Fiscal year',fyOpts,S.bfy,1)+sel('f-m','Month',[['','All months'],...bMonths.map(m=>[m,ml(m)])],S.m,!!S.m);
  return V6.shell(`
  ${V6.head('Banking',`<span class="live6"><i></i>${UPD}</span>`,`<div class="filters">${accts}</div><button class="b6" type="button" data-act="import">＋ Import statement</button>`)}
  <div class="tl6 three">
    ${V6.tile('Deposits',W(dep),cM&&pM?V6.delta(cM.dep,pM.dep,1):'','')}
    ${V6.tile('Withdrawals',W(wd),cM&&pM?V6.delta(cM.wd,pM.wd,0):'','')}
    ${V6.tile('Net movement',`${sgn(net)}${W(Math.abs(net))}`,'','')}
  </div>
  <div class="sec6"><div class="sec6h"><h2>Cash flow</h2></div>
    <div class="sec6r">${V6.legend([{n:'Deposits',c:'#2B4BB8',v:W(dep),d:cM&&pM?V6.delta(cM.dep,pM.dep,1):''},{n:'Withdrawals',c:'#B8BEC9',v:W(wd),d:cM&&pM?V6.delta(cM.wd,pM.wd,0):''}])}<span class="tag6">${fyLabel(S.bfy)}</span></div>
    ${V6.chart(bMonths.map(mm),{n:'Deposits',c:'#2B4BB8',v:M.map(x=>x.dep)},{n:'Withdrawals',c:'#B8BEC9',v:M.map(x=>x.wd)},cnt)}</div>
  ${remarks('bank')}
  ${(()=>{const dr=rows.filter(b=>b.dep>0),di=dr.filter(isDirect),rzs=sum(dr.filter(isRz),b=>b.dep),fee=sum(di.filter(b=>ALLOC[b.id]&&ALLOC[b.id].dk==='fee'),b=>b.dep),non=sum(di.filter(b=>ALLOC[b.id]&&ALLOC[b.id].cls==='dep'&&ALLOC[b.id].dk!=='fee'),b=>b.dep),un=di.filter(b=>!ALLOC[b.id]),pend=sum(un,b=>b.dep);
    return `<div class="sec6"><div class="sec6h"><h2>Deposit mapping</h2><span class="tag6">${S.m?ml(S.m):fyLabel(S.bfy)}</span></div><div class="tl6" style="grid-template-columns:repeat(5,minmax(0,1fr))">${V6.tile('Total deposits',W(rzs+fee+non),'',pend?`${W(rzs+fee+non+pend)} in the bank, including ${W(pend)} still to classify`:'')}${V6.tile('Razorpay (auto-mapped)',W(rzs),'','')}${V6.tile('Direct fee receipts',W(fee),'','')}${V6.tile('Non-revenue',W(non),'','')}${V6.tile('Still to classify',W(pend),'',un.length?`${un.length} deposit${un.length===1?'':'s'} not mapped`:'all mapped')}</div></div>`})()}
  <div class="sec6" id="tables"><div class="sec6h"><h2>Transactions</h2><div class="sec6t"><div class="sg6">${[['all','All'],['dep','Deposits'],['wd','Withdrawals']].map(([k,l])=>`<button type="button" data-dir="${k}" class="${S.dir===k?'on':''}">${l}${k==='wd'&&nUn?`<span class="bd6" data-unm="1" title="${nUn} withdrawals not mapped yet — click to show them">${nUn}</span>`:''}${k==='dep'&&nUnD?`<span class="bd6" data-unm="1" title="${nUnD} deposits not mapped yet — click to show them">${nUnD}</span>`:''}</button>`).join('')}</div>
      <label class="sel" for="f-st"><span>Status</span><select id="f-st">${stOpts.map(([k,l])=>`<option value="${k}"${S.st===k?' selected':''}>${esc(l)}</option>`).join('')}</select></label>
      ${(()=>{const pg=poolGroups().filter(g=>!g.done);return pg.length?`<button class="b6 amb" type="button" data-pool="${esc(pg[0].key)}">Shared pool · ${pg.length} to split</button>`:''})()}<label class="sel" for="f-sort"><span>Sort</span><select id="f-sort">${[['new','Newest first'],['old','Oldest first'],['hi','Amount: high to low'],['lo','Amount: low to high']].map(([k,l])=>`<option value="${k}"${(S.sort||'new')===k?' selected':''}>${l}</option>`).join('')}</select></label>
      <label class="sel txt" for="f-q"><span>Search</span><input id="f-q" value="${esc(S.q)}" placeholder="Name, amount, ref…"></label>${list.length?`<button class="b6 ghost" type="button" data-delshown style="color:#B42318">Delete ${list.length} shown</button>`:''}</div></div>
    <div class="tw"><table class="tb6"><thead><tr><th>Payee / source</th><th>Mode</th><th>Status</th><th>Mapping</th><th>Date</th><th class="num">Amount</th></tr></thead><tbody>
    ${pg.map(b=>{const a=ALLOC[b.id];return `<tr class="click" data-id="${b.id}"><td><div class="who6">${flagBtn('bank',b.id)}${V6.av(V6.payee(b))}<div><b>${esc(V6.payee(b))}</b><small>${esc(b.ref)} · ${esc((b.p||'').slice(0,20))}</small></div></div></td><td><span class="md6">${esc(b.t.trim())}</span></td>
      <td>${b.dep?(isRz(b)?'<span class="st6 in">Razorpay · auto</span>':a&&a.cls==='dep'?`<span class="st6" style="background:${DKM[a.dk][2]}1A;color:${DKM[a.dk][2]}">${DKM[a.dk][1].replace(/ \(.*\)/,'')}</span>`:'<span class="st6 un">Unmapped</span>'):a?`<span class="st6" style="background:${CL[a.cls].c}1A;color:${CL[a.cls].c}">${CL[a.cls].n}</span>`:`<span class="st6 un">Unmapped</span>${isCardPay(b)?' <span class="st6 cd">card bill?</span>':''}`}</td>
      <td class="small">${descr(b,a)}${a?`<div class="muted">${accLabel(a)}</div>${allocTag(b,a)}`:''}</td><td class="small nowrap">${fd(b.d)} ${b.d.slice(2,4)}</td><td class="num"><b class="${b.dep?'in6':''}">${b.dep?'+'+W2(b.dep):'−'+W2(b.wd)}</b></td></tr>`}).join('')||'<tr><td colspan="6" class="muted">No transactions match these filters.</td></tr>'}
    </tbody></table></div>
    <div class="pg6"><span>${list.length} transactions · page ${S.page+1} of ${pages}</span><button class="b6 ghost sm" type="button" data-pg="-1" ${S.page?'':'disabled'}>‹</button><button class="b6 ghost sm" type="button" data-pg="1" ${S.page<pages-1?'':'disabled'}>›</button></div></div>

`,
  `<aside class="p6"><div class="p6in"><div class="p6h"><h2>Key metrics</h2><div class="p6sub" style="margin-top:4px">${period}</div></div>
    <div class="km6">${[['#2B4BB8','Avg deposits / month',W(dep/nM),''],['#B8BEC9','Avg withdrawals / month',W(wd/nM),''],['#00B5E2','Withdrawals / deposits',pct(r),''],
      ['#F59E0B','Lowest balance',W(lo?lo.bal:null),lo?fd(lo.d):''],['#13296F','Highest balance',W(hi?hi.bal:null),hi?fd(hi.d):''],['#E05AA0','Largest withdrawal',W(big?big.wd:null),big?esc(V6.payee(big))+' · '+fd(big.d):''],['#8E74E6','Internal transfers',W(sum(wdr.filter(b=>ALLOC[b.id]),b=>intAmt(ALLOC[b.id]))),`${(n=>n+(n===1?' transfer':' transfers'))(wdr.filter(b=>ALLOC[b.id]&&intAmt(ALLOC[b.id])>0).length)} · non-operating`]]
      .map(([c,l,v,x])=>`<div><span><i style="background:${c}"></i>${l}</span><b>${v}${x?`<small>${x}</small>`:''}</b></div>`).join('')}</div>
    <div class="p6lh"><h3>Top payees</h3><div class="p6sub">Share of withdrawals</div></div>${V6.list(grpN(wdr,V6.payee,b=>b.wd).slice(0,6),wd)}
    <div class="p6lh"><h3>Deposit sources</h3><div class="p6sub">Share of deposits</div></div>${V6.list(grpN(drs,src,b=>b.dep).slice(0,5),dep)}
    <div class="p6f"><button class="b6 ghost" type="button" data-exp6="bank">Export</button></div></div></aside>`);

}

// ================= card statement ↔ bank payment reconciliation =================
// One bank payment can settle several statements, and one statement can be settled by several bank payments.
const SL=[];                       // {bank, grp, amt}: how much of a bank payment settles a statement
const TOL=10;                      // differences up to ₹10 count as rounding
const GRPS=[...new Set(CARD.map(c=>c.grp))];
const gName=g=>g.replace('YESBANK-','').replace(/([A-Z]{3})(\d{4})/,(_,a,b)=>a[0]+a.slice(1).toLowerCase()+' '+b);
const stmTotal=g=>r2(sum(CARD.filter(c=>c.grp===g),c=>c.dr-c.cr));
const stmStart=g=>CARD.filter(c=>c.grp===g).reduce((m,c)=>!m||c.d<m?c.d:m,'');
const stmPaid=(g,L=SL)=>r2(sum(L.filter(x=>x.grp===g),x=>+x.amt||0));
// a statement paid in parts: each card transaction is paid in cash in proportion to each bank payment (by that payment's month)
const cardParts=c=>{const ls=SL.filter(x=>x.grp===c.grp&&BANK[x.bank-1]);if(!ls.length)return null;const T=stmTotal(c.grp),P=stmPaid(c.grp),den=Math.abs(T-P)<=TOL?P:T;return ls.map(x=>({cm:mo(BANK[x.bank-1].d),f:(+x.amt||0)/(den||1)}))};
const adjOf=g=>r2(sum(Object.values(ALLOC).filter(a=>a.cls==='card'&&a.adj&&!a.stm&&(a.cards||[]).some(i=>CARDX[i]&&CARDX[i].grp===g)),a=>+a.adj||0));
const cardPays=()=>BANK.filter(b=>b.wd&&(isCardPay(b)||(ALLOC[b.id]&&ALLOC[b.id].cls==='card')));
function slApply(){
  for(const [id,a] of Object.entries(ALLOC))if(a.stm){for(const c of CARD)if(c.paid===+id)c.paid=null;delete ALLOC[id]}
  for(const id of new Set(SL.map(x=>x.bank))){for(const c of CARD)if(c.paid===id)c.paid=null;const st=SL.filter(x=>x.bank===id);
    ALLOC[id]={cls:'card',cards:CARD.filter(c=>st.some(x=>x.grp===c.grp)).map(c=>c.id),stm:st.map(x=>({grp:x.grp,amt:+x.amt})),note:'Reconciled at statement level'}}
  for(const g of GRPS){const ls=SL.filter(x=>x.grp===g);if(ls.length&&Math.abs(stmTotal(g)-stmPaid(g))<=TOL){const lastB=ls.map(x=>x.bank).sort((a,b)=>BANK[a-1].d.localeCompare(BANK[b-1].d)||a-b).pop();CARD.filter(c=>c.grp===g).forEach(c=>c.paid=lastB)}}
}
function slAuto(conv={}){const out=[],bal=Object.fromEntries(GRPS.map(g=>[g,stmTotal(g)]));
  const pays=cardPays().filter(b=>conv[b.id]||!(ALLOC[b.id]&&ALLOC[b.id].cls==='card'&&!ALLOC[b.id].stm)).sort((a,b)=>a.d.localeCompare(b.d)||a.id-b.id);
  for(const b of pays){let left=b.wd;for(const g of GRPS){if(left<=TOL)break;if(bal[g]<=TOL||stmStart(g)>b.d)continue;const a=r2(Math.min(left,bal[g]));out.push({bank:b.id,grp:g,amt:a});bal[g]=r2(bal[g]-a);left=r2(left-a)}}
  return out}
function reconDrawer(focus){let L=SL.map(x=>({...x})),conv={};
  openDrawer('Reconcile card statements with bank payments','Link each Federal Bank card payment to the YES Bank statement(s) it settles. One payment can cover several statements, and one statement can be paid in parts.',()=>{const D=$('drawer');
    function draw(){const pays=cardPays().sort((a,b)=>a.d.localeCompare(b.d)),T=sum(GRPS,stmTotal),P=sum(pays,b=>b.wd),Lk=sum(L,x=>+x.amt||0);
      const st=g=>{const t=stmTotal(g),p=stmPaid(g,L),d=r2(t-p);return Math.abs(d)<=TOL&&p?['ok',Math.abs(d)>=0.01?`Paid · ₹${Math.abs(d).toFixed(2)} rounding`:'Paid']:p?['wait','Part paid']:['un','Open']};
      $('dbody').innerHTML=`<div class="facts"><div><span>Card statements total</span><b>${W2(T)}</b></div><div><span>Bank card payments</span><b>${W2(P)}</b></div><div><span>Linked</span><b>${W2(Lk)}</b></div><div><span>Card total not yet linked</span><b class="${T-Lk>TOL?'bad-b':'ok-b'}">${W2(T-Lk)}</b></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn" type="button" data-rauto>✦ Auto-match by date and amount</button><button class="btn ghost sm" type="button" data-rclear>Clear all links</button><span class="small muted">Auto-match settles the oldest open statement first. You can change any amount or add a split before saving.</span></div>
      <div class="lbl">Bank payments for the card (${pays.length})</div>
      ${pays.map(b=>{const ls=L.map((x,i)=>({...x,i})).filter(x=>x.bank===b.id),used=r2(sum(ls,x=>+x.amt||0)),left=r2(b.wd-used),tx=ALLOC[b.id]&&ALLOC[b.id].cls==='card'&&!ALLOC[b.id].stm&&!conv[b.id];
        return `<div class="rc-pay${focus===b.id?' on':''}"><div class="rc-ph"><div><b>${fd(b.d)} ${b.d.slice(0,4)} · ${W2(b.wd)}</b><small>${esc(b.p)}</small></div><span class="pill ${tx?'':Math.abs(left)<=TOL&&ls.length?'ok':ls.length?'wait':'un'}">${tx?'Linked transaction by transaction':ls.length?(Math.abs(left)<=TOL?'Fully allocated':left>0?`${W2(left)} unallocated`:`${W2(-left)} over`):'Not linked'}</span></div>
          ${tx?`<div class="small muted" style="margin-top:6px">Mapped from Banking by ticking card transactions. If this pays only part of a statement, reconcile it at statement level instead. The transactions keep their department and category.</div><button class="btn sm ghost" type="button" data-rconv="${b.id}" style="margin-top:6px">⇄ Reconcile this payment at statement level</button>`:`<table class="lines" style="margin-top:8px"><tbody>${ls.map(x=>`<tr><td style="width:46%"><select data-rg="${x.i}">${GRPS.map(g=>`<option value="${g}"${g===x.grp?' selected':''}>${gName(g)} statement · ${W2(stmTotal(g))}</option>`).join('')}</select></td><td style="width:30%"><input class="amt" inputmode="decimal" data-ra="${x.i}" value="${x.amt}"></td><td class="small muted">${(()=>{const d=r2(stmTotal(x.grp)-stmPaid(x.grp,L));return Math.abs(d)<=TOL?'statement settled':`${W2(d)} still due`})()}</td><td><button class="rem" type="button" data-rx="${x.i}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table>
          <button class="btn sm ghost" type="button" data-radd="${b.id}" style="margin-top:6px">＋ ${ls.length?'Split to another statement':'Link to a statement'}</button>`}</div>`}).join('')}
      <div class="lbl">Statements</div>
      <div class="tw"><table class="bp-tx"><thead><tr><th>Statement</th><th class="num">Card total</th><th class="num">Linked from bank</th><th class="num">Difference</th><th>Paid by</th><th>Status</th></tr></thead><tbody>
      ${GRPS.map(g=>{const s=st(g),ls=L.filter(x=>x.grp===g);return `<tr><td><b style="font-weight:600">${gName(g)}</b></td><td class="num">${W2(stmTotal(g))}</td><td class="num">${W2(stmPaid(g,L))}</td><td class="num">${W2(r2(stmTotal(g)-stmPaid(g,L)))}</td><td class="small">${ls.map(x=>`${fd(BANK[x.bank-1].d)} · ${W2(+x.amt)}`).join('<br>')||'—'}</td><td><span class="pill ${s[0]}">${s[1]}</span></td></tr>`}).join('')}</tbody></table></div>`;
      const over=pays.some(b=>sum(L.filter(x=>x.bank===b.id),x=>+x.amt||0)>b.wd+TOL),bad=L.some(x=>!(+x.amt>0));
      $('dfoot').innerHTML=`<button class="btn" type="button" data-rsave ${over||bad?'disabled':''}>Save links</button><button class="btn ghost" type="button" data-close>Cancel</button><span class="small ${over||bad?'bad-b':'muted'}">${over?'A payment is allocated more than its amount.':bad?'Every split needs an amount.':'Cash is counted in the month of each bank payment, in proportion to the amount linked to the statement.'}</span>`}
    draw();
    D.onclick=e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
      if('close' in d)return closeDrawer();
      if('rauto' in d){L=slAuto(conv);draw();toast('Matched by date and amount. Review, then save.')}
      else if(d.rconv){const cid=+d.rconv,ca=ALLOC[cid],c0=ca&&(ca.cards||[]).map(i=>CARDX[i]).find(Boolean);conv[cid]=1;if(c0)L.push({bank:cid,grp:c0.grp,amt:r2(BANK[cid-1].wd)});draw()}
      else if('rclear' in d){L=[];draw()}
      else if(d.radd){const id=+d.radd,b=BANK[id-1],used=sum(L.filter(x=>x.bank===id),x=>+x.amt||0),g=GRPS.find(g=>stmTotal(g)-stmPaid(g,L)>TOL&&stmStart(g)<=b.d)||GRPS[GRPS.length-1];
        L.push({bank:id,grp:g,amt:r2(Math.max(0,Math.min(b.wd-used,stmTotal(g)-stmPaid(g,L))))});draw()}
      else if(d.rx!=null&&d.rx!==''){L.splice(+d.rx,1);draw()}
      else if('rsave' in d){for(const k of Object.keys(conv)){for(const c of CARD)if(c.paid===+k)c.paid=null;if(ALLOC[k]&&!ALLOC[k].stm)delete ALLOC[k]}SL.length=0;L.forEach(x=>SL.push({bank:x.bank,grp:x.grp,amt:r2(+x.amt)}));slApply();closeDrawer();render();toast('Statement links saved')}};
    D.oninput=e=>{const t=e.target;if(t.dataset.ra!=null&&t.dataset.ra!==''){L[+t.dataset.ra].amt=t.value.replace(/[₹,\s]/g,'')}};
    D.onchange=e=>{const t=e.target;if(t.dataset.rg!=null&&t.dataset.rg!==''){L[+t.dataset.rg].grp=t.value;draw()}else if(t.dataset.ra!=null&&t.dataset.ra!==''){draw()}};
  })}

// ================= wiring =================
function delDrawer(D,onlyLabel){if(!D||!D.n)return;const what={bank:'bank transactions',card:'card transactions',pay:'payslips'}[D.kind],need=D.n>1;
  openDrawer('Delete '+(D.n===1?'1 '+what.replace(/s$/,''):D.n+' '+what),onlyLabel||'This cannot be undone',()=>{
    $('dbody').innerHTML=`<div class="flow" style="border-color:#F4C7C3;background:#FEF3F2;color:#7A271A">${D.n===1?'This one':`All <b>${D.n}</b> ${what} currently shown (every page, not just this one)`} will be removed${D.mapped?`, including ${D.mapped} already mapped or linked. Their mapping goes with them`:''}. You can import the file again later.</div>
    ${need?`<div class="field" style="margin-top:12px"><label for="del-c">Type DELETE to confirm</label><input id="del-c" autocomplete="off"></div>`:''}<div id="del-r" class="small" style="margin-top:10px"></div>`;
    $('dfoot').innerHTML=`<button class="btn ghost" type="button" data-close>Cancel</button><span style="flex:1"></span><button class="btn" type="button" data-delgo style="background:#B42318;border-color:#B42318" ${need?'disabled':''}>Delete</button>`});
  $('drawer').oninput=e=>{if(e.target.id==='del-c')$('dfoot').querySelector('[data-delgo]').disabled=e.target.value.trim()!=='DELETE'};
  $('drawer').onclick=async e=>{if(e.target.closest('[data-close]'))return closeDrawer();const b=e.target.closest('[data-delgo]');if(!b)return;b.disabled=true;$('del-r').textContent='Deleting…';
    try{const r=await API.remove({kind:D.kind,ids:D.ids});closeDrawer();toast(`Deleted ${r.deleted}`);API.reload()}catch(err){$('del-r').innerHTML=`<span class="bad-b">${esc(err.message||'Could not delete')}</span>`;b.disabled=false}}}
$('drawer').addEventListener('click',e=>{const t=e.target.closest('[data-delone]');if(!t)return;const[k,id]=t.dataset.delone.split(':');const ok=k==='bank'?!!ALLOC[+id]:k==='card'?!!(CARDX[id]&&CARDX[id].bu):false;
  delDrawer({kind:k,ids:[k==='bank'?dbid(+id):id],n:1,mapped:ok?1:0})});
const IMPFMT={bank:'Federal Bank statement · Excel (.xlsx) with Date, Particulars, Withdrawals, Deposits and Balance columns',card:'YES Bank credit card statement · Excel (.xlsx) with Date, Transaction Details and Amount columns',payroll:'Payroll register · Excel (.xlsx) with Staff ID, Employee Name, Master Status, Work Type, Role, Business Unit, Final Gross Pay, TDS %, TDS Amount, Retention %, Retention Amount, Retention Cash Treatment, Employee PF, Employer PF, Professional Tax, Welfare/LWF, Other Deductions, Salary Hold, Retention Release, Exit/FnF Adjustment, Net Payable, Approval Status, Payment Status, Standard Pay Date, Actual Pay Date, Employer Cost / CTC'};
function importDrawer(kind){let k=kind==='card'?'card':kind==='payroll'?'payroll':'bank',fname='';
  const KINDS=k==='payroll'?[['payroll','Payroll register']]:[['bank','Federal Bank statement'],['card','Credit card statement']];
  const KN={bank:'Bank statement',card:'Card statement',payroll:'Payroll register'};
  const draw=()=>{$('dbody').innerHTML=`<div class="pick">${KINDS.map(([v,l])=>`<button type="button" data-kind="${v}" class="${k===v?'on':''}"><b>${l}</b></button>`).join('')}</div>
  <div class="lbl">Choose the file</div>
  <label class="drop" style="display:flex;align-items:center;gap:14px;justify-content:center;cursor:pointer;padding:18px"><span class="btn sm ghost" style="pointer-events:none">Choose file</span><span id="fname" class="${fname?'':'muted'}">${fname?esc(fname):'No file chosen'}</span><input id="impf" type="file" accept=".xlsx,.xlsm,.xls,.csv" hidden></label>
  <div class="small muted" style="margin-top:8px">${esc(IMPFMT[k])}</div>
  ${k==='card'?`<div class="field" style="margin-top:12px"><label for="impgrp">Statement name (optional)</label><input id="impgrp" placeholder="e.g. YESBANK-NOV2026 — blank uses the latest month in the file"></div>`:''}
  <div id="impres" class="small" style="margin-top:14px"></div>
  ${IMPORTS.some(i=>i.n>0)?`<div class="lbl">Earlier imports</div><div style="display:grid;gap:6px">${IMPORTS.filter(i=>i.n>0).map(i=>`<div style="display:flex;gap:10px;align-items:center;border:1px solid var(--line,#E5E7EB);border-radius:10px;padding:8px 12px"><div style="flex:1;min-width:0"><b>${esc(KN[i.kind]||i.kind)}</b> · ${esc(i.filename)}<div class="small muted">${esc(i.at)} · ${i.n} row${i.n===1?'':'s'} still here</div></div><button class="btn sm ghost" type="button" data-delimp="${i.id}" style="color:#B42318">Delete</button></div>`).join('')}</div>`:''}`;
  $('dfoot').innerHTML='<button class="btn ghost" type="button" data-close>Close</button><span style="flex:1"></span><button class="btn" type="button" data-imp>Import</button>'};
  openDrawer('Import','',draw);
  $('drawer').onchange=e=>{if(e.target.id==='impf'){const f=e.target.files[0];fname=f?f.name:'';$('fname').textContent=fname||'No file chosen';$('fname').className=fname?'':'muted'}};
  $('drawer').onclick=async e=>{if(e.target.closest('[data-close]'))return closeDrawer();
    const di=e.target.closest('[data-delimp]');if(di){const i=IMPORTS.find(x=>String(x.id)===di.dataset.delimp);if(!i)return;if(di.dataset.sure!=='1'){di.dataset.sure='1';di.textContent=`Delete ${i.n} rows?`;return}di.disabled=true;di.textContent='Deleting…';try{const r=await API.remove({importId:i.id});closeDrawer();toast(`Deleted ${r.deleted} rows`);API.reload()}catch(err){di.disabled=false;di.textContent='Delete';$('impres').innerHTML=`<span class="bad-b">${esc(err.message||'Could not delete')}</span>`}return}
    const kb=e.target.closest('[data-kind]');if(kb){const f=$('impf').files[0];k=kb.dataset.kind;draw();if(f){const dt=new DataTransfer();dt.items.add(f);$('impf').files=dt.files}return}
    const b=e.target.closest('[data-imp]');if(!b)return;const f=$('impf').files[0];if(!f){$('impres').innerHTML='<span class="bad-b">Choose a file first.</span>';return}
    b.disabled=true;$('impres').textContent='Importing…';try{const r=await API.importFile(f,($('impgrp')||{}).value?.trim()||'',k);$('impres').innerHTML=`<span class="ok-b">✓ ${esc(r.summary)}</span>`;$('dfoot').innerHTML='<span style="flex:1"></span><button class="btn" type="button" data-reload>Done</button>';$('drawer').onclick=ev=>{if(ev.target.closest('[data-reload]'))API.reload()}}catch(err){$('impres').innerHTML=`<span class="bad-b">${esc(err.message||'Import failed')}</span>`;b.disabled=false}}}
function render(){_pm=null;_am=null;const v=S.v;
  $('main').innerHTML=v==='banking'?(S.acct==='card'?card():bankingPro()):v==='payroll'?payroll():expenses();sync();
  // remember filters, sort, tabs and month while you move between modules (kept for this browser session)
  try{const o={};for(const k in S)if(k!=='v'&&k[0]!=='_')o[k]=S[k];sessionStorage.setItem('fin:S',JSON.stringify(o))}catch(e){}}
$('main').addEventListener('click',e=>{const t=e.target.closest('[data-id],[data-card],[data-p],button');if(!t)return;const d=t.dataset;
  if(d.tomap){const cd=d.card!==undefined;try{const o=JSON.parse(sessionStorage.getItem('fin:S')||'{}');o.m=d.tomap;o.bfy=fyOf(d.tomap+'-01');o.dir='wd';o.st='un';o.cst='un';o.page=0;o.cpage=0;o.acct=cd?'card':'bank';sessionStorage.setItem('fin:S',JSON.stringify(o))}catch(x){}
    location.href=cd?'/cards':'/bank';return}
  if(d.flag)return flagDrawer(d.flag);if('delshown' in d)return delDrawer(S._del);if(d.id)return mapDrawer(+d.id);if(d.card)return cardDrawer(d.card);if(d.pool)return poolDrawer(d.pool);if(d.p)return payDrawer(d.p);
  if(d.dir){S.dir=d.dir;S.page=0;if(e.target.closest('[data-unm]'))S.st='un'}else if(d.st){S.st=d.st;S.page=0}else if(d.pg)S.page+=+d.pg;else if(d.basis)S.basis=d.basis;else if(d.scope)S.scope=d.scope;else if(d.edone)S.edone=!S.edone;else if(d.cst){S.cst=d.cst;S.cpage=0}else if(d.cpg)S.cpage=(S.cpage||0)+ +d.cpg;
  else if(d.tab){const[k,x]=d.tab.split(':');S[k]=x}else if(d.pst)S.pst=d.pst;
  else if(d.bside)S.bside=d.bside;else if(d.eside)S.eside=d.eside;else if(d.palloc)S.palloc=d.palloc;else if(d.pfy){S.pfy=d.pfy;S.pm='';S.ppage=0}else if(d.pg6){const[k,x]=d.pg6.split(':');S[k]=(S[k]||0)+ +x}else if(d.exp6)return exportCsv(d.exp6);
  else if(d.act==='tables'){const x=$('tables');if(x)x.scrollIntoView({behavior:'smooth'});return}
  else if(d.act==='start'){const n=nextUnmapped(0);if(n)mapDrawer(n.id);return}
  else if(d.act==='recon')return reconDrawer();else if(d.act==='import')return importDrawer('bank');else if(d.act==='importcard')return importDrawer('card');else if(d.act==='importpay')return importDrawer('payroll');else return;render()});
$('main').addEventListener('change',e=>{const t=e.target;if(t.id==='f-acct'){S.acct=t.value;S.m='';S.page=0;render();scrollTo(0,0);return}if(t.id==='e-fy'){S.efy=t.value;S.em=''}else if(t.id==='e-q'){S.eq=t.value;S.em=''}else if(t.id==='e-m')S.em=t.value;else if(t.id==='f-m')S.m=t.value;else if(t.id==='f-fy'){S.bfy=t.value;S.m=''}else if(t.id==='f-st')S.st=t.value;else if(t.id==='f-sort')S.sort=t.value;else if(t.id==='f-csort'){S.csort=t.value;S.cpage=0}else if(t.id==='p-fy'){S.pfy=t.value;S.pm=''}else if(t.id==='p-m')S.pm=t.value;else if(t.id==='p-bu')S.pbu=t.value;else if(t.id==='p-st'){S.pst=t.value;S.ppage=0}else return;S.page=0;render()});
$('main').addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.pnote){NOTES[t.dataset.pnote]=t.value;NOTEQ[t.dataset.pnote]=t.value;sync();toast('Note saved');return}if(t.dataset&&t.dataset.rm){NOTES[t.dataset.rm]=t.value;NOTEQ[t.dataset.rm]=t.value;sync();toast('Remarks saved')}});
let qt;$('main').addEventListener('input',e=>{const t=e.target;if(t.id!=='f-q'&&t.id!=='p-q')return;clearTimeout(qt);qt=setTimeout(()=>{if(t.id==='f-q')S.q=t.value;else S.pq=t.value;S.page=0;render();const n=$(t.id);n.focus();n.setSelectionRange(n.value.length,n.value.length)},250)});
function exportCsv(kind){let head,rowsX;const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  if(kind==='bank'){head=['Date','Particulars','Type','Ref','Withdrawal','Deposit','Balance','Mapped as'];rowsX=BANK.map(b=>[b.d,b.p,b.t,b.ref,b.wd||'',b.dep||'',b.bal,ALLOC[b.id]?CL[ALLOC[b.id].cls].n:(b.wd?'Unmapped':'Deposit')])}
  else if(kind==='card'){head=['Date','Merchant','ID','Statement','Debit','Credit','Vertical','Department','Category','Details','GST included','Accrual month','Paid from bank'];rowsX=CARD.map(c=>[c.d,c.p,c.id,c.grp,c.dr||'',c.cr||'',c.bu,c.dept,c.cat,c.note||'',c.gst||'',c.am,c.paid?BANK[c.paid-1].d:''])}
  else if(kind==='pay'){head=['Month','Staff ID','Name','Gross','TDS','Retention','Employee PF','PT','LWF','Other deductions','Advance recovery','Release','Net payable','Allocation','Bank payment','Remarks'];rowsX=PAY.filter(p=>p.fy===S.pfy).map(p=>[p.m,p.sid,p.name,p.gross,p.tds,p.ret,p.epf,p.pt,p.lwf,p.oded,p.adv,p.rel,p.net,p.split.map(l=>`${l.bu} / ${l.dept} ${l.pct}%`).join('; '),p.bank?BANK[p.bank-1].d:'',p.rem])}
  else{head=['Type','Vertical','Department','Category','Accrual month','Cash month','Amount'];rowsX=expLines().map(l=>[l.k,l.bu,l.dept,l.cat,l.am||'',l.cm||'',r2(l.amt)])}
  const csv=[head,...rowsX].map(r=>r.map(q).join(',')).join('\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=`chapterone-${kind}-${new Date().toISOString().slice(0,10)}.csv`;root.appendChild(a);a.click();a.remove()}
$('main').addEventListener('mousemove',e=>{const box=e.target.closest('.c6');if(!box)return;const z=e.target.closest('.hz'),C=CH6[box.dataset.ch],tip=box.querySelector('.tp6'),gl=box.querySelector('.gl');
  box.querySelectorAll('.vb6.on').forEach(r=>r.classList.remove('on'));if(z){const vb=box.querySelector(`.vb6[data-b="${z.dataset.i}"]`);if(vb)vb.classList.add('on')}
  if(!z||!C){tip.hidden=true;gl.setAttribute('visibility','hidden');return}const i=+z.dataset.i,x=C.gx(i);gl.setAttribute('x1',x);gl.setAttribute('x2',x);gl.setAttribute('visibility','visible');
  const px=x/C.Wd*100,top=Math.min(C.gy(C.A.v[i]||0),C.B?C.gy(C.B.v[i]||0):1e9)/C.H*100;tip.className='tp6'+(px>70?' left':'');tip.style.left=px+'%';tip.style.top=Math.max(top-6,2)+'%';
  tip.innerHTML=`<b>${C.cats[i]}</b><div><i style="background:${C.A.c}"></i>${C.A.n}<span>${W(C.A.v[i]||0)}</span></div>`+(C.B?`<div><i style="background:${C.B.c}"></i>${C.B.n}<span>${W(C.B.v[i]||0)}</span></div>`:'')+(C.vol?`<div><i style="background:#7EBFF5"></i>Transactions<span>${C.vol[i]}</span></div>`:'');tip.hidden=false});
$('main').addEventListener('mouseleave',e=>{root.querySelectorAll('.tp6').forEach(t=>t.hidden=true);root.querySelectorAll('.gl').forEach(g=>g.setAttribute('visibility','hidden'));root.querySelectorAll('.vb6.on').forEach(r=>r.classList.remove('on'))},true);
$('scrim').onclick=closeDrawer;$('dx').onclick=closeDrawer;const onKey=e=>{if(e.key==='Escape'&&!$('drawer').hidden)closeDrawer()};document.addEventListener('keydown',onKey);
for(const [id,a] of Object.entries(ALLOC))if(a.stm)for(const x of a.stm)SL.push({bank:+id,grp:x.grp,amt:+x.amt});
try{const sv=JSON.parse(sessionStorage.getItem('fin:S')||'null');if(sv)for(const k in sv)if(k!=='v'&&k[0]!=='_')S[k]=sv[k]}catch(e){}
S.v=VIEW;if(OPTS.acct)S.acct=OPTS.acct;snapshot();render();
const onImp=()=>importDrawer(S.v==='payroll'?'payroll':S.acct==='card'?'card':'bank');window.addEventListener('fin:import',onImp);if(OPTS.openImport)onImp();
return ()=>{document.removeEventListener('keydown',onKey);window.removeEventListener('fin:import',onImp)};

}
