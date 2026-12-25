{
const $=id=>document.getElementById(id);
const C={up:'#00a862',dn:'#e4002b',e9:'#2f7cf6',e21:'#f39c12',e200:'#9b59b6',vw:'#00b8d4'};
let plines=[],viewKey='',alertsOn=false,lastAlert=null,audio=null,busy=false;

// remember choices in this browser
const KEYS=['symSel','tf','ha','e9','e21','e200','vw','pv','sg','buf','flt','news'];
try{const s=JSON.parse(localStorage.getItem('jdlive')||'{}');KEYS.forEach(k=>{if(k in s){const e=$(k);if(e.type==='checkbox')e.checked=s[k];else e.value=s[k];}});}catch(e){}
function save(){try{const s={};KEYS.forEach(k=>{const e=$(k);s[k]=e.type==='checkbox'?e.checked:e.value;});localStorage.setItem('jdlive',JSON.stringify(s));}catch(e){}}

const chart=LightweightCharts.createChart($('chart'),{autoSize:true,
  layout:{background:{type:'solid',color:'transparent'},textColor:'#8a8a98',fontFamily:'Inter, system-ui, sans-serif'},
  grid:{vertLines:{color:'rgba(128,128,128,.12)'},horzLines:{color:'rgba(128,128,128,.12)'}},
  timeScale:{timeVisible:true,secondsVisible:false,borderColor:'rgba(128,128,128,.3)'},
  rightPriceScale:{borderColor:'rgba(128,128,128,.3)'},crosshair:{mode:0}});
const cs=chart.addCandlestickSeries({upColor:C.up,downColor:C.dn,wickUpColor:C.up,wickDownColor:C.dn,borderVisible:false});
const line=(c,s)=>chart.addLineSeries({color:c,lineWidth:2,lineStyle:s||0,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
const s9=line(C.e9),s21=line(C.e21),s200=line(C.e200),sv=line(C.vw,2);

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
  const up=s.dir>0;
  for(let j=s.idx+1;j<real.length;j++){const x=real[j];
    if(up?x.low<=s.sl:x.high>=s.sl)return {res:'L',exit:j};
    if(isFinite(s.tp)&&(up?x.high>=s.tp:x.low<=s.tp))return {res:'W',exit:j};}
  return {res:'open',exit:Infinity};
}
function newsTs(){
  const v=$('news').value;if(!v)return null;const [hh,mm]=v.split(':').map(Number);
  const d=new Date();d.setHours(hh,mm,0,0);return Math.floor(d.getTime()/1000);
}
function signals(real,h,e9,vw,e200,daily,buf,on){
  const days=new Map();
  for(const x of real){const k=dayKey(x.time),y=days.get(k);if(!y)days.set(k,{h:x.high,l:x.low,c:x.close});else{y.h=Math.max(y.h,x.high);y.l=Math.min(y.l,x.low);y.c=x.close;}}
  for(const x of (daily||[]))days.set(dayKey(x.time),{h:x.high,l:x.low,c:x.close});
  const nt=newsTs(),acc=[],skipped=[];let pend=null;
  for(let i=1;i<h.length-1;i++){            // last candle is still forming
    if(e9[i-1]<=vw[i-1]&&e9[i]>vw[i]){pend={dir:1,n:0,i};continue;}
    if(e9[i-1]>=vw[i-1]&&e9[i]<vw[i]){pend={dir:-1,n:0,i};continue;}
    if(!pend)continue;
    if((pend.dir>0)!==(h[i].close>h[i].open)){pend.n=0;continue;}
    if(++pend.n<2)continue;
    const x=real[i],a=real[i-1],up=pend.dir>0,k=dayKey(x.time),pd=days.get(k-1),lv=pd?pivFrom(pd):[];
    const entry=(x.open+x.close)/2,sl=up?Math.min(x.low,a.low)-buf:Math.max(x.high,a.high)+buf;
    const cand=up?lv.filter(v=>v>entry):lv.filter(v=>v<entry);
    const tp=cand.length?(up?Math.min(...cand):Math.max(...cand)):NaN;
    const rr=isFinite(tp)?Math.abs(tp-entry)/Math.abs(entry-sl):NaN;
    const s={dir:pend.dir,time:x.time,idx:i,entry,sl,tp,rr,day:k};pend=null;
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
  const put=(s,v,on)=>s.setData(on?b.map((x,i)=>({time:T(x.time),value:v[i]})):[]);
  put(s9,E9,$('e9').checked);put(s21,E21,$('e21').checked);put(s200,E200,$('e200').checked);put(sv,V,$('vw').checked);
  plines.forEach(p=>cs.removePriceLine(p));plines=[];
  const pv=pivots(data.daily);
  if(pv&&$('pv').checked)for(const[k,v]of Object.entries(pv))plines.push(cs.createPriceLine({price:v,color:k==='P'?'#888':k[0]==='R'?C.dn:C.up,lineWidth:1,lineStyle:2,axisLabelVisible:true,title:k}));
  const on=$('flt').checked,sg=signals(b,h,E9,V,E200,data.daily,+$('buf').value||0,on);
  const mk=sg.acc.map(s=>{const up=s.dir>0;return {time:T(s.time),position:up?'belowBar':'aboveBar',color:up?C.up:C.dn,shape:up?'arrowUp':'arrowDown',text:(up?'BUY':'SELL')+(s.res==='W'?' ✓':s.res==='L'?' ✗':'')};});
  if(on)for(const s of sg.skipped)mk.push({time:T(s.time),position:s.dir>0?'belowBar':'aboveBar',color:'#9a9aa8',shape:'circle',size:0.6});
  mk.sort((a,b)=>a.time-b.time);
  cs.setMarkers($('sg').checked?mk:[]);
  const key=$('symSel').value+$('tf').value;
  if(key!==viewKey){chart.timeScale().setVisibleLogicalRange({from:Math.max(0,n-140),to:n+4});viewKey=key;}

  const L=b[n-1];
  set('sym',data.source||'');set('price',fx(L.close));
  const ch=L.close-L.open;set('chg',(ch>=0?'+':'')+ch.toFixed(dp())+' this candle',ch>=0?C.up:C.dn);
  set('v9',fx(E9[n-1]));set('v21',fx(E21[n-1]));set('v200',fx(E200[n-1]));set('vv',fx(V[n-1]));
  const upT=L.close>E200[n-1];set('trend',upT?'Above · bullish':'Below · bearish',upT?C.up:C.dn);
  const W=sg.acc.filter(s=>s.res==='W').length,Lo=sg.acc.filter(s=>s.res==='L').length;
  set('stat',W+Lo?`${W} win · ${Lo} loss · ${Math.round(100*W/(W+Lo))}%`:'No closed trades');
  const td=sg.acc.filter(s=>s.day===dayKey(L.time));
  set('today',`${td.length}/${MAX_TRADES} trades · ${td.filter(s=>s.res==='L').length}/${MAX_SL} SL`,td.length>=MAX_TRADES||td.filter(s=>s.res==='L').length>=MAX_SL?C.dn:'');


  // ---- last 5 trades history (kept in this browser so it stays across days) ----
  let hist=[];try{hist=JSON.parse(localStorage.getItem('jdhist_'+key)||'[]');}catch(e){}
  const byT=new Map(hist.map(t=>[t.time,t]));
  for(const s of sg.acc)byT.set(s.time,{time:s.time,dir:s.dir,entry:s.entry,sl:s.sl,tp:s.tp,res:s.res});
  hist=[...byT.values()].sort((a,b)=>a.time-b.time).slice(-20);
  try{localStorage.setItem('jdhist_'+key,JSON.stringify(hist));}catch(e){}
  const last5=hist.slice(-5).reverse();
  $('histB').innerHTML=last5.length?last5.map(t=>{const up=t.dir>0,pts=t.res==='W'?Math.abs(t.tp-t.entry):t.res==='L'?-Math.abs(t.entry-t.sl):null;
    const r=t.res==='W'?'✓ +'+pts.toFixed(dp()):t.res==='L'?'✗ '+pts.toFixed(dp()):'running';
    const c=t.res==='W'?C.up:t.res==='L'?C.dn:'';
    const dt=new Date(t.time*1000);
    return `<tr><td>${dt.toLocaleDateString([], {day:'2-digit',month:'short'})}<br>${dt.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</td><td style="color:${up?C.up:C.dn};font-weight:700">${up?'BUY':'SELL'}</td><td>${fx(t.entry)}</td><td>${fx(t.sl)}<br>${isFinite(t.tp)?fx(t.tp):'—'}</td><td style="color:${c};font-weight:700">${r}</td></tr>`;}).join(''):'<tr><td colspan="5">No trades yet on this symbol and timeframe.</td></tr>';
  const s=sg.acc[sg.acc.length-1],box=$('sig'),sk=sg.skipped[sg.skipped.length-1];
  const skTxt=on&&sk&&(!s||sk.time>s.time)?`Last skipped: ${sk.dir>0?'BUY':'SELL'} at ${fmtT(sk.time)}, ${sk.why}.`:'';
  if(!s){set('sigT','No signal yet');['en','sl','tp','rr'].forEach(i=>set(i,'—'));set('sigW',skTxt);box.style.borderColor='';return;}
  const up=s.dir>0,state=s.res==='W'?' · target hit ✓':s.res==='L'?' · stop hit ✗':' · running';
  set('sigT',(up?'BUY':'SELL')+' · '+fmtT(s.time)+state,up?C.up:C.dn);box.style.borderColor=up?C.up:C.dn;
  set('en',fx(s.entry));set('sl',fx(s.sl));set('tp',isFinite(s.tp)?fx(s.tp):'—');set('rr',isFinite(s.rr)?'1 : '+s.rr.toFixed(1):'—');
  set('sigW',(on?'Passed all rule filters. Place SL with the entry and do not move it. ':'Filters are off: check trend and R:R yourself. ')+skTxt);
  document.title=fx(L.close)+' · JD Charts';
  const fresh=s.idx>=n-3,id=key+s.time;
  if(alertsOn&&fresh&&lastAlert!==null&&lastAlert!==id)notify(`${up?'BUY':'SELL'} ${$('symSel').selectedOptions[0].text} ${$('tf').value} · Entry ${fx(s.entry)} · SL ${fx(s.sl)} · TP ${isFinite(s.tp)?fx(s.tp):'—'}`);
  if(lastAlert===null||lastAlert!==id)lastAlert=id;
}
// ---------- end signals ----------

let lastData=null,srcIdx={GOLD:0,BTC:0},ticks=0;
const BYBIT_IV={'1m':'1','5m':'5','15m':'15','1h':'60','4h':'240','1d':'D'};
const toBars=rows=>rows.map(k=>({time:Math.floor(+k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4],vol:(+k[5])||1}));
const SOURCES={
  GOLD:[
    {name:'Binance · XAUUSDT perp',url:(tf,n)=>`https://fapi.binance.com/fapi/v1/klines?symbol=XAUUSDT&interval=${tf}&limit=${n}`,parse:j=>toBars(j)},
    {name:'Binance · PAXG (gold token)',url:(tf,n)=>`https://api.binance.com/api/v3/klines?symbol=PAXGUSDT&interval=${tf}&limit=${n}`,parse:j=>toBars(j)}],
  BTC:[
    {name:'Binance · BTCUSDT perp',url:(tf,n)=>`https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=${tf}&limit=${n}`,parse:j=>toBars(j)},
    {name:'Bybit · BTCUSDT perp',url:(tf,n)=>`https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=${BYBIT_IV[tf]}&limit=${n}`,parse:j=>toBars(j.result.list.slice().reverse())}]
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
  const [a,d]=await Promise.all([get(sym,tf,500),get(sym,'1d',3)]);
  if(sym!==$('symSel').value||tf!==$('tf').value)return;
  lastData={bars:a.bars,daily:d.bars,source:a.source,key:sym+tf};
}
async function quick(){
  const sym=$('symSel').value,tf=$('tf').value;
  const a=await get(sym,tf,2);
  if(!lastData||lastData.key!==sym+tf)return;
  const b=lastData.bars;
  for(const x of a.bars){const L=b[b.length-1];if(x.time===L.time)b[b.length-1]=x;else if(x.time>L.time)b.push(x);}
  if(b.length>600)b.splice(0,b.length-600);
}
async function poll(full){
  if(busy)return;busy=true;
  try{
    if(full||!lastData||lastData.key!==$('symSel').value+$('tf').value||++ticks%30===0)await loadFull();else await quick();
    if(lastData){draw(lastData);$('msg').textContent='Live · '+lastData.source+' · '+new Date().toLocaleTimeString();}
  }catch(e){$('msg').textContent='⚠ Could not load prices. '+e.message+' Check your internet.';}
  busy=false;
}

document.querySelectorAll('#ctl select,#ctl input').forEach(e=>e.addEventListener('change',()=>{save();
  if(e.id==='symSel'||e.id==='tf'){lastAlert=null;busy=false;poll(true);}else if(lastData)draw(lastData);}));
$('alertBtn').addEventListener('click',async()=>{
  try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();await audio.resume();}catch(e){}
  try{if('Notification' in window&&Notification.permission!=='granted')await Notification.requestPermission();}catch(e){}
  alertsOn=!alertsOn;$('alertBtn').textContent=alertsOn?'Alerts on ✓':'Turn on alerts';if(alertsOn)beep();
});

poll(true);setInterval(()=>poll(false),2000);
}
