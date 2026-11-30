/* Sport LIVE APP — scheda di una squadra o di un atleta (#/squadra?k=sport:tipo:id&n=nome)
   Tutte le partite in tutte le competizioni (campionato, coppe, Europa, amichevoli), la prossima, gli ultimi risultati
   e la posizione in classifica. Calcio, NBA e NHL da ESPN (calendario completo della squadra); tennis con classifica,
   età e notizie; F1 con classifica e ultime gare (Jolpica); per tutti gli altri gli eventi da ieri a dopodomani. */
(function(){
"use strict";
const h=SL.h;
const SPN={calcio:"Calcio",basket:"Basket",tennis:"Tennis",rugby:"Rugby",moto:"Motori",golf:"Golf",hockey:"Hockey"};
const val=s=>s==null?"":typeof s==="object"?(s.displayValue!=null?s.displayValue:s.value!=null?String(s.value):""):String(s);
/* nomi delle competizioni in italiano: quelli delle pagine del calcio, poi qualche nome fisso */
const LNAME={"club.friendly":"Amichevole","fifa.friendly":"Amichevole","fifa.cwc":"Mondiale per club","uefa.super_cup":"Supercoppa UEFA","ita.super_cup":"Supercoppa italiana"};
function soccerComp(slug){const C=SL.cfg.soccer||[];for(const c of C){if(c.k===slug||(c.multi||[]).indexOf(slug)>=0)return c;}return null;}
const nameIt=t=>String(t||"").replace(/^(\d+)(st|nd|rd|th) in /,"$1° in ").replace(/Italian Serie A/,"Serie A").replace(/Italian Serie B/,"Serie B").replace(/English Premier League/,"Premier League")
  .replace(/Spanish LaLiga|Spanish La Liga/,"LaLiga").replace(/German Bundesliga/,"Bundesliga").replace(/French Ligue 1/,"Ligue 1").replace(/ Division$/," Division").replace(/ Conference$/," Conference");

/* evento del calendario ESPN della squadra → riga comune */
function schedRow(e,sport,myId){const c=(e.competitions||[])[0]||{},st=(c.status||e.status||{}).type||{},state=st.state||(st.completed?"post":"pre");
  const side=w=>{const x=(c.competitors||[]).find(k=>k.homeAway===w)||{},t=x.team||{};return{id:String(t.id||""),name:t.shortDisplayName||t.displayName||"—",logo:t.logo||(t.logos&&t.logos[0]&&t.logos[0].href)||"",score:val(x.score),win:!!x.winner};};
  const home=side("home"),away=side("away"),me=home.id===String(myId)?"home":away.id===String(myId)?"away":null;
  const lg=e.league||{},slug=lg.slug||"";let comp="",go=null;
  if(sport==="calcio"){const cc=soccerComp(slug);comp=cc?cc.n:LNAME[slug]||lg.abbreviation||lg.name||"";if(cc)go={sport:"calcio",c:cc.k,e:e.id,d:SL.dayOff(e.date)||""};}
  else if(sport==="basket"){comp="NBA"+(e.seasonType&&/post/i.test(e.seasonType.name||"")?" · playoff":"");go={sport:"basket",e:e.id,d:SL.dayOff(e.date)||""};}
  else if(sport==="hockey"){comp="NHL";go={sport:"hockey",e:"nhl"+e.id,d:SL.dayOff(e.date)||""};}
  let res="";if(state==="post"&&me&&home.score!==""&&away.score!==""){const a=+home.score,b=+away.score,mine=me==="home"?a:b,oth=me==="home"?b:a;
    res=(me==="home"?home.win:away.win)||mine>oth?"V":mine===oth&&!(home.win||away.win)?"N":"P";}
  return{id:String(e.id),date:e.date,state:state==="in"?"in":state==="post"?"post":"pre",live:state==="in",done:state==="post",home,away,me,comp,go,res,slug,cup:!!lg.isTournament,
    status:state==="in"?(st.shortDetail||"LIVE"):state==="post"?(/pen/i.test(st.shortDetail||"")?"d.c.r.":/AET|OT/i.test(st.shortDetail||"")?"d.t.s.":""):""};}
async function espnSchedule(sport,id){
  const base=sport==="calcio"?"soccer/all":sport==="basket"?"basketball/nba":"hockey/nhl";
  const urls=[SL.ESPN+base+"/teams/"+encodeURIComponent(id)+"/schedule"];if(sport==="calcio")urls.push(urls[0]+"?fixture=true");
  const R=await Promise.all(urls.map(u=>SL.tryGet(u,{ttl:60000})));const team=(R.find(d=>d&&d.team)||{}).team||{};
  const seen=new Set(),rows=[];R.forEach(d=>((d&&d.events)||[]).forEach(e=>{if(seen.has(e.id))return;seen.add(e.id);rows.push(schedRow(e,sport,id));}));
  rows.sort((a,b)=>new Date(a.date)-new Date(b.date));
  return{team,rows};}
/* campionato della squadra: la competizione non a eliminazione con più partite */
function homeLeague(rows){const n={};rows.forEach(r=>{if(!r.cup&&r.slug&&r.slug!=="club.friendly")n[r.slug]=(n[r.slug]||0)+1;});return Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||"";}
async function soccerTable(slug,myId){const d=await SL.tryGet(SL.ESPN2+"soccer/"+slug+"/standings",{ttl:6e5});if(!d)return null;
  const E=(SL.espn&&SL.espn.entries)?SL.espn.entries(d):[];if(!E.length)return null;
  const st=(e,k)=>{const s=(e.stats||[]).find(x=>x.name===k||x.type===k);return s?(s.displayValue!=null?s.displayValue:s.value):"";};
  const rows=E.map((e,i)=>({rk:+st(e,"rank")||i+1,id:String(e.team.id),name:e.team.shortDisplayName||e.team.displayName,logo:((e.team.logos||[])[0]||{}).href||"",pld:st(e,"gamesPlayed"),gd:st(e,"pointDifferential"),pts:st(e,"points")}))
    .sort((a,b)=>a.rk-b.rk);
  return{rows,me:rows.findIndex(r=>r.id===String(myId))};}

/* eventi conosciuti (da ieri a dopodomani) dove compare questa squadra o questo atleta */
function known(k,s,n){const items=SL.favAll?SL.favAll():[],nn=SL.norm(n),seen=new Set();
  return items.filter(it=>{if(it.sport!==s||seen.has(it.id))return false;const P=SL.favPeople?SL.favPeople(it):[];const ok=P.some(p=>p.k===k||SL.norm(p.n)===nn);if(ok)seen.add(it.id);return ok;})
    .sort((a,b)=>(b.live-a.live)||(a.done-b.done)||(a.done?new Date(b.date)-new Date(a.date):new Date(a.date)-new Date(b.date)));}
const evTitle=it=>{const L=it.lines||[];if(L.length>=2&&L.every(l=>l.pos==null))return L.slice(0,2).map(l=>String(l.n||"").replace(/^\(\d+\)\s*/,"")).join(" – ");
  const c=String(it.comp||"").split(" · ");return c.length>1?c.slice(-2).join(" · "):(it.comp||"");};

/* ---------- disegno ---------- */
function rowHtml(r){const t=r.live?'<i class="dot"></i>LIVE':r.done?SL.fmtDay(r.date):SL.relDay(r.date)+"<br>"+SL.fmtTime(r.date);
  const opp=r.me==="home"?r.away:r.me==="away"?r.home:null;
  const score=r.state!=="pre"&&r.home.score!==""?'<span class="tmsc'+(r.res?" r"+r.res:"")+'">'+h(r.home.score)+"–"+h(r.away.score)+(r.res?'<i>'+r.res+'</i>':"")+'</span>':'';
  const body='<span class="agmain-t"><b>'+(opp?(r.me==="home"?"":"@ ")+h(opp.name)+(r.me==="home"?" (casa)":""):h(r.home.name+" – "+r.away.name))+'</b><small>'+h(r.comp+(r.status?" · "+r.status:""))+'</small></span>';
  return'<div class="tmrow'+(r.live?" live":"")+'"><span class="agt">'+t+'</span>'+(r.go?'<button type="button" class="agmain" data-go="'+h(JSON.stringify(r.go))+'">':'<span class="agmain">')+
    (opp&&opp.logo?'<img src="'+h(opp.logo)+'" alt="" loading="lazy">':"")+body+(r.go?'</button>':'</span>')+score+'</div>';}
function itemHtml(it){const L=it.lines||[],two=L.length>=2&&L.every(l=>l.pos==null),num=v=>v!==""&&v!=null;
  const sc=two&&it.state!=="pre"&&num(L[0].v)?'<span class="tmsc">'+h(L[0].v)+"–"+h(L[1].v)+'</span>':"";
  return'<div class="tmrow'+(it.live?" live":"")+'"><span class="agt">'+(it.live?'<i class="dot"></i>LIVE':it.done?SL.fmtDay(it.date):SL.relDay(it.date)+"<br>"+SL.fmtTime(it.date))+'</span>'+
    '<button type="button" class="agmain" data-go="'+h(JSON.stringify(it.go||{sport:it.sport}))+'"><span class="agmain-t"><b>'+h(evTitle(it))+'</b><small>'+h((it.comp||"")+(it.done&&it.status?" · "+it.status:""))+'</small></span></button>'+sc+'</div>';}
const sec=(title,inner,cls)=>'<section class="agday tmsec'+(cls?" "+cls:"")+'"><header class="agd"><h2>'+title+'</h2></header>'+inner+'</section>';

SL.sports.squadra={name:"Scheda",page:true,noHead:true,tickerAs:"home",mount(ctx){
  const st=ctx.st,k=String(st.k||""),parts=k.split(":"),s=parts[0],kind=parts[1],id=parts.slice(2).join(":"),n=st.n||id;
  const main=ctx.main,col=(SL.sports[s]&&SL.sports[s].color)||"var(--accent)";
  if(!s||!SPN[s]||!id){main.innerHTML='<div class="vpage"><div class="empty">Scheda non trovata. <button type="button" class="btn" data-srch>'+SL.ico("search")+' CERCA</button></div></div>';
    main.addEventListener("click",e=>{if(e.target.closest("[data-srch]"))SL.nav.openSearch();});return;}
  document.body.style.setProperty("--sa",col);SL.onCleanup(()=>document.body.style.removeProperty("--sa"));
  main.innerHTML='<div class="vpage tmpage sp-'+h(s)+'" style="--tc:'+col+'">'+
    '<div class="vhead"><div class="tmhead"><span class="tmlogo" id="tmLogo">'+SL.ico(s)+'</span><div><h1 id="tmName">'+h(n)+'</h1><p class="muted" id="tmSub">'+h(SPN[s])+(kind==="team"?" · squadra":kind==="player"?" · atleta":" · pilota")+'</p></div></div>'+
      '<div class="vacts">'+SL.star(s,kind,id,n).replace('class="star"','class="star tmstar"')+'<button type="button" class="btn" id="tmSport">'+SL.ico(s)+' '+h(SPN[s].toUpperCase())+'</button><button type="button" class="btn" id="tmBack">← INDIETRO</button></div></div>'+
    '<div class="tmfacts" id="tmFacts"></div><div class="agl tmgrid" id="tmGrid"><div class="loading">Carico la scheda</div></div></div>';
  setTimeout(()=>{document.title=n+" · Sport LIVE APP";},0);
  const $=x=>main.querySelector("#"+x),rid=SL.routeId,alive=()=>rid===SL.routeId;
  const facts=F=>{$("tmFacts").innerHTML=F.filter(f=>f&&f.v).map(f=>'<span class="fact"><small>'+h(f.l)+'</small><b>'+h(f.v)+'</b></span>').join("");};
  const logo=u=>{if(u)$("tmLogo").innerHTML='<img src="'+h(u)+'" alt="">';};
  main.addEventListener("click",e=>{
    if(e.target.closest("#tmBack")){if(history.length>1)history.back();else SL.go({sport:s});return;}
    if(e.target.closest("#tmSport")){SL.go({sport:s});return;}
    const g=e.target.closest("[data-go]");if(g){try{SL.go(JSON.parse(g.dataset.go));}catch(x){}}});

  const generic=(extraTop)=>{const L=known(k,s,n);const live=L.filter(x=>x.live),next=L.filter(x=>x.state==="pre"),done=L.filter(x=>x.done);
    $("tmGrid").innerHTML=(extraTop||"")+(live.length?sec('<i class="dot"></i> In diretta',live.map(itemHtml).join(""),"live"):"")+
      sec("Prossimi",next.length?next.map(itemHtml).join(""):'<p class="muted agnone">Nessun evento in programma fino a dopodomani.</p>')+
      sec("Ultimi risultati",done.length?done.map(itemHtml).join(""):'<p class="muted agnone">Nessun risultato da ieri a oggi.</p>')+
      '<p class="hint tmnote">Per questo sport la scheda mostra gli eventi da ieri a dopodomani.</p>';
    const f=L.find(x=>x.lines&&x.lines.length);if(f){const ln=f.lines.find(l=>SL.norm(l.n).indexOf(SL.norm(n))>=0);if(ln&&ln.img)logo(ln.img);}};

  async function teamESPN(){const {team,rows}=await espnSchedule(s,id);if(!alive())return;
    if(!rows.length&&!team.id){generic();return;}
    logo(team.logo||(team.logos&&team.logos[0]&&team.logos[0].href));
    if(team.displayName&&!st.n)$("tmName").textContent=team.displayName;
    const live=rows.filter(r=>r.live),next=rows.filter(r=>r.state==="pre").slice(0,10),done=rows.filter(r=>r.done).reverse().slice(0,10);
    const form=rows.filter(r=>r.done&&r.res).slice(-5).map(r=>r.res).join(" ");
    const nx=next[0];
    facts([{l:"Classifica",v:nameIt(team.standingSummary)},{l:"Record",v:team.recordSummary?(s==="calcio"?team.recordSummary.replace(/^(\d+)-(\d+)-(\d+)$/,"$1 V · $2 N · $3 P"):team.recordSummary):""},
      {l:"Forma (ultime 5)",v:form},{l:"Prossima",v:nx?(nx.me==="home"?nx.away.name:"@ "+nx.home.name)+" · "+SL.when(nx.date):""}]);
    let table="";if(s==="calcio"){const slug=homeLeague(rows);if(slug){const T=await soccerTable(slug,id);if(!alive())return;
      if(T&&T.me>=0){const a=Math.max(0,Math.min(T.me-3,T.rows.length-7)),W=T.rows.slice(a,a+7),cc=soccerComp(slug);
        table=sec("Classifica · "+h(cc?cc.n:slug),'<table class="tbl tmtbl"><thead><tr><th>#</th><th class="l">Squadra</th><th>G</th><th>DR</th><th>PT</th></tr></thead><tbody>'+
          W.map(r=>'<tr class="'+(r.id===String(id)?"me":"")+'"><td>'+r.rk+'</td><td class="l"><span class="tn">'+(r.logo?'<img class="logo-t" src="'+h(r.logo)+'" alt="" loading="lazy">':"")+h(r.name)+'</span></td><td>'+h(r.pld)+'</td><td>'+h(r.gd)+'</td><td><b>'+h(r.pts)+'</b></td></tr>').join("")+'</tbody></table>'+
          (cc?'<p><button type="button" class="btn" data-go="'+h(JSON.stringify({sport:"calcio",c:cc.k}))+'">CLASSIFICA COMPLETA →</button></p>':""));}}}
    $("tmGrid").innerHTML=(live.length?sec('<i class="dot"></i> In diretta',live.map(rowHtml).join(""),"live"):"")+
      sec("Prossime partite",next.length?next.map(rowHtml).join(""):'<p class="muted agnone">Calendario non ancora pubblicato.</p>')+
      sec("Ultimi risultati",done.length?done.map(rowHtml).join(""):'<p class="muted agnone">Nessuna partita giocata in questa stagione.</p>')+table+
      (s==="calcio"?'<p class="hint tmnote">Tutte le competizioni: campionato, coppe nazionali, coppe europee e amichevoli. V vittoria · N pareggio · P sconfitta.</p>':"");}

  async function tennis(){let tour="atp",rank=null;
    for(const t of ["atp","wta"]){const d=await SL.tryGet(SL.ESPN+"tennis/"+t+"/rankings",{ttl:864e5});const R=(d&&d.rankings&&d.rankings[0]&&d.rankings[0].ranks)||[];
      const r=R.find(x=>String((x.athlete||{}).id)===String(id));if(r){tour=t;rank=r;break;}}
    if(!alive())return;
    const base="https://site.web.api.espn.com/apis/common/v3/sports/tennis/"+tour+"/athletes/"+encodeURIComponent(id);
    const [a,o]=await Promise.all([SL.tryGet(base,{ttl:864e5}),SL.tryGet(base+"/overview",{ttl:36e5})]);if(!alive())return;
    const A=(a&&a.athlete)||{};
    if(rank&&rank.athlete&&rank.athlete.flag)logo(SL.flagUrl(rank.athlete.flag));
    facts([{l:"Classifica "+tour.toUpperCase(),v:rank?rank.current+"° · "+Math.round(rank.points||0).toLocaleString("it-IT")+" punti":""},{l:"Età",v:A.age?A.age+" anni":""},
      {l:"Gioca con",v:A.hand?(A.hand.abbreviation==="L"?"la sinistra":"la destra"):""},{l:"Professionista dal",v:A.debutYear||""}]);
    const news=((o&&o.news)||[]).slice(0,5);
    generic(news.length?sec("Notizie (in inglese)",news.map(x=>'<a class="tmnews" href="'+h((x.links&&x.links.web&&x.links.web.href)||"#")+'" target="_blank" rel="noopener"><b>'+h(x.headline||"")+'</b><small>ESPN · '+h(SL.fmtDay(x.lastModified||x.published||Date.now()))+' ↗</small></a>').join("")):"");}

  async function f1(){const d=await SL.tryGet("https://api.jolpi.ca/ergast/f1/current/driverStandings.json",{ttl:6e5});if(!alive())return;
    const L=((((d||{}).MRData||{}).StandingsTable||{}).StandingsLists||[])[0];const S=(L&&L.DriverStandings)||[],nn=SL.norm(n);
    const me=S.find(x=>SL.norm(x.Driver.givenName+" "+x.Driver.familyName)===nn);
    if(!me){generic();return;}
    facts([{l:"Mondiale F1",v:me.position+"° · "+me.points+" punti"},{l:"Vittorie",v:String(me.wins)},{l:"Squadra",v:(me.Constructors||[]).map(c=>c.name).join(", ")},{l:"Numero",v:me.Driver.permanentNumber||""}]);
    const r=await SL.tryGet("https://api.jolpi.ca/ergast/f1/current/drivers/"+encodeURIComponent(me.Driver.driverId)+"/results.json?limit=100",{ttl:6e5});if(!alive())return;
    const R=((((r||{}).MRData||{}).RaceTable||{}).Races||[]).slice(-8).reverse();
    generic(R.length?sec("Ultime gare di F1",R.map(x=>{const q=(x.Results||[])[0]||{};const pos=q.positionText;return'<div class="tmrow"><span class="agt">'+h(SL.fmtDay(x.date))+'</span><span class="agmain"><span class="agmain-t"><b>'+h(x.raceName.replace(/Grand Prix/,"GP"))+'</b><small>'+h((q.status&&!/Finished|\+\d+ Lap/.test(q.status)?q.status+" · ":"")+(q.points||0)+" punti")+'</small></span></span><span class="tmsc'+(+pos===1?" rV":"")+'">'+h(/^\d+$/.test(pos||"")?pos+"°":pos||"–")+'</span></div>';}).join("")+
      '<p><button type="button" class="btn" data-go="'+h(JSON.stringify({sport:"moto"}))+'">APRI LA F1 →</button></p>'):"");}

  /* squadre ESPN (numero): calendario completo; quelle di LiveScore ("ls…") ed EuroLega ("eu:…") hanno la scheda con gli eventi dei prossimi giorni */
  const espnTeam=kind==="team"&&/^\d+$/.test(id)&&(s==="calcio"||s==="hockey"||s==="basket");
  (espnTeam?teamESPN():s==="tennis"?tennis():s==="moto"?f1():Promise.resolve(generic())).catch(e=>{console.warn(e);if(alive())generic();});
  SL.onPage("live",()=>{if(!espnTeam&&s!=="tennis"&&s!=="moto")generic();});
}};
})();
