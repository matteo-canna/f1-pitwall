/* Sport LIVE APP — Home "Adesso in diretta" + raccoglitore in background (contatori live, avvisi)
   Pagina: riquadri grandi per entrare in ogni sport (con dirette, prossimo evento e una notizia),
   poi una colonna per giorno (ieri, oggi, domani, dopodomani) con gli eventi in verticale, divisi per orario. */
(function(){
"use strict";
const h=SL.h;
const SPORTS=["calcio","basket","tennis","rugby","moto","golf","hockey"];
const LIVE=SL.live={items:new Map(),bySport:{},tomorrow:{},updated:0,lastLive:{},loaded:{},failed:{}};
/* data in alto: giorno della settimana, numero e mese sempre abbreviato («Giovedì 10 dic») */
const fDS=new Intl.DateTimeFormat("it-IT",{timeZone:"Europe/Rome",weekday:"long",day:"numeric",month:"short"});
function dayShort(d){try{const t=fDS.format(d).replace(/\.$/,"");return t.charAt(0).toUpperCase()+t.slice(1);}catch(e){return"";}}
/* spia accanto all'orario: luce verde che lampeggia se i dati sono in tempo reale,
   rotella grigia che gira se sto ancora caricando, una fonte non risponde, sei offline o i dati sono vecchi */
function liveState(){const el=document.getElementById("hSt");if(!el)return;
  const all=SPORTS.every(s=>LIVE.loaded[s]),bad=SPORTS.some(s=>LIVE.failed[s]),old=!LIVE.updated||Date.now()-LIVE.updated>150000,off=navigator.onLine===false;
  const ok=all&&!bad&&!old&&!off;
  el.className="hst "+(ok?"ok":"wait");
  const t=ok?"Dati in tempo reale":off?"Sei offline: riprovo appena torna la connessione":!all||!LIVE.updated?"Carico i dati…":bad?"Una fonte non risponde: riprovo":"Aggiorno i dati…";
  el.setAttribute("aria-label",t);el.title=t;}
setInterval(liveState,5000);addEventListener("online",liveState);addEventListener("offline",liveState);

/* ---------- raccoglitore: ogni sport fornisce homeFeed(giorno, ttl) ----------
   Ogni sport ha un tempo massimo: una fonte lenta o ferma non blocca gli altri sport. */
const LIMIT=25000;
const within=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error("tempo scaduto")),ms))]);
async function collect(day){
  const res={};
  await Promise.all(SPORTS.map(async s=>{const m=SL.sports[s];if(!m||!m.homeFeed)return;
    const ttl=day===0?(LIVE.lastLive[s]?15000:240000):1800000;
    try{res[s]=await within(m.homeFeed(day,ttl),LIMIT)||[];}catch(e){console.warn("home",s,e);res[s]=[];}}));
  return res;
}
function applySport(s,list){LIVE.bySport[s]=list;const n=list.filter(x=>x.live).length;LIVE.lastLive[s]=n>0||list.some(x=>x.state==="pre"&&new Date(x.date)-Date.now()<20*60000);SL.setLive(s,n);
  const m=SL.sports[s];
  list.forEach(it=>{const prev=LIVE.items.get(it.id);LIVE.items.set(it.id,it);
    if(prev&&prev.sig!==it.sig&&m.onChange){const a=m.onChange(prev,it);if(a){a.important=a.important!=null?a.important:it.important;a.go=a.go||it.go;a.sport=s;SL.alert(a);SL.emit("flash",it.id);}}});}
/* oggi: ogni sport compare appena arriva, senza aspettare gli altri */
async function tickToday(){
  const day=SL.dayKey(Date.now());
  await Promise.all(SPORTS.map(async s=>{const m=SL.sports[s];if(!m||!m.homeFeed){LIVE.loaded[s]=true;return;}
    const ttl=LIVE.lastLive[s]?15000:240000;
    try{const list=await within(m.homeFeed(0,ttl),LIMIT)||[];LIVE.failed[s]=false;applySport(s,list);}
    catch(e){console.warn("home",s,e);LIVE.failed[s]=true;if(!LIVE.bySport[s])LIVE.bySport[s]=[];}
    LIVE.loaded[s]=true;LIVE.updated=Date.now();LIVE.day=day;
    SL.setLive("home",[...LIVE.items.values()].filter(x=>x.live).length);
    SL.emit("live");SL.ui.refreshLiveChips();}));
}
SL.sports.home={
  name:"Live ora",tab:"Live ora",icon:"●",color:"#e5383b",
  /* se una fonte non ha risposto riprovo presto (20 s), altrimenti al ritmo normale */
  background(){SL.espn.loadItaClubs();const T=SL.every(tickToday,()=>Object.values(LIVE.lastLive).some(Boolean)||Object.values(LIVE.failed).some(Boolean)?20000:90000,{global:true});
    /* mezzanotte: «oggi» cambia giorno. Ricarico subito e butto i giorni già caricati (domani è diventato oggi) */
    setInterval(()=>{if(LIVE.day&&SL.dayKey(Date.now())!==LIVE.day){LIVE.day=SL.dayKey(Date.now());Object.keys(DAYC).forEach(k=>delete DAYC[k]);T.now();SL.emit("newday");}},30000);},
  mount
};

/* ---------- Italia e preferiti, separati ----------
   Italia: Nazionale, Serie A e Coppa Italia, club italiani nelle coppe, tennisti, piloti e golfisti italiani.
   Preferiti: squadre e atleti segnati con ★ su questo dispositivo. */
SL.homeIta=x=>!!((x.ev&&(x.ev.ita||(x.sport==="calcio"&&/^ita\./.test(x.ev.league||""))))||(x.m&&x.m.ita)||(x.lines||[]).some(l=>l.ita));
SL.homeFav=x=>!!((x.ev&&x.ev.fav)||(x.m&&x.m.fav)||(x.T&&x.T.P&&x.T.P.some(p=>p.fav))||(x.lines||[]).some(l=>l.n&&SL.fav.hasName(x.sport,String(l.n).replace(/^\(\d+\)\s*/,""))));

