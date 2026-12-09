/* Sport LIVE APP — BASKET (NBA, EuroLega, EuroCup)
   NBA: partite, tabellone con quarti, probabilità di vittoria, mappa tiri 2D/3D, box score, migliori, play-by-play, classifica. Dati: ESPN.
   EuroLega ed EuroCup: vedi eurolega.js (feed ufficiali). */
(function(){
"use strict";
const h=SL.h,E=SL.espn,V=SL.viz,UI=SL.ui;
const M=SL.sports.basket={name:"Basket",tab:"Basket",icon:"🏀",color:"#f5803e"};
const EU=SL.euro;
const NY="America/New_York";

/* partite di un giorno italiano: le NBA notturne stanno nella data americana precedente */
async function dayGames(day,ttl){
  const target=SL.dayKey(SL.addDays(Date.now(),day));
  const keys=[SL.dayKey(SL.addDays(Date.now(),day-1),NY),SL.dayKey(SL.addDays(Date.now(),day),NY)];
  const out=[],seen=new Set();
  for(const k of [...new Set(keys)]){const d=await SL.tryGet(SL.ESPN+"basketball/nba/scoreboard?dates="+k,{ttl:ttl==null?15000:ttl});if(!d)continue;
    (d.events||[]).forEach(e=>{if(seen.has(e.id))return;const ev=E.norm(e,"basket","nba","NBA");if(SL.dayKey(ev.date)===target||(day===0&&ev.live)){seen.add(e.id);out.push(ev);}});}
  return E.sort(out);
}
function item(ev){const sc=ev.state!=="pre";
  return{id:"basket:"+ev.id,sport:"basket",comp:"NBA",date:ev.date,state:ev.state,live:ev.live,done:ev.done,status:ev.status,important:ev.fav,ev,
    sig:E.score(ev)+"|"+ev.state+"|"+ev.period,
    lines:[{n:ev.away.name,img:ev.away.logo,v:sc?ev.away.score:"",lose:ev.done&&ev.home.winner},{n:ev.home.name,img:ev.home.logo,v:sc?ev.home.score:"",lose:ev.done&&ev.away.winner}],
    foot:ev.state==="pre"?ev.venue:(ev.away.rec&&ev.home.rec?ev.away.rec+" · "+ev.home.rec:""),go:{sport:"basket",e:ev.id,d:SL.dayOff(ev.date)||""}};}
/* basket italiano (Serie A) e Nazionale da LiveScore: anche in home e in "Live ora" */
const BLS=SL.cfg.basketLS||[],blsOf=k=>BLS.find(c=>c.k===k);
/* nome della fase FIBA in italiano: "Qualification: Europe: 2nd Round: Group J" → "Qualificazioni Mondiali · Europa · 2° turno · girone J" */
const fiba=s=>{s=String(s||"");const g=(s.match(/Group\s+(\w+)/i)||[])[1];
  return(/^Qualification/i.test(s)?"Qualificazioni Mondiali":/eurobasket/i.test(s)?"Europei":/olymp/i.test(s)?"Olimpiadi":/friendl/i.test(s)?"Amichevole":s)+(g?" · girone "+g:"");};
const itn=n=>SL.davis?SL.davis.natName(n):n;
function lsItem(m,c){const sc=m.state!=="pre";
  return{id:"basket:ls"+m.id,sport:"basket",comp:c.n==="Serie A"?"Serie A basket":c.n==="Nazionale"?"Italbasket · "+fiba(m.comp):c.n,date:m.date,state:m.state,live:m.live,done:m.done,status:m.live?"Live":m.done?m.status:"",important:c.k==="naz",
    ev:{league:c.k,state:m.state,period:m.periods.length,home:{id:"ls"+m.home.id,name:m.home.name,score:m.home.score,logo:m.home.logo},away:{id:"ls"+m.away.id,name:m.away.name,score:m.away.score,logo:m.away.logo},comp:c.n,ita:c.k==="naz",important:c.k==="naz"},
    sig:m.home.score+"-"+m.away.score+"|"+m.state+"|"+m.clock,
    lines:[{n:m.home.name,img:m.home.logo,v:sc?m.home.score:"",lose:m.done&&m.win===2},{n:m.away.name,img:m.away.logo,v:sc?m.away.score:"",lose:m.done&&m.win===1}],
    foot:m.live?m.clock:"",go:{sport:"basket",c:c.k,e:m.id,d:SL.dayOff(m.date)||""}};}
async function lsDay(day,ttl){const L=SL.ls;if(!L||!L.ok())return[];
  const S=await L.date("basketball",day,ttl);const out=[];
  [blsOf("lba"),blsOf("naz")].filter(Boolean).forEach(c=>{const g=c.groups[0];
    S.filter(s=>(g.ccd instanceof RegExp?g.ccd.test(s.Ccd||""):s.Ccd===g.ccd)&&(!g.snm||g.snm.test(s.Snm||""))).forEach(s=>(s.Events||[]).forEach(e=>{
      if(g.team&&![].concat(e.T1||[],e.T2||[]).some(t=>t.Nm===g.team))return;out.push(lsItem(L.norm(e,"basketball",{comp:s.Snm,tr:c.k==="naz"&&SL.davis?SL.davis.natName:null}),c));}));});
  return out;}
M.homeFeed=async(day,ttl)=>{const [a,b,c]=await Promise.all([dayGames(day,ttl),EU.day(day,ttl).catch(()=>[]),lsDay(day,ttl).catch(()=>[])]);return a.map(item).concat(b.map(EU.item),c);};
M.onChange=function(p,it){const a=p.ev,b=it.ev,eu=b.league!=="nba";
  const t=eu?b.home.name+" "+b.home.score+" – "+b.away.score+" "+b.away.name:b.away.name+" "+b.away.score+" – "+b.home.score+" "+b.home.name;
  if(a.state==="in"&&b.state==="post")return{id:"f:"+b.id,big:"Finale",title:t,text:b.comp||"NBA",color:"var(--orange)",icon:eu&&b.ita?"ita":undefined};
  if(a.state==="pre"&&b.state==="in")return{id:"k:"+b.id,big:"VIA",title:eu?b.home.name+" – "+b.away.name:b.away.name+" @ "+b.home.name,text:"Palla a due · "+(b.comp||"NBA"),color:"var(--cyan)",important:b.important};
  if(eu&&b.ita&&a.period!==b.period&&b.period>1)return{id:"q:"+b.id+":"+b.period,big:"Q"+(b.period-1),title:t,text:"Fine "+(b.period-1)+"° quarto · "+b.comp,color:"var(--orange)",icon:"ita"};
  if(b.fav&&a.period!==b.period&&b.period>1)return{id:"q:"+b.id+":"+b.period,big:"Q"+(b.period-1),title:t,text:"Fine "+(b.period-1)+"° quarto",color:"var(--orange)"};
  const lead=x=>Math.sign((+x.home.score||0)-(+x.away.score||0));
  if(b.fav&&b.period>=4&&lead(a)!==lead(b)&&lead(b)!==0)return{id:"l:"+b.id+":"+E.score(b),big:"Sorpasso",title:t,text:b.clock,color:"var(--yellow)"};
  return null;};

/* fatti: ultima partita finita, prime della classe a Est e Ovest, prossima palla a due */
M.facts=async function(st){
  /* basket italiano e Nazionale: capolista o ultimo risultato da LiveScore */
  if(st&&blsOf(st.c)){const c=blsOf(st.c),g=c.groups[0],L=SL.ls;if(!L||!L.ok())return[{l:c.n,v:"con l'estensione aggiornata o il proxy dati (⚙)"}];
    const sp=await L.findStage("basketball",{k:"basket-"+c.k+":"+g.k,ccd:g.ccd,snm:g.snm,team:g.team});if(!sp)return[{l:c.n,v:"dati LiveScore"}];
    const stg=await L.stage("basketball",sp.ccd,sp.scd,6e5),T=L.table(stg),out=[{l:c.n,v:c.k==="naz"?fiba(sp.snm):"dati LiveScore"}];
    const r=T[0]&&T[0].rows[0];if(r&&c.k!=="naz")out.push({l:"Capolista",v:r.name+" · "+r.pts+" pt"});
    if(c.k==="naz"){const ev=((stg&&stg.Events)||[]).filter(e=>[].concat(e.T1||[],e.T2||[]).some(t=>t.Nm==="Italy"));const now=Date.now();
      const last=ev.filter(e=>L.state(e).done).sort((a,b)=>L.dt(b.Esd)-L.dt(a.Esd))[0],next=ev.filter(e=>L.state(e).state==="pre").sort((a,b)=>L.dt(a.Esd)-L.dt(b.Esd))[0];
      if(last)out.push({l:"Ultimo risultato",v:itn(last.T1[0].Nm)+" "+last.Tr1+"–"+last.Tr2+" "+itn(last.T2[0].Nm)});
      if(next)out.push({l:"Prossima",v:itn(next.T1[0].Nm)+" – "+itn(next.T2[0].Nm)+" · "+SL.when(L.dt(next.Esd).toISOString())});}
    return out;}
  if(st&&EU.comps[st.c])return EU.facts(st.c);
  const [a,b,c]=await Promise.all([dayGames(0,60000),dayGames(-1,900000),dayGames(1,900000)]);const all=a.concat(b,c);
  const done=all.filter(x=>x.done).sort((x,y)=>new Date(y.date)-new Date(x.date))[0],next=all.filter(x=>x.state==="pre").sort((x,y)=>new Date(x.date)-new Date(y.date))[0];
  const out=[];
  if(done)out.push({l:"Ultima finita",v:done.away.name+" "+done.away.score+"-"+done.home.score+" "+done.home.name,go:{sport:"basket",e:done.id,d:SL.dayOff(done.date)||""}});
  const d=await SL.tryGet(SL.ESPN2+"basketball/nba/standings",{ttl:900000});
  if(d)E.groups(d).forEach(g=>{const top=g.entries.slice().sort((x,y)=>E.stat(y,"winPercent")-E.stat(x,"winPercent"))[0];if(top)out.push({l:"Prima a "+(/East/i.test(g.name)?"Est":"Ovest"),v:top.team.displayName+" · "+E.stat(top,"wins")+"-"+E.stat(top,"losses")});});
  if(next)out.push({l:"Prossima",v:next.away.name+" @ "+next.home.name+" · "+SL.when(next.date),go:{sport:"basket",e:next.id,d:SL.dayOff(next.date)||""}});
  /* in home e sulla pagina NBA anche la capolista di EuroLega */
  if(!st||!st.sport||st.sport==="home")try{const f=await EU.facts("el");if(f[0])out.push(f[0]);}catch(e){}
  return out;
};
/* ordine per importanza: risultato e quarti, migliori, box score, andamento; liste e classifica in fondo */
const DEFS=[
  {k:"tv",n:"Diretta TV",sz:2,fixed:true},
  {k:"match",n:"Partita",sz:2,hero:true},
  {k:"leaders",n:"Migliori in campo",sz:2},
  {k:"box",n:"Box score",sz:2},
  {k:"wp",n:"Probabilità di vittoria",sz:2,est:["Stima ESPN","Probabilità calcolata dal modello statistico di ESPN su punteggio, tempo e possesso: è una stima, non un dato di gioco."]},
  {k:"shots",n:"Mappa tiri",sz:2},
  {k:"pbp",n:"Play-by-play",sz:2,couch:false},
  {k:"table",n:"Classifica",sz:2},
  {k:"games",n:"Tutte le partite",sz:2}
];
/* disposizione iniziale su schermi larghi (UI.matchLayout): colonna larga con Diretta TV, box score, probabilità, mappa tiri e classifica (tante colonne);
   colonna stretta con risultato, migliori in campo, play-by-play e altre partite */
const MLAY={match:"rail",leaders:"rail",pbp:"rail",games:"rail",box:"main",wp:"main",shots:"main",table:"main"};
M.mount=function(ctx){
  const st=ctx.st,liveMode=st.f==="live",comp=EU.comps[st.c]||blsOf(st.c)?st.c:"nba";
  const r0=document.createElement("div");r0.className="row";
  r0.appendChild(UI.chips([UI.liveChip("basket"),{k:"nba",n:"NBA"},{k:"el",n:"EuroLega"},{k:"ec",n:"EuroCup"}].concat(BLS.map(c=>({k:c.k,n:c.n}))),liveMode?"live":comp,v=>SL.go({f:v==="live"?"live":"",c:v==="live"||v==="nba"?"":v,e:"",d:"",r:"",g:""})));
  ctx.sub.appendChild(r0);
  /* basket italiano e Nazionale (LiveScore) */
  if(blsOf(comp)&&!liveMode){const c=blsOf(comp);
    if(!SL.ls||!SL.ls.ok()){const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"need",n:c.n,sz:2}]);UI.tv(cards.tv,"basket");cards.need.body.innerHTML=SL.lsNeedHtml(c.n==="Nazionale"?"La Nazionale di basket":"Il basket italiano ("+c.n+")");SL.lsNeedWire(cards.need.body);return;}
    SL.lsview.mount(ctx,{sport:"basketball",key:"basket-"+c.k,tv:"basket",name:c.n,groups:c.groups,compName:s=>c.k==="naz"?fiba(s.Snm):c.n,
      tr:c.k==="naz"&&SL.davis?SL.davis.natName:null,ita:c.k==="naz"?n=>n==="Italy":null,
      note:"Dati LiveScore (non ufficiale): partite, punteggio per quarto, quintetti e classifica."+(c.k==="naz"?" Partite dell'Italia nelle qualificazioni e nei tornei FIBA.":"")});return;}
  if(liveMode){mountLive(ctx);return;}
  if(comp!=="nba"){EU.mount(ctx,comp,false);return;}
  mountNBA(ctx,false);
};
/* Live ora: NBA di notte, EuroLega ed EuroCup la sera. Mostro quella che sta giocando adesso */
async function mountLive(ctx){const rid=SL.routeId;
  const [n,e]=await Promise.all([dayGames(0,15000).catch(()=>[]),EU.day(0,15000).catch(()=>[])]);
  if(rid!==SL.routeId)return;
  const nl=n.filter(x=>x.live).length,el=e.filter(x=>x.live);
  if(!nl&&el.length){const k=(el.find(x=>x.ita)||el[0]).league;
    const other=el.filter(x=>x.league!==k).length;if(other){const r=document.createElement("div");r.className="row";r.appendChild(UI.liveNote("In corso anche "+other+" partite di "+EU.comps[k==="el"?"ec":"el"].n+": aprila dai pulsanti qui sopra."));ctx.sub.appendChild(r);}
    EU.mount(ctx,k,true);}
  else mountNBA(ctx,true,el);
  UI.dock(ctx.sub,ctx.main);
}
function mountNBA(ctx,liveMode,euLive){
  const st=ctx.st,day=liveMode?0:(+st.d||0);
  const r=document.createElement("div");r.className="row";
  if(liveMode)r.appendChild(UI.liveNote("Solo le partite NBA in corso adesso. Si aggiorna da sola."+(euLive&&euLive.length?" In corso anche "+euLive.length+" partite europee: tocca EuroLega o EuroCup.":"")));
  else{r.appendChild(UI.daynav(day,v=>SL.go({d:v||"",e:""})));
    const hint=document.createElement("span");hint.className="muted";hint.textContent="Orari italiani: le partite della notte sono nel giorno in cui iniziano da noi.";r.appendChild(hint);}
  const strip=document.createElement("div");strip.className="strip";ctx.sub.append(r,strip);
  const cards=UI.mount(ctx.main,DEFS);UI.tv(cards.tv,"basket");UI.matchLayout(ctx.main,MLAY);
  const S={evs:[],sel:st.e||"",sum:null,team:"all",shot3d:SL.store.get("shot3d","2d"),boxT:"a"};
  const sel=()=>S.evs.find(x=>x.id===S.sel);
  UI.seg(cards.shots,[["all","Tutti"],["a","Ospiti"],["h","Casa"]],"all",v=>{S.team=v;drawShots(true);});
  UI.seg(cards.shots,[["2d","2D"],["3d","3D"]],S.shot3d,v=>{S.shot3d=v;SL.store.set("shot3d",v);drawShots(true);});
  const boxSeg=UI.seg(cards.box,[["a","Ospiti"],["h","Casa"]],"a",v=>{S.boxT=v;drawBox();});
  strip.addEventListener("click",e=>{const b=e.target.closest(".mtile");if(b)select(b.dataset.ev);});
  cards.games.body.addEventListener("click",e=>{const b=e.target.closest(".mrow");if(b)select(b.dataset.ev);});
  SL.onPage("flash",id=>{if(!/^basket:/.test(id))return;document.querySelectorAll('[data-ev="'+CSS.escape(id.slice(7))+'"]').forEach(t=>{t.classList.remove("flash");void t.offsetWidth;t.classList.add("flash");});});
  SL.onPage("resize",()=>{drawWP();});
  function select(id){if(id===S.sel)return;S.sel=id;SL.setQuiet({e:id});drawStrip();drawGames();S.sum=null;shots3D=null;["match","wp","shots","leaders","box","pbp"].forEach(k=>cards[k].body.innerHTML=UI.skelFor(k));loadGame(true);}
  async function loadBoard(){
    const all=await dayGames(day,15000);
    S.evs=liveMode?all.filter(x=>x.live||(x.id===S.sel&&x.done)):all;
    if(liveMode&&!S.evs.some(x=>x.live)){const nx=all.concat(await dayGames(1,600000)).filter(x=>x.state==="pre").sort((a,b)=>new Date(a.date)-new Date(b.date))[0];
      S.next=nx?"Nessuna partita in corso. La prossima: <b>"+h(nx.away.name+" @ "+nx.home.name)+"</b> "+h(SL.when(nx.date))+".":"Nessuna partita NBA in corso.";}else S.next="";
    if(!S.sel||!sel()){const p=S.evs.find(x=>x.live&&x.fav)||S.evs.find(x=>x.live)||S.evs.find(x=>x.fav)||S.evs.find(x=>x.done)||S.evs[0];S.sel=p?p.id:"";if(S.sel)SL.setQuiet({e:S.sel});}
    drawStrip();drawGames();}
  function drawStrip(){strip.innerHTML=S.evs.map(ev=>{const t=E.tile(ev,S.sel);return t;}).join("")||'<span class="muted">'+(liveMode?S.next:"Nessuna partita NBA in questo giorno.")+'</span>';}
  function drawGames(){const c=cards.games;const n=S.evs.filter(x=>x.live).length;c.sub(n?n+" in diretta":S.evs.length+" partite");
    if(!S.evs.length){c.body.innerHTML=liveMode?'<div class="nolive">'+SL.ico("basket")+'<div>'+S.next+'</div></div>':UI.empty("Nessuna partita NBA in questo giorno.");return;}
    c.body.innerHTML='<div class="mlist">'+S.evs.map(ev=>{const sc=ev.state!=="pre";
      return'<button type="button" class="mrow'+(ev.id===S.sel?" sel":"")+'" data-ev="'+ev.id+'"><span class="min'+(ev.live?" live":"")+'">'+h(ev.live?ev.clock:ev.done?"FIN":SL.fmtTime(ev.date))+'</span>'+
        '<span class="tt"><img class="logo-t" src="'+h(ev.away.logo)+'" alt="" loading="lazy"><span>'+h(ev.away.name)+'</span></span><span class="s">'+(sc?h(ev.away.score):"")+'</span>'+
        '<span class="tt"><img class="logo-t" src="'+h(ev.home.logo)+'" alt="" loading="lazy"><span>'+h(ev.home.name)+'</span></span><span class="s">'+(sc?h(ev.home.score):"")+'</span>'+
        '<span class="last">'+(function(){const top=t=>{const p=(t.lead||[]).find(x=>x.k==="points");return p?'<b>'+h(String(p.n).replace(/^[A-Z]\.\s*/,""))+'</b> '+h(p.v):"";};
          const a=top(ev.away),b=top(ev.home);if((ev.live||ev.done)&&(a||b))return SL.ico("basket")+"Migliori: "+[a,b].filter(Boolean).join(" · ");
          return h(ev.away.rec&&ev.home.rec?ev.away.rec+" · "+ev.home.rec:ev.venue);})()+'</span></button>';}).join("")+'</div>';}

  async function loadGame(first){const ev=sel();if(!ev){["match","wp","shots","leaders","box","pbp"].forEach(k=>cards[k].body.innerHTML=UI.empty(liveMode?"Nessuna partita in corso adesso: appena ne inizia una compare qui.":"Scegli una partita."));return;}
    try{S.sum=await E.summary("basketball","nba",ev.id,ev.live?8000:600000);}catch(e){if(first)cards.match.body.innerHTML=UI.empty("Dati della partita non disponibili ora.");return;}
    drawMatch();drawWP();drawShots(first);drawLeaders();drawBox();drawPbp();}
  function T(){const ev=sel(),[ch,ca]=V.pair(ev.home.color,ev.away.color);return{ev,ch,ca,hid:ev.home.id,aid:ev.away.id};}
  function drawMatch(){const c=cards.match,t=T(),ev=t.ev,sum=S.sum||{};const hc=((sum.header||{}).competitions||[{}])[0],cs=hc.competitors||[];
    const H=cs.find(x=>x.homeAway==="home")||{},A=cs.find(x=>x.homeAway==="away")||{};const st=(hc.status||{}).type||{};const state=st.state||ev.state;
    const tm=(e,x)=>'<div class="tm"><img src="'+h(e.logo)+'" alt=""><div class="nm">'+h(e.name)+' '+SL.star("basket","team",e.id,e.name)+'</div><div class="rec">'+h(((x.record||[])[0]||{}).summary||e.rec||"")+'</div></div>';
    let s='<div class="bug">'+tm(ev.away,A)+'<div class="mid"><div class="score">'+(state!=="pre"?h(A.score||ev.away.score)+'<i>–</i>'+h(H.score||ev.home.score):'<span style="font-size:.55em">'+h(SL.fmtTime(ev.date))+'</span>')+'</div><div class="clk">'+(state==="in"?'<span class="tag live">'+h(SL.tr.status(st.shortDetail)||ev.clock)+'</span>':state==="post"?'<span class="tag">'+h(SL.tr.status(st.description)||"Finale")+'</span>':'<span class="tag">'+h(SL.when(ev.date))+'</span>')+'</div></div>'+tm(ev.home,H)+'</div>';
    const la=(A.linescores||[]).map(x=>x.displayValue),lh=(H.linescores||[]).map(x=>x.displayValue);
    if(la.length){const n=Math.max(la.length,4);s+='<table class="tbl ls"><thead><tr><th class="l"></th>'+Array.from({length:n},(_,i)=>'<th>'+(i<4?"Q"+(i+1):"OT"+(i-3))+'</th>').join("")+'<th>TOT</th></tr></thead><tbody>'+
      [[ev.away,la,A],[ev.home,lh,H]].map(([e,l,x])=>'<tr><td class="l"><span class="tn"><img class="logo-t" src="'+h(e.logo)+'" alt="">'+h(e.abbr)+'</span></td>'+Array.from({length:n},(_,i)=>'<td>'+h(l[i]||"")+'</td>').join("")+'<td><b>'+h(x.score||"")+'</b></td></tr>').join("")+'</tbody></table>';}
    if(state==="pre")s+='<p class="note" style="text-align:center">Palla a due tra <b class="cdown">'+h(SL.countdown(new Date(ev.date)-Date.now()))+'</b></p>';
    const gi=sum.gameInfo||{};s+='<p class="note" style="text-align:center">'+[gi.venue&&gi.venue.fullName,gi.attendance?"Spettatori "+Number(gi.attendance).toLocaleString("it-IT"):""].filter(Boolean).map(h).join(" · ")+'</p>';
    c.body.innerHTML=s;}
  /* tempo di gioco in minuti */
  const gameMin=(per,clk)=>{let left=0;const s=String(clk||"");if(s.indexOf(":")>=0){const [m,ss]=s.split(":");left=+m+(+ss)/60;}else left=(+s||0)/60;const len=per<=4?12:5,start=per<=4?(per-1)*12:48+(per-5)*5;return start+(len-left);};
  function drawWP(){const c=cards.wp;if(!c.shown||!S.sum)return;const t=T(),wp=S.sum.winprobability||[],plays=S.sum.plays||[];
    if(!wp.length){c.body.innerHTML=UI.empty(t.ev.state==="pre"?"Il grafico parte con la palla a due.":"Probabilità non disponibile.");c.sub("");return;}
    const idx={};plays.forEach(p=>{idx[p.id]=p;});
    const pts=[];wp.forEach(w=>{const p=idx[w.playId];if(!p)return;pts.push([gameMin(p.period&&p.period.number||1,p.clock&&p.clock.displayValue),w.homeWinPercentage*100]);});
    if(!pts.length){c.body.innerHTML=UI.empty("Probabilità non disponibile.");return;}
    const xmax=Math.max(48,pts[pts.length-1][0]);const cur=pts[pts.length-1][1];
    c.body.innerHTML=V.line({w:640,h:220,xmin:0,xmax,ymin:0,ymax:100,yticks:[0,25,50,75,100],mid:50,yfmt:v=>v===50?"50%":v===100?t.ev.home.abbr:v===0?t.ev.away.abbr:"",
      xticks:[[12,"Q2"],[24,"Q3"],[36,"Q4"],[48,"Fine"]],series:[{pts,color:t.ch,width:2.4,fill:"color-mix(in srgb,"+t.ch+" 18%,transparent)",base:50}],label:"Probabilità di vittoria"})+
      '<div class="legend"><span><i style="background:'+t.ch+'"></i>'+h(t.ev.home.name)+' '+cur.toFixed(0)+'%</span><span><i style="background:'+t.ca+'"></i>'+h(t.ev.away.name)+' '+(100-cur).toFixed(0)+'%</span></div><p class="note">Stima ESPN aggiornata a ogni azione: sopra la metà è favorita la squadra di casa.</p>';
    c.sub(h(cur>=50?t.ev.home.abbr+" "+cur.toFixed(0)+"%":t.ev.away.abbr+" "+(100-cur).toFixed(0)+"%"));}
  function shotList(){const t=T();return(S.sum&&S.sum.plays||[]).filter(p=>p.shootingPlay&&p.coordinate&&p.coordinate.x>-100&&!/free throw/i.test(p.text||"")).map(p=>{const w=String(p.team&&p.team.id)===t.hid?"h":"a";
    return{w,x:+p.coordinate.x,y:+p.coordinate.y,made:!!p.scoringPlay,three:/three point|3-pt/i.test(p.text||"")||p.scoreValue===3,txt:p.text,clk:(p.period&&p.period.displayValue||"")+" "+(p.clock&&p.clock.displayValue||"")};}).filter(s=>S.team==="all"||s.w===S.team);}
  let shots3D=null;
  async function drawShots(force){const c=cards.shots;if(!c.shown||!S.sum)return;const t=T(),L=shotList();
    if(!L.length){c.body.innerHTML=UI.empty(t.ev.state==="pre"?"I tiri compaiono durante la partita.":"Nessun tiro con posizione.");c.sub("");return;}
    const mk=w=>{const a=L.filter(s=>s.w===w),m=a.filter(s=>s.made).length,th=a.filter(s=>s.three),tm=th.filter(s=>s.made).length;return{n:a.length,m,th:th.length,tm};};
    const A=mk("a"),H=mk("h");
    c.sub((S.team!=="h"?t.ev.away.abbr+" "+A.m+"/"+A.n:"")+(S.team==="all"?" · ":"")+(S.team!=="a"?t.ev.home.abbr+" "+H.m+"/"+H.n:""));
    const legend='<div class="legend">'+(S.team!=="h"?'<span><i style="background:'+t.ca+'"></i>'+h(t.ev.away.name)+': '+A.m+'/'+A.n+' dal campo, '+A.tm+'/'+A.th+' da tre</span>':"")+(S.team!=="a"?'<span><i style="background:'+t.ch+'"></i>'+h(t.ev.home.name)+': '+H.m+'/'+H.n+', '+H.tm+'/'+H.th+' da tre</span>':"")+'<span>● segnato · ✕ sbagliato</span></div>';
    if(S.shot3d==="3d"&&V.can3D()){if(shots3D&&!force){shots3D(L);return;}try{await court3D(c,L,t);c.body.insertAdjacentHTML("beforeend",legend);}catch(e){console.warn(e);S.shot3d="2d";drawShots(true);}return;}
    shots3D=null;
    let g="";L.forEach(s=>{const col=s.w==="h"?t.ch:t.ca,x=s.x,y=s.y+5.25;
      g+=s.made?'<circle cx="'+x+'" cy="'+y+'" r=".75" fill="'+col+'" stroke="#fff" stroke-width=".15"><title>'+h(s.clk+" "+SL.tr.nba(s.txt))+'</title></circle>':'<g stroke="'+col+'" stroke-width=".3" opacity=".75"><line x1="'+(x-.55)+'" y1="'+(y-.55)+'" x2="'+(x+.55)+'" y2="'+(y+.55)+'"/><line x1="'+(x-.55)+'" y1="'+(y+.55)+'" x2="'+(x+.55)+'" y2="'+(y-.55)+'"/><title>'+h(s.clk+" "+SL.tr.nba(s.txt))+'</title></g>';});
    c.body.innerHTML=V.court(g)+legend;}
  async function court3D(c,L,t){const sc=await V.scene(c.body,{r:62,ph:.85,th:.0,tz:14,ty:0,shadow:40,fog:90,rmin:25,rmax:120,spin:.05});
    const {T:THREE,scene}=sc;
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(50,47),new THREE.MeshStandardMaterial({map:V.courtTexture(THREE),roughness:.55,metalness:.05}));floor.rotation.x=-Math.PI/2;floor.position.set(0,0,23.5);floor.receiveShadow=true;scene.add(floor);
    const sur=new THREE.Mesh(new THREE.PlaneGeometry(90,80),new THREE.MeshStandardMaterial({color:0x10141f,roughness:1}));sur.rotation.x=-Math.PI/2;sur.position.set(0,-.02,23.5);scene.add(sur);
    const bb=new THREE.Mesh(new THREE.BoxGeometry(6,3.5,.15),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.35,roughness:.1}));bb.position.set(0,11.5,1.2);scene.add(bb);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(.75,.06,8,32),new THREE.MeshStandardMaterial({color:0xff6a1a,emissive:0x661800}));rim.rotation.x=Math.PI/2;rim.position.set(0,10,5.25);scene.add(rim);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,11,10),new THREE.MeshStandardMaterial({color:0x333a48}));pole.position.set(0,5.5,-2.5);scene.add(pole);
    const grp=new THREE.Group();scene.add(grp);
    const build=L=>{while(grp.children.length){const o=grp.children.pop();o.geometry&&o.geometry.dispose();}
      L.forEach(s=>{const col=new THREE.Color(s.w==="h"?t.ch:t.ca),x=s.x-25,z=s.y+5.25;
        if(s.made){const hgt=s.three?3.2:2;const m=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,hgt,14),new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.45,roughness:.35}));m.position.set(x,hgt/2,z);m.castShadow=true;grp.add(m);}
        else{const m=new THREE.Mesh(new THREE.TorusGeometry(.38,.08,6,18),new THREE.MeshStandardMaterial({color:col,transparent:true,opacity:.65}));m.rotation.x=-Math.PI/2;m.position.set(x,.1,z);grp.add(m);}});};
    build(L);shots3D=build;}
  function drawLeaders(){const c=cards.leaders,sum=S.sum||{},t=T();const L=sum.leaders||[];
    if(!L.length){c.body.innerHTML=UI.empty("Disponibili durante la partita.");return;}
    const nm={points:"Punti",rebounds:"Rimbalzi",assists:"Assist"};
    c.body.innerHTML=["a","h"].map(w=>{const tid=w==="h"?t.hid:t.aid,blk=L.find(x=>String(x.team&&x.team.id)===tid);if(!blk)return"";
      return'<h3 data-h4 class="muted" style="margin:6px 0">'+h(w==="h"?t.ev.home.name:t.ev.away.name)+'</h3>'+(blk.leaders||[]).filter(x=>nm[x.name]).map(x=>{const l=(x.leaders||[])[0];if(!l)return"";
        return'<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span>'+h(nm[x.name])+'</span><span><b>'+h(l.displayValue)+'</b> '+h(l.athlete&&l.athlete.shortName||"")+'</span></div>';}).join("");}).join("");}
  const BX={MIN:"MIN",PTS:"PT",FG:"Tiri",["3PT"]:"3P",FT:"TL",REB:"RIM",AST:"AST",TO:"PP",STL:"REC",BLK:"Stop",OREB:"RO",DREB:"RD",PF:"F","+/-":"+/-"};
  function drawBox(){const c=cards.box,t=T(),P=((S.sum||{}).boxscore||{}).players||[];
    const blk=P.find(x=>String(x.team&&x.team.id)===(S.boxT==="h"?t.hid:t.aid));
    boxSeg.querySelectorAll("button").forEach(b=>b.textContent=b.dataset.v==="h"?t.ev.home.abbr:t.ev.away.abbr);
    if(!blk||!blk.statistics||!blk.statistics[0]){c.body.innerHTML=UI.empty(t.ev.state==="pre"?"Il box score si riempie durante la partita.":"Box score non disponibile.");return;}
    const s0=blk.statistics[0],lab=s0.labels||[];const keep=["MIN","PTS","REB","AST","FG","3PT","FT","STL","BLK","TO","PF","+/-"];const ix=keep.map(k=>lab.indexOf(k)).filter(i=>i>=0);
    const rows=(s0.athletes||[]).map(a=>'<tr class="'+(a.starter?"":"")+'"><td class="l"><span class="tn">'+(a.starter?"<b>":"")+h(a.athlete&&a.athlete.displayName||"")+(a.starter?"</b>":"")+' <span class="dim">'+h(a.athlete&&a.athlete.position&&a.athlete.position.abbreviation||"")+'</span></span></td>'+
      (a.didNotPlay||!(a.stats||[]).length?'<td colspan="'+ix.length+'" class="l dim">'+h(a.reason||"Non ha giocato")+'</td>':ix.map(i=>'<td>'+(lab[i]==="PTS"?"<b>"+h(a.stats[i])+"</b>":h(a.stats[i]))+'</td>').join(""))+'</tr>').join("");
    const tot=s0.totals?'<tr class="tot"><td class="l"><b>Totale</b></td>'+ix.map(i=>'<td><b>'+h(s0.totals[i]||"")+'</b></td>').join("")+'</tr>':"";
    c.body.innerHTML='<div class="scroll"><table class="tbl srt" data-sk="box"><thead><tr><th class="l">Giocatore</th>'+ix.map(i=>'<th>'+h(BX[lab[i]]||lab[i])+'</th>').join("")+'</tr></thead><tbody>'+rows+tot+'</tbody></table></div><p class="note">PT punti · RIM rimbalzi · TL tiri liberi · REC palle recuperate · PP palle perse · Stop stoppate · F falli. In grassetto il quintetto.</p>';
    c.sub(S.boxT==="h"?t.ev.home.name:t.ev.away.name);}
  function drawPbp(){const c=cards.pbp;if(!c.shown)return;const t=T(),P=((S.sum||{}).plays||[]).slice().reverse().slice(0,160);
    if(!P.length){c.body.innerHTML=UI.empty("Le azioni compaiono durante la partita.");return;}
    c.body.innerHTML='<div class="scroll"><ul class="feed">'+P.map(p=>{const w=String(p.team&&p.team.id)===t.hid?t.ev.home.abbr:String(p.team&&p.team.id)===t.aid?t.ev.away.abbr:"";
      return'<li class="'+(p.scoringPlay?"goal":"")+'"><span class="t">'+h((p.period&&p.period.number?"Q"+p.period.number+" ":"")+(p.clock&&p.clock.displayValue||""))+'</span><span>'+(p.scoringPlay?SL.ico("basket"):"")+'</span><span class="x">'+h(SL.tr.nba(p.text))+'<small>'+h(w)+(p.scoringPlay?" · "+p.awayScore+"-"+p.homeScore:"")+'</small></span></li>';}).join("")+'</ul></div>';}
  async function loadTable(){const c=cards.table,d=await SL.tryGet(SL.ESPN2+"basketball/nba/standings",{ttl:600000});
    if(!d){c.body.innerHTML=UI.empty("Classifica non disponibile.");return;}
    const G=E.groups(d),ev=sel();
    c.body.innerHTML='<div class="scroll">'+G.map(g=>{const rows=g.entries.slice().sort((a,b)=>E.stat(b,"winPercent")-E.stat(a,"winPercent")||E.stat(b,"wins")-E.stat(a,"wins"));
      return'<h3 data-h4 class="muted" style="margin:8px 0 4px">'+h(g.name.replace("Eastern Conference","Est").replace("Western Conference","Ovest"))+'</h3><table class="tbl srt" data-sk="tab"><thead><tr><th>#</th><th class="l">Squadra</th><th>V</th><th>P</th><th>%</th><th>GB</th><th>Serie</th></tr></thead><tbody>'+
        rows.map((x,i)=>{const id=String(x.team.id),me=ev&&(id===ev.home.id||id===ev.away.id);return'<tr class="'+(i<6?"zone-cl":i<10?"zone-el":"")+(me?" me":"")+'"><td>'+(i+1)+'</td><td class="l"><span class="tn"><img class="logo-t" src="'+h(x.team.logos&&x.team.logos[0]&&x.team.logos[0].href||"")+'" alt="" loading="lazy">'+h(x.team.displayName)+SL.star("basket","team",id,x.team.displayName)+'</span></td><td>'+E.stat(x,"wins")+'</td><td>'+E.stat(x,"losses")+'</td><td>'+h(E.statD(x,"winPercent"))+'</td><td>'+h(E.statD(x,"gamesBehind"))+'</td><td>'+h(E.statD(x,"streak"))+'</td></tr>';}).join("")+'</tbody></table>';}).join("")+'</div><div class="legend"><span><i style="background:var(--blue)"></i>Playoff</span><span><i style="background:var(--orange)"></i>Play-in</span></div>';}
  const anyLive=()=>S.evs.some(x=>x.live)||S.evs.some(x=>x.state==="pre"&&new Date(x.date)-Date.now()<15*60000);
  SL.every(async()=>{await loadBoard();if(!S.sum)await loadGame(true);},()=>liveMode||anyLive()?15000:180000);
  SL.every(async()=>{const ev=sel();if(ev&&ev.live)await loadGame(false);},10000,{delay:10000});
  SL.every(loadTable,600000,{delay:1500});
  SL.every(()=>{const el=cards.match.body.querySelector(".cdown"),ev=sel();if(el&&ev)el.textContent=SL.countdown(new Date(ev.date)-Date.now());},1000,{delay:1000});
};
})();
