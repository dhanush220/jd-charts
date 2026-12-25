// DIY Custom Strategy Builder [ZP] - v1 (Pine script by ZPayab), signal logic rewritten for JD Charts.
// One main indicator gives the signal; every filter that is switched on must agree within "expiry" candles.
const DIY=(()=>{
const A=(n,f)=>{const o=[];for(let i=0;i<n;i++)o.push(f(i,o));return o;},ok=v=>v===v&&v!=null,nz=(v,d=0)=>ok(v)?v:d,M=Math;
const win=(v,n,f)=>A(v.length,i=>{if(i<n-1)return NaN;for(let k=i-n+1;k<=i;k++)if(!ok(v[k]))return NaN;return f(i-n+1,i);});
const sum=(v,n)=>win(v,n,(a,b)=>{let s=0;for(;a<=b;a++)s+=v[a];return s;}),sma=(v,n)=>sum(v,n).map(x=>x/n);
const hi=(v,n)=>win(v,n,(a,b)=>{let s=v[a];for(;a<=b;a++)if(v[a]>s)s=v[a];return s;}),lo=(v,n)=>hi(v.map(x=>-x),n).map(x=>-x);
const wma=(v,n)=>win(v,n,(a,b)=>{let s=0;for(let k=1;a<=b;a++,k++)s+=v[a]*k;return s*2/(n*(n+1));});
const sd=(v,n)=>{const m=sma(v,n);return win(v,n,(a,b)=>{let s=0,q=m[b];for(;a<=b;a++)s+=(v[a]-q)**2;return M.sqrt(s/n);});};
const smooth=(v,n,k)=>{const m=sma(v,n);return A(v.length,(i,o)=>ok(o[i-1])?(ok(v[i])?v[i]*k+o[i-1]*(1-k):o[i-1]):m[i]);};
const em=(v,n)=>smooth(v,n,2/(n+1)),rma=(v,n)=>smooth(v,n,1/n);
const d1=v=>v.map((x,i)=>i?x-v[i-1]:NaN),sub=(a,b)=>a.map((x,i)=>x-b[i]),abs=v=>v.map(M.abs),fix=v=>A(v.length,(i,o)=>ok(v[i])?v[i]:i?o[i-1]:NaN);
const rsi=(v,n)=>{const d=d1(v),u=rma(d.map(x=>M.max(x,0)),n),w=rma(d.map(x=>-M.min(x,0)),n);return u.map((x,i)=>!ok(x)?NaN:w[i]===0?100:x===0?0:100-100/(1+x/w[i]));};
const stoch=(c,h,l,n)=>{const H=hi(h,n),L=lo(l,n);return c.map((x,i)=>H[i]===L[i]?NaN:100*(x-L[i])/(H[i]-L[i]));};
const up=(a,b,i)=>i>0&&a[i]>b[i]&&a[i-1]<=b[i-1],dn=(a,b,i)=>i>0&&a[i]<b[i]&&a[i-1]>=b[i-1],cross=(a,b,i)=>up(a,b,i)||dn(a,b,i),sh=(v,k)=>v.map((_,i)=>i<k?NaN:v[i-k]);
const TR=(x,first)=>x.h.map((h,i)=>i?M.max(h-x.l[i],M.abs(h-x.c[i-1]),M.abs(x.l[i]-x.c[i-1])):first?h-x.l[i]:NaN),atr=(x,n)=>rma(TR(x,1),n);
const P=(x,L,S)=>[A(x.n,i=>!!L(i)),A(x.n,i=>!!S(i))],sign=(x,v,z=0)=>P(x,i=>v[i]>z,i=>v[i]<-z),both=(x,f)=>P(x,f,f),cmp=(x,a,b)=>P(x,i=>a[i]>b[i],i=>a[i]<b[i]);
const donc=(x,n)=>{const H=hi(x.h,n),L=lo(x.l,n);return H.map((v,i)=>(v+L[i])/2);};
const wmaH=(v,n)=>{const a=wma(v,M.floor(n/2)),b=wma(v,n);return wma(a.map((q,i)=>2*q-b[i]),M.round(M.sqrt(n)));};
function filt(x,t,$){const c=x.c,f=[];let u=0,d=0,q=0;const U=[],D=[];
  if(!t){const r=em(em(abs(d1(c)),$[0]),$[0]*2-1);c.forEach((v,i)=>{const p=i?nz(f[i-1]):0,g=r[i]*$[1];f.push(v>p?(v-g<p?p:v-g):(v+g>p?p:v+g));
      if(i){if(f[i]>f[i-1]){u++;d=0;}else if(f[i]<f[i-1]){d++;u=0;}}
      U.push(i>0&&v>f[i]&&v!==c[i-1]&&u>0);D.push(i>0&&v<f[i]&&v!==c[i-1]&&d>0);});return {f,s:[U,D]};}
  const ce=(v,n)=>{let e=NaN;return v.map(w=>{if(!ok(e))e=w;return e+=(w-e)*2/(n+1);});},r=ce(ce(abs(d1(c)),$[3]).map(v=>v*$[2]),27);let p=c[0];
  c.forEach((v,i)=>{const o=p;if(v-r[i]>o)p=v-r[i];if(v+r[i]<o)p=v+r[i];f.push(p);if(i)q=p>o?1:p<o?-1:q;U.push(q===1);D.push(q===-1);});return {f,s:[U,D]};}
function kern(c,$){const N=$[2]+2,w=A(N,i=>M.pow(1+i*i/($[0]*$[0]*2*$[1]),-$[1])),W=w.reduce((a,b)=>a+b);return c.map((_,i)=>{if(i<N-1)return NaN;let s=0;for(let k=0;k<N;k++)s+=c[i-k]*w[k];return s/W;});}
function trail(x,n,m){const a=atr(x,n),c=x.c,U=[],L=[],S=[],X=[],Y=[];let o=NaN;   // SuperIchi average
  c.forEach((v,i)=>{const g=a[i]*m,u=x.hl2[i]+g,d=x.hl2[i]-g;U.push(c[i-1]<U[i-1]?M.min(u,U[i-1]):u);L.push(c[i-1]>L[i-1]?M.max(d,L[i-1]):d);
    o=v>U[i]?1:v<L[i]?0:o;S.push(o===1?L[i]:U[i]);const k=cross(c,S,i);X.push(k||o===1?M.max(v,X[i-1]):S[i]);Y.push(k||o===0?M.min(v,Y[i-1]):S[i]);});
  return X.map((v,i)=>(v+Y[i])/2);}
function cloud(x,T,K,a,b){const c=x.c;return P(x,i=>T[i]>K[i]&&a[i]>b[i]&&c[i]>a[i-25]&&c[i]>b[i-25]&&c[i]>a[i-50]&&c[i]>b[i-50],i=>T[i]<K[i]&&a[i]<b[i]&&c[i]<a[i-25]&&c[i]<b[i-25]&&c[i]<a[i-50]&&c[i]<b[i-50]);}
function qq(x,q,$){const r=em(rsi(x.c,$[0]),$[1]),dar=em(em(abs(d1(r)),$[0]*2-1),$[0]*2-1).map(v=>v*q),L=[],S=[],T=[];let t=1;
  r.forEach((v,i)=>{const a=v-dar[i],b=v+dar[i],l=nz(L[i-1]),s=nz(S[i-1]);L.push(r[i-1]>l&&v>l?M.max(l,a):a);S.push(r[i-1]<s&&v<s?M.min(s,b):b);
    const x1=i>1&&((v>S[i-1]&&r[i-1]<=S[i-2])||(v<S[i-1]&&r[i-1]>=S[i-2])),x2=i>1&&((L[i-1]>v&&L[i-2]<=r[i-1])||(L[i-1]<v&&L[i-2]>=r[i-1]));t=x1?1:x2?-1:t;T.push((t===1?L[i]:S[i])-50);});return {r,T};}
function psar(x,$){const {h,l,c}=x,o=[NaN];let u,e,a=$[0],s;for(let i=1;i<x.n;i++){let nw=false;
    if(i===1){u=c[1]>c[0];e=u?h[1]:l[1];s=u?l[0]:h[0];nw=true;}
    s+=a*(e-s);if(u&&s>l[i]){nw=true;u=false;s=M.max(h[i],e);e=l[i];a=$[0];}else if(!u&&s<h[i]){nw=true;u=true;s=M.min(l[i],e);e=h[i];a=$[0];}
    if(!nw){if(u&&h[i]>e){e=h[i];a=M.min(a+$[1],$[2]);}if(!u&&l[i]<e){e=l[i];a=M.min(a+$[1],$[2]);}}
    if(u){s=M.min(s,l[i-1]);if(i>1)s=M.min(s,l[i-2]);}else{s=M.max(s,h[i-1]);if(i>1)s=M.max(s,h[i-2]);}o.push(s);}return o;}
const rs=x=>x.rs||(x.rs=(r=>({r,m:sma(r,x.q('rsi')[1])}))(rsi(x.c,x.q('rsi')[0])));
// key:[name, types, function(x,type) -> [long[],short[]], filterOnly]
// editable settings, name:default (* = decimals allowed)
const PR={rf:'Period:100,Multiplier*:3,DW range size*:2.618,DW period:14',
rqk:'Lookback*:8,Weighting*:8,Start at bar:25',
st:'ATR period:10,Multiplier*:3',
ht:'Amplitude:2',
ichi:'Conversion:9,Base:26,Span B:52',
sichi:'Tenkan:9,Tenkan mult*:2,Kijun:26,Kijun mult*:4,Span B:52,Span B mult*:6',
tsi:'Long:25,Short:13,Signal:13',
tdfi:'MA length:13,Lookback:13,Filter level*:0.05',
tb:'Swing length:14,Slope*:1',
rd:'Range length:20,Range width*:1,ATR length:500',
hac:'TEMA length:55,EMA length:60',
don:'Length:15',
sto:'Length:14,K smoothing:3,D smoothing:3,Overbought:80,Oversold:20',
rsi:'RSI length:14,MA length:14,Overbought:80,Oversold:20,Middle level:50',
roc:'Length:9',
cci:'Length:20,Level:100',
e2:'Fast EMA:50,Slow EMA:200',
e3:'EMA 1:9,EMA 2:21,EMA 3:55',
bx:'Short L1:5,Short L2:20,Short L3:15,Long L1:5,Long L2:10',
dpo:'Length:10',
bbo:'Length:20,StdDev*:2,Trigger length:4',
ce:'ATR period:22,Multiplier*:3',
adx:'DI length:10,ADX length:5,ADX limit:20',
sar:'Start*:0.02,Step*:0.02,Max*:0.2',
macd:'Fast:12,Slow:26,Signal:9',
ssl:'Length:10',
wae:'Sensitivity:150,Fast EMA:20,Slow EMA:40,BB length:20,BB mult*:2',
cmf:'Length:20',
vi:'Length:14,Upper*:1.1,Lower*:0.9',
stc:'Fast:23,Slow:50,Cycle:10,Upper:75,Lower:25',
vo:'Length:100',
wolf:'Fast:3,Slow:8',
qqe:'RSI length:6,Smoothing:5,Fast factor*:3,Second factor*:1.61,Threshold:3',
hull:'Length:55',
ema:'Length:200',
md:'Length:14',
ci:'Length:14,Limit*:61.8',
dv:'Fast ATR:13,Fast StdDev:20,Slow ATR:40,Slow StdDev:100,Threshold*:1.4',
rlim:'Long above:40,Short below:60',
rmal:'Long above:40,Short below:60',
vol:'MA length:20'};
const pars=k=>(PR[k]||'').split(',').filter(Boolean).map(q=>{const [n,v]=q.split(':');return {n:n.replace('*',''),d:+v,f:n.endsWith('*')};});
function vw(x,t){let D=null,p=0,q=0;return x.b.map((b,i)=>{const n=M.floor(b.time/86400),d=t===1?M.floor((n+3)/7):t===2?new Date(b.time*1000).toISOString().slice(0,7):n;if(d!==D){D=d;p=q=0;}p+=x.hlc3[i]*x.v[i];q+=x.v[i];return p/q;});}
const I={
rf:['Range Filter',['Default','DW'],(x,t,_2,_3,$)=>filt(x,t,$).s],
rqk:['Rational Quadratic Kernel (RQK)',0,(x,_1,_2,_3,$)=>{const k=kern(x.c,$);return P(x,i=>k[i-1]<k[i],i=>k[i-1]>k[i]);}],
st:['Supertrend',0,(x,_1,_2,_3,$)=>{const a=atr(x,$[0]),c=x.c,U=[],D=[];let t=1;const T=c.map((v,i)=>{const u=x.hl2[i]-$[1]*a[i],d=x.hl2[i]+$[1]*a[i],p=nz(U[i-1],u),q=nz(D[i-1],d);U.push(c[i-1]>p?M.max(u,p):u);D.push(c[i-1]<q?M.min(d,q):d);return t=t===-1&&v>q?1:t===1&&v<p?-1:t;});return sign(x,T);}],
ht:['Half Trend',0,(x,_1,_2,_3,$)=>{const {h,l,c}=x,H=hi(h,$[0]),L=lo(l,$[0]),a=sma(h,$[0]),b=sma(l,$[0]);let t=0,n=0,X=l[0],Y=h[0];return sign(x,c.map((v,i)=>{
  if(n===1){X=M.max(nz(L[i],X),X);if(a[i]<X&&v<nz(l[i-1],l[i])){t=1;n=0;Y=H[i];}}else{Y=M.min(nz(H[i],Y),Y);if(b[i]>Y&&v>nz(h[i-1],h[i])){t=0;n=1;X=L[i];}}return t?-1:1;}));}],
ichi:['Ichimoku Cloud',0,(x,_1,_2,_3,$)=>{const T=donc(x,$[0]),K=donc(x,$[1]);return cloud(x,T,K,T.map((v,i)=>(v+K[i])/2),donc(x,$[2]));}],
sichi:['SuperIchi',0,(x,_1,_2,_3,$)=>{const T=trail(x,$[0],$[1]),K=trail(x,$[2],$[3]);return cloud(x,T,K,T.map((v,i)=>(v+K[i])/2),trail(x,$[4],$[5]));}],
tsi:['True Strength Indicator (TSI)',['Signal Cross','Zero line cross'],(x,t,_2,_3,$)=>{const d=d1(x.c),a=em(em(d,$[0]),$[1]),b=em(em(abs(d),$[0]),$[1]),v=a.map((q,i)=>100*q/b[i]),s=em(v,$[2]);return P(x,i=>v[i]>s[i]&&(!t||v[i]>0),i=>v[i]<s[i]&&(!t||v[i]<0));}],
tdfi:['Trend Direction Force Index (TDFI)',0,(x,_1,_2,_3,$)=>{const a=em(x.c.map(v=>v*1000),$[0]),b=em(a,$[0]),p=d1(a),q=d1(b),t=a.map((v,i)=>M.abs(v-b[i])*((p[i]+q[i])/2)**3),H=hi(abs(t),$[1]*3);return sign(x,t.map((v,i)=>v/H[i]),$[2]);}],
tb:['Trendline Breakout',0,(x,t,e,_3,$)=>{const {h,l,c}=x,a=atr(x,$[0]).map(v=>v*$[1]/$[0]),piv=(v,i)=>{if(i<2*$[0])return false;const p=v[i-$[0]];for(let k=1;k<=$[0];k++)if(v[i-$[0]-k]>p||v[i-$[0]+k]>=p)return false;return true;},nl=l.map(v=>-v);
  let U=0,L=0,su=0,sl=0,p=0,q=0;const O=[],Q=[];c.forEach((v,i)=>{const ph=piv(h,i),pl=piv(nl,i);if(ph)su=a[i];if(pl)sl=a[i];U=ph?h[i-$[0]]:U-su;L=pl?l[i-$[0]]:L+sl;p=ph?0:v>U-su*$[0]?1:p;q=pl?0:v<L+sl*$[0]?1:q;O.push(p);Q.push(q);});return P(x,i=>O[i]>O[i-e],i=>Q[i]>Q[i-e]);}],
rd:['Range Detector',0,(x,t,e,asFilter,$)=>{const a=atr(x,$[2]).map(v=>v*$[1]),m=sma(x.c,$[0]),N=[];let X=NaN,Y=NaN;const G=x.c.map((v,i)=>{let n=0;for(let k=0;k<$[0];k++)if(M.abs(x.c[i-k]-m[i])>a[i])n++;N.push(n);if(i&&n===0&&N[i-1]!==0){X=m[i]+a[i];Y=m[i]-a[i];}return v>X?1:v<Y?-1:0;});return asFilter?both(x,i=>G[i]):sign(x,G);}],
hac:['Heiken-Ashi Candlestick Oscillator',0,(x,_1,_2,_3,$)=>{const {o,h,l,c,hl2}=x,te=(v,n)=>{const a=em(v,n),b=em(a,n),d=em(b,n);return a.map((q,i)=>3*(q-b[i])+d[i]);},O=[];hl2.forEach((v,i)=>O.push(i?(O[i-1]+v)/2:0));
  const C=O.map((v,i)=>(v+M.max(h[i],v)+M.min(l[i],v)+hl2[i])/4),a=te(C,$[0]),b=te(hl2,$[0]),a2=te(a,$[0]),b2=te(b,$[0]),s=a.map((v,i)=>2*v-a2[i]),z=b.map((v,i)=>2*v-b2[i]),e=em(c,$[1]);
  let n1=0,k1=0,n2=0,k2=0,ut=0,dt=0,w=false,neu=false;return sign(x,c.map((v,i)=>{const S=M.abs(v-o[i])<(h[i]-l[i])*1.1,N1=(C[i]>=O[i]&&C[i-1]>=O[i-1])||v>=C[i]||h[i]>h[i-1]||l[i]>l[i-1]||z[i]>=s[i],K1=N1||(n1&&v>=o[i])||v>=c[i-1],UT=K1||(k1&&S&&h[i]>=l[i-1]);
    const N2=(C[i]<O[i]&&C[i-1]<O[i-1])||z[i]<s[i],K2=N2||(n2&&v<o[i])||v<c[i-1],DT=K2||(k2&&S&&l[i]<=h[i-1]),uw=!!(DT&&dt&&UT),dw=!!(UT&&ut&&DT);if(uw!==dw)w=uw;const buy=uw||(!dw&&w);neu=buy||(v<e[i]?false:neu);
    n1=N1;k1=K1;n2=N2;k2=K2;ut=UT;dt=DT;return buy?1:neu?0:-1;}));}],
don:['Donchian Trend Ribbon',0,(x,_1,_2,_3,$)=>{const H=hi(x.h,$[0]),L=lo(x.l,$[0]);let t=0;return sign(x,x.c.map((v,i)=>t=v>H[i-1]?1:v<L[i-1]?-1:t));}],
sto:['Stochastic',['CrossOver','CrossOver in OB & OS levels','%K above/below %D'],(x,t,_2,_3,$)=>{const k=sma(stoch(x.c,x.h,x.l,$[0]),$[1]),d=sma(k,$[2]);return t===2?cmp(x,k,d):P(x,i=>k[i-1]<d[i-1]&&k[i]>d[i]&&(!t||(k[i-1]<$[4]&&k[i]>$[4])),i=>k[i-1]>d[i-1]&&k[i]<d[i]&&(!t||(k[i-1]>$[3]&&k[i]<$[3])));}],
rsi:['RSI',['RSI MA Cross','RSI Exits OB/OS zones','RSI Level'],(x,t,_2,_3,$)=>{const {r,m}=rs(x);return t===1?P(x,i=>r[i]>$[3]&&r[i-1]<$[3],i=>r[i]<$[2]&&r[i-1]>$[2]):t?P(x,i=>r[i]>$[4],i=>r[i]<$[4]):cmp(x,r,m);}],
roc:['Rate of Change (ROC)',0,(x,_1,_2,_3,$)=>P(x,i=>x.c[i]>x.c[i-$[0]],i=>x.c[i]<x.c[i-$[0]])],
vwap:['VWAP',['Session (daily)','Week','Month'],(x,t,_2,_3,$)=>cmp(x,x.c,vw(x,t))],
cci:['CCI',0,(x,_1,_2,_3,$)=>{const s=x.hlc3,m=sma(s,$[0]),d=win(s,$[0],(a,b)=>{let q=0;for(let k=a;k<=b;k++)q+=M.abs(s[k]-m[b]);return q/$[0];});return sign(x,s.map((v,i)=>(v-m[i])/(.015*d[i])),$[1]);}],
e2:['2 EMA Cross',0,(x,_1,_2,_3,$)=>{const a=em(x.c,$[0]),b=em(x.c,$[1]);return P(x,i=>up(a,b,i),i=>dn(a,b,i));}],
e3:['3 EMA Cross',0,(x,_1,_2,_3,$)=>{const a=em(x.c,$[0]),b=em(x.c,$[1]),d=em(x.c,$[2]);return P(x,i=>a[i]>b[i]&&b[i]>d[i],i=>a[i]<b[i]&&b[i]<d[i]);}],
bx:['B-Xtrender',['Short and Long term trend','Short Term trend'],(x,t,_2,_3,$)=>{const c=x.c,s=rsi(sub(em(c,$[0]),em(c,$[1])),$[2]).map(v=>v-50),e=[s];for(let k=0;k<6;k++)e.push(em(e[k],5));const m=s.map((_,i)=>-.343*e[6][i]+2.499*e[5][i]-6.069*e[4][i]+4.913*e[3][i]),g=rsi(em(c,$[3]),$[4]).map(v=>v-50);
  return P(x,i=>m[i]>m[i-1]&&(t||(g[i]>0&&g[i]>g[i-1]&&s[i]>s[i-1]&&s[i]>0)),i=>m[i]<m[i-1]&&(t||(g[i]<0&&g[i]<g[i-1]&&s[i]<s[i-1]&&s[i]<0)));}],
bbp:['Bull Bear Power Trend',['Follow Trend','Without Trend'],(x,t,_2,_3,$)=>{const a=atr(x,5),L=lo(x.l,50),H=hi(x.h,50),u=x.c.map((v,i)=>(v-L[i])/a[i]),d=x.c.map((v,i)=>(H[i]-v)/a[i]);return P(x,i=>d[i]<2&&(t||u[i]-d[i]>=2),i=>u[i]<2&&(t||u[i]-d[i]<=-2));}],
dpo:['Detrended Price Oscillator (DPO)',0,(x,_1,_2,_3,$)=>cmp(x,x.c,sh(sma(x.c,$[0]),M.floor($[0]/2)+1))],
bbo:['BB Oscillator',['Entering Lower/Upper Band','Exiting Lower/Upper Band'],(x,t,_2,_3,$)=>{const c=x.c,m=sma(c,$[0]),s=sd(c,$[0]),p=k=>wma(c.map((v,i)=>{const b=m[i]+k*s[i];return (b-v)/(b+v/2);}),6),U=p($[1]),L=p(-$[1]),B=p(0),q=sma(B,2),j=B.map((v,i)=>-(v+q[i])),d=sma(j,$[2]);let y=0;const Y=j.map((_,i)=>y=up(j,U,i)?1:dn(j,L,i)?-1:y);
  return t?P(x,i=>j[i]>d[i]&&j[i]>U[i],i=>j[i]<d[i]&&j[i]<L[i]):P(x,i=>j[i]>d[i]&&j[i]>=L[i]&&Y[i]===-1,i=>j[i]<d[i]&&j[i]<=U[i]&&Y[i]===1);}],
ce:['Chandelier Exit',0,(x,_1,_2,_3,$)=>{const c=x.c,a=atr(x,$[0]),H=hi(c,$[0]),L=lo(c,$[0]),U=[],D=[];let t=1;return sign(x,c.map((v,i)=>{const u=H[i]-$[1]*a[i],d=L[i]+$[1]*a[i],p=nz(U[i-1],u),q=nz(D[i-1],d);U.push(c[i-1]>p?M.max(u,p):u);D.push(c[i-1]<q?M.min(d,q):d);return t=v>q?1:v<p?-1:t;}));}],
adx:['DMI (Adx)',['Adx & +Di -Di','Adx Only','Advance'],(x,t,_2,_3,$)=>{const u=d1(x.h),d=d1(x.l).map(v=>-v),r=rma(TR(x),$[0]),p=fix(rma(u.map((v,i)=>v>d[i]&&v>0?v:0),$[0]).map((v,i)=>100*v/r[i])),m=fix(rma(d.map((v,i)=>v>u[i]&&v>0?v:0),$[0]).map((v,i)=>100*v/r[i])),a=rma(p.map((v,i)=>M.abs(v-m[i])/(v+m[i]||1)),$[1]).map(v=>100*v),k=a.map(()=>$[2]);let y=0;const Y=a.map((_,i)=>y=up(a,k,i)?1:dn(a,k,i)?-1:y);
  const f=(P1,M1)=>i=>{if(t===1)return a[i]>$[2];if(Y[i]===0)return !t&&P1[i]>M1[i]&&a[i]>=$[2];return P1[i]-M1[i]>1&&a[i]>=$[2]&&(Y[i]<0||(a[i]<55&&(a[i]>a[i-1]||(P1[i]>P1[i-1]&&M1[i]<M1[i-1]))));};
  const L=f(p,m);return P(x,L,i=>{if(t===1||Y[i]<=0)return f(m,p)(i);return m[i]-p[i]>1&&a[i]>=$[2]&&a[i]<55&&(a[i]>a[i-1]||(p[i]<p[i-1]&&m[i]>m[i-1]));});}],
sar:['Parabolic SAR (PSAR)',0,(x,_1,_2,_3,$)=>cmp(x,x.c,psar(x,$)),1],
macd:['MACD',['MACD Crossover','Zero line crossover'],(x,t,_2,_3,$)=>{const v=sub(em(x.c,$[0]),em(x.c,$[1])),s=em(v,$[2]);return P(x,i=>v[i]>s[i]&&(!t||v[i]>0),i=>v[i]<s[i]&&(!t||v[i]<0));}],
ssl:['SSL Channel',0,(x,_1,_2,_3,$)=>{const H=sma(x.h,$[0]),L=sma(x.l,$[0]);let t=1;return sign(x,x.c.map((v,i)=>t=v>H[i]?1:v<L[i]?-1:t));}],
wae:['Waddah Attar Explosion',0,(x,_1,_2,_3,$)=>{const c=x.c,z=rma(TR(x,1),100).map(v=>v*3.7),t=d1(sub(em(c,$[1]),em(c,$[2]))).map(v=>v*$[0]),e=sd(c,$[3]).map(v=>2*$[4]*v);return P(x,i=>t[i]>e[i]&&e[i]>z[i],i=>-t[i]>e[i]&&e[i]>z[i]);}],
cmf:['Chaikin Money Flow',0,(x,_1,_2,_3,$)=>sign(x,sum(x.c.map((c,i)=>x.h[i]===x.l[i]?0:(2*c-x.l[i]-x.h[i])/(x.h[i]-x.l[i])*x.v[i]),$[0]))],
vi:['Vortex Index',['Simple','Advance'],(x,t,_2,_3,$)=>{const s=sum(TR(x,1),$[0]),p=sum(x.h.map((v,i)=>M.abs(v-x.l[i-1])),$[0]).map((v,i)=>v/s[i]),m=sum(x.l.map((v,i)=>M.abs(v-x.h[i-1])),$[0]).map((v,i)=>v/s[i]);
  return t?P(x,i=>p[i]>m[i]&&p[i]>$[1]&&p[i]>p[i-1]&&m[i]<m[i-1]&&m[i-1]<=$[2]&&p[i-1]>=$[1],i=>p[i]<m[i]&&m[i]>$[1]&&m[i]>m[i-1]&&p[i]<p[i-1]&&p[i-1]<=$[2]&&m[i-1]>=$[1]):cmp(x,p,m);}],
stc:['Schaff Trend Cycle (STC)',0,(x,_1,_2,_3,$)=>{const s=v=>fix(stoch(v,v,v,$[2])).map(q=>nz(q)),v=em(s(em(s(sub(em(x.c,$[0]),em(x.c,$[1]))),3)),3);return P(x,i=>v[i]>=$[3],i=>v[i]<=$[4]);}],
ao:['Awesome Oscillator',['Zero Line Cross','AC Zero Line Cross','AC Momentum Bar'],(x,t,_2,_3,$)=>{const a=sub(sma(x.hl2,5),sma(x.hl2,34)),r=sub(a,sma(a,5));return !t?sign(x,a):P(x,i=>r[i]>r[i-1]&&(t===2||r[i]>0),i=>r[i]<r[i-1]&&(t===2||r[i]<0));}],
vo:['Volatility Oscillator',0,(x,_1,_2,_3,$)=>{const s=sub(x.c,x.o),d=sd(s,$[0]);return P(x,i=>s[i]>d[i],i=>s[i]<-d[i]);}],
wolf:['Wolfpack Id',0,(x,_1,_2,_3,$)=>cmp(x,em(x.c,$[0]),em(x.c,$[1]))],
qqe:['QQE Mod',['Line','Bar','Line & Bar'],(x,t,_2,_3,$)=>{const a=qq(x,$[2],$),b=qq(x,$[3],$),m=sma(a.T,50),d=sd(a.T,50),r=b.r.map(v=>v-50);return P(x,i=>(t===1||b.T[i]>0)&&(!t||(r[i]>$[4]&&r[i]>m[i]+.35*d[i])),i=>(t===1||b.T[i]<0)&&(!t||(r[i]<-$[4]&&r[i]<m[i]-.35*d[i])));}],
hull:['Hull Suite',0,(x,_1,_2,_3,$)=>{const h=wmaH(x.c,$[0]);return cmp(x,h,sh(h,2));}],
ema:['EMA Filter',0,(x,_1,_2,_3,$)=>cmp(x,x.c,em(x.c,$[0])),1],
md:['McGinley Dynamic',0,(x,_1,_2,_3,$)=>{const e=em(x.c,$[0]);return cmp(x,x.c,A(x.n,(i,o)=>ok(o[i-1])?o[i-1]+(x.c[i]-o[i-1])/($[0]*(x.c[i]/o[i-1])**4):e[i]));},1],
ci:['Choppiness Index',0,(x,_1,_2,_3,$)=>{const s=sum(TR(x,1),$[0]),H=hi(x.h,$[0]),L=lo(x.l,$[0]);return both(x,i=>100*M.log10(s[i]/(H[i]-L[i]))/M.log10($[0])<$[1]);},1],
dv:['Damiani Volatility (DV)',['Simple','Threshold','10p Difference'],(x,t,_2,_3,$)=>{const a=atr(x,$[0]),b=atr(x,$[2]),p=sd(x.c,$[1]),q=sd(x.c,$[3]),v=A(x.n,(i,o)=>a[i]/b[i]+.5*(nz(o[i-1])-nz(o[i-3])));return both(x,i=>{const z=$[4]-p[i]/q[i];return v[i]>z&&(t===1?v[i]>=1.1:t===2?v[i]-z>=.1:true);});},1],
rma:['RSI MA Direction',0,(x,_1,_2,_3,$)=>{const m=rs(x).m;return P(x,i=>m[i]>=m[i-1],i=>m[i]<=m[i-1]);},1],
rlim:['RSI Limit',0,(x,_1,_2,_3,$)=>{const r=rs(x).r;return P(x,i=>r[i]>=$[0],i=>r[i]<=$[1]);},1],
rmal:['RSI MA Limit',0,(x,_1,_2,_3,$)=>{const m=rs(x).m;return P(x,i=>m[i]>=$[0],i=>m[i]<=$[1]);},1],
vol:['Volume',['volume above MA','Simple','Delta'],(x,t,_2,_3,$)=>{const v=x.v,m=sma(v,$[0]),up1=i=>x.c[i]>x.o[i]||(x.c[i]===x.o[i]&&x.c[i]>=x.c[i-1]),u=v.map((q,i)=>up1(i)?q:0),d=v.map((q,i)=>up1(i)?0:-q),e=u.map((q,i)=>q+d[i]);return !t?both(x,i=>v[i]>m[i]):t===1?P(x,i=>u[i]>u[i-1],i=>d[i]<d[i-1]):P(x,i=>e[i]>0&&e[i]>e[i-1],i=>e[i]<0&&e[i]<e[i-1]);},1]};
function count(L,e){let c=0,k=0;return L.map((v,i)=>{if(v)k=++c;for(let j=1;j<=e+1;j++){if(L[i-j])k=++c;else{c=0;break;}}return k;});}
function calc(b,s){
  const g=f=>b.map(f),x={b,n:b.length,o:g(q=>q.open),h:g(q=>q.high),l:g(q=>q.low),c:g(q=>q.close),v:g(q=>q.vol),hl2:g(q=>(q.high+q.low)/2),hlc3:g(q=>(q.high+q.low+q.close)/3)};
  const par=x.q=k=>pars(k).map((q,i)=>{const v=((s.p||{})[k]||[])[i];return ok(v)?v:q.d;});
  const run=(k,f)=>I[k][2](x,s.t[k]||0,s.exp,f,par(k)),lead=run(s.lead),on=Object.keys(I).filter(k=>s.on[k]),fs=on.map(k=>run(k,1)),e=s.exp;
  const [L,S]=[0,1].map(d=>{const n=count(lead[d],e);return lead[d].map((v,i)=>v&&n[i]<=e&&fs.every(f=>f[d][i]));});
  let st=0;const sig=L.map((v,i)=>{const p=st;if(v)st=1;else if(S[i])st=-1;return s.alt?(v&&p===-1?1:S[i]&&p===1?-1:0):v?1:S[i]?-1:0;});
  const i=x.n-2,dash=[[I[s.lead][0],lead[0][i],lead[1][i],1],...on.map((k,j)=>[I[k][0],fs[j][0][i],fs[j][1][i]])];
  const C3=['#2f7cf6','#f39c12','#9b59b6'],es=$=>$.map((n,j)=>[em(x.c,n),C3[j]]),LN={vwap:()=>[[vw(x,s.t.vwap||0),'#00b8d4']],ema:$=>[[em(x.c,$[0]),'#9b59b6']],e2:es,e3:es,hull:$=>[[wmaH(x.c,$[0]),'#e67e22']]};
  const over=[...new Set([s.lead,...on])].flatMap(k=>LN[k]?LN[k](par(k)):[]);
  return {over,sig:sig.map((v,i)=>i<300?0:v),raw:sig,f:s.lead==='rf'||s.on.rf?filt(x,s.t.rf||0,par('rf')).f:null,k:s.lead==='rqk'||s.on.rqk?kern(x.c,par('rqk')):null,dash,name:I[s.lead][0]};
}
return {I,calc,pars};
})();
