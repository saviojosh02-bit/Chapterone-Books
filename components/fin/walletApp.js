// Wallet module: the Facebook (Meta) wallet. Top-ups come from the mapped Meta Advertising transactions;
// each month you enter Meta's spend, the GST in it and the split by vertical and department.
export function startWallet(root, DATA, API){
const {BANK=[],MAPS={},CARD=[]}=DATA,LISTS=DATA.LISTS||{},META=(DATA.META||[]).map(r=>({...r,rows:Array.isArray(r.rows)?r.rows:[]}));
const META_CAT='Meta Advertising';
const BU=(LISTS.bus&&LISTS.bus.length)?LISTS.bus:['Chapterone Academy','Connectadot Learning','Artico The School','Clef Music Learning','Pitone'];
const DEPT=(LISTS.depts&&LISTS.depts.length)?LISTS.depts:['HR','Admissions','R & D','Quality & Impact','Review','Sales','Technical','Finance & Statutory Compliance','Academic Delivery Cost'];
const MS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const FYM=Array.from({length:12},(_,i)=>{const mo=(3+i)%12+1;return `${mo<4?2027:2026}-${String(mo).padStart(2,'0')}`});
const $=id=>root.getElementById(id),r2=n=>Math.round(n*100)/100,esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f=n=>'₹'+(Math.round(n*100)/100).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const nd=n=>f(n).replace(/\.\d\d$/,''),dec=n=>f(Math.abs(n)).slice(-3);
const fk=n=>'₹'+(Math.abs(n)>=100000?(n/100000).toFixed(2).replace(/\.?0+$/,'')+'L':Math.round(n).toLocaleString('en-IN'));
const cmp=n=>(n<0?'−':'')+'₹'+(Math.abs(n)>=100000?(Math.abs(n)/100000).toFixed(2)+'L':Math.abs(n)>=1000?(Math.abs(n)/1000).toFixed(1)+'k':Math.round(Math.abs(n)));
const COL={'Connectadot Learning':'#2F6BFF','Artico The School':'#8B6CF0','Clef Music Learning':'#5BDDB7','Pitone':'#F5A524','Chapterone Academy':'#EC6FA6','Not selected':'#D5DAE6'};
const FB='<svg viewBox="0 0 24 24" width="WW" height="WW" aria-label="Facebook"><path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>';
// top-ups = mapped Meta Advertising transactions, by accrual month
const FUND={};
for(const a of Object.values(MAPS))if(a&&(a.cls==='op'||a.cls==='non'))for(const l of a.lines||[])if(l.cat===META_CAT)FUND[l.am]=(FUND[l.am]||0)+(+l.amt||0);
for(const c of CARD)if(c.cat===META_CAT)FUND[c.am]=(FUND[c.am]||0)+((+c.dr||0)-(+c.cr||0));
const lastBank=BANK.length?BANK[BANK.length-1].d.slice(0,7):'2026-04';
const lastM=[lastBank,...Object.keys(FUND),...META.map(r=>r.m)].filter(m=>FYM.includes(m)).sort().pop()||'2026-04';
const MONTHS=FYM.filter(m=>m<=lastM);
const lab=i=>MS[+MONTHS[i].slice(5)-1],mlab=m=>MS[+m.slice(5)-1]+' '+m.slice(0,4);
const QK=[['04','05','06'],['07','08','09'],['10','11','12'],['01','02','03']],QL=['Q1 · Apr–Jun','Q2 · Jul–Sep','Q3 · Oct–Dec','Q4 · Jan–Mar'];
const FUNDV=MONTHS.map(m=>r2(FUND[m]||0));
const ST=MONTHS.map(m=>{const r=META.find(x=>x.m===m);return r?{rate:r.rate??18,spend:r.spend||0,gst:r.gst,saved:true,rows:r.rows.map(x=>({bu:x.bu,dept:x.dept,amt:+x.amt||0}))}:{rate:18,spend:0,gst:null,saved:false,rows:[{bu:'',dept:'',amt:0}]}});
const hasG=s=>s.gst!=null&&s.gst!=='';
const mTot=i=>{const s=ST[i],t=r2(s.rows.reduce((a,r)=>a+(+r.amt||0),0)),g=hasG(s)?r2(+s.gst||0):r2(t*s.rate/(100+s.rate));return{b:r2(t-g),g,t}};
const expTot=i=>{const s=ST[i];return r2((+s.spend||0)+(hasG(s)?+s.gst||0:(+s.spend||0)*s.rate/100))};
const miss=i=>ST[i].rows.filter(r=>!r.bu||!r.dept).length;
const done=i=>ST[i].saved&&(+ST[i].spend||0)>0&&!miss(i)&&Math.abs(expTot(i)-mTot(i).t)<0.05;
function cum(){let cf=0,cs=0,cg=0;return MONTHS.map((_,i)=>{const t=mTot(i);cf+=FUNDV[i];cs+=t.t;cg+=t.g;return{cf,cs,cg,bal:r2(cf-cs),t}})}
// ---- state ----
let V='list',BM='bal',cur=MONTHS.length-1,CH=null;
let P={type:'all',val:null};
try{const sv=JSON.parse(sessionStorage.getItem('fin:wallet')||'null');if(sv){if(sv.P&&['month','quarter','fy','all'].includes(sv.P.type))P=sv.P;if(sv.BM)BM=sv.BM;if(sv.V==='dash')V='dash'}}catch(e){}
const save=()=>{try{sessionStorage.setItem('fin:wallet',JSON.stringify({P,BM,V}))}catch(e){}};
const idx=()=>{let I;if(P.type==='month')I=[MONTHS.indexOf(P.val)].filter(i=>i>=0);else if(P.type==='quarter')I=MONTHS.map((m,i)=>QK[+P.val]&&QK[+P.val].includes(m.slice(5))?i:-1).filter(i=>i>=0);else I=MONTHS.map((_,i)=>i);return I.length?I:MONTHS.map((_,i)=>i)};
const plabel=()=>P.type==='month'?mlab(P.val):P.type==='quarter'?QL[+P.val]+' · FY 2026-27':P.type==='fy'?'FY 2026-27':'All till today';
function setP(t){P.type=t;P.val=t==='month'?MONTHS[MONTHS.length-1]:t==='quarter'?QK.findIndex(q=>q.includes(MONTHS[MONTHS.length-1].slice(5))):null;save();main()}
// ---- charts ----
function smooth(p){let d='M'+p[0][0]+' '+p[0][1];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c;d+=` C${b[0]+(c[0]-a[0])/6} ${b[1]+(c[1]-a[1])/6}, ${c[0]-(e[0]-b[0])/6} ${c[1]-(e[1]-b[1])/6}, ${c[0]} ${c[1]}`}return d}
function bars(vals,labs,colF,H,W,fmt,ms){const pl=46,pr=10,pt=22,pb=26,mxv=Math.max(...vals.map(Math.abs),1)*1.15,lo=vals.some(v=>v<0)?-Math.max(...vals.map(v=>v<0?-v:0))*1.6:0;
 const Y=v=>pt+(H-pt-pb)*(1-(v-lo)/(mxv-lo)),bw=(W-pl-pr)/vals.length;let g=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
 [lo,(lo+mxv)/2,mxv].forEach(v=>{g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#EEF0F6" stroke-dasharray="3 3"/><text x="${pl-8}" y="${Y(v)+4}" font-size="11" text-anchor="end" fill="#6B7487">${Math.round(v/1000)}k</text>`});
 vals.forEach((v,i)=>{const w=Math.min(46,bw*.6),x=pl+i*bw+(bw-w)/2,y0=Y(0),y1=Y(v);
  g+=`<rect class="tp" x="${x}" y="${Math.min(y0,y1)}" width="${w}" height="${Math.max(2,Math.abs(y0-y1))}" rx="4" fill="${colF(v,i)}" data-tip="<b>${labs[i]}</b>${fmt(v)}" data-m="${ms?ms[i]:''}"/>`;
  g+=`<text x="${x+w/2}" y="${v<0?y1+13:y1-5}" font-size="11" font-weight="600" text-anchor="middle" fill="#0B0F1A">${cmp(v)}</text><text x="${x+w/2}" y="${H-8}" font-size="11" text-anchor="middle" fill="#6B7487">${labs[i]}</text>`});
 return g+'</svg>'}
// ---- list of wallets ----
function listHtml(){const C=cum(),c=C[C.length-1]||{bal:0,cf:0,cg:0};
 return `<div class="head"><div><h1>Wallet</h1><div class="sub">Choose a wallet to open.</div></div></div>
 <div class="wl"><div class="card wc2" data-act="open"><div class="top"><div class="wic">${FB.replace(/WW/g,'28')}</div><div><b style="font-size:17px">Facebook wallet</b><div class="small">Meta Ads · top-ups from Banking and Credit card</div></div></div>
 <div class="st3"><div><b>Wallet balance</b><span style="color:${c.bal<0?'#C0392B':'#14A38B'}">${c.bal<0?'−':''}${nd(Math.abs(c.bal))}</span></div><div><b>Funded</b><span>${nd(c.cf)}</span></div><div><b>GST spent</b><span>${nd(c.cg)}</span></div></div><div class="open">Open Facebook wallet →</div></div></div>`}
// ---- dashboard ----
function dashHtml(){
 const C=cum(),I=idx(),first=I[0],last=I[I.length-1];
 const fund=r2(I.reduce((a,i)=>a+FUNDV[i],0)),sp=r2(I.reduce((a,i)=>a+C[i].t.t,0)),gs=r2(I.reduce((a,i)=>a+C[i].t.g,0)),bal=C[last].bal,open=first?C[first-1].bal:0;
 const K=[['₹','Funded',fund,''],['↗','Spent (with GST)',sp,''],['%','GST spent',gs,''],['◎','Wallet balance',bal,first?'opening '+(open<0?'−':'')+nd(Math.abs(open)):'from start']];
 const qOpts=QL.map((q,i)=>`<option value="${i}" ${P.type==='quarter'&&+P.val===i?'selected':''}>${q}</option>`).join('');
 const mOpts=MONTHS.map(m=>`<option value="${m}" ${P.val===m?'selected':''}>${mlab(m)}</option>`).join('');
 let h=`<div class="crumb"><a data-act="list">Wallet</a> › Facebook wallet</div>
 <div class="head"><h1 style="display:flex;align-items:center;gap:10px">${FB.replace(/WW/g,'30')}Facebook wallet</h1>
 <div class="ctl"><div class="seg">${[['month','Month'],['quarter','Quarter'],['fy','Financial year'],['all','All till today']].map(([k,l])=>`<button class="${P.type===k?'on':''}" data-ptype="${k}">${l}</button>`).join('')}</div>
 ${P.type==='month'?`<select id="pval">${mOpts}</select>`:P.type==='quarter'?`<select id="pval">${qOpts}</select>`:P.type==='fy'?'<select id="pval"><option>FY 2026-27</option></select>':''}
 <button class="btn" data-act="add">＋ Add month spend</button></div></div>
 <div class="dash"><div id="kpis">${K.map(k=>`<div class="card kpi"><div class="kt"><div class="kic">${k[0]}</div><div><div class="kv">${(k[2]<0?'−':'')+f(Math.abs(k[2]))}</div><div class="kl">${k[1]}${k[3]?` <span class="chip ${bal<0?'n':'p'}">${k[3]}</span>`:''}</div></div></div><div class="kf" data-act="table"><span>View details</span><span>→</span></div></div>`).join('')}</div>`;
 // performance
 const W=720,H=250,pl=46,pr=14,pt=12,pb=28;let g='';CH=null;let leg='';
 if(I.length>1){const series=[{n:'Funded',c:'#14A38B',v:I.map(i=>FUNDV[i])},{n:'Spent with GST',c:'#2F6BFF',v:I.map(i=>C[i].t.t)}],mx=Math.max(...series.flatMap(s=>s.v),1)*1.12,X=k=>pl+k*(W-pl-pr)/(I.length-1),Y=v=>pt+(H-pt-pb)*(1-v/mx);
  g=`<svg viewBox="0 0 ${W} ${H}" width="100%" id="csvg">`;[0,.25,.5,.75,1].forEach(k=>{const v=mx/1.12*k;g+=`<line x1="${pl}" x2="${W-pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#EEF0F6" stroke-dasharray="3 3"/><text x="${pl-8}" y="${Y(v)+4}" font-size="11" text-anchor="end" fill="#6B7487">${Math.round(v/1000)}k</text>`});
  I.forEach((i,k)=>{g+=`<text x="${X(k)}" y="${H-8}" font-size="11" text-anchor="middle" fill="#6B7487">${lab(i)}</text>`});
  series.forEach(s=>{g+=`<path d="${smooth(s.v.map((v,k)=>[X(k),Y(v)]))}" fill="none" stroke="${s.c}" stroke-width="2.4"/>`;s.v.forEach((v,k)=>g+=`<circle cx="${X(k)}" cy="${Y(v)}" r="3" fill="#fff" stroke="${s.c}" stroke-width="2"/>`)});
  g+=`<line id="guide" y1="${pt}" y2="${H-pb}" stroke="#2F6BFF" stroke-dasharray="3 3" style="display:none"/></svg>`;CH={W,X,I,C};leg=series.map(s=>`<span><span class="dot" style="background:${s.c}"></span>${s.n}</span>`).join('')}
 else{const i=I[0],t=C[i].t,v=[FUNDV[i],t.b,t.g,t.t],lb=['Funded','Spend excl. GST','GST','Spend with GST'],cl=['#14A38B','#B4DCFC','#2F6BFF','#8B6CF0'];g=bars(v,lb,(x,k)=>cl[k],H,W,f)}
 h+=`<div class="card cperf"><div class="ch"><div><h2>Performance overview</h2><div class="big">${bal<0?'−':''}${nd(Math.abs(bal))}<small>${dec(bal)}</small> <span class="small" style="font-size:12px;font-weight:400">${bal<0?'short':'balance'} at end of period</span></div><div class="leg">${leg}</div></div><span class="pill d">${esc(plabel())}</span></div><div class="chartbox" id="chart">${g}</div></div>`;
 // donut by vertical
 const agg={};I.forEach(i=>ST[i].rows.forEach(r=>{const k=r.bu||'Not selected';agg[k]=(agg[k]||0)+(+r.amt||0)}));
 const tot=Object.values(agg).reduce((a,b)=>a+b,0),ent=Object.entries(agg).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]),R=62,CI=2*Math.PI*R;let off=0,arcs='';
 ent.forEach(([k,v])=>{const len=v/(tot||1)*CI;arcs+=`<circle class="tp" r="${R}" cx="85" cy="85" fill="none" stroke="${COL[k]||'#94A3B8'}" stroke-width="22" stroke-dasharray="${Math.max(0,len-2)} ${CI}" stroke-dashoffset="${-off}" transform="rotate(-90 85 85)" data-tip="<b>${esc(k)}</b>${f(v)}"/>`;off+=len});
 const pm=tot?Math.round((1-(agg['Not selected']||0)/tot)*100):0;
 h+=`<div class="card cdon"><div class="ch"><h2>Spend by vertical</h2></div><div class="big">${nd(tot)}<small>${dec(tot)}</small></div><div class="donutw"><svg width="170" height="170" viewBox="0 0 170 170"><circle r="${R}" cx="85" cy="85" fill="none" stroke="#EEF0F6" stroke-width="22"/>${arcs}</svg><div class="dc"><div><b>${pm}%</b><span>Mapped</span></div></div></div><div class="dl">${ent.length?ent.map(([k,v])=>`<div><span><span class="dot" style="background:${COL[k]||'#94A3B8'}"></span>${esc(k)}</span><b>${fk(v)}</b></div>`).join(''):'<div class="small">No spend split yet. Use Add month spend.</div>'}</div></div>`;
 // GST graph
 let run=0;const cg=I.map(i=>run+=C[i].t.g),gv=I.map(i=>C[i].t.g),pw=400,ph=210,gl=46,gr=10,gt=14,gb=26,gm=Math.max(...cg,1)*1.12,gY=v=>gt+(ph-gt-gb)*(1-v/gm),gbw=(pw-gl-gr)/I.length;
 let gg=`<svg viewBox="0 0 ${pw} ${ph}" width="100%">`;[0,.5,1].forEach(k=>{const v=gm/1.12*k;gg+=`<line x1="${gl}" x2="${pw-gr}" y1="${gY(v)}" y2="${gY(v)}" stroke="#EEF0F6" stroke-dasharray="3 3"/><text x="${gl-8}" y="${gY(v)+4}" font-size="11" text-anchor="end" fill="#6B7487">${Math.round(v/1000)}k</text>`});
 I.forEach((i,k)=>{const w=Math.min(40,gbw*.55),x=gl+k*gbw+(gbw-w)/2;gg+=`<rect x="${x}" y="${gY(gv[k])}" width="${w}" height="${Math.max(0,gY(0)-gY(gv[k]))}" rx="4" fill="#B4DCFC" data-m="${MONTHS[i]}" class="tp" data-tip="<b>${lab(i)}</b>GST ${f(gv[k])} · so far ${f(cg[k])}"/><text x="${x+w/2}" y="${ph-8}" font-size="11" text-anchor="middle" fill="#6B7487">${lab(i)}</text>`});
 if(I.length>1)gg+=`<path d="${I.map((_,k)=>(k?'L':'M')+(gl+k*gbw+gbw/2)+' '+gY(cg[k])).join(' ')}" fill="none" stroke="#2F6BFF" stroke-width="2.4"/>`;
 I.forEach((_,k)=>gg+=`<circle cx="${gl+k*gbw+gbw/2}" cy="${gY(cg[k])}" r="3.5" fill="#fff" stroke="#2F6BFF" stroke-width="2" class="tp" data-tip="<b>${lab(I[k])}</b>So far ${f(cg[k])}"/>`);
 h+=`<div class="card cgst"><div class="ch"><div><h2>GST spent</h2><div class="big">${nd(gs)}<small>${dec(gs)}</small></div></div></div><div class="leg"><span><span class="dot" style="background:#B4DCFC"></span>GST in the month</span><span><span class="dot" style="background:#2F6BFF"></span>GST in the period so far</span></div><div class="chartbox">${gg}</svg></div></div>`;
 // monthly report graph
 const MET={bal:['Wallet balance at the end of each month. A positive balance is carried forward, not a mismatch.',i=>C[i].bal,v=>v<0?'#E8756B':'#5BDDB7'],fund:['Money added to the wallet each month.',i=>FUNDV[i],()=>'#14A38B'],spend:['What Meta spent each month, GST included.',i=>C[i].t.t,()=>'#2F6BFF'],gap:['Funded minus spent in the month. Above zero adds to the balance, below zero uses it.',i=>r2(FUNDV[i]-C[i].t.t),v=>v<0?'#E8756B':'#5BDDB7']}[BM];
 h+=`<div class="card cbal"><div class="ch"><div><h2>Monthly report</h2><div class="small">${MET[0]}</div></div><select id="bm">${[['bal','Wallet balance'],['fund','Funded'],['spend','Spend with GST'],['gap','Funded minus spent']].map(([k,l])=>`<option value="${k}" ${BM===k?'selected':''}>${l}</option>`).join('')}</select></div><div class="chartbox">${bars(I.map(MET[1]),I.map(lab),MET[2],210,400,v=>(v<0?'−':'')+f(Math.abs(v)),I.map(i=>MONTHS[i]))}</div></div>`;
 // table
 h+=`<details class="card creptab" id="reptab"><summary style="cursor:pointer;font-weight:600">Monthly report table</summary><table style="margin-top:8px"><thead><tr><th>Month</th><th class="num">Funded</th><th class="num">Spend excl. GST</th><th class="num">GST</th><th class="num">Spend with GST</th><th class="num">Wallet balance</th><th class="num">GST to date</th><th>Split</th></tr></thead><tbody>${I.map(i=>{const x=C[i];return `<tr><td>${mlab(MONTHS[i])}</td><td class="num">${f(FUNDV[i])}</td><td class="num">${f(x.t.b)}</td><td class="num">${f(x.t.g)}</td><td class="num">${f(x.t.t)}</td><td class="num" style="color:${x.bal<0?'#C0392B':'#14A38B'}">${x.bal<0?'−':''}${f(Math.abs(x.bal))}</td><td class="num">${f(x.cg)}</td><td><span class="pill ${done(i)?'d':'pd'}">${done(i)?'Done':'Pending'}</span></td></tr>`}).join('')}</tbody></table></details></div>`;
 return h}
