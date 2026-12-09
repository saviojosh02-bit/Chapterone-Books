// @ts-nocheck
/* Banking · Expenses · Payroll — rendered inside a shadow root. Data comes from /api/fin/data, changes go to /api/fin/sync. */
export function startFin(root, DATA, VIEW, API, OPTS={}){
const {BANK,PAY,CARD,MAPS}=DATA;

const BUS=['Chapterone Academy','Connectadot Learning','Artico The School','Clef Music Learning','Pitone'];
const DEPTS=['Tutor Cost','Core Team','Tech','Finance','Sales','Ads','Marketing','Operations','Internal Expense','Other'];
const CATS=['Meta Advertising','Google Advertising','Software Subscription','ChatGPT Subscription','Payroll Payment','Rent','Electricity','Internet & Phone','Travel','Food & Refreshments','Printing & Stationery','Professional Fees','Bank Charges','Payment Gateway Fees','GST Payment','TDS Payment','PF / ESI Payment','Office Expense','Events','Equipment','Other Expense'];
// what a withdrawal can be
const CLS=[
 ['op','Operating expense','#172F82','Day-to-day cost: rent, tools, ads, fees. Split across verticals and departments.'],
 ['pay','Payroll','#00C3FF','Salary paid to staff. Pick the payslips it pays from the payroll register.'],
 ['card','Card bill','#E05AA0','Pays the credit card. Pick the card transactions it settles and map each one.'],
 ['adv','Salary advance','#14A38B','Paid to an employee ahead of salary. Recovered later from their payslips.'],
 ['non','Non-operating expense','#E5A23A','Not running cost: loan, owner drawings, donation, capital purchase.'],
 ['int','Internal transfer','#8E74E6','Money moved between your own accounts. Left out of expenses.']];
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
const LASTD=BANK.length?BANK[BANK.length-1].d:null, UPD=LASTD?`Updated till ${fd(LASTD)} ${LASTD.slice(0,4)}`:'No statement imported yet';
const deptOf=p=>/tutor|teacher|faculty|trainer/i.test(p.role||'')?'Tutor Cost':'Core Team';

// ---------- fresh start: nothing mapped; you map each one by hand ----------
const ALLOC=MAPS;           // local bank id -> {cls, lines[], pay[], cards[], stm[], sid, advx:{sid,amt}, note}
for(const c of CARD){c.dept=c.dept||'';c.cat=c.cat||'';c.bu=c.bu||'';c.am=c.am||c.d.slice(0,7);c.paid=c.paid||null;c.note=c.note||''}
for(const p of PAY){p.bank=p.bank||null;p.nc=!!p.nc;p.rem=p.rem||'';p.adv=p.adv||0;if(!p.split||!p.split.length)p.split=[{bu:p.bu||BUS[0],dept:deptOf(p),pct:100}]}
const spSum=sp=>r2(sum(sp,l=>+l.pct||0)),spTxt=sp=>sp.length>1?sp.map(l=>`${l.bu.split(' ')[0]} · ${l.dept} ${+l.pct}%`).join('<br>'):`${esc(sp[0].bu.split(' ')[0])} · ${esc(sp[0].dept)}`;
function spEditor(pid,sp,base){return `<div class="tw" style="margin-top:6px"><table class="lines"><thead><tr><th style="width:34%">Vertical</th><th style="width:28%">Department</th><th class="num" style="width:14%">Share %</th><th class="num">Amount</th><th></th></tr></thead><tbody>${sp.map((l,j)=>`<tr><td><select data-sp="${pid}" data-j="${j}" data-k="bu">${opt(BUS,l.bu)}</select></td><td><select data-sp="${pid}" data-j="${j}" data-k="dept">${opt(DEPTS,l.dept)}</select></td><td><input class="amt" inputmode="decimal" data-sp="${pid}" data-j="${j}" data-k="pct" value="${l.pct}"></td><td class="num small">${W2((base||0)*(+l.pct||0)/100)}</td><td>${sp.length>1?`<button type="button" class="rem" data-sprm="${pid}:${j}" aria-label="Remove">×</button>`:''}</td></tr>`).join('')}</tbody></table></div><div style="display:flex;gap:10px;align-items:center;margin-top:6px"><button class="btn sm ghost" type="button" data-spadd="${pid}">＋ Add department</button><span class="${spSum(sp)===100?'ok-b':'bad-b'}">${spSum(sp)===100?'✓ 100% allocated':spSum(sp)+'% allocated — must total 100%'}</span></div>`}
function spEvent(e,get,redraw){const t=e.target,d=t.dataset;if(d.sp){const sp=get(d.sp);sp[+d.j][d.k]=d.k==='pct'?t.value.replace(/[%\s]/g,''):t.value;if(e.type==='change')redraw();return true}
  const b=t.closest&&t.closest('button');if(!b)return false;if(b.dataset.spadd){const sp=get(b.dataset.spadd);const left=r2(100-spSum(sp));sp.push({bu:sp[0].bu,dept:'Core Team',pct:left>0?left:0});redraw();return true}
  if(b.dataset.sprm){const[p,j]=b.dataset.sprm.split(':');get(p).splice(+j,1);redraw();return true}return false}
const PAYX=Object.fromEntries(PAY.map(p=>[p.id,p])),CARDX=Object.fromEntries(CARD.map(c=>[c.id,c]));
const EMP={};for(const p of PAY){const e=EMP[p.sid]=EMP[p.sid]||{sid:p.sid,name:p.name};if(p.m>=(e.last||'')){e.last=p.m;e.bu=p.bu;e.role=p.role;e.wt=p.wt}}
const isCardPay=b=>/YESBANKCARD|CREDIT ?CARD/i.test(b.p||'');

let S={v:'banking',acct:'bank',bfy:'FY26-27',m:'',dir:'all',st:'all',q:'',page:0,basis:'accrual',scope:'op',etab:'month',ctab:'txn',cst:'all',pfy:'FY26-27',pm:'',pbu:'',pst:'all',pq:'',ptab:'reg',palloc:'bu'};
const serM=a=>JSON.stringify(a),serC=c=>JSON.stringify([c.bu,c.dept,c.cat,c.am,c.paid,c.note]),PF=['base','allow','gross','tds','ret','epf','erpf','pt','lwf','oded','adv','rel','net','ctc','rett','split','bank','nc','rem','bu'],serP=p=>JSON.stringify(PF.map(k=>p[k]??null));
let SNAP={m:{},c:{},p:{}};
function snapshot(){SNAP={m:{},c:{},p:{}};for(const id in ALLOC)SNAP.m[id]=serM(ALLOC[id]);for(const c of CARD)SNAP.c[c.id]=serC(c);for(const p of PAY)SNAP.p[p.id]=serP(p)}
const dbid=id=>id?BANK[id-1].dbid:null;
function sync(){const out={maps:[],cards:[],pays:[]};
  for(const id of new Set([...Object.keys(SNAP.m),...Object.keys(ALLOC)])){const cur=ALLOC[id]?serM(ALLOC[id]):null;if(cur!==(SNAP.m[id]??null))out.maps.push({bank:dbid(+id),map:ALLOC[id]||null})}
  for(const c of CARD)if(serC(c)!==SNAP.c[c.id])out.cards.push({id:c.id,bu:c.bu,dept:c.dept,cat:c.cat,am:c.am,paid:dbid(c.paid),note:c.note});
  for(const p of PAY)if(serP(p)!==SNAP.p[p.id]){const o={id:p.id};PF.forEach(k=>o[k]=p[k]??null);o.bank=dbid(p.bank);out.pays.push(o)}
  if(!out.maps.length&&!out.cards.length&&!out.pays.length)return;snapshot();
  API.save(out).then(()=>{},err=>toast('Not saved: '+(err.message||'connection problem')+' — reload and try again'))}
const toast=t=>{const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(e._t);e._t=setTimeout(()=>e.hidden=true,3000)};
function sel(id,label,opts,val,on){return `<label class="sel ${on?'on':''}" for="${id}"><span>${label}</span><select id="${id}">${opts.map(([v,l])=>`<option value="${esc(v)}"${String(v)===String(val)?' selected':''}>${esc(l)}</option>`).join('')}</select></label>`}
const monthOpts=[['','All months'],...MONTHS.map(m=>[m,ml(m)])];
const fyOf=d=>{const y=+d.slice(0,4),s=+d.slice(5,7)>=4?y:y-1;return `FY${String(s).slice(2)}-${String(s+1).slice(2)}`},fyLabel=f=>f==='all'?'All years':`FY 20${f.slice(2,4)}-${f.slice(5)}`;
const FYS=[...new Set(BANK.map(b=>fyOf(b.d)))].sort().reverse();
const fyOpts=[...FYS.map(f=>[f,fyLabel(f)]),['all','All years']];
const opt=(list,v,blank)=>(blank?`<option value="">${blank}</option>`:'')+list.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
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
const advRec=sid=>sum(PAY.filter(p=>p.sid===sid),p=>p.adv);
const payPaid=p=>p.bank?p.net:0;
// every expense line, with an accrual month and (if paid) a cash month
function lines(){const out=[];
  for(const [id,a] of Object.entries(ALLOC)){const b=BANK[id-1],cm=mo(b.d);
    if(a.cls==='op'||a.cls==='non')for(const l of a.lines)out.push({k:a.cls,bu:l.bu,dept:l.dept,cat:l.cat,am:l.am,cm,amt:+l.amt||0});
    if(a.cls==='pay'){const ps=a.pay.map(i=>PAYX[i]),t=sum(ps,p=>p.net)||1,paidAmt=b.wd-(a.advx?a.advx.amt:0);
      if(!ps.length)out.push({k:'pay',bu:'Unassigned',dept:'Payroll (not linked)',cat:'Payroll Payment',am:null,cm,amt:paidAmt,cashOnly:1});
      for(const p of ps)for(const l of p.split)out.push({k:'pay',bu:l.bu,dept:l.dept,cat:'Payroll Payment',am:null,cm,amt:paidAmt*(p.net||0)/t*(+l.pct||0)/100,cashOnly:1})}
    if(a.cls==='adv'||a.advx)out.push({k:'adv',bu:EMP[a.sid||a.advx.sid]?.bu||'Unassigned',dept:'Salary advance',cat:'Salary advance',am:null,cm,amt:a.cls==='adv'?b.wd:a.advx.amt,cashOnly:1});
  }
  // payroll accrual comes from the register itself (cost of the month = gross pay)
  for(const p of PAY)if(p.fy==='FY26-27'&&!p.nc&&p.gross)for(const l of p.split)out.push({k:'pay',bu:l.bu,dept:l.dept,cat:'Payroll Payment',am:p.m,cm:null,amt:p.gross*(+l.pct||0)/100,accOnly:1});
  // card purchases: accrual in their accrual month, cash when the bank paid the bill
  for(const c of CARD){const amt=c.dr-c.cr,pb=c.paid?BANK[c.paid-1]:null;out.push({k:'cardp',bu:c.bu||'Unassigned',dept:c.dept||'Not mapped',cat:c.cat||'Not mapped',am:c.am,cm:pb?mo(pb.d):null,amt})}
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
  if(S.st==='un')list=list.filter(b=>b.wd&&!ALLOC[b.id]);else if(S.st!=='all')list=list.filter(b=>ALLOC[b.id]&&ALLOC[b.id].cls===S.st);
  if(S.q){const q=S.q.toLowerCase();list=list.filter(b=>(b.p||'').toLowerCase().includes(q)||String(b.wd||b.dep).includes(q)||(b.ref||'').toLowerCase().includes(q))}
  list=list.slice().reverse();const per=40,pages=Math.max(1,Math.ceil(list.length/per));S.page=Math.min(S.page,pages-1);const pg=list.slice(S.page*per,S.page*per+per);
  const period=S.m?ml(S.m):bMonths.length?`${ml(bMonths[0])} – ${ml(bMonths[bMonths.length-1])}`:fyLabel(S.bfy);
  const descr=(b,a)=>{if(!a)return '';if(a.cls==='op'||a.cls==='non')return a.lines.length>1?`<b>${a.lines.length} splits</b> · ${[...new Set(a.lines.map(l=>l.dept))].join(', ')}`:`${esc(a.lines[0].bu)} · ${esc(a.lines[0].dept)} · ${esc(a.lines[0].cat)}`;
    if(a.cls==='pay')return a.pay.length?`${a.pay.length===1?esc(PAYX[a.pay[0]].name)+' · '+ml(PAYX[a.pay[0]].m):a.pay.length+' payslips'}${a.advx?` · +${W(a.advx.amt)} advance`:''}`:'<span class="neg">No payslip linked</span>';
    if(a.cls==='card')return a.stm?a.stm.map(x=>`${gName(x.grp)} · ${W2(x.amt)}`).join('<br>'):`${a.cards.length} card transactions · ${[...new Set(a.cards.map(i=>CARDX[i].grp.replace('YESBANK-','')))].join(', ')}`;
    if(a.cls==='adv')return `Advance to ${esc(EMP[a.sid]?.name||'—')}`;return esc(a.note||'')};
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
  <div class="card pad" style="margin-top:14px" id="tables">
    <div class="tbar"><div class="seg">${[['all','All'],['dep','Deposits'],['wd','Withdrawals']].map(([k,l])=>`<button type="button" data-dir="${k}" class="${S.dir===k?'on':''}">${l}</button>`).join('')}</div>
      <label class="sel txt" for="f-q" style="background:#F6F8FC;margin-left:auto"><span>Search</span><input id="f-q" value="${esc(S.q)}" placeholder="Name, amount, ref…"></label></div>
    <div class="tbar" style="margin-top:8px"><div class="seg">${[['all','Any status'],['un','Unmapped'],...CLS.map(c=>[c[0],c[1]])].map(([k,l])=>`<button type="button" data-st="${k}" class="${S.st===k?'on':''}">${l}</button>`).join('')}</div></div>
    <div class="tw"><table><thead><tr><th>Date</th><th>Particulars</th><th class="num">Withdrawal</th><th class="num">Deposit</th><th class="num">Balance</th><th>Mapped as</th><th>Details</th><th>Accrual</th></tr></thead><tbody>
    ${pg.map(b=>{const a=ALLOC[b.id];return `<tr class="click" data-id="${b.id}"><td class="small">${fd(b.d)}</td><td class="part"><b>${esc(b.p)}</b><small>${esc(b.t)} · ${esc(b.ref)}</small></td>
      <td class="num">${W2(b.wd)}</td><td class="num pos">${W2(b.dep)}</td><td class="num small muted">${W(b.bal)}</td>
      <td>${b.dep?'<span class="pill">Deposit</span>':a?`<span class="pill" style="background:${CL[a.cls].c}1F;color:${CL[a.cls].c}">${CL[a.cls].n}</span>`:`<span class="pill un">Unmapped</span>${isCardPay(b)?' <span class="pill card">looks like card bill</span>':''}`}</td>
      <td class="small">${descr(b,a)}</td><td class="small">${a?accLabel(a):''}</td></tr>`}).join('')||'<tr><td colspan="8" class="muted">No transactions match these filters.</td></tr>'}
    </tbody></table></div>
    <div class="pager">${list.length} transactions · page ${S.page+1} of ${pages} <button class="btn sm ghost" type="button" data-pg="-1" ${S.page?'':'disabled'}>‹</button><button class="btn sm ghost" type="button" data-pg="1" ${S.page<pages-1?'':'disabled'}>›</button></div>
  </div>`;
}
function accLabel(a){const ms=a.cls==='pay'?a.pay.map(i=>PAYX[i].m):a.cls==='card'?a.cards.map(i=>CARDX[i].am):a.cls==='op'||a.cls==='non'?a.lines.map(l=>l.am):[];return [...new Set(ms)].sort().map(mm).join(', ')}

// ---------- the one mapping drawer: opened from Banking, Card or Payroll ----------
function nextUnmapped(after){const u=BANK.filter(b=>b.wd&&!ALLOC[b.id]&&(!S.m||mo(b.d)===S.m));return u.find(b=>b.id>after)||u[0]}
function mapDrawer(id){
  if(ALLOC[id]&&ALLOC[id].stm)return reconDrawer(id);
  const b=BANK[id-1];if(!b.wd){toast('Deposits are not mapped to expenses');return}
  const cur=ALLOC[id];
  const a=cur?JSON.parse(JSON.stringify(cur)):{cls:isCardPay(b)?'card':'',lines:[{bu:'Chapterone Academy',dept:'',cat:'',am:mo(b.d),amt:b.wd}],pay:[],cards:[],sid:'',advx:null,note:''};
  if(!a.lines||!a.lines.length)a.lines=[{bu:'Chapterone Academy',dept:'',cat:'',am:mo(b.d),amt:b.wd}];a.pay=a.pay||[];a.cards=a.cards||[];
  const cedit={};for(const i of a.cards)cedit[i]={...CARDX[i]};const psplit={},spOpen={};const gsp=pid=>psplit[pid]=psplit[pid]||PAYX[pid].split.map(l=>({...l}));
  let pq='',grpSel=a.cards.length?CARDX[a.cards[0]].grp:null;
  const freeCard=c=>!c.paid||c.paid===id;
  function okToSave(){if(!a.cls)return false;if(a.cls==='op'||a.cls==='non')return Math.abs(b.wd-sum(a.lines,l=>+l.amt||0))<0.01&&a.lines.every(l=>l.dept&&l.cat);
    if(a.cls==='adv')return !!a.sid;if(a.cls==='card')return a.cards.length>0;if(a.cls==='pay')return a.pay.length>0&&a.pay.every(i=>spSum(psplit[i]||PAYX[i].split)===100);return true}
  function draw(){
    let body=`<div class="facts"><div><span>Paid on (cash month)</span><b>${fd(b.d)} ${b.d.slice(0,4)}</b></div><div><span>Amount</span><b>${W2(b.wd)}</b></div><div><span>Type · Ref</span><b>${esc(b.t)} · ${esc(b.ref)}</b></div><div><span>Balance after</span><b>${W(b.bal)}</b></div></div>
    <div class="small" style="background:#F6F8FC;border-radius:12px;padding:10px 12px">${esc(b.p)}</div>
    <div class="lbl">1 · What is this payment?</div><div class="pick">${CLS.map(([k,n,c,d])=>`<button type="button" data-cls="${k}" class="${a.cls===k?'on':''}"><b><span class="dot" style="background:${c}"></span>${n}</b><small>${d}</small></button>`).join('')}</div>`;
    if(a.cls==='op'||a.cls==='non'){const tot=sum(a.lines,l=>+l.amt||0),diff=r2(b.wd-tot);
      body+=`<div class="lbl">2 · Where does it belong? Split it if it covers more than one vertical, department or month</div>
      <div class="tw" style="margin-top:0"><table class="lines"><thead><tr><th style="width:22%">Vertical</th><th style="width:17%">Department</th><th>Category</th><th style="width:15%">Accrual month</th><th style="width:15%" class="num">Amount</th><th></th></tr></thead><tbody>
      ${a.lines.map((l,i)=>`<tr><td><select data-i="${i}" data-k="bu">${opt(BUS,l.bu)}</select></td><td><select data-i="${i}" data-k="dept">${opt(DEPTS,l.dept,'Choose…')}</select></td>
        <td><input list="cats" data-i="${i}" data-k="cat" value="${esc(l.cat)}" placeholder="Category"></td><td><select data-i="${i}" data-k="am">${amOpts(l.am)}</select></td>
        <td><input class="amt" inputmode="decimal" data-i="${i}" data-k="amt" value="${l.amt}"></td><td>${a.lines.length>1?`<button type="button" class="rem" data-rm="${i}" aria-label="Remove line">×</button>`:''}</td></tr>`).join('')}
      </tbody></table></div><datalist id="cats">${CATS.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
      <div style="display:flex;gap:10px;align-items:center;margin-top:8px"><button class="btn sm ghost" type="button" data-add="1">＋ Add split</button><span id="alloc" class="${diff===0?'ok-b':'bad-b'}">${diff===0?'✓ Fully allocated':(diff>0?W2(diff)+' left to allocate':W2(-diff)+' over')}</span></div>
      <div class="flow">Cash: <b>${ml(mo(b.d))}</b> → Accrual: <b>${[...new Set(a.lines.map(l=>ml(l.am)))].join(', ')}</b>${a.lines.some(l=>l.am!==mo(b.d))?' · paid in a different month from the one it belongs to':''}</div>`}
    if(a.cls==='pay'){const linked=a.pay.map(i=>PAYX[i]),tot=sum(linked,p=>p.net),diff=r2(b.wd-tot);
      const q=pq.toLowerCase();const cand=PAY.filter(p=>p.fy==='FY26-27'&&!a.pay.includes(p.id)&&(!p.bank||p.bank===id)&&p.net&&(q?(p.name+' '+p.sid).toLowerCase().includes(q):Math.abs(p.net-b.wd)<1)).slice(0,8);
      body+=`<div class="lbl">2 · Which payslips does this pay?</div>
      ${linked.map(p=>{const sp=psplit[p.id]||p.split;return `<div class="match on" style="display:block;cursor:default"><div style="display:flex;gap:12px;align-items:center"><span class="pill pay">${p.sid}</span><span style="flex:1"><b style="font-weight:500">${esc(p.name)}</b> · ${ml(p.m)} payroll<br><span class="small muted">${spTxt(sp)}</span></span><b>${W2(p.net)}</b><button type="button" class="btn sm ghost" data-spopen="${p.id}">${spOpen[p.id]?'Done':'Split by department'}</button><button type="button" class="rem" data-unpay="${p.id}" aria-label="Remove payslip">×</button></div>${spOpen[p.id]?spEditor(p.id,sp,p.gross):''}</div>`}).join('')}
      <input class="srch" id="pq" placeholder="Search employee name or staff ID" value="${esc(pq)}">
      <div class="small muted" style="margin-top:6px">${q?'Matching payslips not yet paid:':'Suggested: unpaid payslips with exactly this net pay'}</div>
      ${cand.map(p=>`<button type="button" class="match" data-pay="${p.id}"><span class="pill">${p.sid}</span><span style="flex:1">${esc(p.name)} · ${ml(p.m)} payroll</span><b>${W2(p.net)}</b></button>`).join('')||'<div class="small muted" style="margin-top:6px">None found — search by name.</div>'}
      <div class="sumbar"><span>Payment <b>${W2(b.wd)}</b></span><span>Payslips <b>${W2(tot)}</b></span><span class="${Math.abs(diff)<1?'ok-b':'bad-b'}">${Math.abs(diff)<1?'✓ Matches':diff>0?W2(diff)+' paid extra':W2(-diff)+' short'}</span></div>
      ${diff>=1&&linked.length?`<label class="small" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="advx" ${a.advx?'checked':''}> Treat the extra ${W2(diff)} as a salary advance to ${esc(linked[0].name)} (recovered from later payslips)</label>`:''}
      <div class="hint">Payroll cost is booked in the payroll month from the register (accrual). This payment counts as cash in ${ml(mo(b.d))}.</div>`}
    if(a.cls==='card'){const G={};CARD.forEach(c=>{(G[c.grp]=G[c.grp]||[]).push(c)});
      body+=`<div class="lbl">2 · Which card statement does this pay?</div><div class="pick">${Object.entries(G).map(([g,cs])=>{const open=cs.filter(freeCard);return `<button type="button" data-grp="${g}" class="${grpSel===g?'on':''}"><b>${g.replace('YESBANK-','')}</b><small>${cs.length} transactions · ${W(sum(cs,c=>c.dr-c.cr))}${open.length<cs.length?` · ${cs.length-open.length} already paid`:''}</small></button>`}).join('')}</div>`;
      if(grpSel){const cs=G[grpSel],sel=sum(a.cards.map(i=>CARDX[i]),c=>c.dr-c.cr),diff=r2(b.wd-sel);
        body+=`<div class="lbl">3 · Tick what this payment covers and map each transaction</div>
        <div class="tw" style="margin-top:0"><table class="cardrows"><thead><tr><th></th><th>Date</th><th>Merchant</th><th class="num">Amount</th><th style="width:16%">Vertical</th><th style="width:14%">Department</th><th style="width:17%">Category</th><th style="width:12%">Accrual</th></tr></thead><tbody>
        ${cs.map(c=>{const on=a.cards.includes(c.id),e=cedit[c.id]||c,dis=!freeCard(c);return `<tr class="${on?'':'off'}"><td><input type="checkbox" data-ck="${c.id}" ${on?'checked':''} ${dis?'disabled title="Paid by another bank payment"':''}></td><td class="small">${fd(c.d)}</td><td class="part"><b>${esc(c.p)}</b><small>${c.id}${dis?' · paid '+fd(BANK[c.paid-1].d):''}</small></td><td class="num">${c.cr?'−'+W2(c.cr):W2(c.dr)}</td>
          <td><select data-c="${c.id}" data-k="bu" ${on?'':'disabled'}>${opt(BUS,e.bu,'Choose…')}</select></td><td><select data-c="${c.id}" data-k="dept" ${on?'':'disabled'}>${opt(DEPTS,e.dept,'Choose…')}</select></td>
          <td><input list="cats" data-c="${c.id}" data-k="cat" value="${esc(e.cat)}" ${on?'':'disabled'} placeholder="Category"></td><td><select data-c="${c.id}" data-k="am" ${on?'':'disabled'}>${amOpts(e.am)}</select></td></tr>`}).join('')}
        </tbody></table></div><datalist id="cats">${CATS.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
        <div class="sumbar"><span>Payment <b>${W2(b.wd)}</b></span><span>Ticked <b>${a.cards.length}</b> · <b>${W2(sel)}</b></span><span class="${Math.abs(diff)<1?'ok-b':Math.abs(diff)<10?'':'bad-b'}">${Math.abs(diff)<1?'✓ Matches':Math.abs(diff)<10?'≈ '+W2(Math.abs(diff))+' difference (rounding)':diff>0?W2(diff)+' more than ticked (pays other statements too?)':W2(-diff)+' less than ticked (part payment)'}</span><button class="btn sm ghost" type="button" data-all="${grpSel}">Tick all open</button></div>
        <div class="hint">Each card purchase is expense in its accrual month. Its cash month is when this bank payment was made (${ml(mo(b.d))}). The same mapping shows in the card view (Banking → account: credit card).</div>`}}
    if(a.cls==='adv'){const emps=Object.values(EMP).sort((x,y)=>x.name.localeCompare(y.name));
      body+=`<div class="lbl">2 · Advance to which employee?</div><div class="field"><select id="advsid"><option value="">Choose employee…</option>${emps.map(e=>`<option value="${e.sid}"${e.sid===a.sid?' selected':''}>${esc(e.name)} · ${e.sid} · ${esc(e.bu||'')}</option>`).join('')}</select></div>
      ${a.sid?`<div class="sumbar"><span>Advances given <b>${W(advGiven(a.sid)+(cur&&cur.cls==='adv'&&cur.sid===a.sid?0:b.wd))}</b></span><span>Recovered in payroll <b>${W(advRec(a.sid))}</b></span><span>Outstanding after this <b>${W(advGiven(a.sid)+(cur&&cur.cls==='adv'&&cur.sid===a.sid?0:b.wd)-advRec(a.sid))}</b></span></div>`:''}
      <div class="hint">An advance is not an expense when paid. It is recovered by entering "Advance recovery" on the employee's later payslips in Payroll; the salary cost still books in each payroll month.</div>`}
    if(a.cls==='int')body+=`<div class="hint" style="margin-top:14px">Left out of expenses and cash flow analysis by department.</div>`;
    if(a.cls)body+=`<div class="lbl">Remarks</div><textarea id="note" placeholder="Anything to remember about this payment">${esc(a.note)}</textarea>`;
    $('dbody').innerHTML=body;
    $('dfoot').innerHTML=`${cur?'<button class="btn ghost" type="button" data-clear style="border-color:var(--bad);color:var(--bad)">Unmap</button>':''}<span style="flex:1"></span><button class="btn ghost" type="button" data-skip>Skip →</button><button class="btn" type="button" data-save ${okToSave()?'':'disabled'}>Save</button><button class="btn light" type="button" data-savenext ${okToSave()?'':'disabled'}>Save & next unmapped</button>`;
    const pqi=$('pq');if(pqi&&pq){pqi.focus();pqi.setSelectionRange(pq.length,pq.length)}
  }
  function save(){a.note=($('note')||{}).value||'';
    // undo previous links
    if(cur){for(const p of PAY)if(p.bank===id)p.bank=null;for(const c of CARD)if(c.paid===id)c.paid=null}
    const keep={cls:a.cls,note:a.note};
    if(a.cls==='op'||a.cls==='non')keep.lines=a.lines.map(l=>({...l,amt:+l.amt}));
    if(a.cls==='pay'){for(const i of a.pay)if(psplit[i])PAYX[i].split=psplit[i].map(l=>({...l,pct:+l.pct}));keep.pay=a.pay.slice();a.pay.forEach(i=>PAYX[i].bank=id);const d=r2(b.wd-sum(a.pay.map(i=>PAYX[i]),p=>p.net));keep.advx=a.advx&&d>=1?{sid:PAYX[a.pay[0]].sid,amt:d}:null}
    if(a.cls==='card'){keep.cards=a.cards.slice();for(const i of a.cards){Object.assign(CARDX[i],{bu:cedit[i].bu,dept:cedit[i].dept,cat:cedit[i].cat,am:cedit[i].am,paid:id})}}
    if(a.cls==='adv')keep.sid=a.sid;
    ALLOC[id]=keep}
  openDrawer(`Map withdrawal · ${W2(b.wd)}`,`${fd(b.d)} · ${esc((b.p||'').slice(0,70))}`,draw);
  const D=$('drawer');
  D.onclick=e=>{if(spEvent(e,gsp,draw))return;const t=e.target.closest('button');if(!t)return;const d=t.dataset;
    if(d.spopen){gsp(d.spopen);spOpen[d.spopen]=!spOpen[d.spopen];draw();return}
    if(d.cls){a.cls=d.cls;if(a.cls==='card'&&!grpSel){const g=CARD.find(c=>!c.paid&&c.d<=b.d);grpSel=null}draw()}
    else if(d.add){a.lines.push({bu:a.lines[0].bu,dept:a.lines[0].dept,cat:a.lines[0].cat,am:a.lines[0].am,amt:r2(b.wd-sum(a.lines,l=>+l.amt||0))});draw()}
    else if(d.rm){a.lines.splice(+d.rm,1);draw()}
    else if(d.pay){a.pay.push(d.pay);pq='';draw()}else if(d.unpay){a.pay=a.pay.filter(x=>x!==d.unpay);draw()}
    else if(d.grp){grpSel=d.grp;draw()}
    else if(d.all){CARD.filter(c=>c.grp===d.all&&(!c.paid||c.paid===id)).forEach(c=>{if(!a.cards.includes(c.id)){a.cards.push(c.id);cedit[c.id]=cedit[c.id]||{...c}}});draw()}
    else if('save' in d||'savenext' in d){save();render();toast('Saved · '+CL[a.cls].n);if('savenext' in d){const n=nextUnmapped(id);n?mapDrawer(n.id):closeDrawer()}else closeDrawer()}
    else if('skip' in d){const n=nextUnmapped(id);n&&n.id!==id?mapDrawer(n.id):closeDrawer()}
    else if('clear' in d){for(const p of PAY)if(p.bank===id)p.bank=null;for(const c of CARD)if(c.paid===id)c.paid=null;delete ALLOC[id];closeDrawer();render();toast('Mapping removed')}};
  D.onchange=e=>{if(spEvent(e,gsp,draw))return;const t=e.target,d=t.dataset;
    if(d.k&&d.i!=null){a.lines[+d.i][d.k]=d.k==='amt'?t.value.replace(/[₹,\s]/g,''):t.value;draw()}
    else if(d.ck){const c=CARDX[d.ck];if(t.checked){a.cards.push(c.id);cedit[c.id]=cedit[c.id]||{...c}}else a.cards=a.cards.filter(x=>x!==c.id);draw()}
    else if(d.c){cedit[d.c][d.k]=t.value;$('dfoot').querySelectorAll('[data-save],[data-savenext]').forEach(x=>x.disabled=!okToSave())}
    else if(t.id==='advsid'){a.sid=t.value;draw()}else if(t.id==='advx'){a.advx=t.checked?{}:null}
    else if(t.id==='note')a.note=t.value};
  D.oninput=e=>{const t=e.target,d=t.dataset;if(d.sp){spEvent(e,gsp,()=>{});return}
    if(t.id==='pq'){pq=t.value;clearTimeout(D._q);D._q=setTimeout(draw,200)}
    else if(d.k==='amt'&&d.i!=null){a.lines[+d.i].amt=t.value.replace(/[₹,\s]/g,'');const diff=r2(b.wd-sum(a.lines,l=>+l.amt||0)),s=$('alloc');s.className=diff===0?'ok-b':'bad-b';s.textContent=diff===0?'✓ Fully allocated':(diff>0?W2(diff)+' left to allocate':W2(-diff)+' over');$('dfoot').querySelectorAll('[data-save],[data-savenext]').forEach(x=>x.disabled=!okToSave())}
    else if(d.k==='cat'&&d.i!=null){a.lines[+d.i].cat=t.value;$('dfoot').querySelectorAll('[data-save],[data-savenext]').forEach(x=>x.disabled=!okToSave())}
    else if(d.c&&d.k==='cat'){cedit[d.c].cat=t.value}
    else if(t.id==='note')a.note=t.value};
}
function openDrawer(t,s,draw){$('dt').textContent=t;$('ds').innerHTML=s;draw();$('scrim').hidden=false;$('drawer').hidden=false;$('dbody').scrollTop=0}
function closeDrawer(){$('scrim').hidden=true;$('drawer').hidden=true;const D=$('drawer');D.onclick=D.oninput=D.onchange=null}

const payStatus=p=>p.nc?'nc':p.bank?'paid':p.fy==='FY25-26'?'hist':p.net?'open':'blank';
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

// ================= EXPENSES =================
function expenses(){
  const acc=S.basis==='accrual',all=lines();
  const inB=l=>acc?(!l.cashOnly&&l.am):(!l.accOnly&&l.cm),mk=l=>acc?l.am:l.cm;
  const isOp=l=>['op','pay','cardp'].includes(l.k),inScope=l=>S.scope==='all'?l.k!=='adv':S.scope==='op'?isOp(l):l.k==='non';
  const per=all.filter(l=>inB(l)&&mk(l)>=MONTHS[0]&&(!S.m||mk(l)===S.m)),cur=per.filter(inScope),tot=sum(cur,l=>l.amt);
  const kind=k=>sum(per.filter(l=>l.k===k),l=>l.amt),ser=f=>MONTHS.map(m=>sum(all.filter(l=>inB(l)&&mk(l)===m&&f(l)),l=>l.amt));
  const sA=MONTHS.map(m=>sum(all.filter(l=>!l.cashOnly&&l.am===m&&inScope(l)),l=>l.amt)),sC=MONTHS.map(m=>sum(all.filter(l=>!l.accOnly&&l.cm===m&&inScope(l)),l=>l.amt));
  const mi=S.m?MONTHS.indexOf(S.m):-1,sT=ser(inScope),sP=ser(l=>l.k==='pay'),sK=ser(l=>l.k==='cardp'),sN=ser(l=>l.k==='non');
  const aT=S.m?sA[mi]:sum(sA,x=>x),cT=S.m?sC[mi]:sum(sC,x=>x),nM=S.m?1:(sT.filter(x=>x).length||1);
  const unC=CARD.filter(c=>!c.dept&&(!S.m||c.am===S.m)),unB=BANK.filter(b=>b.wd&&!ALLOC[b.id]&&(!S.m||mo(b.d)===S.m));
  const depts=grpN(cur,l=>l.dept,l=>l.amt),bus=grpN(cur,l=>l.bu,l=>l.amt),cats=grpN(cur,l=>l.cat,l=>l.amt);
  const op=kind('op')+kind('pay')+kind('cardp'),period=S.m?ml(S.m):PERIOD,bl=acc?'Accrual':'Cash';
  const scopeL={op:'Operating expense',non:'Non-operating expense',all:'All expenses'}[S.scope];
  const mx=sT.map((v,i)=>[MONTHS[i],v]).filter(x=>x[1]&&x[0]<LASTM),hi=mx.slice().sort((a,b)=>b[1]-a[1])[0],lo=mx.slice().sort((a,b)=>a[1]-b[1])[0];
  let th,tr;
  if(S.etab==='month'){th=['Month','Accrual','Cash','Accrual − cash','Payroll (accrual)','Card purchases'];tr=MONTHS.map((m,i)=>[ml(m),W(sA[i]),W(sC[i]),`<span class="${sA[i]-sC[i]>0?'neg':''}">${W(sA[i]-sC[i])}</span>`,W(sum(all.filter(l=>l.k==='pay'&&l.am===m),l=>l.amt)),W(sum(all.filter(l=>l.k==='cardp'&&l.am===m),l=>l.amt))])}
  else{const key=S.etab;th=[{dept:'Department',cat:'Category',bu:'Vertical'}[key],'Amount','Share',...(key==='bu'?[]:BUS.map(x=>x.split(' ')[0]))];
    tr=grpN(cur,l=>l[key],l=>l.amt).map(([k,v])=>{const r=[esc(k),W(v),pct(v/(tot||1))];if(key!=='bu')BUS.forEach(bu=>r.push(W(sum(cur.filter(l=>l[key]===k&&l.bu===bu),l=>l.amt))||'—'));return r})}
  return `<div class="bp">
  ${BP.head('Expenses',`${scopeL} · ${bl.toLowerCase()}`,[{live:1,t:UPD},'Chapterone Academy',period],
    `<div class="filters">${sel('f-m','Month',monthOpts,S.m,!!S.m)}</div><div class="acts"><span class="small muted">${unB.length} bank · ${unC.length} card to map</span>${startBtn()}</div>`)}
  <div class="bp-tt"><div class="seg" role="group" aria-label="Basis">${[['accrual','Accrual'],['cash','Cash']].map(([k,l])=>`<button type="button" data-basis="${k}" class="${S.basis===k?'on':''}">${l}</button>`).join('')}</div><div class="seg">${[['op','Operating expense'],['non','Non-operating expense'],['all','All']].map(([k,l])=>`<button type="button" data-scope="${k}" class="${S.scope===k?'on':''}">${l}</button>`).join('')}</div><span class="small muted">${acc?'Accrual: the month the cost belongs to':'Cash: the month money left the bank'}</span></div>
  <div class="bp-card bp-kpis">
    ${BP.kpi(scopeL,W(tot),'',`${bl.toLowerCase()} · avg ${BP.s2(tot/nM)} / month`,BP.spark(sT,'#13296F',mi))}
    ${BP.kpi('Payroll',W(kind('pay')),'',`${pct(kind('pay')/(op||1))} of operating`,BP.spark(sP,'#2B4BB8',mi))}
    ${BP.kpi(acc?'Card purchases':'Card purchases paid',W(kind('cardp')),'',`${pct(kind('cardp')/(op||1))} of operating`,BP.spark(sK,'#B8326E',mi))}
    ${BP.kpi('Non-operating expense',W(kind('non')),'',acc?'loans, drawings, capital':`advances paid ${W(kind('adv'))}`,BP.spark(sN,'#B7791F',mi))}
  </div>
  ${BP.card('Accrual vs cash','Monthly expense on both bases · '+scopeL,BP.chart(MONTHS.map(mm),[{n:'Accrual',c:'#13296F',v:sA},{n:'Cash paid',c:'#1F8A5B',v:sC}],mi,MONTHS.map((m,i)=>sA[i]-sC[i])))}
  <div class="bp-grid3">
    ${BP.card('Key metrics',period,`<table class="bp-mt"><tbody>
      ${BP.mrow('#13296F','Average per month',W(tot/nM),scopeL)}
      ${BP.mrow('#2B4BB8','Payroll share',pct(kind('pay')/(op||1)),'of operating expense')}
      ${BP.mrow(aT-cT>0?'#C2413A':'#1F8A5B','Accrual − cash',`${aT-cT>=0?'+':'−'}${W(Math.abs(aT-cT))}`,aT-cT>=0?'booked, not yet paid':'paid for earlier months')}
      ${BP.mrow('#B7791F','Highest month',hi?ml(hi[0]):'—',hi?W(hi[1]):'')}
      ${BP.mrow('#00A3D9','Lowest month',lo?ml(lo[0]):'—',lo?W(lo[1]):'')}
      ${BP.mrow('#8E4FB8','Top category',cats[0]?esc(cats[0][0]):'—',cats[0]?W(cats[0][1]):'')}
    </tbody></table>`)}
    ${BP.card('Departments','Share of '+scopeL.toLowerCase(),BP.rank(depts,7,tot))}
    ${BP.card('Verticals','Share of '+scopeL.toLowerCase(),BP.rank(bus,7,tot)+(unB.length?`<div class="bp-note">${unB.length} withdrawals and ${unC.length} card transactions not mapped yet</div>`:''))}
  </div>
  <div class="bp-grid2">
    ${BP.card('Expense summary',`${period} · ${bl.toLowerCase()}`,BP.stmt([
      ['grp','Operating expense',W(op)],['ln','Payroll',W(kind('pay'))],['ln','Card purchases',W(kind('cardp'))],['ln','Other operating (bank)',W(kind('op'))],
      ['grp','Non-operating expense',W(kind('non'))],['sub','Total expense',W(op+kind('non'))],
      ['ln','Accrual — cost belonging to the period',W(aT)],['ln','Cash — paid out in the period',W(cT)],
      ['tot2','Accrual − cash gap',`${aT-cT>=0?'+':'−'}${W(Math.abs(aT-cT))}`]]))}
    <div class="bp-card" id="tables"><div class="bp-ch"><div><h2>Breakdown</h2><div class="bp-sub">${scopeL} · ${bl.toLowerCase()}</div></div><div class="bp-tt">${tabs('etab',[['month','Month'],['dept','Department'],['cat','Category'],['bu','Vertical']])}</div></div>
      <div class="tw"><table class="bp-tx"><thead><tr>${th.map((h,i)=>`<th class="${i?'num':''}">${h}</th>`).join('')}</tr></thead><tbody>${tr.map(r=>`<tr>${r.map((c,i)=>`<td class="${i?'num':''}">${c}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${th.length}" class="muted">Nothing mapped in this period yet.</td></tr>`}</tbody></table></div></div>
  </div></div>`;
}

// ================= CREDIT CARD =================
function card(){
  const inM=c=>!S.m||c.d.slice(0,7)===S.m,base=CARD.filter(inM);let rows=base;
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
  return `<div class="bp">
  ${BP.head('Banking','YES Bank RazorpayX credit card',[{live:1,t:CARD.length?`Statements ${ml(CARD[0].d.slice(0,7))} – ${ml(CARD[CARD.length-1].d.slice(0,7))}`:'No card statement imported yet'},'Chapterone LLP',period],
    `<div class="filters">${sel('f-acct','Account',[['bank','Federal Bank ··6093 · current'],['card','YES Bank RazorpayX · credit card']],S.acct,1)}${sel('f-m','Month',monthOpts,S.m,!!S.m)}</div><div class="acts"><button class="btn ghost" type="button" data-act="importcard">＋ Import card statement</button>${startBtn()}</div>`)}
  <div class="bp-card bp-kpis">
    ${BP.kpi('Net card spend',W(netc),'',`avg ${BP.s2(netc/nM)} / month`,BP.spark(sN,'#13296F',mi))}
    ${BP.kpi('Purchases','−'+W(pur),'neg',`${nC} charges`,BP.spark(sP,'#C2413A',mi))}
    ${BP.kpi('Refunds & waivers','+'+W(ref),'pos',`${base.filter(c=>c.cr).length} credits · ${pct(ref/(pur||1))} of purchases`,BP.spark(sR,'#1F8A5B',mi))}
    ${BP.kpi('Paid from bank',W(paidV),'',`${W(netc-paidV)} not linked to a payment`,BP.spark(sB,'#2B4BB8',mi))}
  </div>
  ${BP.card('Card spend','Monthly purchases and the bank payments that settled them',BP.chart(MONTHS.map(mm),[{n:'Net card spend',c:'#B8326E',v:sN},{n:'Paid from bank',c:'#2B4BB8',v:sB,dash:1}],mi))}
  <div class="bp-grid3">
    ${BP.card('Key metrics',period,`<table class="bp-mt"><tbody>
      ${BP.mrow('#13296F','Mapped to a department',`${mapped} / ${base.length}`,pct(mapped/(base.length||1)))}
      ${BP.mrow('#C2413A','Not linked to a bank payment',W(netc-paidV))}
      ${BP.mrow('#B7791F','Largest charge',big?W(big.dr):'—',big?esc((big.p||'').slice(0,24))+' · '+fd(big.d):'')}
      ${BP.mrow('#2B4BB8','Average charge',W(pur/(nC||1)))}
      ${BP.mrow('#1F8A5B','Refund rate',pct(ref/(pur||1)),W(ref))}
      ${BP.mrow('#8E4FB8','Statements fully paid',`${gs.filter(g=>Math.abs(g.paidAmt-g.net)<=TOL).length} / ${gs.length}`)}
    </tbody></table>`)}
    ${BP.card('Top merchants','Share of purchases',BP.rank(mers,7,pur))}
    ${BP.card('Departments','Share of net card spend',BP.rank(depts,7,netc,'Map card transactions from Banking → Card bill.'))}
  </div>
  <div class="hint">Card bills are paid in bulk from Federal Bank. Use <b>⇄ Reconcile statements with bank</b> below to link each statement total to the bank payment(s) that settled it. To also map each card transaction to a department, click it in the list.</div>
  ${BP.card('Statements','Each monthly statement and the bank payments linked to it',`<div class="tbar" style="margin-bottom:12px"><button class="btn" type="button" data-act="recon">⇄ Reconcile statements with bank</button><span class="small muted">Match statement totals to Federal Bank card payments: auto-match, split one payment across statements, or pay one statement in parts.</span></div><div class="tw"><table class="bp-tx"><thead><tr><th>Statement</th><th class="num">Txns</th><th class="num">Card total</th><th class="num">Paid from bank</th><th class="num">Balance</th><th>Bank payment</th><th>Status</th></tr></thead><tbody>
    ${gs.map(g=>{const st=Math.abs(g.paidAmt-g.net)<=TOL?['ok','Paid']:g.paidAmt?['wait','Part paid']:['un','Open'];return `<tr><td><b style="font-weight:600">${g.grp.replace('YESBANK-','')}</b></td><td class="num">${g.cs.length}</td><td class="num">${W2(g.net)}</td><td class="num">${W2(g.paidAmt)}</td><td class="num">${W2(g.net-g.paidAmt)}</td><td class="small muted">${g.pays.map(i=>fd(BANK[i-1].d)).join(', ')||'—'}</td><td><span class="pill ${st[0]}">${st[1]}</span></td></tr>`}).join('')}
    </tbody></table></div>`)}
  <div class="bp-card" id="tables"><div class="bp-ch"><div><h2>Card transactions</h2><div class="bp-sub">${rows.length} in view · newest first · click to see or change the mapping</div></div>
    <div class="bp-tt"><div class="seg">${[['all','All'],['un','Not mapped'],['unpaid','Not linked'],['done','Done']].map(([k,l])=>`<button type="button" data-cst="${k}" class="${S.cst===k?'on':''}">${l}</button>`).join('')}</div></div></div>
    <div class="tw"><table class="bp-tx"><thead><tr><th>Date</th><th>Merchant</th><th class="num">Debit</th><th class="num">Credit</th><th>Vertical</th><th>Department</th><th>Category</th><th>Accrual</th><th>Paid from bank</th></tr></thead><tbody>
    ${(()=>{const L=rows.slice().reverse(),pages=Math.max(1,Math.ceil(L.length/40));S.cpage=Math.min(S.cpage||0,pages-1);rows._pg=`<div class="pager">Page ${S.cpage+1} of ${pages} <button class="btn sm ghost" type="button" data-cpg="-1" ${S.cpage?'':'disabled'}>‹</button><button class="btn sm ghost" type="button" data-cpg="1" ${S.cpage<pages-1?'':'disabled'}>›</button></div>`;return L.slice(S.cpage*40,S.cpage*40+40)})().map(c=>`<tr class="click" data-card="${c.id}"><td class="small nowrap">${fd(c.d)}</td><td class="part"><b>${esc(c.p)}</b><small>${c.id} · ${c.grp.replace('YESBANK-','')}</small></td><td class="num neg">${c.dr?W2(c.dr):''}</td><td class="num pos">${c.cr?W2(c.cr):''}</td><td class="small">${esc(c.bu)||'—'}</td><td>${esc(c.dept)||'<span class="pill un">Not mapped</span>'}</td><td class="small">${esc(c.cat)}</td><td class="small">${c.dept?mm(c.am):''}</td><td class="small">${c.paid?`${fd(BANK[c.paid-1].d)} · ${W(BANK[c.paid-1].wd)}`:'<span class="pill wait">Not linked</span>'}</td></tr>`).join('')||'<tr><td colspan="9" class="muted">No card transactions match.</td></tr>'}</tbody></table></div>${rows._pg||''}</div>
  </div>`;
}

// ================= PAYROLL =================
function payroll(){
  const fyAll=PAY.filter(p=>p.fy===S.pfy),months=[...new Set(fyAll.map(p=>p.m))].sort(),hist=S.pfy==='FY25-26';
  const all=fyAll.filter(p=>(!S.pm||p.m===S.pm)&&(!S.pbu||p.bu===S.pbu));
  let rows=all;if(S.pq){const q=S.pq.toLowerCase();rows=rows.filter(p=>(p.name+' '+p.sid+' '+(p.role||'')).toLowerCase().includes(q))}if(S.pst!=='all')rows=rows.filter(p=>payStatus(p)===S.pst);
  const s=f=>sum(all,f),gross=s(p=>p.gross),net=s(p=>p.net),paid=s(p=>p.bank?p.net:0),open=all.filter(p=>payStatus(p)==='open');
  const ded=s(p=>(p.tds||0)+(p.ret||0)+(p.epf||0)+(p.pt||0)+(p.lwf||0)+(p.oded||0)+(p.adv||0)),rel=s(p=>p.rel),diff=net-(gross-ded+rel);
  const sids=[...new Set(PAY.map(p=>p.sid))],advOut=sum(sids,x=>Math.max(0,advGiven(x)-advRec(x))),held=sum(fyAll,p=>p.ret)-sum(fyAll,p=>p.rel);
  const mser=months.map(m=>{const r=fyAll.filter(p=>p.m===m&&(!S.pbu||p.bu===S.pbu));return {m,g:sum(r,p=>p.gross),n:sum(r,p=>p.net),pd:sum(r.filter(p=>p.bank),p=>p.net),h:new Set(r.map(p=>p.sid)).size,ret:sum(r,p=>p.ret)-sum(r,p=>p.rel)}});
  const ci=S.pm?months.indexOf(S.pm):months.length-1,cm=mser[ci],pv=ci>0?mser[ci-1]:null,mi=S.pm?ci:-1;
  let cum=0;const retCum=mser.map(x=>cum+=x.ret);
  const split=f=>{const o={};all.forEach(p=>p.split.forEach(l=>{o[l[f]]=(o[l[f]]||0)+(p.gross||0)*(+l.pct||0)/100}));return Object.entries(o).sort((a,b)=>b[1]-a[1])};
  const stl={paid:['ok','Paid · linked'],open:['wait','Not linked'],nc:['','Not considered'],hist:['','Historical'],blank:['','No pay']};
  const period=(S.pm?ml(S.pm):S.pfy.replace('FY','FY 20'))+(S.pbu?' · '+S.pbu.split(' ')[0]:'');
  const emps=sids.map(x=>{const ps=PAY.filter(p=>p.sid===x),e=EMP[x];return {...e,n:ps.filter(p=>p.fy===S.pfy).length,gross:sum(ps.filter(p=>p.fy===S.pfy),p=>p.gross),ret:sum(ps,p=>p.ret)-sum(ps,p=>p.rel),ag:advGiven(x),ar:advRec(x)}}).filter(e=>!S.pq||(e.name+e.sid).toLowerCase().includes(S.pq.toLowerCase())).sort((a,b)=>a.sid.localeCompare(b.sid));
  const cons=all.filter(p=>p.net&&!p.nc),mt=cons.filter(p=>p.bank).length,himo=mser.slice().sort((a,b)=>b.g-a.g)[0];
  return `<div class="bp">
  ${BP.head('Payroll register',hist?'FY 2025-26 · historical register':'FY 2026-27 · linked to bank',[{live:1,t:`Register as uploaded · ${fyAll.length} payslips`},`${new Set(all.map(p=>p.sid)).size} people`,period],
    `<div class="filters">${sel('p-fy','Year',[['FY26-27','FY 2026-27'],['FY25-26','FY 2025-26 · historical']],S.pfy,1)}${sel('p-m','Month',[['','All months'],...months.map(m=>[m,ml(m)])],S.pm,!!S.pm)}${sel('p-bu','Vertical',[['','All'],...BUS.map(b=>[b,b])],S.pbu,!!S.pbu)}</div>${hist?'':`<div class="acts">${startBtn()}</div>`}`)}
  ${hist?'<div class="note">FY 2025-26 is kept as the historical register. Linking to the bank starts from April 2026, the first month with bank statements on file.</div>':''}
  <div class="bp-card bp-kpis">
    ${BP.kpi('Gross pay',W(gross),'',`accrual · avg ${W(gross/(all.length||1))} per payslip`,BP.spark(mser.map(x=>x.g),'#13296F',mi))}
    ${BP.kpi('Net payable',W(net),'',`${pct(net/(gross||1))} of gross after deductions`,BP.spark(mser.map(x=>x.n),'#2B4BB8',mi))}
    ${BP.kpi('Paid through bank',hist?'—':W(paid),hist?'':(paid>=net-1?'pos':''),hist?'historical year':`${mt} of ${cons.length} payslips linked`,BP.spark(mser.map(x=>x.pd),'#1F8A5B',mi))}
    ${BP.kpi('Retention held',W(held),'',`advances outstanding ${W(advOut)}`,BP.spark(retCum,'#B7791F',mi))}
  </div>
  ${BP.card('Payroll by month',`Gross, net payable and paid through bank · ${S.pfy.replace('FY','FY ')}`,BP.chart(months.map(mm),[{n:'Gross pay',c:'#13296F',v:mser.map(x=>x.g)},{n:'Net payable',c:'#2B4BB8',v:mser.map(x=>x.n),dash:1},...(hist?[]:[{n:'Paid through bank',c:'#1F8A5B',v:mser.map(x=>x.pd)}])],mi))}
  <div class="bp-grid3">
    ${BP.card('Key metrics',period,`<table class="bp-mt"><tbody>
      ${BP.mrow('#13296F','Headcount',cm?`${cm.h}`:'—',cm?`${ml(cm.m)}${pv?` · ${cm.h-pv.h>=0?'+':''}${cm.h-pv.h} vs ${mm(pv.m)}`:''}`:'')}
      ${BP.mrow('#2B4BB8','Cost per head',cm&&cm.h?W(cm.g/cm.h):'—',cm?'gross ÷ people, '+ml(cm.m):'')}
      ${BP.mrow('#B7791F','Highest payroll month',himo?ml(himo.m):'—',himo?W(himo.g):'')}
      ${BP.mrow('#1F8A5B','Payslips linked to bank',hist?'—':`${mt} / ${cons.length}`,hist?'':pct(mt/(cons.length||1)))}
      ${BP.mrow('#C2413A','Advances outstanding',W(advOut),'given − recovered')}
      ${BP.mrow('#8E4FB8','Not considered',`${all.filter(p=>p.nc).length} payslips`)}
    </tbody></table>`)}
    ${BP.card('Cost by vertical','Gross pay after department splits',BP.rank(split('bu'),7,gross))}
    ${BP.card('Cost by department','Gross pay after department splits',BP.rank(split('dept'),7,gross))}
  </div>
  ${BP.card('Payroll summary',period,BP.stmt([
    ['sub','Gross pay',W(gross)],['grp','Less deductions','−'+W(ded),'neg'],
    ['ln','TDS',W(s(p=>p.tds))],['ln','Retention held back',W(s(p=>p.ret))],['ln','Employee PF',W(s(p=>p.epf))],['ln','Professional tax + LWF',W(s(p=>(p.pt||0)+(p.lwf||0)))],['ln','Other deductions',W(s(p=>p.oded))],['ln','Advance recovery',W(s(p=>p.adv))],
    ['grp','Add retention released','+'+W(rel),'pos'],...(Math.abs(diff)>=1?[['ln','<span class="neg">Difference in register — check payslips</span>',(diff>=0?'+':'−')+W(Math.abs(diff)),'neg']]:[]),
    ['sub','Net payable',W(net)],['ln','Paid through bank (linked)',hist?'—':W(paid)],['ln','Not yet linked',hist?'—':W(sum(open,p=>p.net))],
    ['tot2','Employer PF (cost on top of gross)',W(s(p=>p.erpf))]]))}
  <div class="bp-card" id="tables"><div class="bp-ch"><div><h2>${S.ptab==='reg'?'Payslips':'Employees'}</h2><div class="bp-sub">${S.ptab==='reg'?`${rows.length} in view · click a payslip to edit, split or link`:'Retention and advances per person'}</div></div>
    <div class="bp-tt">${tabs('ptab',[['reg','Monthly register'],['emp','Employees · advances']])}${S.ptab==='reg'?`<label class="sel" for="p-st" style="background:#F5F7FB"><span>Status</span><select id="p-st">${[['all','All'],['paid','Linked'],['open','Not linked'],['nc','Not considered']].map(([k,l])=>`<option value="${k}"${S.pst===k?' selected':''}>${l}</option>`).join('')}</select></label>`:''}
      <label class="sel txt" for="p-q" style="background:#F5F7FB"><span>Search</span><input id="p-q" value="${esc(S.pq)}" placeholder="Name or staff ID"></label></div></div>
    ${S.ptab==='reg'?`<div class="tw"><table class="bp-tx"><thead><tr><th>Month</th><th>Employee</th><th>Allocation</th><th class="num">Gross</th><th class="num">TDS</th><th class="num">Retention</th><th class="num">PF · PT · LWF</th><th class="num">Other ded.</th><th class="num">Adv. recovery</th><th class="num">Release</th><th class="num">Net payable</th><th>Bank payment</th><th>Status</th></tr></thead><tbody>
    ${rows.slice(0,250).map(p=>{const b=p.bank?BANK[p.bank-1]:null,[c,l]=stl[payStatus(p)];return `<tr class="click" data-p="${p.id}"><td class="small nowrap">${mm(p.m)} ${p.m.slice(2,4)}</td><td class="part"><b>${esc(p.name)}</b><small>${p.sid} · ${esc(p.role||p.wt||'')}</small></td><td class="small">${spTxt(p.split)}</td>
      <td class="num">${W2(p.gross)}</td><td class="num">${W2(p.tds)}</td><td class="num">${W2(p.ret)}</td><td class="num">${W2((p.epf||0)+(p.pt||0)+(p.lwf||0))}</td><td class="num">${W2(p.oded)}</td><td class="num">${W2(p.adv)}</td><td class="num">${W2(p.rel)}</td><td class="num"><b style="font-weight:600">${W2(p.net)}</b></td>
      <td class="small">${b?`${fd(b.d)} · ${W(b.wd)}<br><span class="muted">${esc(b.ref)}</span>`:''}${p.rem?`<br><span class="muted">“${esc(p.rem)}”</span>`:''}</td><td><span class="pill ${c}">${l}</span></td></tr>`}).join('')||'<tr><td colspan="13" class="muted">No payslips match.</td></tr>'}
    ${rows.length?`<tr class="tot"><td colspan="3">${rows.length} payslips</td><td class="num">${W(sum(rows,p=>p.gross))}</td><td class="num">${W(sum(rows,p=>p.tds))}</td><td class="num">${W(sum(rows,p=>p.ret))}</td><td class="num">${W(sum(rows,p=>(p.epf||0)+(p.pt||0)+(p.lwf||0)))}</td><td class="num">${W(sum(rows,p=>p.oded))}</td><td class="num">${W(sum(rows,p=>p.adv))}</td><td class="num">${W(sum(rows,p=>p.rel))}</td><td class="num">${W(sum(rows,p=>p.net))}</td><td></td><td></td></tr>`:''}
    </tbody></table></div>${rows.length>250?'<div class="pager">Showing 250 of '+rows.length+' — pick a month to narrow down</div>':''}`
    :`<div class="tw"><table class="bp-tx"><thead><tr><th>Staff ID</th><th>Name</th><th>Role</th><th>Vertical</th><th class="num">Payslips</th><th class="num">Gross</th><th class="num">Retention held</th><th class="num">Advances given</th><th class="num">Recovered</th><th class="num">Outstanding</th></tr></thead><tbody>
    ${emps.map(e=>`<tr><td>${e.sid}</td><td>${esc(e.name)}</td><td class="small">${esc(e.role||'')}</td><td class="small">${esc(e.bu||'')}</td><td class="num">${e.n}</td><td class="num">${W(e.gross)}</td><td class="num">${W(e.ret)}</td><td class="num">${W2(e.ag)}</td><td class="num">${W2(e.ar)}</td><td class="num ${e.ag-e.ar>0?'neg':''}">${W2(e.ag-e.ar)}</td></tr>`).join('')}</tbody></table></div>`}
  </div></div>`;
}

function cardDrawer(cid){const c=CARDX[cid],e={bu:c.bu,dept:c.dept,cat:c.cat,am:c.am,note:c.note};
  openDrawer(`Card transaction · ${W2(c.dr||c.cr)}`,esc(c.p),()=>{const pb=c.paid?BANK[c.paid-1]:null;
    $('dbody').innerHTML=`<div class="facts"><div><span>Card date</span><b>${fd(c.d)} ${c.d.slice(0,4)}</b></div><div><span>Amount</span><b>${c.cr?'−'+W2(c.cr):W2(c.dr)}</b></div><div><span>Statement</span><b>${c.grp.replace('YESBANK-','')}</b></div><div><span>Paid from bank</span><b>${pb?fd(pb.d)+' · '+W(pb.wd):'Not linked'}</b></div></div>
    <div class="fgrid"><div class="field"><label for="c-bu">Vertical</label><select id="c-bu">${opt(BUS,e.bu,'Choose…')}</select></div><div class="field"><label for="c-dept">Department</label><select id="c-dept">${opt(DEPTS,e.dept,'Choose…')}</select></div>
    <div class="field"><label for="c-cat">Category</label><input id="c-cat" list="cats2" value="${esc(e.cat)}"><datalist id="cats2">${CATS.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div><div class="field"><label for="c-am">Accrual month</label><select id="c-am">${amOpts(e.am)}</select></div></div>
    <div class="flow">Accrual: <b>${ml(e.am)}</b> · Cash: <b>${pb?ml(mo(pb.d)):'when the bill payment is mapped in Banking'}</b></div>
    <div class="lbl">Remarks</div><textarea id="c-note">${esc(e.note)}</textarea>`;
    $('dfoot').innerHTML=`${pb?`<button class="btn ghost" type="button" data-openbank="${c.paid}">Open the bank payment</button>`:''}<span style="flex:1"></span><button class="btn" type="button" data-savec>Save</button>`});
  $('drawer').onclick=ev=>{const t=ev.target.closest('button');if(!t)return;if(t.dataset.openbank)return mapDrawer(+t.dataset.openbank);
    if('savec' in t.dataset){Object.assign(c,{bu:$('c-bu').value,dept:$('c-dept').value,cat:$('c-cat').value,am:$('c-am').value,note:$('c-note').value});closeDrawer();render();toast('Card transaction saved')}}}

function payDrawer(pid){const p=PAYX[pid],F=[['base','Base / earnings'],['allow','Allowances'],['gross','Gross pay'],['tds','TDS'],['ret','Retention'],['epf','Employee PF'],['erpf','Employer PF'],['pt','Professional tax'],['lwf','Welfare / LWF'],['oded','Other deductions'],['adv','Advance recovery'],['rel','Retention release'],['net','Net payable'],['ctc','Employer cost / CTC']];
  let pick=p.bank,fwd=false;const sp=p.split.map(l=>({...l}));const v={};F.forEach(([k])=>v[k]=p[k]);
  const calc=()=>r2((+v.gross||0)-(+v.tds||0)-(+v.ret||0)-(+v.epf||0)-(+v.pt||0)-(+v.lwf||0)-(+v.oded||0)-(+v.adv||0)+(+v.rel||0));
  function draw(){const cands=BANK.filter(b=>b.wd&&(b.id===pick||(!ALLOC[b.id]||ALLOC[b.id].cls==='pay'))&&p.net&&(Math.abs(b.wd-(+v.net||0))<1||b.id===pick)&&b.d>=p.m+'-01').slice(0,6),out=advGiven(p.sid)-advRec(p.sid);
    $('dbody').innerHTML=`<div class="fgrid">${F.map(([k,l])=>`<div class="field"><label for="pf-${k}">${l}</label><input id="pf-${k}" data-f="${k}" inputmode="decimal" value="${v[k]??''}"></div>`).join('')}
      </div><div class="lbl">Cost allocation — split this person's pay across verticals and departments</div>${spEditor(p.id,sp,+v.gross||0)}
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
    if('savep' in t.dataset){F.forEach(([k])=>{const x=String(v[k]??'').trim();p[k]=x===''?null:+x});p.adv=p.adv||0;if(spSum(sp)!==100){toast('Split must total 100%');return}p.split=sp.map(l=>({...l,pct:+l.pct}));if(fwd)PAY.filter(x=>x.sid===p.sid&&x.m>p.m).forEach(x=>x.split=p.split.map(l=>({...l})));p.nc=$('pf-nc').checked;p.rem=$('pf-rem').value;
      if(p.bank&&p.bank!==pick&&ALLOC[p.bank]){ALLOC[p.bank].pay=ALLOC[p.bank].pay.filter(x=>x!==p.id)}
      p.bank=pick;if(pick){ALLOC[pick]=ALLOC[pick]&&ALLOC[pick].cls==='pay'?ALLOC[pick]:{cls:'pay',pay:[],note:''};if(!ALLOC[pick].pay.includes(p.id))ALLOC[pick].pay.push(p.id)}
      closeDrawer();render();toast('Payslip saved')}}}

// ================= BANKING (professional layout) =================
function bankingPro(){
  const fyAll=BANK.filter(b=>S.bfy==='all'||fyOf(b.d)===S.bfy);
  const bMonths=[...new Set(fyAll.map(b=>mo(b.d)))].sort();
  const rows=fyAll.filter(b=>!S.m||mo(b.d)===S.m),wdr=rows.filter(b=>b.wd),drs=rows.filter(b=>b.dep);
  const dep=sum(drs,b=>b.dep),wd=sum(wdr,b=>b.wd),net=dep-wd,first=rows[0],last=rows[rows.length-1];
  const open=first?first.bal-first.dep+first.wd:null,close=last?last.bal:null;
  const nUn=wdr.filter(b=>!ALLOC[b.id]).length;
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
  if(S.st==='un')list=list.filter(b=>b.wd&&!ALLOC[b.id]);else if(S.st!=='all')list=list.filter(b=>ALLOC[b.id]&&ALLOC[b.id].cls===S.st);
  if(S.q){const q=S.q.toLowerCase();list=list.filter(b=>(b.p||'').toLowerCase().includes(q)||String(b.wd||b.dep).includes(q)||(b.ref||'').toLowerCase().includes(q))}
  list=list.slice().reverse();const per=40,pages=Math.max(1,Math.ceil(list.length/per));S.page=Math.min(S.page,pages-1);const pg=list.slice(S.page*per,S.page*per+per);
  const descr=(b,a)=>{if(!a)return '';if(a.cls==='op'||a.cls==='non')return a.lines.length>1?`<b>${a.lines.length} splits</b> · ${[...new Set(a.lines.map(l=>l.dept))].join(', ')}`:`${esc(a.lines[0].bu)} · ${esc(a.lines[0].dept)} · ${esc(a.lines[0].cat)}`;
    if(a.cls==='pay')return a.pay.length?`${a.pay.length===1?esc(PAYX[a.pay[0]].name)+' · '+ml(PAYX[a.pay[0]].m):a.pay.length+' payslips'}${a.advx?` · +${W(a.advx.amt)} advance`:''}`:'<span class="neg">No payslip linked</span>';
    if(a.cls==='card')return a.stm?a.stm.map(x=>`${gName(x.grp)} · ${W2(x.amt)}`).join('<br>'):`${a.cards.length} card transactions · ${[...new Set(a.cards.map(i=>CARDX[i].grp.replace('YESBANK-','')))].join(', ')}`;
    if(a.cls==='adv')return `Advance to ${esc(EMP[a.sid]?.name||'—')}`;return esc(a.note||'')};
  const stOpts=[['all','Any status'],['un','Unmapped'],...CLS.map(c=>[c[0],c[1]])];
  return `<div class="bp">
  <div class="bp-head">
    <div><div class="bp-eyebrow">Banking</div><h1>Federal Bank current account ··6093</h1><div class="bp-meta"><span class="bp-live"><i></i>${UPD}</span><span>Chapterone LLP</span><span>${period}</span></div></div>
    <div class="bp-tools"><div class="filters">${sel('f-acct','Account',[['bank','Federal Bank ··6093 · current'],['card','YES Bank RazorpayX · credit card']],S.acct,1)}${sel('f-fy','Fiscal year',fyOpts,S.bfy,1)}${sel('f-m','Month',[['','All months'],...bMonths.map(m=>[m,ml(m)])],S.m,!!S.m)}</div>
      <div class="acts"><button class="btn ghost" type="button" data-act="import">＋ Import statement</button>${nUn?`<button class="btn" type="button" data-act="start">Start mapping · ${nUn} left</button>`:''}</div></div>
  </div>
  <div class="bp-card bp-kpis">
    ${(()=>{const badge=(v,good,txt)=>v==null||!isFinite(v)?`<div class="bp-pc"><span class="bp-pb n">—</span><span>${txt}</span></div>`:`<div class="bp-pc"><span class="bp-pb ${good?'up':'dn'}">${v>=0?'▲':'▼'} ${Math.abs(v*100).toFixed(1)}%</span><span>${txt}</span></div>`;
      const ci=S.m?bMonths.indexOf(S.m):bMonths.length-1,cur=M[ci],prv=ci>0?M[ci-1]:null,mom=cur&&prv&&prv.dep?(cur.dep-prv.dep)/prv.dep:null,gr=open?(close-open)/open:null,wr=dep?wd/dep:null,nr=dep?net/dep:null;
      return `${kpi('Deposits','+'+W(dep),'pos','',badge(mom,mom>=0,cur&&prv?`${mm(cur.m)} vs ${mm(prv.m)}`:'month on month'))}
    ${(()=>{const cl=b=>ALLOC[b.id]?ALLOC[b.id].cls:'un',opW=sum(wdr.filter(b=>['op','pay','card','adv'].includes(cl(b))),b=>b.wd),nonW=sum(wdr.filter(b=>['non','int'].includes(cl(b))),b=>b.wd),unW=wd-opW-nonW,orr=dep?opW/dep:null;
      const seg=(v,c)=>v>0?`<div style="width:${v/(wd||1)*100}%;background:${c}"></div>`:'',ln=(c,l,v,x)=>`<div class="bp-wl"><span><i style="background:${c}"></i>${l}</span><b>${W(v)}</b><em>${x}</em></div>`;
      return kpi('Withdrawals','−'+W(wd),'neg','',`<div class="bp-pc"><span class="bp-pb ${orr>1?'dn':orr>.85?'wn':'n'}">${pct(orr)}</span><span>operating expense of deposits</span></div>
        <div class="bp-ws">${seg(opW,'#2B4BB8')}${seg(nonW,'#E5A23A')}${seg(unW,'#D5DAE5')}</div>
        ${ln('#2B4BB8','Operating',opW,pct(opW/(wd||1)))}${ln('#E5A23A','Non-operating',nonW,pct(nonW/(wd||1)))}${unW>0?ln('#D5DAE5','Not mapped yet',unW,pct(unW/(wd||1))):''}`)})()}
    ${kpi('Net movement',sgn(net)+W(Math.abs(net)),net>=0?'pos':'neg','deposits − withdrawals',badge(nr,nr>=0,`of deposits ${net>=0?'retained':'overspent'}`))}`})()}
  </div>
  <div class="bp-card"><div class="bp-ch"><div><h2>Cash flow</h2><div class="bp-sub">Monthly deposits and withdrawals · ${fyLabel(S.bfy)}</div></div></div>${chart()}</div>
  <div class="bp-grid3">
    <div class="bp-card"><div class="bp-ch"><div><h2>Key metrics</h2><div class="bp-sub">${period}</div></div></div><table class="bp-mt"><tbody>
      ${mrow('#1F8A5B','Avg deposits / month',W(dep/nM))}
      ${mrow('#C2413A','Avg withdrawals / month',W(wd/nM))}
      ${mrow(r>1?'#C2413A':r>.85?'#B7791F':'#2B4BB8','Withdrawals / deposits',pct(r))}
      ${mrow('#B7791F','Lowest balance',W(lo?lo.bal:null),lo?fd(lo.d):'')}
      ${mrow('#2B4BB8','Highest balance',W(hi?hi.bal:null),hi?fd(hi.d):'')}
      ${mrow('#8E4FB8','Largest withdrawal',W(big?big.wd:null),big?esc(payee(big))+' · '+fd(big.d):'')}
    </tbody></table></div>
    <div class="bp-card"><div class="bp-ch"><div><h2>Top payees</h2><div class="bp-sub">Share of withdrawals</div></div></div>${rank(grp(wdr,payee,b=>b.wd),7,wd)}</div>
    <div class="bp-card"><div class="bp-ch"><div><h2>Deposit sources</h2><div class="bp-sub">Share of deposits</div></div></div>${rank(grp(drs,src,b=>b.dep),5,dep)}${nUn?`<div class="bp-note">${wdr.length-nUn} of ${wdr.length} withdrawals mapped</div>`:''}</div>
  </div>
  <div class="bp-card" id="tables">
    <div class="bp-ch"><div><h2>Transactions</h2><div class="bp-sub">${list.length} in view · newest first</div></div>
      <div class="bp-tt"><div class="seg">${[['all','All'],['dep','Deposits'],['wd','Withdrawals']].map(([k,l])=>`<button type="button" data-dir="${k}" class="${S.dir===k?'on':''}">${l}</button>`).join('')}</div>
      <label class="sel" for="f-st" style="background:#F5F7FB"><span>Status</span><select id="f-st">${stOpts.map(([k,l])=>`<option value="${k}"${S.st===k?' selected':''}>${esc(l)}</option>`).join('')}</select></label>
      <label class="sel txt" for="f-q" style="background:#F5F7FB"><span>Search</span><input id="f-q" value="${esc(S.q)}" placeholder="Name, amount, ref…"></label></div></div>
    <div class="tw"><table class="bp-tx"><thead><tr><th>Date</th><th>Particulars</th><th>Mode</th><th class="num">Debit</th><th class="num">Credit</th><th class="num">Balance</th><th>Status</th><th>Details</th><th>Accrual</th></tr></thead><tbody>
    ${pg.map(b=>{const a=ALLOC[b.id];return `<tr class="click" data-id="${b.id}"><td class="small nowrap">${fd(b.d)}</td><td class="part"><b>${esc(b.p)}</b><small>${esc(b.ref)}</small></td><td><span class="bp-mode">${esc(b.t.trim())}</span></td>
      <td class="num neg">${b.wd?W2(b.wd):''}</td><td class="num pos">${b.dep?W2(b.dep):''}</td><td class="num muted">${W(b.bal)}</td>
      <td>${b.dep?'<span class="pill ok">Deposit</span>':a?`<span class="pill" style="background:${CL[a.cls].c}1F;color:${CL[a.cls].c}">${CL[a.cls].n}</span>`:`<span class="pill un">Unmapped</span>${isCardPay(b)?' <span class="pill card">card bill?</span>':''}`}</td>
      <td class="small">${descr(b,a)}</td><td class="small">${a?accLabel(a):''}</td></tr>`}).join('')||'<tr><td colspan="9" class="muted">No transactions match these filters.</td></tr>'}
    </tbody></table></div>
    <div class="pager">Page ${S.page+1} of ${pages} <button class="btn sm ghost" type="button" data-pg="-1" ${S.page?'':'disabled'}>‹</button><button class="btn sm ghost" type="button" data-pg="1" ${S.page<pages-1?'':'disabled'}>›</button></div>
  </div></div>`;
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
const cardPays=()=>BANK.filter(b=>b.wd&&(isCardPay(b)||(ALLOC[b.id]&&ALLOC[b.id].cls==='card')));
function slApply(){
  for(const [id,a] of Object.entries(ALLOC))if(a.stm){for(const c of CARD)if(c.paid===+id)c.paid=null;delete ALLOC[id]}
  for(const id of new Set(SL.map(x=>x.bank))){for(const c of CARD)if(c.paid===id)c.paid=null;const st=SL.filter(x=>x.bank===id);
    ALLOC[id]={cls:'card',cards:CARD.filter(c=>st.some(x=>x.grp===c.grp)).map(c=>c.id),stm:st.map(x=>({grp:x.grp,amt:+x.amt})),note:'Reconciled at statement level'}}
  for(const g of GRPS){const ls=SL.filter(x=>x.grp===g);if(ls.length&&Math.abs(stmTotal(g)-stmPaid(g))<=TOL){const lastB=ls.map(x=>x.bank).sort((a,b)=>BANK[a-1].d.localeCompare(BANK[b-1].d)||a-b).pop();CARD.filter(c=>c.grp===g).forEach(c=>c.paid=lastB)}}
}
function slAuto(){const out=[],bal=Object.fromEntries(GRPS.map(g=>[g,stmTotal(g)]));
  const pays=cardPays().filter(b=>!(ALLOC[b.id]&&ALLOC[b.id].cls==='card'&&!ALLOC[b.id].stm)).sort((a,b)=>a.d.localeCompare(b.d)||a.id-b.id);
  for(const b of pays){let left=b.wd;for(const g of GRPS){if(left<=TOL)break;if(bal[g]<=TOL||stmStart(g)>b.d)continue;const a=r2(Math.min(left,bal[g]));out.push({bank:b.id,grp:g,amt:a});bal[g]=r2(bal[g]-a);left=r2(left-a)}}
  return out}
function reconDrawer(focus){let L=SL.map(x=>({...x}));
  openDrawer('Reconcile card statements with bank payments','Link each Federal Bank card payment to the YES Bank statement(s) it settles. One payment can cover several statements, and one statement can be paid in parts.',()=>{const D=$('drawer');
    function draw(){const pays=cardPays().sort((a,b)=>a.d.localeCompare(b.d)),T=sum(GRPS,stmTotal),P=sum(pays,b=>b.wd),Lk=sum(L,x=>+x.amt||0);
      const st=g=>{const t=stmTotal(g),p=stmPaid(g,L),d=r2(t-p);return Math.abs(d)<=TOL&&p?['ok',Math.abs(d)>=0.01?`Paid · ₹${Math.abs(d).toFixed(2)} rounding`:'Paid']:p?['wait','Part paid']:['un','Open']};
      $('dbody').innerHTML=`<div class="facts"><div><span>Card statements total</span><b>${W2(T)}</b></div><div><span>Bank card payments</span><b>${W2(P)}</b></div><div><span>Linked</span><b>${W2(Lk)}</b></div><div><span>Card total not yet linked</span><b class="${T-Lk>TOL?'bad-b':'ok-b'}">${W2(T-Lk)}</b></div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn" type="button" data-rauto>✦ Auto-match by date and amount</button><button class="btn ghost sm" type="button" data-rclear>Clear all links</button><span class="small muted">Auto-match settles the oldest open statement first. You can change any amount or add a split before saving.</span></div>
      <div class="lbl">Bank payments for the card (${pays.length})</div>
      ${pays.map(b=>{const ls=L.map((x,i)=>({...x,i})).filter(x=>x.bank===b.id),used=r2(sum(ls,x=>+x.amt||0)),left=r2(b.wd-used),tx=ALLOC[b.id]&&ALLOC[b.id].cls==='card'&&!ALLOC[b.id].stm;
        return `<div class="rc-pay${focus===b.id?' on':''}"><div class="rc-ph"><div><b>${fd(b.d)} ${b.d.slice(0,4)} · ${W2(b.wd)}</b><small>${esc(b.p)}</small></div><span class="pill ${tx?'':Math.abs(left)<=TOL&&ls.length?'ok':ls.length?'wait':'un'}">${tx?'Linked transaction by transaction':ls.length?(Math.abs(left)<=TOL?'Fully allocated':left>0?`${W2(left)} unallocated`:`${W2(-left)} over`):'Not linked'}</span></div>
          ${tx?'<div class="small muted" style="margin-top:6px">Already mapped from Banking by ticking card transactions. Clear that mapping there to reconcile it here instead.</div>':`<table class="lines" style="margin-top:8px"><tbody>${ls.map(x=>`<tr><td style="width:46%"><select data-rg="${x.i}">${GRPS.map(g=>`<option value="${g}"${g===x.grp?' selected':''}>${gName(g)} statement · ${W2(stmTotal(g))}</option>`).join('')}</select></td><td style="width:30%"><input class="amt" inputmode="decimal" data-ra="${x.i}" value="${x.amt}"></td><td class="small muted">${(()=>{const d=r2(stmTotal(x.grp)-stmPaid(x.grp,L));return Math.abs(d)<=TOL?'statement settled':`${W2(d)} still due`})()}</td><td><button class="rem" type="button" data-rx="${x.i}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table>
          <button class="btn sm ghost" type="button" data-radd="${b.id}" style="margin-top:6px">＋ ${ls.length?'Split to another statement':'Link to a statement'}</button>`}</div>`}).join('')}
      <div class="lbl">Statements</div>
      <div class="tw"><table class="bp-tx"><thead><tr><th>Statement</th><th class="num">Card total</th><th class="num">Linked from bank</th><th class="num">Difference</th><th>Paid by</th><th>Status</th></tr></thead><tbody>
      ${GRPS.map(g=>{const s=st(g),ls=L.filter(x=>x.grp===g);return `<tr><td><b style="font-weight:600">${gName(g)}</b></td><td class="num">${W2(stmTotal(g))}</td><td class="num">${W2(stmPaid(g,L))}</td><td class="num">${W2(r2(stmTotal(g)-stmPaid(g,L)))}</td><td class="small">${ls.map(x=>`${fd(BANK[x.bank-1].d)} · ${W2(+x.amt)}`).join('<br>')||'—'}</td><td><span class="pill ${s[0]}">${s[1]}</span></td></tr>`}).join('')}</tbody></table></div>`;
      const over=pays.some(b=>sum(L.filter(x=>x.bank===b.id),x=>+x.amt||0)>b.wd+TOL),bad=L.some(x=>!(+x.amt>0));
      $('dfoot').innerHTML=`<button class="btn" type="button" data-rsave ${over||bad?'disabled':''}>Save links</button><button class="btn ghost" type="button" data-close>Cancel</button><span class="small ${over||bad?'bad-b':'muted'}">${over?'A payment is allocated more than its amount.':bad?'Every split needs an amount.':'Card transactions in a settled statement show as paid on the date of the last bank payment.'}</span>`}
    draw();
    D.onclick=e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
      if('close' in d)return closeDrawer();
      if('rauto' in d){L=slAuto();draw();toast('Matched by date and amount. Review, then save.')}
      else if('rclear' in d){L=[];draw()}
      else if(d.radd){const id=+d.radd,b=BANK[id-1],used=sum(L.filter(x=>x.bank===id),x=>+x.amt||0),g=GRPS.find(g=>stmTotal(g)-stmPaid(g,L)>TOL&&stmStart(g)<=b.d)||GRPS[GRPS.length-1];
        L.push({bank:id,grp:g,amt:r2(Math.max(0,Math.min(b.wd-used,stmTotal(g)-stmPaid(g,L))))});draw()}
      else if(d.rx!=null&&d.rx!==''){L.splice(+d.rx,1);draw()}
      else if('rsave' in d){SL.length=0;L.forEach(x=>SL.push({bank:x.bank,grp:x.grp,amt:r2(+x.amt)}));slApply();closeDrawer();render();toast('Statement links saved')}};
    D.oninput=e=>{const t=e.target;if(t.dataset.ra!=null&&t.dataset.ra!==''){L[+t.dataset.ra].amt=t.value.replace(/[₹,\s]/g,'')}};
    D.onchange=e=>{const t=e.target;if(t.dataset.rg!=null&&t.dataset.rg!==''){L[+t.dataset.rg].grp=t.value;draw()}else if(t.dataset.ra!=null&&t.dataset.ra!==''){draw()}};
  })}

// ================= wiring =================
function importDrawer(kind){let k=kind==='card'?'card':'bank',fname='';
  const KINDS=[['bank','Federal Bank statement','Current account ··6093 · Excel from Federal Bank'],['card','Credit card statement','YES Bank RazorpayX · monthly Excel'],['payroll','Payroll register','The F2 workbook with the PAYROLL REGISTER sheet']];
  const draw=()=>{$('dbody').innerHTML=`<div class="lbl" style="margin-top:0">1 · Which statement are you uploading?</div>
  <div class="pick">${KINDS.map(([v,l,d])=>`<button type="button" data-kind="${v}" class="${k===v?'on':''}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>
  <div class="lbl">2 · Choose the file</div>
  <label class="drop" style="display:flex;align-items:center;gap:14px;justify-content:center;cursor:pointer;padding:18px"><span class="btn sm ghost" style="pointer-events:none">Choose file</span><span id="fname" class="${fname?'':'muted'}">${fname?esc(fname):'No file chosen'}</span><input type="file" id="impf" accept=".xlsx,.xls" hidden></label>
  ${k==='card'?`<div class="field" style="margin-top:12px"><label for="impgrp">Statement name (optional)</label><input id="impgrp" placeholder="e.g. YESBANK-NOV2026 — blank uses the latest month in the file"></div>`:''}
  ${k==='payroll'?'<div class="small muted" style="margin-top:10px">Also brings in the Credit Card Mapping sheet if the workbook has it. Payslips already here keep your edits.</div>':''}
  <div id="impres" class="small" style="margin-top:14px"></div>`;
  $('dfoot').innerHTML='<button class="btn ghost" type="button" data-close>Close</button><span style="flex:1"></span><button class="btn" type="button" data-imp>Import</button>'};
  openDrawer('Import a statement','',draw);
  $('drawer').onchange=e=>{if(e.target.id==='impf'){const f=e.target.files[0];fname=f?f.name:'';$('fname').textContent=fname||'No file chosen';$('fname').className=fname?'':'muted'}};
  $('drawer').onclick=async e=>{if(e.target.closest('[data-close]'))return closeDrawer();const kb=e.target.closest('[data-kind]');if(kb){const f=$('impf').files[0];k=kb.dataset.kind;draw();if(f){const dt=new DataTransfer();dt.items.add(f);$('impf').files=dt.files}return}
    const b=e.target.closest('[data-imp]');if(!b)return;const f=$('impf').files[0];if(!f){$('impres').innerHTML='<span class="bad-b">Choose a file first.</span>';return}
    b.disabled=true;$('impres').textContent='Importing…';try{const r=await API.importFile(f,($('impgrp')||{}).value?.trim()||'',k);$('impres').innerHTML=`<span class="ok-b">✓ ${esc(r.summary)}</span>`;$('dfoot').innerHTML='<span style="flex:1"></span><button class="btn" type="button" data-reload>Done</button>';$('drawer').onclick=ev=>{if(ev.target.closest('[data-reload]'))API.reload()}}catch(err){$('impres').innerHTML=`<span class="bad-b">${esc(err.message||'Import failed')}</span>`;b.disabled=false}}}
function render(){const v=S.v;
  $('main').innerHTML=v==='banking'?(S.acct==='card'?card():bankingPro()):v==='payroll'?payroll():expenses();sync()}
$('main').addEventListener('click',e=>{const t=e.target.closest('[data-id],[data-card],[data-p],button');if(!t)return;const d=t.dataset;
  if(d.id)return mapDrawer(+d.id);if(d.card)return cardDrawer(d.card);if(d.p)return payDrawer(d.p);
  if(d.dir){S.dir=d.dir;S.page=0}else if(d.st){S.st=d.st;S.page=0}else if(d.pg)S.page+=+d.pg;else if(d.basis)S.basis=d.basis;else if(d.scope)S.scope=d.scope;else if(d.cst){S.cst=d.cst;S.cpage=0}else if(d.cpg)S.cpage=(S.cpage||0)+ +d.cpg;
  else if(d.tab){const[k,x]=d.tab.split(':');S[k]=x}else if(d.pst)S.pst=d.pst;
  else if(d.act==='tables'){const x=$('tables');if(x)x.scrollIntoView({behavior:'smooth'});return}
  else if(d.act==='start'){const n=nextUnmapped(0);if(n)mapDrawer(n.id);return}
  else if(d.act==='recon')return reconDrawer();else if(d.act==='import')return importDrawer('bank');else if(d.act==='importcard')return importDrawer('card');else return;render()});
$('main').addEventListener('change',e=>{const t=e.target;if(t.id==='f-acct'){S.acct=t.value;S.m='';S.page=0;render();scrollTo(0,0);return}if(t.id==='f-m')S.m=t.value;else if(t.id==='f-fy'){S.bfy=t.value;S.m=''}else if(t.id==='f-st')S.st=t.value;else if(t.id==='p-fy'){S.pfy=t.value;S.pm=''}else if(t.id==='p-m')S.pm=t.value;else if(t.id==='p-bu')S.pbu=t.value;else if(t.id==='p-st')S.pst=t.value;else return;S.page=0;render()});
let qt;$('main').addEventListener('input',e=>{const t=e.target;if(t.id!=='f-q'&&t.id!=='p-q')return;clearTimeout(qt);qt=setTimeout(()=>{if(t.id==='f-q')S.q=t.value;else S.pq=t.value;S.page=0;render();const n=$(t.id);n.focus();n.setSelectionRange(n.value.length,n.value.length)},250)});
$('scrim').onclick=closeDrawer;$('dx').onclick=closeDrawer;const onKey=e=>{if(e.key==='Escape'&&!$('drawer').hidden)closeDrawer()};document.addEventListener('keydown',onKey);
for(const [id,a] of Object.entries(ALLOC))if(a.stm)for(const x of a.stm)SL.push({bank:+id,grp:x.grp,amt:+x.amt});
S.v=VIEW;if(OPTS.acct)S.acct=OPTS.acct;snapshot();render();
const onImp=()=>importDrawer(S.acct==='card'?'card':'bank');window.addEventListener('fin:import',onImp);if(OPTS.openImport)onImp();
return ()=>{document.removeEventListener('keydown',onKey);window.removeEventListener('fin:import',onImp)};

}
