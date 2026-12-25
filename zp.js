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
function filt(x,t){const c=x.c,f=[];let u=0,d=0,q=0;const U=[],D=[];
  if(!t){const r=em(em(abs(d1(c)),100),199);c.forEach((v,i)=>{const p=i?nz(f[i-1]):0,g=r[i]*3;f.push(v>p?(v-g<p?p:v-g):(v+g>p?p:v+g));
      if(i){if(f[i]>f[i-1]){u++;d=0;}else if(f[i]<f[i-1]){d++;u=0;}}
      U.push(i>0&&v>f[i]&&v!==c[i-1]&&u>0);D.push(i>0&&v<f[i]&&v!==c[i-1]&&d>0);});return {f,s:[U,D]};}
  const ce=(v,n)=>{let e=NaN;return v.map(w=>{if(!ok(e))e=w;return e+=(w-e)*2/(n+1);});},r=ce(ce(abs(d1(c)),14).map(v=>v*2.618),27);let p=c[0];
  c.forEach((v,i)=>{const o=p;if(v-r[i]>o)p=v-r[i];if(v+r[i]<o)p=v+r[i];f.push(p);if(i)q=p>o?1:p<o?-1:q;U.push(q===1);D.push(q===-1);});return {f,s:[U,D]};}
function kern(c){const w=A(27,i=>M.pow(1+i*i/1024,-8)),W=w.reduce((a,b)=>a+b);return c.map((_,i)=>{if(i<26)return NaN;let s=0;for(let k=0;k<27;k++)s+=c[i-k]*w[k];return s/W;});}
function trail(x,n,m){const a=atr(x,n),c=x.c,U=[],L=[],S=[],X=[],Y=[];let o=NaN;   // SuperIchi average
  c.forEach((v,i)=>{const g=a[i]*m,u=x.hl2[i]+g,d=x.hl2[i]-g;U.push(c[i-1]<U[i-1]?M.min(u,U[i-1]):u);L.push(c[i-1]>L[i-1]?M.max(d,L[i-1]):d);
    o=v>U[i]?1:v<L[i]?0:o;S.push(o===1?L[i]:U[i]);const k=cross(c,S,i);X.push(k||o===1?M.max(v,X[i-1]):S[i]);Y.push(k||o===0?M.min(v,Y[i-1]):S[i]);});
  return X.map((v,i)=>(v+Y[i])/2);}
function cloud(x,T,K,a,b){const c=x.c;return P(x,i=>T[i]>K[i]&&a[i]>b[i]&&c[i]>a[i-25]&&c[i]>b[i-25]&&c[i]>a[i-50]&&c[i]>b[i-50],i=>T[i]<K[i]&&a[i]<b[i]&&c[i]<a[i-25]&&c[i]<b[i-25]&&c[i]<a[i-50]&&c[i]<b[i-50]);}
function qq(x,q){const r=em(rsi(x.c,6),5),dar=em(em(abs(d1(r)),11),11).map(v=>v*q),L=[],S=[],T=[];let t=1;
  r.forEach((v,i)=>{const a=v-dar[i],b=v+dar[i],l=nz(L[i-1]),s=nz(S[i-1]);L.push(r[i-1]>l&&v>l?M.max(l,a):a);S.push(r[i-1]<s&&v<s?M.min(s,b):b);
    const x1=i>1&&((v>S[i-1]&&r[i-1]<=S[i-2])||(v<S[i-1]&&r[i-1]>=S[i-2])),x2=i>1&&((L[i-1]>v&&L[i-2]<=r[i-1])||(L[i-1]<v&&L[i-2]>=r[i-1]));t=x1?1:x2?-1:t;T.push((t===1?L[i]:S[i])-50);});return {r,T};}
function psar(x){const {h,l,c}=x,o=[NaN];let u,e,a=.02,s;for(let i=1;i<x.n;i++){let nw=false;
    if(i===1){u=c[1]>c[0];e=u?h[1]:l[1];s=u?l[0]:h[0];nw=true;}
    s+=a*(e-s);if(u&&s>l[i]){nw=true;u=false;s=M.max(h[i],e);e=l[i];a=.02;}else if(!u&&s<h[i]){nw=true;u=true;s=M.min(l[i],e);e=h[i];a=.02;}
    if(!nw){if(u&&h[i]>e){e=h[i];a=M.min(a+.02,.2);}if(!u&&l[i]<e){e=l[i];a=M.min(a+.02,.2);}}
    if(u){s=M.min(s,l[i-1]);if(i>1)s=M.min(s,l[i-2]);}else{s=M.max(s,h[i-1]);if(i>1)s=M.max(s,h[i-2]);}o.push(s);}return o;}