function main(){$('main').innerHTML=V==='list'?listHtml():dashHtml();save()}
// ---- Add month spend drawer ----
const opts=(l,v,ph)=>`<option value="">${ph}</option>`+l.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
let dirty=false;
function openDr(i){cur=i;$('ov').classList.add('on');$('dr').classList.add('on');drFull()}
function closeDr(){$('ov').classList.remove('on');$('dr').classList.remove('on')}
function drFull(){const s=ST[cur];
 $('dr').innerHTML=`<div class="ch"><h2>Add month spend</h2><button class="x" data-act="close" title="Close">×</button></div>
 <div class="row"><b>Month</b><select id="dmonth">${MONTHS.map((m,i)=>`<option value="${i}" ${i===cur?'selected':''}>${mlab(m)} ${done(i)?'✓':'· pending'}</option>`).join('')}</select><span><b>Top-ups</b> ${f(FUNDV[cur])}</span><span><b>GST rate %</b> <input class="rate" id="rate" value="${s.rate}"></span></div>
 <div class="row"><b>Meta spend excl. GST (from the Meta report)</b><input class="amt" id="spend" inputmode="decimal" value="${s.spend||''}" placeholder="0"></div>
 <table><thead><tr><th style="width:30%">Vertical</th><th style="width:30%">Department</th><th class="num">Amount incl. GST (₹)</th><th style="width:30px"></th></tr></thead><tbody>${s.rows.map((r,i)=>`<tr><td><select data-bu="${i}" class="${r.bu?'':'empty'}">${opts(BU,r.bu,'Select vertical')}</select></td><td><select data-dept="${i}" class="${r.dept?'':'empty'}">${opts(DEPT,r.dept,'Select department')}</select></td><td class="num"><input class="amt" data-amt="${i}" inputmode="decimal" value="${r.amt||''}" placeholder="0"></td><td><button class="x" data-del="${i}" title="Delete this split">×</button></td></tr>`).join('')}</tbody><tfoot id="foot"></tfoot></table>
 <div class="gbox"><div><b>GST included in this total</b> <span class="small" id="gnote"></span></div><div class="gl"><span>₹</span><input class="amt" id="gstin" inputmode="decimal"></div><div class="small">Spend excl. GST: <b id="basev"></b></div></div>
 <div class="row"><button class="btn g" data-act="addrow">＋ Add split</button></div>
 <div class="row"><span id="status"></span><button class="btn" data-act="save" id="save">Save month</button>${s.saved?'<button class="btn g" data-act="remove" style="color:#B42318">Clear this month</button>':''}<span class="small" id="saved"></span></div>
 <div class="small">Meta report total with GST for the month: <b id="acct"></b></div>`;
 drUpd()}
