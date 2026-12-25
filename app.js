{
const $=id=>document.getElementById(id);
const C={up:'#00a862',dn:'#e4002b',e9:'#2f7cf6',e21:'#f39c12',e200:'#9b59b6',vw:'#00b8d4'};
let plines=[],viewKey='',alertsOn=false,lastAlert=null,audio=null,busy=false;

// remember choices in this browser
const KEYS=['symSel','tf','ha','e9','e21','e200','vw','pv','sg','buf','flt','news','strat'];
try{const s=JSON.parse(localStorage.getItem('jdlive')||'{}');KEYS.forEach(k=>{if(k in s){const e=$(k);if(e.type==='checkbox')e.checked=s[k];else e.value=s[k];}});}catch(e){}
function save(){try{const s={};KEYS.forEach(k=>{const e=$(k);s[k]=e.type==='checkbox'?e.checked:e.value;});localStorage.setItem('jdlive',JSON.stringify(s));}catch(e){}}

const chart=LightweightCharts.createChart($('chart'),{autoSize:true,
  layout:{background:{type:'solid',color:'transparent'},textColor:'#8a8a98',fontFamily:'Inter, system-ui, sans-serif'},
  grid:{vertLines:{color:'rgba(128,128,128,.12)'},horzLines:{color:'rgba(128,128,128,.12)'}},
  timeScale:{timeVisible:true,secondsVisible:false,borderColor:'rgba(128,128,128,.3)'},
  rightPriceScale:{borderColor:'rgba(128,128,128,.3)'},crosshair:{mode:0}});
const cs=chart.addCandlestickSeries({upColor:C.up,downColor:C.dn,wickUpColor:C.up,wickDownColor:C.dn,borderVisible:false});
const line=(c,s)=>chart.addLineSeries({color:c,lineWidth:2,lineStyle:s||0,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
const s9=line(C.e9),s21=line(C.e21),s200=line(C.e200),sv=line(C.vw,2),sRF=line('#00897b'),sRQ=line('#ff5fa2'),sX=Array.from({length:8},()=>line('#888'));
const isZP=()=>$('strat').value==='zp';
// Buttons under "Indicators" are built from the options of #strat, so a new indicator needs one new option.
function showTabs(){const st=$('strat');$('indN').textContent=st.selectedOptions[0].text;
  $('tabs').replaceChildren(...[...st.options].map((o,i)=>{const b=document.createElement('button'),m=document.createElement('small');
    b.type='button';b.setAttribute('aria-pressed',o.selected);b.textContent=`${i+1}. ${o.text}`;m.textContent=o.dataset.n||'';b.append(m);
    b.onclick=()=>{if(st.value===o.value)return;st.value=o.value;st.dispatchEvent(new Event('change'));showTabs();};return b;}));
  ['e9','e21','vw'].forEach(k=>$(k).closest('label').hidden=isZP());$('diy').hidden=!isZP();}
showTabs();

function ha(b){const o=[];b.forEach((x,i)=>{const c=(x.open+x.high+x.low+x.close)/4,op=i?(o[i-1].open+o[i-1].close)/2:(x.open+x.close)/2;o.push({time:x.time,open:op,close:c,high:Math.max(x.high,op,c),low:Math.min(x.low,op,c)});});return o;}
function ema(v,n){const k=2/(n+1),o=[];v.forEach((x,i)=>o.push(i?x*k+o[i-1]*(1-k):x));return o;}
function vwap(b){const o=[];let day=-1,pv=0,vs=0;for(const x of b){const d=Math.floor(x.time/86400);if(d!==day){day=d;pv=0;vs=0;}pv+=(x.high+x.low+x.close)/3*x.vol;vs+=x.vol;o.push(pv/vs);}return o;}
function pivots(daily){
  if(!daily||daily.length<2)return null;const {high:h,low:l,close:c}=daily[daily.length-2],P=(h+l+c)/3;
  return {R2:P+(h-l),R1:2*P-l,P,S1:2*P-h,S2:P-(h-l)};
}
const dp=()=>$('symSel').value==='BTC'?1:2;
const fx=v=>v==null||!isFinite(v)?'—':v.toFixed(dp());
function set(id,txt,color){const e=$(id);e.textContent=txt;e.style.color=color||'';}

function beep(){try{if(!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=880;o.connect(g);g.connect(audio.destination);g.gain.setValueAtTime(.2,audio.currentTime);o.start();o.stop(audio.currentTime+.4);}catch(e){}}
function notify(t){beep();try{if(Notification.permission==='granted')new Notification('JD Live Charts',{body:t});}catch(e){}}

const OFF=-new Date().getTimezoneOffset()*60,T=t=>t+OFF;
// ---------- signals + rule filters ----------
const MIN_RR=1.5,MAX_TRADES=2,MAX_SL=2,FLAT=0.0004;
const dayKey=t=>Math.floor(t/86400);
const pivFrom=d=>{const P=(d.h+d.l+d.c)/3;return [P+(d.h-d.l),2*P-d.l,P,2*P-d.h,P-(d.h-d.l)];};
function outcome(real,s){
  // TP1 hit -> half booked, SL moves to entry, rest runs to TP2
  const up=s.dir>0;let hit1=false,hit1At=0;
  for(let j=s.idx+1;j<real.length;j++){const x=real[j];
    const stop=hit1?s.entry:s.sl;
    if(up?x.low<=stop:x.high>=stop)return hit1?{res:'W1',exit:j,tp1At:hit1At}:{res:'L',exit:j};
    if(!hit1&&(up?x.high>=s.tp:x.low<=s.tp)){hit1=true;hit1At=j;}
    if(hit1&&(up?x.high>=s.tp2:x.low<=s.tp2))return {res:'W2',exit:j,tp1At:hit1At};}
  return {res:hit1?'tp1':'open',exit:Infinity,tp1At:hit1?hit1At:0};
}
const ptsOf=t=>{const a=Math.abs(t.tp-t.entry),b=Math.abs(t.tp2-t.entry);
  return t.res==='W2'?(a+b)/2:t.res==='W1'?a/2:t.res==='L'?-Math.abs(t.entry-t.sl):null;};
const isWin=r=>r==='W1'||r==='W2';
function newsTs(){
  const v=$('news').value;if(!v)return null;const [hh,mm]=v.split(':').map(Number);
  const d=new Date();d.setHours(hh,mm,0,0);return Math.floor(d.getTime()/1000);
}
// ---------- settings of the DIY builder (remembered in this browser) ----------
const Z={lead:'rf',on:{rqk:1},t:{},p:{},exp:3,alt:true};
try{Object.assign(Z,JSON.parse(localStorage.getItem('jddiy')||'{}'));if(!DIY.I[Z.lead])Z.lead='rf';}catch(e){}
function zpPanel(){const el=(t,p,...k)=>{const e=Object.assign(document.createElement(t),p||{});e.append(...k);return e;};
  const ch=()=>{try{localStorage.setItem('jddiy',JSON.stringify(Z));}catch(e){}lastAlert=null;leg();if(lastData)draw(lastData);};
  const cfg=k=>{const Q=DIY.pars(k),t=type(k);if(!t&&!Q.length)return '';return el('div',{className:'pr'},t,...Q.map((q,i)=>{const n=el('input',{type:'number',step:q.f?'any':1,value:(Z.p[k]||[])[i]??q.d,onchange:()=>{let v=+n.value;if(!(v>0))v=q.d;if(!q.f)v=Math.min(500,Math.max(1,Math.round(v)));n.value=v;(Z.p[k]=Z.p[k]||[])[i]=v;ch();}});return el('label',{},q.n,n);}));};
  const type=k=>{const T=DIY.I[k][1];if(!T)return '';const s=el('select',{onchange:()=>{Z.t[k]=+s.value;ch();zpPanel();}},...T.map((n,i)=>el('option',{value:i,textContent:n})));s.value=Z.t[k]||0;s.setAttribute('aria-label',DIY.I[k][0]+' type');return s;};
  const lead=el('select',{onchange:()=>{Z.lead=lead.value;ch();zpPanel();}},...Object.entries(DIY.I).filter(([,v])=>!v[3]).map(([k,v])=>el('option',{value:k,textContent:v[0]})));lead.value=Z.lead;
  const ex=el('input',{type:'number',min:1,max:20,value:Z.exp,onchange:()=>{Z.exp=Math.min(20,Math.max(1,Math.round(+ex.value)||3));ex.value=Z.exp;ch();}});
  const al=el('input',{type:'checkbox',checked:Z.alt,onchange:()=>{Z.alt=al.checked;ch();}});
  const names=Object.keys(DIY.I).filter(k=>Z.on[k]).map(k=>DIY.I[k][0]).join(', ')||'none';
  const rst=el('button',{type:'button',className:'btn',textContent:'Back to script defaults',onclick:()=>{Object.assign(Z,{lead:'rf',on:{rqk:1},t:{},p:{},exp:3,alt:true});ch();zpPanel();}});
  $('diy').replaceChildren(el('h3',{},'1. Main signal'),el('p',{},'This one gives the BUY or SELL. Only one can be chosen.'),el('label',{},'Main signal ',lead),cfg(Z.lead),el('label',{},'Wait candles ',ex),el('label',{},al,' Alternate BUY / SELL'),
    el('h3',{},'2. Confirmation filters'),el('p',{},'Every filter you tick must agree with the main signal, or there is no trade. RQK is ticked at the start because the original script has it on; untick it if you do not want it.'),el('p',{id:'cfN'},'Now on: '+names),
    el('div',{className:'cfs'},...Object.keys(DIY.I).map(k=>{const c=el('input',{type:'checkbox',checked:!!Z.on[k],onchange:()=>{if(c.checked)Z.on[k]=1;else delete Z.on[k];ch();zpPanel();}});return el('div',{className:'cf'},el('label',{},c,' '+DIY.I[k][0]),Z.on[k]?cfg(k):'');})),rst);}
const short=k=>{const n=DIY.I[k][0],m=n.match(/\(([A-Za-z]+)\)/);return m?m[1]:n;};
function leg(){const f=Object.keys(DIY.I).filter(k=>Z.on[k]).map(short),n=$('strat').selectedOptions[0].text;$('dlgT').textContent=n;
  $('leg').textContent='⚙ '+n+(isZP()?' · '+[short(Z.lead),...f.slice(0,2)].join(' + ')+(f.length>2?' + '+(f.length-2)+' more':''):'');}
const zKey=()=>{let h=7;for(const c of JSON.stringify([Z.lead,Object.keys(Z.on).sort(),Object.entries(Z.t).filter(([k,v])=>v&&(k===Z.lead||Z.on[k])).sort(),Object.entries(Z.p).filter(([k])=>k===Z.lead||Z.on[k]).sort(),Z.exp,Z.alt]))h=(h*31+c.charCodeAt(0))>>>0;return '_diy'+h.toString(36);};

function signals(real,h,e9,vw,e200,daily,buf,on,zpSig){
  const days=new Map();
  for(const x of real){const k=dayKey(x.time),y=days.get(k);if(!y)days.set(k,{h:x.high,l:x.low,c:x.close});else{y.h=Math.max(y.h,x.high);y.l=Math.min(y.l,x.low);y.c=x.close;}}
  for(const x of (daily||[]))days.set(dayKey(x.time),{h:x.high,l:x.low,c:x.close});
  const nt=newsTs(),acc=[],skipped=[];let pend=null;
  for(let i=1;i<h.length-1;i++){            // last candle is still forming
    if(zpSig){if(!zpSig[i])continue;pend={dir:zpSig[i]};}else{
    if(e9[i-1]<=vw[i-1]&&e9[i]>vw[i]){pend={dir:1,n:0,i};continue;}
    if(e9[i-1]>=vw[i-1]&&e9[i]<vw[i]){pend={dir:-1,n:0,i};continue;}
    if(!pend)continue;
    if((pend.dir>0)!==(h[i].close>h[i].open)){pend.n=0;continue;}
    if(++pend.n<2)continue;}
    const x=real[i],a=real[i-1],up=pend.dir>0,k=dayKey(x.time),pd=days.get(k-1),lv=pd?pivFrom(pd):[];
    const entry=zpSig?x.close:(x.open+x.close)/2,sl=up?Math.min(x.low,a.low)-buf:Math.max(x.high,a.high)+buf;
    const cand=(up?lv.filter(v=>v>entry).sort((a,b)=>a-b):lv.filter(v=>v<entry).sort((a,b)=>b-a));
    const tp=cand.length?cand[0]:NaN,gap=Math.abs(tp-entry)*0.5,far=cand.slice(1).find(v=>Math.abs(v-tp)>=gap),tp2=far!==undefined?far:(isFinite(tp)?tp+(tp-entry):NaN);
    const rr=isFinite(tp)?Math.abs(tp-entry)/Math.abs(entry-sl):NaN;
    const s={dir:pend.dir,time:x.time,idx:i,entry,sl,tp,tp2,rr,day:k};pend=null;
    let why='';
    if(on){
      const today=acc.filter(t=>t.day===k);
      if(up!==(x.close>e200[i]))why='against the EMA 200 trend';
      else if(Math.abs(vw[i]-vw[Math.max(0,i-10)])<x.close*FLAT)why='VWAP is flat (sideways market)';
      else if(!(rr>=MIN_RR))why=isFinite(rr)?'reward:risk '+rr.toFixed(1)+' is below '+MIN_RR:'no pivot target ahead';
      else if(acc.some(t=>t.exit>=i))why='a trade is already open';
      else if(today.filter(t=>t.res==='L'&&t.exit<i).length>=MAX_SL)why=MAX_SL+' stop losses already today';
      else if(today.length>=MAX_TRADES)why=MAX_TRADES+' trades already today';
      else if(nt&&Math.abs(x.time-nt)<=1800)why='within 30 min of the news time';
    }
    if(why){s.why=why;skipped.push(s);}else{Object.assign(s,outcome(real,s));acc.push(s);}
  }
  return {acc,skipped};
}

const fmtT=t=>new Date(t*1000).toLocaleString([], {day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
function draw(data){
  const b=data.bars,n=b.length;if(!n)return;
  const h=ha(b);
  cs.setData(($('ha').checked?h:b).map(x=>({time:T(x.time),open:x.open,high:x.high,low:x.low,close:x.close})));
  const cl=b.map(x=>x.close),E9=ema(cl,9),E21=ema(cl,21),E200=ema(cl,200),V=vwap(b);
  const put=(s,v,on)=>s.setData(on?b.map((x,i)=>isFinite(v[i])?{time:T(x.time),value:v[i]}:{time:T(x.time)}):[]);
  put(s9,E9,$('e9').checked&&!isZP());put(s21,E21,$('e21').checked&&!isZP());put(s200,E200,$('e200').checked);put(sv,V,$('vw').checked&&!isZP());
  plines.forEach(p=>cs.removePriceLine(p));plines=[];
  const pv=pivots(data.daily);
  if(pv&&$('pv').checked)for(const[k,v]of Object.entries(pv))plines.push(cs.createPriceLine({price:v,color:k==='P'?'#888':k[0]==='R'?C.dn:C.up,lineWidth:1,lineStyle:2,axisLabelVisible:true,title:k}));
  const on=$('flt').checked,zp=isZP()?DIY.calc(b,Z):null,sg=signals(b,h,E9,V,E200,data.daily,+$('buf').value||0,on,zp&&zp.sig);
  put(sRF,zp&&zp.f,!!(zp&&zp.f));put(sRQ,zp&&zp.k,!!(zp&&zp.k));
  $('enL').textContent=zp?'Entry (close of signal candle)':'Entry (mid of real candle)';
  sX.forEach((q,i)=>{const o=zp&&zp.over[i];if(o)q.applyOptions({color:o[1]});put(q,o&&o[0],!!o);});
  leg();$('dash').hidden=!zp;if(zp)$('dashB').innerHTML=zp.dash.map(r=>`<tr><td>${r[0]}${r[3]?' (main)':''}</td><td style="color:${C.up}">${r[1]?'✓':'–'}</td><td style="color:${C.dn}">${r[2]?'✓':'–'}</td></tr>`).join('');
  const mk=sg.acc.map(s=>{const up=s.dir>0;return {time:T(s.time),position:up?'belowBar':'aboveBar',color:up?C.up:C.dn,shape:up?'arrowUp':'arrowDown',text:(up?'BUY':'SELL')+(s.res==='W2'?' ✓✓':s.res==='W1'?' ✓':s.res==='L'?' ✗':'')};});
  if(on)for(const s of sg.skipped)mk.push({time:T(s.time),position:s.dir>0?'belowBar':'aboveBar',color:'#9a9aa8',shape:'circle',size:0.6});
  mk.sort((a,b)=>a.time-b.time);
  cs.setMarkers($('sg').checked?mk:[]);
  const run=sg.acc[sg.acc.length-1];
  if(run&&(run.res==='open'||run.res==='tp1')){
    const be=run.res==='tp1',L1=(price,color,title,style)=>plines.push(cs.createPriceLine({price,color,lineWidth:2,lineStyle:style,axisLabelVisible:true,title}));
    L1(run.entry,'#2f7cf6',(run.dir>0?'BUY ':'SELL ')+'Entry',0);
    L1(be?run.entry:run.sl,C.dn,be?'SL → Entry':'SL',0);
    if(isFinite(run.tp))L1(run.tp,C.up,be?'TP1 ✓':'TP1',be?2:0);
    if(isFinite(run.tp2))L1(run.tp2,C.up,'TP2',be?0:2);
  }
  const view=$('symSel').value+$('tf').value,key=view+(zp?zKey():'')+(on?'':'_raw');
  if(view!==viewKey){chart.timeScale().setVisibleLogicalRange({from:Math.max(0,n-140),to:n+4});viewKey=view;}

  const L=b[n-1];
  set('sym',data.source||'');set('price',fx(L.close));
  const ch=L.close-L.open;set('chg',(ch>=0?'+':'')+ch.toFixed(dp())+' this candle',ch>=0?C.up:C.dn);
  set('v9',fx(E9[n-1]));set('v21',fx(E21[n-1]));set('v200',fx(E200[n-1]));set('vv',fx(V[n-1]));
  const upT=L.close>E200[n-1];set('trend',upT?'Above · bullish':'Below · bearish',upT?C.up:C.dn);
  const W=sg.acc.filter(s=>isWin(s.res)).length,Lo=sg.acc.filter(s=>s.res==='L').length;
  set('stat',W+Lo?`${W} win · ${Lo} loss · ${Math.round(100*W/(W+Lo))}%`:'No closed trades');
  const td=sg.acc.filter(s=>s.day===dayKey(L.time));
  set('today',`${td.length}/${MAX_TRADES} trades · ${td.filter(s=>s.res==='L').length}/${MAX_SL} SL`,td.length>=MAX_TRADES||td.filter(s=>s.res==='L').length>=MAX_SL?C.dn:'');


  // ---- last 5 trades history (kept in this browser so it stays across days) ----
  let hist=[];try{hist=JSON.parse(localStorage.getItem('jdhist_'+key)||'[]');}catch(e){}
  const byT=new Map(hist.map(t=>[t.time,t]));
  for(const s of sg.acc)byT.set(s.time,{time:s.time,dir:s.dir,entry:s.entry,sl:s.sl,tp:s.tp,tp2:s.tp2,res:s.res});
  hist=[...byT.values()].sort((a,b)=>a.time-b.time).slice(-20);
  try{localStorage.setItem('jdhist_'+key,JSON.stringify(hist));}catch(e){}
  const last5=hist.slice(-5).reverse();
  $('histB').innerHTML=last5.length?last5.map(t=>{const up=t.dir>0,pts=ptsOf(t);
    const r=t.res==='W2'?'✓✓ TP2 +'+pts.toFixed(dp()):t.res==='W1'?'✓ TP1 +'+pts.toFixed(dp()):t.res==='L'?'✗ '+pts.toFixed(dp()):t.res==='tp1'?'TP1 ✓, running':'running';
    const c=isWin(t.res)||t.res==='tp1'?C.up:t.res==='L'?C.dn:'';
    const dt=new Date(t.time*1000);
    return `<tr><td>${dt.toLocaleDateString([], {day:'2-digit',month:'short'})}<br>${dt.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</td><td style="color:${up?C.up:C.dn};font-weight:700">${up?'BUY':'SELL'}</td><td>${fx(t.entry)}</td><td>${fx(t.sl)}<br>${isFinite(t.tp)?fx(t.tp):'—'} / ${isFinite(t.tp2)?fx(t.tp2):'—'}</td><td style="color:${c};font-weight:700">${r}</td></tr>`;}).join(''):'<tr><td colspan="5">No trades yet on this symbol and timeframe.</td></tr>';
  const s=sg.acc[sg.acc.length-1],box=$('sig'),sk=sg.skipped[sg.skipped.length-1];
  const skTxt=on&&sk&&(!s||sk.time>s.time)?`Last skipped: ${sk.dir>0?'BUY':'SELL'} at ${fmtT(sk.time)}, ${sk.why}.`:'';
  if(!s){set('sigT','No signal yet');['en','sl','tp','tp2','rr'].forEach(i=>set(i,'—'));set('sigW',skTxt);box.style.borderColor='';return;}
  const up=s.dir>0,state=s.res==='W2'?' · TP2 hit ✓✓':s.res==='W1'?' · TP1 hit, rest closed at entry ✓':s.res==='L'?' · stop hit ✗':s.res==='tp1'?' · TP1 hit ✓, SL moved to entry, running to TP2':' · running';
  set('sigT',(up?'BUY':'SELL')+' · '+fmtT(s.time)+state,up?C.up:C.dn);box.style.borderColor=up?C.up:C.dn;
  set('en',fx(s.entry));set('sl',fx(s.sl));set('tp',isFinite(s.tp)?fx(s.tp):'—');set('tp2',isFinite(s.tp2)?fx(s.tp2):'—');set('sl',s.res==='tp1'?fx(s.entry)+' (moved)':fx(s.sl));set('rr',isFinite(s.rr)?'1 : '+s.rr.toFixed(1):'—');
  set('sigW',(on?'Passed all rule filters. Place SL with the entry. When TP1 is hit, book half and move SL to entry; let the rest run to TP2. ':'Filters are off: check trend and R:R yourself. ')+skTxt);
  document.title=fx(L.close)+' · JD Charts';
  const fresh=s.idx>=n-3,id=key+s.time;
  if(alertsOn&&fresh&&lastAlert!==null&&lastAlert!==id)notify(`${zp?zp.name+' ':''}${up?'BUY':'SELL'} ${$('symSel').selectedOptions[0].text} ${$('tf').value} · Entry ${fx(s.entry)} · SL ${fx(s.sl)} · TP1 ${isFinite(s.tp)?fx(s.tp):'—'} · TP2 ${isFinite(s.tp2)?fx(s.tp2):'—'}`);
  if(lastAlert===null||lastAlert!==id)lastAlert=id;
}
// ---------- end signals ----------

let lastData=null,srcIdx={GOLD:0,BTC:0},ticks=0;
const BYBIT_IV={'1m':'1','5m':'5','15m':'15','1h':'60','4h':'240','1d':'D'};
const toBars=rows=>rows.map(k=>({time:Math.floor(+k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4],vol:(+k[5])||1}));
const SOURCES={
  GOLD:[
    {name:'Binance · XAUUSDT perp',url:(tf,n)=>`https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=${tf}&limit=${n}`,parse:j=>toBars(j)},
    {name:'Binance · PAXG (gold token)',url:(tf,n)=>`https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${tf}&limit=${Math.min(n,1000)}`,parse:j=>toBars(j)}],
  BTC:[
    {name:'Binance · BTCUSDT perp',url:(tf,n)=>`https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=${tf}&limit=${n}`,parse:j=>toBars(j)},
    {name:'Bybit · BTCUSDT perp',url:(tf,n)=>`https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=${BYBIT_IV[tf]}&limit=${Math.min(n,1000)}`,parse:j=>toBars(j.result.list.slice().reverse())}]
};
async function get(sym,tf,n){
  const list=SOURCES[sym];let err='';
  for(let k=0;k<list.length;k++){
    const i=(srcIdx[sym]+k)%list.length,s=list[i];
    try{const r=await fetch(s.url(tf,n),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);
      const b=s.parse(await r.json());if(!b.length)throw new Error('no data');srcIdx[sym]=i;return {bars:b,source:s.name};}
    catch(e){err+=s.name+': '+e.message+'. ';}
  }
  throw new Error(err);
}
async function loadFull(){
  const sym=$('symSel').value,tf=$('tf').value;
  const [a,d]=await Promise.all([get(sym,tf,1500),get(sym,'1d',3)]);
  if(sym!==$('symSel').value||tf!==$('tf').value)return;
  lastData={bars:a.bars,daily:d.bars,source:a.source,key:sym+tf};
}
async function quick(){
  const sym=$('symSel').value,tf=$('tf').value;
  const a=await get(sym,tf,2);
  if(!lastData||lastData.key!==sym+tf)return;
  const b=lastData.bars;
  for(const x of a.bars){const L=b[b.length-1];if(x.time===L.time)b[b.length-1]=x;else if(x.time>L.time)b.push(x);}
  if(b.length>1600)b.splice(0,b.length-1600);
}
async function poll(full){
  if(busy)return;busy=true;
  try{
    if(full||!lastData||lastData.key!==$('symSel').value+$('tf').value||++ticks%30===0)await loadFull();else await quick();
    if(lastData){draw(lastData);$('msg').textContent='Live · '+lastData.source+' · '+new Date().toLocaleTimeString();}
  }catch(e){$('msg').textContent='⚠ Could not load prices. '+e.message+' Check your internet.';}
  busy=false;
}

zpPanel();leg();
$('leg').onclick=()=>$('dlg').showModal();$('dlgX').onclick=()=>$('dlg').close();$('dlg').onclick=e=>{if(e.target===$('dlg'))$('dlg').close();};
document.querySelectorAll('#ctl select:not(#diy *),#ctl input:not(#diy *)').forEach(e=>e.addEventListener('change',()=>{save();
  if(e.id==='symSel'||e.id==='tf'){lastAlert=null;busy=false;poll(true);}else{if(e.id==='strat')lastAlert=null;if(lastData)draw(lastData);}}));
$('alertBtn').addEventListener('click',async()=>{
  try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();await audio.resume();}catch(e){}
  try{if('Notification' in window&&Notification.permission!=='granted')await Notification.requestPermission();}catch(e){}
  alertsOn=!alertsOn;$('alertBtn').textContent=alertsOn?'Alerts on ✓':'Turn on alerts';if(alertsOn)beep();
});

poll(true);setInterval(()=>poll(false),2000);
}