/* ---------- casella di un evento: stessa struttura, ma ogni sport ha colore, forma, trama e impaginazione sue ---------- */
const COL={calcio:"#2fbf71",basket:"#f5803e",tennis:"#c9dc3c",rugby:"#3fa7d6",moto:"#e5383b",golf:"#d8b45a",hockey:"#5bc0eb"};
const stTxt=it=>it.live?(it.status||"Live"):it.done?(it.status||"Finale"):it.allDay?(it.status||"in giornata"):it.tbd?"da definire":SL.fmtTime(it.date);
/* informazioni in più per la casella grande (scheda Oggi) */
const FORM={W:"V",D:"N",L:"P"};
const formHtml=f=>String(f||"").replace(/[^WDLVNP]/gi,"").slice(-5).split("").map(c=>{const x=FORM[c.toUpperCase()]||c.toUpperCase();return'<i class="fm f'+x+'">'+x+'</i>';}).join("");
function sideOf(it,l){const ev=it.ev;if(!ev||!ev.home)return null;return ev.home.name===l.n?ev.home:ev.away.name===l.n?ev.away:null;}
/* marcatori di una squadra: calcio (gol con minuto, rigore, autogol, espulsi), rugby (mete e calci) */
function scorersOf(it,sd){const ev=it.ev;if(!ev)return"";const w=ev.home===sd?"home":ev.away===sd?"away":null;if(!w)return"";
  if(it.sport==="calcio"){const G=(ev.goals||[]).filter(g=>g.side===w),R=(ev.cards||[]).filter(c=>c.side===w&&c.red);if(!G.length&&!R.length)return"";
    const by=[];G.forEach(g=>{let x=by.find(y=>y.n===g.n);if(!x)by.push(x={n:g.n,m:[]});x.m.push(h(g.m)+(g.pen?" <i>rig.</i>":g.og?" <i>aut.</i>":""));});
    return'<span class="scl">'+by.map(x=>'<span class="sc1">'+SL.ico("calcio")+'<b>'+h(x.n)+'</b> '+x.m.join(", ")+'</span>').join("")+
      R.map(c=>'<span class="sc1 red"><i class="rcard"></i><b>'+h(c.n)+'</b> '+h(c.m)+'</span>').join("")+'</span>';}
  if(it.sport==="rugby"){const P=(ev.plays||[]).filter(x=>x.side===w);if(!P.length)return"";
    const tries=P.filter(x=>x.kind==="meta"),kick={};P.filter(x=>x.kind!=="meta").forEach(x=>{const k=kick[x.n]=kick[x.n]||{trasf:0,piazz:0,drop:0};k[x.kind]++;});
    const by=[];tries.forEach(t=>{let x=by.find(y=>y.n===t.n);if(!x)by.push(x={n:t.n,m:[]});x.m.push(h(t.m));});
    const K=Object.keys(kick).map(n=>{const k=kick[n];return'<span class="sc1 kick"><b>'+h(n)+'</b> '+[k.trasf?k.trasf+" trasf.":"",k.piazz?k.piazz+" piazz.":"",k.drop?k.drop+" drop":""].filter(Boolean).join(", ")+'</span>';});
    return'<span class="scl">'+by.map(x=>'<span class="sc1">'+SL.ico("rugby")+'<b>'+h(x.n)+'</b> '+x.m.join(", ")+'</span>').join("")+K.join("")+'</span>';}
  return"";}
/* statistiche della partita: possesso, tiri, angoli (calcio); quarti e migliori (basket) */
const num=v=>{const n=parseFloat(String(v==null?"":v).replace(",","."));return isFinite(n)?n:null;};
function statsOf(it){const ev=it.ev,out=[];if(!ev||!ev.home)return"";
  const L=(it.lines||[]).map(l=>sideOf(it,l)).filter(Boolean);if(L.length!==2)return"";const [A,B]=L;
  /* NBA prima della partita: i migliori della stagione e la favorita */
  if(it.sport==="basket"&&it.state==="pre"){const LB={pointsPerGame:"pt",reboundsPerGame:"rb",assistsPerGame:"ast"};
    [A,B].forEach(t=>{const l=(t.lead||[]).filter(x=>LB[x.k]);if(l.length)out.push('<span class="hx lead"><small>'+h(t.abbr||t.short||"")+'</small>'+l.map(x=>'<span><b>'+h(x.n)+'</b> '+h(String(x.v).replace(".",","))+' '+LB[x.k]+'</span>').join("")+'<em>a partita</em></span>');});
    const m=String(ev.odds||"").match(/^([A-Z]{2,4})\s*(-[\d.]+)$/);if(m)out.push('<span class="hx fav"><small>Favorita</small><b>'+h(m[1])+'</b><span>di '+h(m[2].slice(1).replace(".",","))+' punti</span></span>');}
  if(!(it.live||it.done)){const H=out.filter(Boolean);return H.length?'<span class="ht-stats">'+H.join("")+'</span>':"";}
  if(it.sport==="calcio"){const a=A.stats||{},b=B.stats||{};
    const pa=num(a.possessionPct),pb=num(b.possessionPct);
    if(pa!=null&&pb!=null&&pa+pb>0){const x=Math.round(pa*100/(pa+pb));out.push('<span class="hx poss"><small>Possesso</small><b>'+x+'%</b><i class="bar"><i style="width:'+x+'%"></i></i><b>'+(100-x)+'%</b></span>');}
    const row=(lab,ka,kb)=>{const va=a[ka],vb=b[kb||ka];return va!=null&&vb!=null?'<span class="hx two"><small>'+lab+'</small><b>'+h(va)+'</b><b>'+h(vb)+'</b></span>':"";};
    out.push(row("Tiri","totalShots"),row("In porta","shotsOnTarget"),row("Angoli","wonCorners"),row("Falli","foulsCommitted"));
    const y=ev.yel||{},ya=ev.home===A?y.home:y.away,yb=ev.home===A?y.away:y.home;if(ya||yb)out.push('<span class="hx two"><small>Gialli</small><b>'+(ya||0)+'</b><b>'+(yb||0)+'</b></span>');}
  if(it.sport==="basket"){const n=Math.max((A.ls||[]).length,(B.ls||[]).length);
    if(n){const head=Array.from({length:n},(_,i)=>'<th>'+(i<4?i+1:"S"+(i-3))+'</th>').join("");
      const row=t=>'<tr><td class="l">'+h(t.abbr||t.short||t.name)+'</td>'+Array.from({length:n},(_,i)=>'<td>'+h(t.ls&&t.ls[i]!=null?t.ls[i]:"")+'</td>').join("")+'<td class="t">'+h(t.score==null?"":t.score)+'</td></tr>';
      out.push('<span class="hx qt"><table><thead><tr><th class="l">Quarti</th>'+head+'<th class="t">T</th></tr></thead><tbody>'+row(A)+row(B)+'</tbody></table></span>');}
    const LB={points:"pt",rebounds:"rb",assists:"ast"};
    [A,B].forEach(t=>{const l=(t.lead||[]).filter(x=>LB[x.k]);if(l.length)out.push('<span class="hx lead"><small>'+h(t.abbr||t.short||"")+'</small>'+l.map(x=>'<span><b>'+h(x.n)+'</b> '+h(x.v)+' '+LB[x.k]+'</span>').join("")+'</span>');});
    const fa=num((A.stats||{}).fieldGoalPct),fb=num((B.stats||{}).fieldGoalPct);if(fa!=null&&fb!=null)out.push('<span class="hx two"><small>Al tiro</small><b>'+fa+'%</b><b>'+fb+'%</b></span>');}
  const H=out.filter(Boolean);return H.length?'<span class="ht-stats">'+H.join("")+'</span>':"";}
/* prima della partita: i bomber delle due squadre (calcio) */
function preOf(it){const ev=it.ev;if(!ev||it.state!=="pre"||it.sport!=="calcio")return"";
  const L=(it.lines||[]).map(l=>sideOf(it,l)).filter(Boolean),B=L.map(t=>((t.lead||[]).find(x=>x.k==="goals")||null));
  if(!B.some(Boolean))return"";
  return'<span class="hi">'+SL.ico("goal")+'Bomber: '+B.map((x,i)=>x?'<b>'+h(x.n)+'</b> '+h(x.v)+(x.v==="1"?" gol":" gol"):"").filter(Boolean).join(" · ")+'</span>';}