function drUpd(){const s=ST[cur],T=mTot(cur),ex=expTot(cur),spend=+s.spend||0;
 $('foot').innerHTML=`<tr><td colspan="2">Month total (incl. GST)</td><td class="num">${f(T.t)}</td><td></td></tr>`;
 const gi=$('gstin');if(root.activeElement!==gi)gi.value=T.g;
 $('gnote').textContent=hasG(s)?'(entered from the invoice)':'(estimated at '+s.rate+'% of the base; edit if the invoice differs)';
 $('basev').textContent=f(T.b);$('acct').textContent=f(ex)+' ('+f(spend)+' + GST '+f(r2(ex-spend))+')';
 const d=r2(ex-T.t),m=miss(cur);
 let msg=!spend?'<span class="warn">Enter Meta\'s spend for the month</span>':Math.abs(d)<0.05?'<span class="ok">✓ Matches the Meta report</span>':`<span class="bad">${f(Math.abs(d))} ${d>0?'not yet split':'over the Meta report'}</span>`;
 if(m)msg+=` <span class="warn">· ${m} row${m>1?'s need':' needs'} a vertical and department</span>`;
 $('status').innerHTML=msg;$('save').disabled=!spend||!!m||Math.abs(d)>=0.05;$('saved').textContent=s.saved&&!dirty?'Saved':'Not saved';
 if(V==='dash')main()}