const rs=x=>x.rs||(x.rs=(r=>({r,m:sma(r,14)}))(rsi(x.c,14)));
// key:[name, types, function(x,type) -> [long[],short[]], filterOnly]
const I={
rf:['Range Filter',['Default','DW'],(x,t)=>filt(x,t).s],
rqk:['Rational Quadratic Kernel (RQK)',0,x=>{const k=kern(x.c);return P(x,i=>k[i-1]<k[i],i=>k[i-1]>k[i]);}],
st:['Supertrend',0,x=>{const a=atr(x,10),c=x.c,U=[],D=[];let t=1;const T=c.map((v,i)=>{const u=x.hl2[i]-3*a[i],d=x.hl2[i]+3*a[i],p=nz(U[i-1],u),q=nz(D[i-1],d);U.push(c[i-1]>p?M.max(u,p):u);D.push(c[i-1]<q?M.min(d,q):d);return t=t===-1&&v>q?1:t===1&&v<p?-1:t;});return sign(x,T);}],
ht:['Half Trend',0,x=>{const {h,l,c}=x,H=hi(h,2),L=lo(l,2),a=sma(h,2),b=sma(l,2);let t=0,n=0,X=l[0],Y=h[0];return sign(x,c.map((v,i)=>{
  if(n===1){X=M.max(nz(L[i],X),X);if(a[i]<X&&v<nz(l[i-1],l[i])){t=1;n=0;Y=H[i];}}else{Y=M.min(nz(H[i],Y),Y);if(b[i]>Y&&v>nz(h[i-1],h[i])){t=0;n=1;X=L[i];}}return t?-1:1;}));}],
ichi:['Ichimoku Cloud',0,x=>{const T=donc(x,9),K=donc(x,26);return cloud(x,T,K,T.map((v,i)=>(v+K[i])/2),donc(x,52));}],
sichi:['SuperIchi',0,x=>{const T=trail(x,9,2),K=trail(x,26,4);return cloud(x,T,K,T.map((v,i)=>(v+K[i])/2),trail(x,52,6));}],
tsi:['True Strength Indicator (TSI)',['Signal Cross','Zero line cross'],(x,t)=>{const d=d1(x.c),a=em(em(d,25),13),b=em(em(abs(d),25),13),v=a.map((q,i)=>100*q/b[i]),s=em(v,13);return P(x,i=>v[i]>s[i]&&(!t||v[i]>0),i=>v[i]<s[i]&&(!t||v[i]<0));}],
tdfi:['Trend Direction Force Index (TDFI)',0,x=>{const a=em(x.c.map(v=>v*1000),13),b=em(a,13),p=d1(a),q=d1(b),t=a.map((v,i)=>M.abs(v-b[i])*((p[i]+q[i])/2)**3),H=hi(abs(t),39);return sign(x,t.map((v,i)=>v/H[i]),.05);}],
tb:['Trendline Breakout',0,(x,t,e)=>{const {h,l,c}=x,a=atr(x,14).map(v=>v/14),piv=(v,i)=>{if(i<28)return false;const p=v[i-14];for(let k=1;k<=14;k++)if(v[i-14-k]>p||v[i-14+k]>=p)return false;return true;},nl=l.map(v=>-v);
  let U=0,L=0,su=0,sl=0,p=0,q=0;const O=[],Q=[];c.forEach((v,i)=>{const ph=piv(h,i),pl=piv(nl,i);if(ph)su=a[i];if(pl)sl=a[i];U=ph?h[i-14]:U-su;L=pl?l[i-14]:L+sl;p=ph?0:v>U-su*14?1:p;q=pl?0:v<L+sl*14?1:q;O.push(p);Q.push(q);});return P(x,i=>O[i]>O[i-e],i=>Q[i]>Q[i-e]);}],
rd:['Range Detector',0,(x,t,e,asFilter)=>{const a=atr(x,500),m=sma(x.c,20),N=[];let X=NaN,Y=NaN;const G=x.c.map((v,i)=>{let n=0;for(let k=0;k<20;k++)if(M.abs(x.c[i-k]-m[i])>a[i])n++;N.push(n);if(i&&n===0&&N[i-1]!==0){X=m[i]+a[i];Y=m[i]-a[i];}return v>X?1:v<Y?-1:0;});return asFilter?both(x,i=>G[i]):sign(x,G);}],
hac:['Heiken-Ashi Candlestick Oscillator',0,x=>{const {o,h,l,c,hl2}=x,te=(v,n)=>{const a=em(v,n),b=em(a,n),d=em(b,n);return a.map((q,i)=>3*(q-b[i])+d[i]);},O=[];hl2.forEach((v,i)=>O.push(i?(O[i-1]+v)/2:0));
  const C=O.map((v,i)=>(v+M.max(h[i],v)+M.min(l[i],v)+hl2[i])/4),a=te(C,55),b=te(hl2,55),a2=te(a,55),b2=te(b,55),s=a.map((v,i)=>2*v-a2[i]),z=b.map((v,i)=>2*v-b2[i]),e=em(c,60);
  let n1=0,k1=0,n2=0,k2=0,ut=0,dt=0,w=false,neu=false;return sign(x,c.map((v,i)=>{const S=M.abs(v-o[i])<(h[i]-l[i])*1.1,N1=(C[i]>=O[i]&&C[i-1]>=O[i-1])||v>=C[i]||h[i]>h[i-1]||l[i]>l[i-1]||z[i]>=s[i],K1=N1||(n1&&v>=o[i])||v>=c[i-1],UT=K1||(k1&&S&&h[i]>=l[i-1]);
    const N2=(C[i]<O[i]&&C[i-1]<O[i-1])||z[i]<s[i],K2=N2||(n2&&v<o[i])||v<c[i-1],DT=K2||(k2&&S&&l[i]<=h[i-1]),uw=!!(DT&&dt&&UT),dw=!!(UT&&ut&&DT);if(uw!==dw)w=uw;const buy=uw||(!dw&&w);neu=buy||(v<e[i]?false:neu);
    n1=N1;k1=K1;n2=N2;k2=K2;ut=UT;dt=DT;return buy?1:neu?0:-1;}));}],
don:['Donchian Trend Ribbon',0,x=>{const H=hi(x.h,15),L=lo(x.l,15);let t=0;return sign(x,x.c.map((v,i)=>t=v>H[i-1]?1:v<L[i-1]?-1:t));}],
sto:['Stochastic',['CrossOver','CrossOver in OB & OS levels','%K above/below %D'],(x,t)=>{const k=sma(stoch(x.c,x.h,x.l,14),3),d=sma(k,3);return t===2?cmp(x,k,d):P(x,i=>k[i-1]<d[i-1]&&k[i]>d[i]&&(!t||(k[i-1]<20&&k[i]>20)),i=>k[i-1]>d[i-1]&&k[i]<d[i]&&(!t||(k[i-1]>80&&k[i]<80)));}],
rsi:['RSI',['RSI MA Cross','RSI Exits OB/OS zones','RSI Level (50)'],(x,t)=>{const {r,m}=rs(x);return t===1?P(x,i=>r[i]>20&&r[i-1]<20,i=>r[i]<80&&r[i-1]>80):t?P(x,i=>r[i]>50,i=>r[i]<50):cmp(x,r,m);}],
roc:['Rate of Change (ROC)',0,x=>P(x,i=>x.c[i]>x.c[i-9],i=>x.c[i]<x.c[i-9])],
vwap:['VWAP',0,x=>{let D=-1,p=0,q=0;return cmp(x,x.c,x.b.map((b,i)=>{const d=M.floor(b.time/86400);if(d!==D){D=d;p=q=0;}p+=x.hlc3[i]*x.v[i];q+=x.v[i];return p/q;}));}],
cci:['CCI',0,x=>{const s=x.hlc3,m=sma(s,20),d=win(s,20,(a,b)=>{let q=0;for(let k=a;k<=b;k++)q+=M.abs(s[k]-m[b]);return q/20;});return sign(x,s.map((v,i)=>(v-m[i])/(.015*d[i])),100);}],
e2:['2 EMA Cross (50, 200)',0,x=>{const a=em(x.c,50),b=em(x.c,200);return P(x,i=>up(a,b,i),i=>dn(a,b,i));}],
e3:['3 EMA Cross (9, 21, 55)',0,x=>{const a=em(x.c,9),b=em(x.c,21),d=em(x.c,55);return P(x,i=>a[i]>b[i]&&b[i]>d[i],i=>a[i]<b[i]&&b[i]<d[i]);}],
bx:['B-Xtrender',['Short and Long term trend','Short Term trend'],(x,t)=>{const c=x.c,s=rsi(sub(em(c,5),em(c,20)),15).map(v=>v-50),e=[s];for(let k=0;k<6;k++)e.push(em(e[k],5));const m=s.map((_,i)=>-.343*e[6][i]+2.499*e[5][i]-6.069*e[4][i]+4.913*e[3][i]),g=rsi(em(c,5),10).map(v=>v-50);
  return P(x,i=>m[i]>m[i-1]&&(t||(g[i]>0&&g[i]>g[i-1]&&s[i]>s[i-1]&&s[i]>0)),i=>m[i]<m[i-1]&&(t||(g[i]<0&&g[i]<g[i-1]&&s[i]<s[i-1]&&s[i]<0)));}],
bbp:['Bull Bear Power Trend',['Follow Trend','Without Trend'],(x,t)=>{const a=atr(x,5),L=lo(x.l,50),H=hi(x.h,50),u=x.c.map((v,i)=>(v-L[i])/a[i]),d=x.c.map((v,i)=>(H[i]-v)/a[i]);return P(x,i=>d[i]<2&&(t||u[i]-d[i]>=2),i=>u[i]<2&&(t||u[i]-d[i]<=-2));}],
dpo:['Detrended Price Oscillator (DPO)',0,x=>cmp(x,x.c,sh(sma(x.c,10),6))],
bbo:['BB Oscillator',['Entering Lower/Upper Band','Exiting Lower/Upper Band'],(x,t)=>{const c=x.c,m=sma(c,20),s=sd(c,20),p=k=>wma(c.map((v,i)=>{const b=m[i]+k*s[i];return (b-v)/(b+v/2);}),6),U=p(2),L=p(-2),B=p(0),q=sma(B,2),j=B.map((v,i)=>-(v+q[i])),d=sma(j,4);let y=0;const Y=j.map((_,i)=>y=up(j,U,i)?1:dn(j,L,i)?-1:y);
  return t?P(x,i=>j[i]>d[i]&&j[i]>U[i],i=>j[i]<d[i]&&j[i]<L[i]):P(x,i=>j[i]>d[i]&&j[i]>=L[i]&&Y[i]===-1,i=>j[i]<d[i]&&j[i]<=U[i]&&Y[i]===1);}],
ce:['Chandelier Exit',0,x=>{const c=x.c,a=atr(x,22),H=hi(c,22),L=lo(c,22),U=[],D=[];let t=1;return sign(x,c.map((v,i)=>{const u=H[i]-3*a[i],d=L[i]+3*a[i],p=nz(U[i-1],u),q=nz(D[i-1],d);U.push(c[i-1]>p?M.max(u,p):u);D.push(c[i-1]<q?M.min(d,q):d);return t=v>q?1:v<p?-1:t;}));}],
adx:['DMI (Adx)',['Adx & +Di -Di','Adx Only','Advance'],(x,t)=>{const u=d1(x.h),d=d1(x.l).map(v=>-v),r=rma(TR(x),10),p=fix(rma(u.map((v,i)=>v>d[i]&&v>0?v:0),10).map((v,i)=>100*v/r[i])),m=fix(rma(d.map((v,i)=>v>u[i]&&v>0?v:0),10).map((v,i)=>100*v/r[i])),a=rma(p.map((v,i)=>M.abs(v-m[i])/(v+m[i]||1)),5).map(v=>100*v),k=a.map(()=>20);let y=0;const Y=a.map((_,i)=>y=up(a,k,i)?1:dn(a,k,i)?-1:y);
  const f=(P1,M1)=>i=>{if(t===1)return a[i]>20;if(Y[i]===0)return !t&&P1[i]>M1[i]&&a[i]>=20;return P1[i]-M1[i]>1&&a[i]>=20&&(Y[i]<0||(a[i]<55&&(a[i]>a[i-1]||(P1[i]>P1[i-1]&&M1[i]<M1[i-1]))));};
  const L=f(p,m);return P(x,L,i=>{if(t===1||Y[i]<=0)return f(m,p)(i);return m[i]-p[i]>1&&a[i]>=20&&a[i]<55&&(a[i]>a[i-1]||(p[i]<p[i-1]&&m[i]>m[i-1]));});}],
sar:['Parabolic SAR (PSAR)',0,x=>cmp(x,x.c,psar(x)),1],
macd:['MACD',['MACD Crossover','Zero line crossover'],(x,t)=>{const v=sub(em(x.c,12),em(x.c,26)),s=em(v,9);return P(x,i=>v[i]>s[i]&&(!t||v[i]>0),i=>v[i]<s[i]&&(!t||v[i]<0));}],
ssl:['SSL Channel',0,x=>{const H=sma(x.h,10),L=sma(x.l,10);let t=1;return sign(x,x.c.map((v,i)=>t=v>H[i]?1:v<L[i]?-1:t));}],
wae:['Waddah Attar Explosion',0,x=>{const c=x.c,z=rma(TR(x,1),100).map(v=>v*3.7),t=d1(sub(em(c,20),em(c,40))).map(v=>v*150),e=sd(c,20).map(v=>4*v);return P(x,i=>t[i]>e[i]&&e[i]>z[i],i=>-t[i]>e[i]&&e[i]>z[i]);}],
cmf:['Chaikin Money Flow',0,x=>sign(x,sum(x.c.map((c,i)=>x.h[i]===x.l[i]?0:(2*c-x.l[i]-x.h[i])/(x.h[i]-x.l[i])*x.v[i]),20))],
vi:['Vortex Index',['Simple','Advance'],(x,t)=>{const s=sum(TR(x,1),14),p=sum(x.h.map((v,i)=>M.abs(v-x.l[i-1])),14).map((v,i)=>v/s[i]),m=sum(x.l.map((v,i)=>M.abs(v-x.h[i-1])),14).map((v,i)=>v/s[i]);
  return t?P(x,i=>p[i]>m[i]&&p[i]>1.1&&p[i]>p[i-1]&&m[i]<m[i-1]&&m[i-1]<=.9&&p[i-1]>=1.1,i=>p[i]<m[i]&&m[i]>1.1&&m[i]>m[i-1]&&p[i]<p[i-1]&&p[i-1]<=.9&&m[i-1]>=1.1):cmp(x,p,m);}],
stc:['Schaff Trend Cycle (STC)',0,x=>{const s=v=>fix(stoch(v,v,v,10)).map(q=>nz(q)),v=em(s(em(s(sub(em(x.c,23),em(x.c,50))),3)),3);return P(x,i=>v[i]>=75,i=>v[i]<=25);}],
ao:['Awesome Oscillator',['Zero Line Cross','AC Zero Line Cross','AC Momentum Bar'],(x,t)=>{const a=sub(sma(x.hl2,5),sma(x.hl2,34)),r=sub(a,sma(a,5));return !t?sign(x,a):P(x,i=>r[i]>r[i-1]&&(t===2||r[i]>0),i=>r[i]<r[i-1]&&(t===2||r[i]<0));}],
vo:['Volatility Oscillator',0,x=>{const s=sub(x.c,x.o),d=sd(s,100);return P(x,i=>s[i]>d[i],i=>s[i]<-d[i]);}],
wolf:['Wolfpack Id',0,x=>cmp(x,em(x.c,3),em(x.c,8))],
qqe:['QQE Mod',['Line','Bar','Line & Bar'],(x,t)=>{const a=qq(x,3),b=qq(x,1.61),m=sma(a.T,50),d=sd(a.T,50),r=b.r.map(v=>v-50);return P(x,i=>(t===1||b.T[i]>0)&&(!t||(r[i]>3&&r[i]>m[i]+.35*d[i])),i=>(t===1||b.T[i]<0)&&(!t||(r[i]<-3&&r[i]<m[i]-.35*d[i])));}],
hull:['Hull Suite',0,x=>{const h=wmaH(x.c,55);return cmp(x,h,sh(h,2));}],
ema:['EMA Filter (200)',0,x=>cmp(x,x.c,em(x.c,200)),1],
md:['McGinley Dynamic',0,x=>{const e=em(x.c,14);return cmp(x,x.c,A(x.n,(i,o)=>ok(o[i-1])?o[i-1]+(x.c[i]-o[i-1])/(14*(x.c[i]/o[i-1])**4):e[i]));},1],
ci:['Choppiness Index (61.8)',0,x=>{const s=sum(TR(x,1),14),H=hi(x.h,14),L=lo(x.l,14);return both(x,i=>100*M.log10(s[i]/(H[i]-L[i]))/M.log10(14)<61.8);},1],
dv:['Damiani Volatility (DV)',['Simple','Threshold','10p Difference'],(x,t)=>{const a=atr(x,13),b=atr(x,40),p=sd(x.c,20),q=sd(x.c,100),v=A(x.n,(i,o)=>a[i]/b[i]+.5*(nz(o[i-1])-nz(o[i-3])));return both(x,i=>{const z=1.4-p[i]/q[i];return v[i]>z&&(t===1?v[i]>=1.1:t===2?v[i]-z>=.1:true);});},1],
rma:['RSI MA Direction',0,x=>{const m=rs(x).m;return P(x,i=>m[i]>=m[i-1],i=>m[i]<=m[i-1]);},1],
rlim:['RSI Limit (40 / 60)',0,x=>{const r=rs(x).r;return P(x,i=>r[i]>=40,i=>r[i]<=60);},1],
rmal:['RSI MA Limit (40 / 60)',0,x=>{const m=rs(x).m;return P(x,i=>m[i]>=40,i=>m[i]<=60);},1],
vol:['Volume',['volume above MA','Simple','Delta'],(x,t)=>{const v=x.v,m=sma(v,20),up1=i=>x.c[i]>x.o[i]||(x.c[i]===x.o[i]&&x.c[i]>=x.c[i-1]),u=v.map((q,i)=>up1(i)?q:0),d=v.map((q,i)=>up1(i)?0:-q),e=u.map((q,i)=>q+d[i]);return !t?both(x,i=>v[i]>m[i]):t===1?P(x,i=>u[i]>u[i-1],i=>d[i]<d[i-1]):P(x,i=>e[i]>0&&e[i]>e[i-1],i=>e[i]<0&&e[i]<e[i-1]);},1]};
function count(L,e){let c=0,k=0;return L.map((v,i)=>{if(v)k=++c;for(let j=1;j<=e+1;j++){if(L[i-j])k=++c;else{c=0;break;}}return k;});}
function calc(b,s){
  const g=f=>b.map(f),x={b,n:b.length,o:g(q=>q.open),h:g(q=>q.high),l:g(q=>q.low),c:g(q=>q.close),v:g(q=>q.vol),hl2:g(q=>(q.high+q.low)/2),hlc3:g(q=>(q.high+q.low+q.close)/3)};
  const run=(k,f)=>I[k][2](x,s.t[k]||0,s.exp,f),lead=run(s.lead),on=Object.keys(I).filter(k=>s.on[k]),fs=on.map(k=>run(k,1)),e=s.exp;
  const [L,S]=[0,1].map(d=>{const n=count(lead[d],e);return lead[d].map((v,i)=>v&&n[i]<=e&&fs.every(f=>f[d][i]));});
  let st=0;const sig=L.map((v,i)=>{const p=st;if(v)st=1;else if(S[i])st=-1;return s.alt?(v&&p===-1?1:S[i]&&p===1?-1:0):v?1:S[i]?-1:0;});
  const i=x.n-2,dash=[[I[s.lead][0],lead[0][i],lead[1][i],1],...on.map((k,j)=>[I[k][0],fs[j][0][i],fs[j][1][i]])];
  return {sig:sig.map((v,i)=>i<300?0:v),raw:sig,f:s.lead==='rf'||s.on.rf?filt(x,s.t.rf||0).f:null,k:s.lead==='rqk'||s.on.rqk?kern(x.c):null,dash,name:I[s.lead][0]};
}
return {I,calc};
})();