function liveProg(it){const ev=it.ev||{},s=String(it.status||"");
  if(it.sport==="calcio"){const m=s.match(/(\d+)'/);if(m)return Math.min(1,(+m[1])/90);if(/interv/i.test(s))return .5;}
  if(it.sport==="rugby"){const m=s.match(/(\d+)'/);if(m)return Math.min(1,(+m[1])/80);}
  if(it.sport==="basket"&&ev.period)return Math.min(1,(ev.period-.5)/4);
  return null;}
function moreInfo(it){const out=[],ev=it.ev,now=Date.now();
  if(it.state==="pre"&&!it.allDay&&!it.tbd){const ms=new Date(it.date)-now;if(ms>0){const m=Math.round(ms/60000),hh=Math.floor(m/60),dd=Math.floor(hh/24);
    out.push('<span class="hi cd">'+SL.ico("clock")+'tra <b>'+(dd?dd+" g "+(hh%24)+" h":hh?hh+" h "+(m%60)+" min":Math.max(1,m)+" min")+'</b></span>');}}
  if(it.live){const p=liveProg(it);if(p!=null)out.push('<span class="hi prog" title="Tempo di gioco"><i style="width:'+Math.round(p*100)+'%"></i></span>');}
  {const pre=preOf(it);if(pre)out.push(pre);}
  if(ev&&ev.last&&(it.live||it.done)&&it.sport!=="calcio")out.push('<span class="hi">'+SL.ico(it.sport==="calcio"?"goal":it.sport)+(it.sport==="calcio"?"Ultimo gol: ":"Ultimi punti: ")+'<b>'+h(ev.last.trim())+'</b></span>');
  if(ev&&ev.note)out.push('<span class="hi">'+h(ev.note)+'</span>');
  if(it.m){if(it.m.round)out.push('<span class="hi">'+h(it.m.round)+'</span>');if(it.m.court)out.push('<span class="hi">'+SL.ico("target")+h(it.m.court)+'</span>');}
  if(it.f1&&it.f1.top&&it.f1.top.length)out.push('<span class="hi">'+SL.ico("flag")+h(it.f1.ses)+' · '+h(it.f1.gp)+'</span>');
  if(it.T&&it.T.rnd)out.push('<span class="hi">'+SL.ico("golf")+h(it.T.rnd)+'° giro · '+h(it.T.P.filter(p=>!p.out).length)+' in gara</span>');
  return(out.length?'<span class="ht-info">'+out.join("")+'</span>':"")+statsOf(it);}
SL.homeTile=function(it,opt){
  const big=!!(opt&&opt.big),sp=it.sport;let L=it.lines||[];
  /* golf: nella casella grande i primi 3 (più il miglior italiano) con il punteggio di oggi */
  if(big&&it.T&&it.T.P&&it.T.P.length){const T=it.T,top=T.P.filter(p=>!p.out).slice(0,3),ib=T.ita.filter(p=>!p.out)[0];
    const fp=n=>n==null?"–":n===0?"E":(n>0?"+":"")+n;
    L=top.concat(ib&&top.indexOf(ib)<0?[ib]:[]).map(p=>({pos:p.pos,n:p.name,img:p.flag,ita:p.ita,v:fp(p.score)+(T.live&&p.thru&&p.thru!=="F"?" ("+p.thru+")":""),sub:T.live&&p.today!=null?"oggi "+fp(p.today):""}));}
  const teamOf=l=>it.f1&&it.f1.top?((it.f1.top.find(r=>r.name===l.n)||{}).team||""):"";
  const kind=sp==="tennis"?"tn":L.some(l=>l.pos!=null)?"lb":"tm";
  const subOf=l=>{const sd=sideOf(it,l),sc=sd&&(it.live||it.done)?scorersOf(it,sd):"";if(sc)return sc;
    const rk=sd&&sd.rank&&sd.rank.pos?'<span class="rk">'+sd.rank.pos+'° · '+sd.rank.pts+' pt</span>':"";
    if(rk&&it.state==="pre")return rk+(big&&sd.form?" "+formHtml(sd.form):"");
    if(!big)return"";if(l.sub)return l.sub;const t=teamOf(l);if(t)return h(t);if(!sd)return"";return sd.form?formHtml(sd.form):sd.rec?h(sd.rec):"";};
  const name=l=>{const sb=subOf(l);return'<span class="n">'+h(l.n)+(l.ita?' '+SL.ico("ita"):"")+(sb?'<small class="nsub">'+sb+'</small>':"")+'</span>';};
  const pic=l=>l.img?'<img class="lg" src="'+h(l.img)+'" alt="" loading="lazy">':l.ico?SL.ico(l.ico,"lg"):'<span class="lg"></span>';
  const lines=L.map(l=>{
    if(kind==="tn")return'<span class="ln'+(l.lose?" l":"")+'">'+pic(l)+name(l)+'<span class="sets">'+String(l.v==null?"":l.v).split(/\s+/).filter(Boolean).map(x=>'<b>'+h(x)+'</b>').join("")+'</span></span>';
    if(kind==="lb")return'<span class="ln lb'+(l.pos!=null&&/^T?1$/.test(String(l.pos))?" first":"")+'">'+(l.pos!=null?'<span class="pos">'+h(l.pos)+'</span>':pic(l))+(l.pos!=null&&l.img?'<img class="fl" src="'+h(l.img)+'" alt="" loading="lazy">':"")+name(l)+'<span class="v">'+h(l.v==null?"":l.v)+'</span></span>';
    return'<span class="ln'+(l.lose?" l":"")+'">'+pic(l)+name(l)+'<span class="v">'+h(l.v==null?"":l.v)+'</span></span>';}).join("");
  return'<button type="button" class="htile'+(big?" big":"")+' sp-'+sp+(it.live?" is-live":it.done?" is-done":"")+(it.important?" fav":"")+'" style="--tc:'+COL[sp]+'" data-go="'+h(JSON.stringify(it.go||{sport:sp}))+'" data-id="'+h(it.id)+'">'+
    '<span class="ht-band">'+SL.ico(sp)+'<span class="cmp">'+h(it.comp||SL.sports[sp].name)+'</span>'+(SL.homeIta(it)&&!(sp==="calcio"&&it.ev&&!it.ev.ita)?'<span class="ht-ita" title="Italia">'+SL.ico("ita")+'</span>':"")+(SL.homeFav(it)?'<span class="ht-star" title="Preferito">★</span>':"")+'<span class="ht-st">'+(it.live?'<i class="dot"></i>':"")+h(stTxt(it))+'</span></span>'+
    '<span class="ht-body k-'+kind+'">'+lines+'</span>'+(big?moreInfo(it):"")+
    (function(){const ft=big&&it.ev&&it.ev.venue?it.ev.venue:it.foot;return ft?'<span class="ht-ft">'+h(ft)+'</span>':"";})()+'</button>';
};

/* ---------- sfondo della home: icone degli sport che fluttuano piano e puntini di luce che salgono ----------
   Disposizione casuale ma sempre uguale (seme fisso); su TV meno elementi; ferme se il sistema chiede meno movimento. */
const FLOAT=[["calcio","#2fbf71"],["basket","#f5803e"],["tennis","#c9dc3c"],["rugby","#3fa7d6"],["moto","#e5383b"],["golf","#d8b45a"],["hockey","#5bc0eb"],
  ["golfball","#d8b45a"],["trophy","#ffd166"],["racket","#c9dc3c"],["wheel","#e5383b"],["whistle","#2fbf71"],["star","#ffd166"]];
function floatLayer(){
  const old=document.getElementById("hfloat");if(old)old.remove();
  const ICONS=SL.icons.list,tv=SL.couch()||SL.isTVLike();
  let seed=20261123;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const N=tv?12:22,D=tv?8:16;let html="";
  for(let i=0;i<N;i++){const [n,c]=FLOAT[i%FLOAT.length],big=rnd(),s=Math.round(36+big*120),sw=(1.8*44/s).toFixed(2);
    /* posizioni a griglia "mescolata": coprono tutto lo schermo senza ammassarsi */
    const col=i%6,row=Math.floor(i/6)%4,x=(col+.15+rnd()*.7)*100/6,y=(row+.1+rnd()*.8)*100/Math.ceil(N/6);
    const dur=(34+rnd()*40).toFixed(1);
    html+='<span class="hf" style="left:'+x.toFixed(1)+'%;top:'+y.toFixed(1)+'%;--s:'+s+'px;--o:'+(0.46-big*0.2).toFixed(2)+';--dx:'+((rnd()-.5)*14).toFixed(1)+'vw;--dy:'+((rnd()-.5)*16).toFixed(1)+'vh;--r:'+Math.round((rnd()-.5)*220)+'deg;color:'+c+';animation-duration:'+dur+'s;animation-delay:-'+(rnd()*dur).toFixed(1)+'s">'+
      '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round">'+ICONS[n]+'</g></svg></span>';}
  for(let i=0;i<D;i++){const c=FLOAT[i%6][1],dur=(26+rnd()*34).toFixed(1);
    html+='<i class="hdot" style="left:'+(rnd()*100).toFixed(1)+'%;--s:'+(3+rnd()*5).toFixed(1)+'px;--c:'+c+';--dx:'+((rnd()-.5)*10).toFixed(1)+'vw;animation-duration:'+dur+'s;animation-delay:-'+(rnd()*dur).toFixed(1)+'s"></i>';}
  const el=document.createElement("div");el.id="hfloat";el.className="hfloat";el.setAttribute("aria-hidden","true");el.innerHTML=html;
  document.body.appendChild(el);SL.onCleanup(()=>el.remove());
}

/* ---------- pagina ---------- */
const DAYC={}; /* giorni diversi da oggi: {giorno: {t, res}} */
LIVE.days=DAYC;LIVE.collect=collect; /* servono anche alla finestra dei preferiti */
const DAYS=[-1,0,1,2],OTHER=[-1,1,2];
const dayName=d=>d===0?"Oggi":d===-1?"Ieri":d===1?"Domani":"Dopodomani";
const ONLYK="home.only"; /* "" tutti, "ita" solo Italia, "fav" solo preferiti */
/* ---------- schede dei giorni (Ieri, Oggi, Domani, Dopodomani) ----------
   Componente comune: home e pagine degli sport (es. home del calcio).
   o.box: dove disegnarle · o.id: prefisso degli id · o.items(d): eventi del giorno (null = in caricamento)
   o.pending(): {wait, note} avviso di caricamento per Oggi · o.empty(d): testo se vuoto · o.icon(): icona se vuoto */
SL.dayDeck=function(o){
  const OPEN={},id=o.id||"d";
  o.box.innerHTML='<div class="dswitch" id="'+id+'Switch">'+DAYS.map(d=>'<button type="button" data-day="'+d+'" aria-pressed="'+(d===0)+'">'+dayName(d)+'</button>').join("")+'</div>'+
    '<div class="dcols dstage" id="'+id+'Cols">'+DAYS.map(d=>'<section class="dcol'+(d===0?" dtoday today":" dside"+(d<0?" past":""))+'" data-day="'+d+'" aria-label="'+dayName(d)+'"><header class="dch"><h2 class="dn">'+dayName(d)+'</h2><span class="dd">'+h(SL.fmtDayLong(SL.addDays(Date.now(),d)))+'</span><span class="dc"></span></header><div class="dbody">'+SL.skel("cards")+'</div></section>').join("")+'</div>';
  const cols=o.box.querySelector(".dcols"),sw=o.box.querySelector(".dswitch");
  const imp=x=>x.important?1:0;
  const byTime=(a,b)=>(new Date(a.date)-new Date(b.date))||(imp(b)-imp(a))||(SPORTS.indexOf(a.sport)-SPORTS.indexOf(b.sport));
  /* o.max: tetto di caselle per gruppo (es. home del calcio: poche caselle, il resto con "Mostra altri"); le dirette si vedono sempre tutte */
  const cap=(id,v)=>{if(!o.max||id==="live")return v;const m=typeof o.max==="function"?o.max():o.max;return Math.min(v,m||v);};
  function group(id,title,list,opt){opt=opt||{};if(!list.length)return"";const max=cap(id,opt.max||40),open=OPEN[id],show=open?list:list.slice(0,max);
    const tile=x=>SL.homeTile(x,{big:!!opt.big});
    let html='<div class="dgroup'+(opt.cls?" "+opt.cls:"")+'"><h3 class="dgh">'+title+' <span class="c">'+list.length+'</span></h3><div class="dgrid">';
    if(opt.slots){let last="";show.forEach(x=>{const k=x.allDay?"all":x.tbd?"tbd":SL.fmtTime(x.date);if(k!==last){last=k;html+='<div class="dslot">'+(k==="all"?"Tutto il giorno":k==="tbd"?"Orario da definire":h(k))+'</div>';}html+=tile(x);});}
    else html+=show.map(tile).join("");
    html+='</div>';
    if(list.length>show.length)html+='<button type="button" class="dmore" data-open="'+id+'">Mostra altri '+(list.length-show.length)+' ▾</button>';
    return html+'</div>';}
  let act="0"; /* giorno visibile sul telefono */
  let front=0; /* scheda dei giorni in primo piano (schermi larghi): Oggi, finché non ne scegli un'altra */
  function drawCol(d){const col=cols.querySelector('section[data-day="'+d+'"]');if(!col)return;const body=col.querySelector(".dbody"),cnt=col.querySelector(".dc");
    const all=o.items(d);if(!all){body.innerHTML=SL.skel("cards");return;}
    const nl=all.filter(x=>x.live).length;cnt.innerHTML=(nl?'<span class="live"><i class="dot"></i>'+nl+' live</span> · ':"")+all.length+(all.length===1?" evento":" eventi");
    const firstAll=x=>x.allDay?0:x.tbd?2:1;
    const sortP=(a,b)=>(firstAll(a)-firstAll(b))||byTime(a,b);
    let html="";
    /* caselle grandi nella scheda in primo piano (sui telefoni: Oggi) */
    /* sul telefono le caselle grandi solo per le partite in diretta: le altre compatte, meno da scorrere */
    const cs=cols,narrow=matchMedia("(max-width:760px)").matches,big=d===(cs&&cs.classList.contains("stacked")?front:0)&&!narrow,bigLive=big||(narrow&&d===0);
    const pend=d===0&&o.pending?o.pending():{wait:[],note:""},wait=pend.wait,note=pend.note;
    if(d===0){const live=all.filter(x=>x.live).sort((a,b)=>(imp(b)-imp(a))||byTime(a,b)),pre=all.filter(x=>x.state==="pre"&&!x.live).sort(sortP),done=all.filter(x=>x.done&&!x.live).sort((a,b)=>(imp(b)-imp(a))||(new Date(b.date)-new Date(a.date)));
      html=group("live",'<i class="dot"></i> In diretta ora',live,{cls:"g-live",big:bigLive})+group("pre","Prossime",pre,{slots:true,max:30,big})+group("done","Finite oggi",done,{max:8,big});}
    else if(d<0){const done=all.slice().sort(sortP);html=group("y","Risultati",done,{slots:true,max:30,big});}
    else{const pre=all.slice().sort(sortP);html=group("d"+d,"In programma",pre,{slots:true,max:30,big});}
    if(d===0&&!html&&wait.length){body.innerHTML=note+SL.skel("cards");return;}
    body.innerHTML=(d===0?note:"")+(html||'<div class="dempty">'+SL.ico(o.icon?o.icon():"home")+'<span>'+o.empty(d)+'</span></div>');}
  /* l'altezza del giorno sul telefono la sistema il ResizeObserver, dopo l'impaginazione (niente misure forzate qui).
     v1.88 · telefono e tablet: si vede un giorno (due sul tablet) alla volta. Subito si disegna quello in vista,
     gli altri appena il dispositivo è libero: la pagina si apre molto più in fretta */
  let idleT=0;
  function drawCols(){
    if(!matchMedia("(max-width:1099px)").matches){DAYS.forEach(drawCol);relayoutSoon();return;}
    const i=Math.max(0,DAYS.indexOf(+act)),now=matchMedia("(max-width:760px)").matches?[DAYS[i]]:[DAYS[i],DAYS[i+1]].filter(d=>d!=null);
    now.forEach(drawCol);relayoutSoon();
    const tok=++idleT,rest=DAYS.filter(d=>now.indexOf(d)<0),ric=window.requestIdleCallback||(f=>setTimeout(f,150));
    ric(()=>{if(tok!==idleT||!cols.isConnected)return;rest.forEach(drawCol);},{timeout:700});}
  /* il contenuto cambia (dati arrivati, "mostra altri"): ricalcolo l'altezza del mazzo */
  let rlT=0;const relayoutSoon=()=>{cancelAnimationFrame(rlT);rlT=requestAnimationFrame(()=>{if(cols.classList.contains("stacked"))layoutStage();});};
  /* "mostra altri" → apre il gruppo */
  o.box.addEventListener("click",e=>{const more=e.target.closest(".dmore");if(more){OPEN[more.dataset.open]=1;drawCols();}});
  /* telefono e tablet: le colonne scorrono di lato; i pulsanti dei giorni portano alla colonna */
  /* altezza della barra in alto: serve ai pulsanti dei giorni che restano appiccicati sotto */
  const top=document.getElementById("top"),setTop=()=>{if(top)document.documentElement.style.setProperty("--toph",top.offsetHeight+"px");};requestAnimationFrame(setTop); /* misura al fotogramma dopo, non durante il disegno */SL.onPage("resize",setTop);
  sw.addEventListener("click",e=>{const b=e.target.closest("button[data-day]");if(!b)return;const c=cols.querySelector('.dcol[data-day="'+b.dataset.day+'"]');if(c)cols.scrollTo({left:c.offsetLeft-cols.offsetLeft,behavior:"smooth"});});
  let raf=0;cols.addEventListener("scroll",()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{let best=null,bd=1e9;cols.querySelectorAll(".dcol").forEach(c=>{const d=Math.abs(c.offsetLeft-cols.offsetLeft-cols.scrollLeft);if(d<bd){bd=d;best=c.dataset.day;}});
    sw.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.day===best)));if(best!=null&&best!==act){act=best;fitNarrow();}});},{passive:true});
  /* telefono: i giorni scorrono di lato, ma l'altezza è quella del giorno che stai guardando
     (prima era quella del giorno più lungo: con poche partite restava un grande spazio vuoto sotto) */
  function fitNarrow(){const on=matchMedia("(max-width:760px)").matches&&!cols.classList.contains("stacked");
    if(!on){if(cols.dataset.fit){cols.style.height="";delete cols.dataset.fit;cols.classList.remove("fitday");}return;}
    const c=cols.querySelector('.dcol[data-day="'+act+'"]');if(!c)return;cols.dataset.fit="1";cols.classList.add("fitday");cols.style.height=c.offsetHeight+"px";}
  if(window.ResizeObserver){const ro=new ResizeObserver(()=>fitNarrow());cols.querySelectorAll(".dcol").forEach(c=>ro.observe(c));SL.onCleanup&&SL.onCleanup(()=>ro.disconnect());}
  SL.onPage("resize",fitNarrow);
  /* ---------- schermi larghi: le quattro schede "a mazzo" ----------
     Tutte della stessa misura. Quella in primo piano (all'inizio Oggi) è al centro della pagina, sopra; le altre restano in
     ordine di giorno: quelle prima sbucano da sinistra, quelle dopo da destra, più in basso e dietro.
     Il contenuto delle schede dietro sta nella parte che si vede (--vis), così resta leggibile.
     Passando col mouse (o toccando) una scheda dietro, va lei in primo piano. */
  function layoutStage(){
    const secs={};cols.querySelectorAll("section[data-day]").forEach(s=>{secs[s.dataset.day]=s;});
    /* telefono e tablet: niente mazzo. Lo controllo prima di misurare (misurare qui costringeva a reimpaginare a ogni apertura) */
    const narrow=matchMedia("(max-width:1099px)").matches,C=narrow?0:cols.clientWidth,couch=SL.couch();
    if(narrow||C<1000){cols.classList.remove("stacked");Object.values(secs).forEach(s=>{s.removeAttribute("style");delete s.dataset.side;s.classList.remove("narrow","slim");
      const d=+s.dataset.day;s.classList.toggle("dtoday",d===0);s.classList.toggle("dside",d!==0);});cols.style.height="";return;}
    cols.classList.add("stacked");
    const W=Math.round(Math.min(couch?760:660,Math.max(460,C*0.40)));
    /* altezza: quella dello schermo, ma non più del contenuto (giorni con poche partite: niente spazio vuoto) */
    let nat=0;cols.querySelectorAll("section[data-day]").forEach(s=>{const bd=s.querySelector(".dbody"),last=bd&&bd.lastElementChild;
      if(last)nat=Math.max(nat,last.offsetTop+last.offsetHeight+22);else nat=1e9;});
    if(cols.querySelector(".dbody>.loading"))nat=1e9; /* ancora in caricamento: altezza piena */
    const H=Math.round(Math.max(420,Math.min(innerHeight-120,couch?1150:1000,nat||1e9))),drop=26;
    /* quanto si vede di ogni scheda dietro: tutto lo spazio libero (C-W) diviso fra le schede dietro, a sinistra e a destra,
       la più vicina un po' più larga. Così il mazzo occupa tutta la larghezza, senza vuoti ai lati. */
    const fi=DAYS.indexOf(front),L=DAYS.slice(0,fi).reverse(),R=DAYS.slice(fi+1),WG=[1,.8,.62];
    const tw=L.reduce((a,_,i)=>a+WG[i],0)+R.reduce((a,_,i)=>a+WG[i],0),free=C-W,cap=Math.round(W*0.75);
    const vl=L.map((_,i)=>Math.min(cap,Math.round(free*WG[i]/tw))),vr=R.map((_,i)=>Math.min(cap,Math.round(free*WG[i]/tw)));
    const sum=a=>a.reduce((x,y)=>x+y,0),ml=Math.round((C-(W+sum(vl)+sum(vr)))/2+sum(vl));
    const put=(s,left,top,z,vis,side)=>{if(!s)return;s.style.cssText="left:"+Math.round(left)+"px;top:"+top+"px;width:"+W+"px;height:"+H+"px;z-index:"+z+";--vis:"+vis+"px";
      s.dataset.side=side;s.classList.toggle("narrow",vis<215);s.classList.toggle("slim",vis<130);
      const d=+s.dataset.day;s.classList.toggle("dtoday",side==="main");s.classList.toggle("dside",side!=="main");};
    put(secs[front],ml,0,6,W,"main");
    let off=0;L.forEach((d,i)=>{off+=vl[i];put(secs[d],ml-off,drop*(i+1),5-i,vl[i],"left");});
    off=0;R.forEach((d,i)=>{off+=vr[i];put(secs[d],ml+off,drop*(i+1),5-i,vr[i],"right");});
    cols.style.height=(H+drop*3+6)+"px";}
  /* porta in primo piano la scheda di un giorno (con un breve scorrimento) */
  let animT=0;
  function setFront(d){
    if(d===front||DAYS.indexOf(d)<0||!cols.classList.contains("stacked"))return;
    const old=front;front=d;sw.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(+x.dataset.day===d)));
    cols.classList.add("anim");clearTimeout(animT);animT=setTimeout(()=>cols.classList.remove("anim"),480);
    layoutStage();drawCol(old);drawCol(d);}
  /* mouse sopra una scheda dietro (fermo un istante): va in primo piano.
     Conta solo se il mouse si è mosso davvero: quando le schede scorrono sotto il puntatore fermo non succede niente. */
  let hvT=0,hvDay=null,ptr={x:-1e4,y:-1e4},still={x:-1e4,y:-1e4};
  const hvStop=()=>{clearTimeout(hvT);hvT=0;hvDay=null;};
  cols.addEventListener("mousemove",e=>{ptr={x:e.clientX,y:e.clientY};
    if(!cols.classList.contains("stacked"))return;
    const s=e.target.closest("section[data-day]");
    if(!s||s.dataset.side==="main"){hvStop();return;}
    if(Math.abs(e.clientX-still.x)+Math.abs(e.clientY-still.y)<10)return;
    const d=+s.dataset.day;if(hvDay===d)return;
    hvStop();hvDay=d;hvT=setTimeout(()=>{hvT=0;hvDay=null;still={x:ptr.x,y:ptr.y};setFront(d);},220);});
  cols.addEventListener("mouseleave",hvStop);
  /* tocco o clic su una scheda dietro: prima va in primo piano (il secondo tocco apre la partita) */
  cols.addEventListener("click",e=>{if(!cols.classList.contains("stacked"))return;const s=e.target.closest("section[data-day]");
    if(!s||s.dataset.side==="main")return;e.preventDefault();e.stopPropagation();hvStop();still={x:e.clientX,y:e.clientY};setFront(+s.dataset.day);},true);
  /* da tastiera: il Tab che entra in una scheda dietro la porta davanti */
  cols.addEventListener("focusin",e=>{if(!cols.classList.contains("stacked"))return;const s=e.target.closest("section[data-day]");if(!s||s.dataset.side==="main")return;
    let kb=true;try{kb=e.target.matches(":focus-visible");}catch(x){}if(kb)setFront(+s.dataset.day);});
  layoutStage();SL.onPage("resize",layoutStage);
  /* passando da telefono a schermo largo (o viceversa) cambiano le caselle */
  {let wasN=matchMedia("(max-width:760px)").matches;SL.onPage("resize",()=>{const n=matchMedia("(max-width:760px)").matches;if(n!==wasN){wasN=n;drawCols();}});}
  requestAnimationFrame(()=>{if(cols.classList.contains("stacked"))return;const t=cols.querySelector('.dcol[data-day="0"]');if(t&&cols.scrollWidth>cols.clientWidth+4)cols.scrollLeft=t.offsetLeft-cols.offsetLeft;});
  return{drawCols,drawCol};
};
function mount(ctx){
  const st=ctx.st,main=ctx.main;
  floatLayer();
  const S={comp:"",f:SPORTS.indexOf(st.f)>=0?st.f:"all",only:["ita","fav"].indexOf(SL.store.get(ONLYK,""))>=0?SL.store.get(ONLYK,""):"",open:{}};
  main.innerHTML='<div class="home">'+
    '<div class="hhero" id="hHero"><div><h1><span class="h-live">Adesso in diretta</span></h1><p id="hSub">Carico partite e sessioni di tutti gli sport…</p></div><div class="hstats" id="hStats" role="group" aria-label="Conteggi"></div></div>'+
    '<nav class="hsports" id="hSports" aria-label="Apri uno sport"><div class="hsp-grid" id="hSpRow"></div></nav>'+
    '<div class="dtools"><h2 class="dt-h">Giorno per giorno</h2><button type="button" class="chip hsp-tg" id="hSpTg" aria-controls="hSports" aria-expanded="true" title="Mostra o nascondi i dettagli delle schede degli sport">'+SL.ico("home")+'<span>Riduci sport</span></button><div id="hFilter"></div><div class="chips onlyf" id="hOnly" role="group" aria-label="Mostra solo"><button type="button" class="chip itachip" data-only="ita" aria-pressed="'+(S.only==="ita")+'" title="Solo Nazionale, campionati italiani, club e atleti italiani">'+SL.ico("ita")+'Italia</button><button type="button" class="chip favchip" data-only="fav" aria-pressed="'+(S.only==="fav")+'" title="Solo squadre e atleti che hai segnato con ★">★ Preferiti</button></div>'+
      '<div class="hlinks"><button type="button" class="chip" data-goto="agenda">'+SL.ico("cal")+'La mia settimana</button><button type="button" class="chip" data-goto="multi">'+SL.ico("grid")+'Vista 2×2</button></div>'+
      (!SL.motoData()&&!SL.isTVLike()?'<span class="muted dt-note">MotoGP e Superbike: con l\'estensione per PC (⚙)</span>':"")+'</div>'+
    /* quattro colonne verticali: Ieri a sinistra, Oggi al centro (più grande e in primo piano), Domani e Dopodomani a destra */
    '<div id="hDeck"></div>'+
  '</div>';
  const $=id=>main.querySelector("#"+id);
  SL.ui.hscroll($("hSpRow"),{noWheel:true});
  /* col mouse: tieni premuto e trascina la fila degli sport per scorrerla (un clic semplice resta il filtro);
     col dito scorre già da sola */
  {const row=$("hSpRow");let st=null,moved=false;
    row.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.button!==0)return;st={x:e.clientX,l:row.scrollLeft,id:e.pointerId};moved=false;});
    row.addEventListener("pointermove",e=>{if(!st||e.pointerId!==st.id)return;const dx=e.clientX-st.x;
      if(!moved&&Math.abs(dx)>6){moved=true;row.classList.add("dragging");try{row.setPointerCapture(st.id);}catch(x){}}
      if(moved){row.scrollLeft=st.l-dx;e.preventDefault();}});
    const end=()=>{if(!st)return;st=null;if(moved){row.classList.remove("dragging");/* il rilascio dopo un trascinamento non è un clic */
      const stop=ev=>{ev.stopPropagation();ev.preventDefault();};row.addEventListener("click",stop,{capture:true,once:true});setTimeout(()=>row.removeEventListener("click",stop,{capture:true}),60);}};
    row.addEventListener("pointerup",end);row.addEventListener("pointercancel",end);
    row.addEventListener("dragstart",e=>e.preventDefault());}
  /* titolo, data e conteggi: su schermi larghi stanno al centro della barra in alto (sulla home la barra non ha le schede
     degli sport); su telefono e schermi stretti restano in cima alla pagina */
  const hero=$("hHero"),hq=id=>hero.querySelector("#"+id),homeBox=main.querySelector(".home");
  const placeHero=()=>{const top=document.getElementById("top"),wide=matchMedia("(min-width:1280px)").matches&&!!top;
    if(wide&&hero.parentNode!==top){top.insertBefore(hero,top.querySelector(".topr"));hero.classList.add("intop");}
    else if(!wide&&hero.parentNode!==homeBox){homeBox.prepend(hero);hero.classList.remove("intop");}};
  /* usando le schede dei giorni (Ieri, Oggi, Domani, Dopodomani) la fila degli sport si riduce alla forma essenziale:
     resta nome, numero e una riga, e i giorni salgono. Torna completa col pulsante, passando col mouse sulla fila
     (un attimo fermo) o arrivandoci con la tastiera */
  const sp=$("hSports"),tg=$("hSpTg");let compact=false,hvT=0;
  const setCompact=v=>{if(v===compact)return;compact=v;sp.classList.toggle("is-compact",v);tg.setAttribute("aria-expanded",String(!v));
    tg.querySelector("span").textContent=v?"Dettagli sport":"Riduci sport";};
  tg.addEventListener("click",()=>setCompact(!compact));
  /* riga dei filtri sul telefono: sfumatura a destra finché c'è altro da scorrere */
  {const dt=main.querySelector(".dtools");if(dt){const edge=()=>{dt.style.setProperty("--dtsl",dt.scrollLeft+"px");dt.classList.toggle("at-end",dt.scrollLeft+dt.clientWidth>=dt.scrollWidth-4);dt.classList.toggle("at-start",dt.scrollLeft<=4);};
    dt.addEventListener("scroll",edge,{passive:true});SL.onPage("resize",edge);if(window.ResizeObserver){const r=new ResizeObserver(edge);r.observe(dt);[...dt.children].forEach(c=>r.observe(c));SL.onCleanup(()=>r.disconnect());}setTimeout(edge,0);}}
  const dk=$("hDeck"),shrink=()=>setCompact(true);
  dk.addEventListener("click",shrink);dk.addEventListener("wheel",shrink,{passive:true});dk.addEventListener("focusin",shrink);dk.addEventListener("touchmove",shrink,{passive:true});
  sp.addEventListener("focusin",()=>setCompact(false));
  sp.addEventListener("mouseenter",()=>{if(!compact||S.f!=="all")return; /* con uno sport scelto restano ridotte */clearTimeout(hvT);hvT=setTimeout(()=>setCompact(false),450);});
  sp.addEventListener("mouseleave",()=>clearTimeout(hvT));
  placeHero();addEventListener("resize",placeHero);SL.onCleanup(()=>{removeEventListener("resize",placeHero);if(hero.classList.contains("intop"))hero.remove();});
  /* filtro per sport */
  /* filtri sotto le schede degli sport: lo sport si sceglie toccando la sua scheda qui sopra; qui c'è lo sport scelto (✕ per
     tornare a tutti), le sue competizioni che hanno eventi in questi quattro giorni e il collegamento alla pagina dello sport */
  const PREF={calcio:["Serie A","Champions League","Europa League","Conference League","Coppa Italia","Serie B","Premier League","LaLiga","Bundesliga","Ligue 1"],
    basket:["NBA","EuroLega","EuroCup","Serie A basket"],tennis:["ATP","WTA"],moto:["Formula 1","F1","MotoGP","WorldSBK","IndyCar"],golf:["PGA","DP World","LPGA"],hockey:["NHL"]};
  const compKey=x=>String(x.comp||"").split(" · ")[0].trim();
  const compsOf=s=>{const n={};[0,-1,1,2].forEach(d=>{const res=d===0?LIVE.bySport:(DAYC[d]&&DAYC[d].res);((res&&res[s])||[]).forEach(x=>{const k=compKey(x);if(k)n[k]=(n[k]||0)+1;});});
    const P=PREF[s]||[],r=k=>{const i=P.indexOf(k);return i<0?99:i;};return Object.keys(n).sort((a,b)=>(r(a)-r(b))||(n[b]-n[a])||a.localeCompare(b,"it"));};
  const pickSport=v=>{S.f=v;S.comp="";SL.setQuiet({f:v==="all"?"":v});drawSports();drawFilter();drawCols();
    clearTimeout(hvT);setCompact(v!=="all");}; /* scelto uno sport le schede si riducono (la pagina sale); tornando a «tutti» si riaprono */
  const drawFilter=()=>{const box=$("hFilter");box.innerHTML="";
    if(S.f==="all"){box.innerHTML='<span class="hf-all"><span class="chip" aria-pressed="true">'+SL.ico("home")+'Tutti gli sport</span><span class="hf-hint muted">Tocca la scheda di uno sport qui sopra per vedere solo quello</span></span>';return;}
    const m=SL.sports[S.f],name=S.f==="moto"?"F1 e MotorSport":m.name;
    const sel=document.createElement("span");sel.className="hf-sel sp-"+S.f;sel.style.setProperty("--tc",COL[S.f]);
    sel.innerHTML=SL.ico(S.f)+'<b>'+h(name)+'</b><button type="button" class="hf-x" aria-label="Togli il filtro '+h(name)+': mostra tutti gli sport" title="Mostra tutti gli sport">✕</button>';
    sel.querySelector(".hf-x").onclick=()=>pickSport("all");box.appendChild(sel);
    const C=compsOf(S.f);if(S.comp&&C.indexOf(S.comp)<0)S.comp="";
    if(C.length>1)box.appendChild(SL.ui.chips([{k:"",n:"Tutte"}].concat(C.map(c=>({k:c,n:c}))),S.comp,v=>{S.comp=v;drawFilter();drawCols();},"dfilter hf-comps"));
    const go=document.createElement("button");go.type="button";go.className="chip hf-go";go.dataset.goto=S.f;go.innerHTML='Apri '+h(name)+' →';go.title="Apri la pagina di "+name+" (Diretta TV, classifiche, tutte le sezioni)";box.appendChild(go);};
  drawFilter();
  /* Italia e Preferiti: uno alla volta; ritoccare quello acceso lo spegne */
  $("hOnly").addEventListener("click",e=>{const b=e.target.closest("[data-only]");if(!b)return;S.only=S.only===b.dataset.only?"":b.dataset.only;SL.store.set(ONLYK,S.only);
    $("hOnly").querySelectorAll("[data-only]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.only===S.only)));drawCols();});

  /* riquadri grandi degli sport, con le informazioni del momento */
  const facts={};
  /* sport: tutti in una fila che scorre di lato, schede uguali con tre righe (in diretta, prossima o domani, poi i dati
     del momento). Prima quelli con eventi oggi, poi, più tenui, quelli che oggi non hanno niente */
  function drawSports(){const box=$("hSpRow");
    const I=x=>x.important?1:0;
    const evTxt=x=>x.lines&&x.lines.length>1&&x.lines.every(l=>l.pos==null)?x.lines.slice(0,2).map(l=>l.n).join(" – "):(x.comp||"").split(" · ").slice(-1)[0];
    const when=x=>x.allDay||x.tbd?"":" · "+SL.fmtTime(x.date);
    const act=[],off=[];
    SPORTS.forEach(s=>{const m=SL.sports[s],L=LIVE.bySport[s]||[],nl=L.filter(x=>x.live).length,loaded=!!LIVE.loaded[s];
      const pre=L.filter(x=>x.state==="pre").sort((a,b)=>(I(b)-I(a))||(new Date(a.date)-new Date(b.date)));
      const tm=((DAYC[1]&&DAYC[1].res[s])||[]).filter(x=>x.state==="pre").sort((a,b)=>(I(b)-I(a))||(new Date(a.date)-new Date(b.date)));
      const lv=L.filter(x=>x.live).sort((a,b)=>I(b)-I(a))[0];
      const first=lv?{l:"In diretta"+(lv.status?" · "+lv.status:""),v:evTxt(lv),live:true}:pre[0]?{l:"Prossima"+when(pre[0]),v:evTxt(pre[0])}:tm[0]?{l:"Domani"+when(tm[0]),v:evTxt(tm[0])}:null;
      const F=(facts[s]||[]).slice(0,first||(loaded&&!L.length)?2:3);
      const name=s==="moto"?"Motori":m.name,go=' data-f="'+s+'" aria-pressed="'+(S.f===s)+'" title="Mostra solo '+h(name)+' nelle schede dei giorni (ritocca per tornare a tutti)" style="--tc:'+COL[s]+'"';
      const none=loaded&&!L.length;
      const lead=first||(none?{l:"Oggi",v:"Niente in programma"}:null);
      /* il valore può essere tagliato con «…»: il testo intero resta nel suggerimento al passaggio del mouse */
      const rows=(lead?[lead]:[]).concat(F).map(r=>'<span class="hsp-r'+(r.live?" live":"")+'" title="'+h(r.l+": "+r.v)+'"><small>'+h(r.l)+'</small><b>'+h(r.v)+'</b></span>').join("");
      (none?off:act).push('<button type="button" class="hsp sp-'+s+(nl?" is-live":"")+(none?" is-off":"")+'"'+go+'>'+
        '<span class="hsp-h">'+SL.ico(s,"hsp-ic")+'<b class="hsp-n">'+h(name)+'</b><span class="hsp-c">'+
          (nl?'<span class="hsp-live"><i class="dot"></i>'+nl+' live</span>':"")+
          (loaded?'<b>'+L.length+'</b> oggi':'<span class="skinl"><span class="sr-only">Carico…</span></span>')+'</span></span>'+
        (rows||(loaded?"":'<span class="hsp-r"><small class="skinl"></small><b class="skinl"></b></span>'))+'</button>');});
    box.innerHTML=act.concat(off).join("");}
  SPORTS.forEach(s=>SL.ticker.facts(s,{}).then(F=>{facts[s]=F;if(SL.state.sport==="home")drawSports();}).catch(()=>{}));

  /* colonne dei giorni */
  const dayItems=d=>{const res=d===0?(SPORTS.some(s=>LIVE.loaded[s])?LIVE.bySport:null):(DAYC[d]&&DAYC[d].res);if(!res)return null;const all=[];
    SPORTS.forEach(s=>{if(S.f!=="all"&&S.f!==s)return;(res[s]||[]).forEach(x=>{if(S.comp&&S.f===s&&compKey(x)!==S.comp)return;if(!S.only||(S.only==="ita"?SL.homeIta(x):SL.homeFav(x)))all.push(x);});});return all;};
  const imp=x=>x.important?1:0;
  /* le schede dei giorni */
  const nm=s=>SL.sports[s]?SL.sports[s].name:s,dw=d=>d===0?"oggi":d<0?"ieri":d===1?"domani":"dopodomani";
  const deck=SL.dayDeck({box:$("hDeck"),id:"h",items:dayItems,icon:()=>S.f==="all"?"home":S.f,
    pending:()=>{const wait=SPORTS.filter(s=>!LIVE.loaded[s]&&(S.f==="all"||S.f===s)),ko=SPORTS.filter(s=>LIVE.failed[s]&&(S.f==="all"||S.f===s));
      return{wait,note:(wait.length?'<div class="dpending"><span class="spin"></span>Sto ancora caricando: '+wait.map(nm).join(", ")+'</div>':"")+
        (ko.length?'<div class="dpending err">Non raggiungibili adesso: '+ko.map(nm).join(", ")+' · riprovo tra pochi secondi</div>':"")};},
    empty:d=>S.only==="ita"?"Nessun evento con squadre o atleti italiani "+dw(d)+".":S.only==="fav"?"Nessun evento dei tuoi preferiti "+dw(d)+". Tocca ★ accanto a squadre e atleti per aggiungerli.":"Nessun evento "+dw(d)+(S.f!=="all"?" per "+(S.comp||SL.sports[S.f].name):"")+"."});
  const drawCols=deck.drawCols;
  let lastC="";
  function draw(){drawSports();drawCols();
    /* arrivano dati nuovi: le competizioni dello sport scelto si aggiornano (solo se cambiano, così la riga non salta) */
    if(S.f!=="all"){const k=compsOf(S.f).join("|");if(k!==lastC){lastC=k;drawFilter();}}
    const L=dayItems(0)||[],n=[].concat(...SPORTS.map(s=>LIVE.bySport[s]||[])).filter(x=>x.live).length,tot=[].concat(...SPORTS.map(s=>LIVE.bySport[s]||[])).length;
    const tm=DAYC[1]?[].concat(...SPORTS.map(s=>DAYC[1].res[s]||[])).length:null;
    /* la data è quella dei dati mostrati (subito dopo mezzanotte, finché non arrivano quelli nuovi, resta quella di ieri) */
    const dk=LIVE.day||SL.dayKey(Date.now()),dd=new Date(Date.UTC(+dk.slice(0,4),+dk.slice(4,6)-1,+dk.slice(6,8),12));
    hq("hSub").innerHTML=h(dayShort(dd))+' · '+h(SL.fmtTime(LIVE.updated||Date.now()))+'<span class="hst" id="hSt" role="img"></span><span class="hs-o"> · orari italiani</span>';liveState();
    hero.classList.toggle("h-quiet",!n);
    /* prima dei dati niente «0»: una sagoma al posto del numero */
    const any=SPORTS.some(s=>LIVE.loaded[s]),num=v=>any?v:'<span class="skinl skn"></span><span class="sr-only">…</span>';
    hq("hStats").innerHTML='<span class="hs live"><b>'+num(n)+'</b><small>in diretta</small></span><span class="hs"><b>'+num(tot)+'</b><small>oggi</small></span>'+(tm!=null?'<span class="hs"><b>'+tm+'</b><small>domani</small></span>':"");}
  /* clic: casella → pagina dello sport; "mostra altri" → apre il gruppo */
  main.addEventListener("click",e=>{const gt=e.target.closest("[data-goto]");if(gt){SL.go({sport:gt.dataset.goto});return;}if(e.target.closest(".dmore"))return;
    const f=e.target.closest(".hsp[data-f]");if(f){pickSport(S.f===f.dataset.f?"all":f.dataset.f);return;}
    const b=e.target.closest(".htile,.sptile");if(!b)return;try{SL.go(JSON.parse(b.dataset.go));}catch(x){}});
  SL.onPage("live",()=>{if(SL.state.sport==="home")draw();});
  SL.onPage("flash",id=>{const t=document.querySelector('.htile[data-id="'+CSS.escape(id)+'"]');if(t){t.classList.remove("flash");void t.offsetWidth;t.classList.add("flash");}});
  SL.onPage("fav",()=>drawCols());
  draw();
  const loadDay=d=>async()=>{const c=DAYC[d];if(c&&Date.now()-c.t<1500000){draw();return;}const r=await collect(d);DAYC[d]={t:Date.now(),res:r};if(SL.state.sport==="home")draw();};
  const DT=[SL.every(loadDay(1),1800000),SL.every(loadDay(-1),1800000,{delay:1500}),SL.every(loadDay(2),1800000,{delay:3500})];
  SL.onPage("newday",()=>{draw();DT.forEach(t=>t.now());});
}
})();