async function saveMonth(){const s=ST[cur],btn=$('save');btn.disabled=true;
 try{await API.meta({m:MONTHS[cur],rate:s.rate,spend:+s.spend||0,gst:hasG(s)?+s.gst:null,rows:s.rows.map(r=>({bu:r.bu,dept:r.dept,amt:+r.amt||0}))});
  s.saved=true;dirty=false;const i=(DATA.META||[]).findIndex(x=>x.m===MONTHS[cur]);const row={m:MONTHS[cur],rate:s.rate,spend:+s.spend||0,gst:hasG(s)?+s.gst:null,rows:s.rows};if(i>=0)DATA.META[i]=row;else(DATA.META=DATA.META||[]).push(row);closeDr();main()}
 catch(e){alert('Could not save: '+(e.message||e));drUpd()}}
async function removeMonth(){try{await API.meta({m:MONTHS[cur],remove:true});ST[cur]={rate:18,spend:0,gst:null,saved:false,rows:[{bu:'',dept:'',amt:0}]};if(DATA.META)DATA.META=DATA.META.filter(x=>x.m!==MONTHS[cur]);dirty=false;closeDr();main()}catch(e){alert('Could not clear: '+(e.message||e))}}
// ---- events ----
root.getElementById('wal').innerHTML='<div id="main"></div><div class="ov" id="ov"></div><aside class="dr" id="dr"></aside><div class="tip" id="tip"></div>';
const num=v=>String(v).replace(/[₹,\s]/g,'');
root.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-act],[data-ptype],[data-del],[data-m]');if(!t)return;
 const d=t.dataset;
 if(d.ptype){setP(d.ptype);return}
 if(d.del!=null){const s=ST[cur];s.rows.splice(+d.del,1);if(!s.rows.length)s.rows.push({bu:'',dept:'',amt:0});s.saved=false;dirty=true;drFull();return}
 if(d.act==='open'){V='dash';main();return}
 if(d.act==='list'){V='list';main();return}
 if(d.act==='add'){openDr(P.type==='month'?MONTHS.indexOf(P.val):cur);return}
 if(d.act==='close'){closeDr();return}
 if(d.act==='addrow'){ST[cur].rows.push({bu:'',dept:'',amt:0});ST[cur].saved=false;dirty=true;drFull();return}
 if(d.act==='save'){saveMonth();return}
 if(d.act==='remove'){if(confirm('Clear the saved spend and split for this month?'))removeMonth();return}
 if(d.act==='table'){const r=root.getElementById('reptab');if(r){r.open=true;r.scrollIntoView({behavior:'smooth'})}return}
 if(d.m&&V==='dash'&&P.type!=='month'){P={type:'month',val:d.m};main()}});
$('ov').addEventListener('click',closeDr);
root.addEventListener('change',e=>{const t=e.target;
 if(t.id==='pval'){P.val=P.type==='month'?t.value:+t.value;main();return}
 if(t.id==='bm'){BM=t.value;main();return}
 if(t.id==='dmonth'){cur=+t.value;dirty=false;drFull();return}
 const d=t.dataset;if(d.bu!=null){ST[cur].rows[+d.bu].bu=t.value;t.classList.toggle('empty',!t.value);ST[cur].saved=false;dirty=true;drUpd()}
 else if(d.dept!=null){ST[cur].rows[+d.dept].dept=t.value;t.classList.toggle('empty',!t.value);ST[cur].saved=false;dirty=true;drUpd()}});
root.addEventListener('input',e=>{const t=e.target,d=t.dataset,s=ST[cur];
 if(d&&d.amt!=null){s.rows[+d.amt].amt=+num(t.value)||0;s.saved=false;dirty=true;drUpd()}
 else if(t.id==='rate'){s.rate=+t.value||0;s.gst=null;s.saved=false;dirty=true;drUpd()}
 else if(t.id==='spend'){s.spend=+num(t.value)||0;s.saved=false;dirty=true;drUpd()}
 else if(t.id==='gstin'){const v=num(t.value);s.gst=v===''?null:v;s.saved=false;dirty=true;drUpd()}});
root.addEventListener('mousemove',e=>{const tip=$('tip'),t=e.target.closest&&e.target.closest('[data-tip]');
 const ch=e.target.closest&&e.target.closest('#chart');
 if(ch&&CH&&!t){const svg=$('csvg');if(svg){const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*CH.W/r.width;let bk=0,bd=1e9;CH.I.forEach((_,k)=>{const dd=Math.abs(CH.X(k)-x);if(dd<bd){bd=dd;bk=k}});const bi=CH.I[bk],c=CH.C[bi],gd=$('guide');
  gd.setAttribute('x1',CH.X(bk));gd.setAttribute('x2',CH.X(bk));gd.style.display='';
  tip.innerHTML=`<b>${mlab(MONTHS[bi])}</b>Funded ${f(FUNDV[bi])}<br>Spent with GST ${f(c.t.t)}<br>GST ${f(c.t.g)}<br>Balance <b style="display:inline;color:${c.bal<0?'#C0392B':'#14A38B'}">${c.bal<0?'−':''}${f(Math.abs(c.bal))}</b>`;tip.style.display='block';tip.style.left=(e.clientX+14)+'px';tip.style.top=(e.clientY-20)+'px';return}}
 if(!t){tip.style.display='none';const g=$('guide');if(g)g.style.display='none';return}
 tip.innerHTML=t.dataset.tip;tip.style.display='block';tip.style.left=(e.clientX+14)+'px';tip.style.top=(e.clientY-20)+'px'});
root.addEventListener('mouseleave',()=>{$('tip').style.display='none'});
main();
return ()=>{};
}
