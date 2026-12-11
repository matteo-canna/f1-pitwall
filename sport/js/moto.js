/* Sport LIVE APP — MOTO (MotoGP + WorldSBK)
   Live timing, distacchi in pista, weekend e sessioni, risultati, classifiche, calendario.
   I siti ufficiali non permettono l'accesso da altre pagine: servono i dati sbloccati dall'estensione per PC. */
const nameCase=n=>{n=String(n||"");return n===n.toUpperCase()?n.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()):n;}; /* cognomi tutti maiuscoli dal sito della MotoGP → «Di Giannantonio» */
(function(){
"use strict";
const h=SL.h,UI=SL.ui;
const M=SL.sports.moto={name:"F1 e MotorSport",tab:"F1 e MotorSport",icon:"🏍",color:"#e5383b"};
const GP="https://api.motogp.pulselive.com/motogp/v1/",SBK="https://api.pulselive.worldsbk.com/";
const SES={FP:"Libere",PR:"Practice",Q:"Qualifica",SPR:"Sprint",WUP:"Warm up",RAC:"Gara"};
const sesName=s=>(SES[s.type]||s.type)+(s.number?" "+s.number:"");
const SBKN={RC1:"Gara 1",RC2:"Gara 2",SPRC:"Superpole Race",SP:"Superpole",FP1:"Libere 1",FP2:"Libere 2",FP3:"Libere 3",FP:"Libere",WUP:"Warm up",WUP1:"Warm up 1",WUP2:"Warm up 2"};
const ITA=c=>c==="ITA"||c==="IT";
const favR=(name)=>SL.fav.hasName("moto",name);
const parseLT=s=>{if(!s)return 0;const m=String(s).match(/(?:(\d+)')?(\d+)\.(\d+)/);if(!m)return 0;return(+(m[1]||0))*60+ +m[2]+ +("0."+m[3]);};

/* ---------- MotoGP: dati base ---------- */
const evsOf=s=>SL.get(GP+"results/events?seasonUuid="+s.id,{ttl:36e5});
/* stagione da mostrare: quella «in corso» per la MotoGP, ma tra una stagione e l'altra (es. dicembre) la nuova ha solo
   test invernali non ancora disputati: finché non è iniziata almeno una gara uso la stagione precedente */
async function season(){const L=await SL.get(GP+"results/seasons",{ttl:864e5}),Y=L.slice().sort((a,b)=>b.year-a.year),cur=L.find(s=>s.current)||Y[0],i=Math.max(0,Y.indexOf(cur));
  for(const s of Y.slice(i,i+2)){try{const E=await evsOf(s);if(E.some(e=>!e.test&&new Date(e.date_start).getTime()<=Date.now()))return s;}catch(e){}}
  return cur;}
async function events(){const s=await season();const L=await evsOf(s);return L.filter(e=>!e.test).sort((a,b)=>new Date(a.date_start)-new Date(b.date_start));}
function currentEvent(evs){const now=Date.now();return evs.find(e=>new Date(e.date_start).getTime()-2*864e5<=now&&new Date(e.date_end).getTime()+864e5>=now)||evs.find(e=>new Date(e.date_end).getTime()+864e5>=now)||evs[evs.length-1];}
/* classifica mondiale MotoGP: la MotoGP ha spostato l'indirizzo (v1 → v2 «world-standings»); provo il nuovo, poi il vecchio.
   Restituisco sempre una lista con position, rider, team.name, points, race_wins, podiums */
async function gpStand(sid,cid){
  const v2=await SL.tryGet(GP.replace("/v1/","/v2/")+"results/world-standings?season="+sid+"&category="+cid+"&type=rider",{ttl:600000});
  const L2=v2&&v2.classification&&v2.classification.rider;if(L2&&L2.length)return L2.map(x=>Object.assign({},x,{team:x.team||{name:x.team_name||""}}));
  const v1=await SL.tryGet(GP+"results/standings?seasonUuid="+sid+"&categoryUuid="+cid,{ttl:600000});return(v1&&v1.classification)||[];}
async function gpCat(evId){const C=await SL.get(GP+"results/categories?eventUuid="+evId,{ttl:36e5});return C.find(c=>/MotoGP/i.test(c.name))||C[0];}
async function gpSessions(evId,catId){return SL.get(GP+"results/sessions?eventUuid="+evId+"&categoryUuid="+catId,{ttl:120000});}
async function live(ttl){return SL.get(GP+"timing-gateway/livetiming-lite",{ttl:ttl||3000});}
/* i ritirati/non classificati hanno posizione 0 o -1: vanno in fondo */
const ltRiders=d=>Object.values(d&&d.rider||{}).sort((a,b)=>((a.pos>0?a.pos:900)-(b.pos>0?b.pos:900))||((b.num_lap||0)-(a.num_lap||0)));
const ltToday=d=>{const x=d&&d.head&&d.head.date;if(!x)return false;const [dd,mm,yy]=x.split("/");return yy+mm+dd===SL.dayKey(Date.now());};
const ltState=d=>{const st=d&&d.head&&d.head.session_status_id;if(st==="F")return"post";const R=ltRiders(d);return R.some(r=>r.num_lap>0||r.lap_time)?"in":"pre";};

/* ---------- IndyCar: dati ESPN, nessuna estensione ---------- */
const IRL=SL.ESPN+"racing/irl/";
async function indySeason(ttl){const y=new Date().getFullYear();
  const [a,b,c]=await Promise.all([SL.tryGet(IRL+"scoreboard?dates="+y,{ttl:36e5}),SL.tryGet(IRL+"scoreboard?dates="+(y+1),{ttl:36e5}),SL.tryGet(IRL+"scoreboard",{ttl:ttl||60000})]);
  const map=new Map();[].concat((a&&a.events)||[],(b&&b.events)||[],(c&&c.events)||[]).forEach(e=>map.set(String(e.id),e)); /* il tabellone corrente vince: è il più aggiornato */
  return [...map.values()].sort((x,z)=>new Date(x.date)-new Date(z.date));}
const indyState=e=>((e.status||{}).type||{}).state||"pre";
const indyComp=e=>{const cps=e.competitions||[];return cps.filter(x=>(x.competitors||[]).length).pop()||cps[cps.length-1]||{};};
function indyRows(e){return((indyComp(e).competitors)||[]).slice().sort((a,b)=>(a.order||99)-(b.order||99)).map(x=>{const a=x.athlete||{};
  return{pos:x.order,name:a.displayName||"",flag:SL.flagUrl(a.flag),cc:SL.flagAlt(a),ita:/ital/i.test(SL.flagAlt(a))||/\/ita\.png/i.test(SL.flagUrl(a.flag)),win:!!x.winner,id:String(a.id||x.id||"")};});}
async function indyStandings(){const d=await SL.tryGet(SL.ESPN2+"racing/irl/standings",{ttl:36e5});if(!d)return[];const en=[];
  (function w(n){if(!n)return;if(n.standings&&n.standings.entries)n.standings.entries.forEach(x=>en.push(x));(n.children||[]).forEach(w);})(d);
  const st=(x,k)=>{const v=(x.stats||[]).find(z=>z.name===k);return v?v.value:null;};
  return en.map(x=>({name:x.athlete.displayName,flag:SL.flagUrl(x.athlete.flag),ita:/ital/i.test(SL.flagAlt(x.athlete))||/\/ita\.png/i.test(SL.flagUrl(x.athlete.flag)),id:String(x.athlete.id),rank:st(x,"rank")||99,pts:st(x,"championshipPts")||0,wins:st(x,"wins")})).sort((a,b)=>a.rank-b.rank);}

/* ---------- home e avvisi ---------- */
M.homeFeed=async function(day,ttl){
  const out=[],tgt=SL.dayKey(SL.addDays(Date.now(),day));
  try{(await SL.f1.items(day,ttl)).forEach(x=>out.push(x));}catch(e){} /* Formula 1: sessioni, risultati */
  try{const evs=await indySeason(ttl);evs.filter(e=>SL.dayKey(e.date)===tgt||(day===0&&indyState(e)==="in")).forEach(e=>{const st=indyState(e),R=indyRows(e);
    out.push({id:"moto:indy:"+e.id,sport:"moto",comp:"IndyCar · "+e.name,date:e.date,state:st,live:st==="in",done:st==="post",status:st==="pre"?SL.when(e.date):st==="in"?"In gara":"Finale",important:R.slice(0,1).some(r=>r.ita||favR(r.name)),
      sig:(R[0]&&R[0].id)+"|"+st,indy:R,lines:st==="pre"||!R.length?[{n:"Gara",ico:"flag",v:SL.fmtTime(e.date)}]:R.slice(0,3).concat(R.slice(3).filter(r=>r.ita).slice(0,1)).map(r=>({pos:r.pos,n:r.name,img:r.flag,ita:r.ita,v:r.win?"vince":""})),foot:"IndyCar",go:{sport:"moto",s:"indy"}});});}catch(e){}
  if(!SL.motoData())return out;
  try{
    if(day===0){const d=await live(ttl<20000?5000:60000);if(d&&d.head&&ltToday(d)){const R=ltRiders(d),st=ltState(d),hd=d.head;
      out.push({id:"moto:gp:"+hd.event_id+":"+hd.session_id,sport:"moto",comp:"MotoGP · "+hd.event_tv_name,date:Date.now(),state:st,live:st==="in",done:st==="post",
        status:st==="in"?hd.session_name:st==="post"?"Finita":hd.session_name,important:R.slice(0,1).some(r=>ITA(r.rider_nation)||favR(r.rider_name+" "+r.rider_surname)),R,head:hd,
        sig:(R[0]&&R[0].rider_number)+"|"+st,lines:R.slice(0,3).concat(R.slice(3).filter(r=>ITA(r.rider_nation)).slice(0,1)).map(r=>({pos:r.pos,n:r.rider_name+" "+r.rider_surname,ita:ITA(r.rider_nation),v:r.pos===1?(st==="in"?"Giro "+r.num_lap+"/"+hd.num_laps:""):"+"+r.gap_first})),
        foot:hd.session_name+" · "+hd.circuit_name,go:{sport:"moto",s:"gp"}});}}
    const evs=await events(),ev=currentEvent(evs);if(ev){const cat=await gpCat(ev.id),S=await gpSessions(ev.id,cat.id);
      S.filter(s=>SL.dayKey(s.date)===tgt&&new Date(s.date)>Date.now()&&/SPR|RAC|Q/.test(s.type)).forEach(s=>out.push({id:"moto:gps:"+s.id,sport:"moto",comp:"MotoGP · "+(ev.sponsored_name||ev.name),date:s.date,state:"pre",live:false,done:false,status:SL.when(s.date),important:s.type==="RAC",
        sig:"pre",lines:[{n:sesName(s),ico:s.type==="RAC"||s.type==="SPR"?"flag":"stopwatch",v:SL.fmtTime(s.date)}],foot:(ev.circuit&&ev.circuit.name)||"",go:{sport:"moto",s:"gp"}}));}
  }catch(e){}
  return out;};
M.onChange=function(p,it){
  if(it.f1)return SL.f1.onChange(p,it);
  if(it.indy){const w=it.indy[0];if(w&&p.state!=="post"&&it.state==="post")return{id:"w:"+it.id,big:"Vince",icon:w.ita?"ita":"flag",title:w.name,text:it.comp,color:"var(--red)"};
    if(w&&p.indy&&p.indy[0]&&p.indy[0].id!==w.id&&it.state==="in")return{id:"l:"+it.id+":"+w.id,big:"In testa",title:w.name,text:it.comp,color:"var(--yellow)"};return null;}
  if(!it.R)return null;const a=p.R&&p.R[0],b=it.R[0];if(!b)return null;const nm=b.rider_name+" "+b.rider_surname;
  const imp=ITA(b.rider_nation)||favR(nm);
  if(p.state!=="post"&&it.state==="post")return{id:"w:"+it.id,big:"Vince",icon:ITA(b.rider_nation)?"ita":"flag",title:nm,text:"MotoGP · "+it.head.session_name+" · "+it.head.event_tv_name,color:"var(--red)",important:imp};
  if(a&&a.rider_number!==b.rider_number&&it.state==="in")return{id:"l:"+it.id+":"+b.rider_number+":"+b.num_lap,big:"In testa",title:nm,text:"Giro "+b.num_lap+" · MotoGP "+it.head.session_name,color:"var(--yellow)",important:imp};
  return null;};

/* ---------- fatti: ultima gara e vincitore, leader del mondiale, prossimo GP, Superbike ---------- */
async function indyFacts(n){const out=[];try{const evs=await indySeason(),now=Date.now();
    const last=evs.filter(e=>indyState(e)==="post").pop(),w=last&&indyRows(last).find(r=>r.win);if(w)out.push({l:"Ultima IndyCar · "+last.name.replace(/^Grand Prix of /i,"GP "),v:"vince "+w.name,go:{sport:"moto",s:"indy"}});
    const S=await indyStandings();if(S[0])out.push({l:(evs.some(e=>indyState(e)!=="post")?"Leader":"Campione")+" IndyCar",v:S[0].name+" · "+S[0].pts+" pt",go:{sport:"moto",s:"indy"}});
    const nx=evs.find(e=>new Date(e.date).getTime()>now);if(nx)out.push({l:"Prossima IndyCar",v:nx.name+" · "+SL.when(nx.date),go:{sport:"moto",s:"indy"}});}catch(e){}
  return out.slice(0,n);}
/* fatti per scheda: F1 in apertura (e in home), MotoGP/SBK sulle loro schede, IndyCar sulla sua */
M.facts=async function(st){const s=(st&&st.s)||"";
  if(s==="indy")return indyFacts(3);
  if(s==="gp"||s==="sbk")return motoFacts();
  const [f,m]=await Promise.all([SL.f1.facts().catch(()=>[]),motoFacts().catch(()=>[])]);
  return f.concat(m.slice(0,2));};
async function motoFacts(){
  if(!SL.motoData())return[{l:"MotoGP e Superbike",v:"risultati e classifiche con l'estensione o il proxy (⚙)"}].concat(await indyFacts(3));
  const out=[];
  try{
    const evs=await events(),cur=currentEvent(evs),i=evs.indexOf(cur),now=Date.now();
    for(const ev of [cur,evs[i-1]].filter(Boolean)){const cat=await gpCat(ev.id),S=await gpSessions(ev.id,cat.id);const race=S.filter(s=>s.type==="RAC"&&new Date(s.date)<now).pop();if(!race)continue;
      const d=await SL.tryGet(GP+"results/session/"+race.id+"/classification?test=false",{ttl:600000});const w=d&&d.classification&&d.classification[0];
      if(w&&w.rider){out.push({l:"Ultima gara · "+(ev.sponsored_name||ev.name).replace(/^.*?Grand Prix of /i,"GP "),v:"vince "+w.rider.full_name,go:{sport:"moto"}});break;}}
    const s=await season(),cat=await gpCat(cur.id),st=await gpStand(s.id,cat.id);
    const top=st[0];if(top)out.push({l:"Leader MotoGP "+s.year,v:top.rider.full_name+" · "+top.points+" pt"});
    const ne=evs.find(e=>new Date(e.date_start).getTime()>now);if(ne)out.push({l:"Prossimo GP",v:(ne.sponsored_name||ne.name)+" · dal "+SL.fmtDay(ne.date_start),go:{sport:"moto"}});
  }catch(e){}
  try{const y=new Date().getFullYear(),d=await SL.tryGet(SBK+"wsbk-results/v1/seasons/"+y+"/categories/SBK/riders/standings",{ttl:900000});
    if(d&&d.data&&d.data.length){const top=d.data.slice().sort((a,b)=>a.attributes.position-b.attributes.position)[0];const rd=(d.included||[]).find(x=>x.type==="riders"&&x.id===top.relationships.rider.data.id);
      if(rd)out.push({l:"Leader WorldSBK "+y,v:rd.attributes.name+" "+rd.attributes.surname+" · "+top.attributes.points+" pt",go:{sport:"moto",s:"sbk"}});}}catch(e){}
  return out.concat(await indyFacts(2));
};

/* ---------- pagina ---------- */
const DEFS_GP=[
  {k:"tv",n:"Diretta TV",sz:2,fixed:true},
  {k:"timing",n:"Live timing",sz:2,hero:true},
  {k:"gap",n:"Distacchi in pista",sz:2},
  {k:"results",n:"Risultati sessione",sz:2},
  {k:"weekend",n:"Weekend",sz:2},
  {k:"standings",n:"Classifica mondiale",sz:2},
  {k:"cal",n:"Calendario",sz:2,couch:false}
];
const DEFS_SBK=[
  {k:"tv",n:"Diretta TV",sz:2,fixed:true},
  {k:"latest",n:"Ultima sessione",sz:2,hero:true},
  {k:"round",n:"Round e sessioni",sz:2},
  {k:"standings",n:"Classifica mondiale",sz:2},
  {k:"cal",n:"Calendario",sz:2,couch:false}
];
M.mount=function(ctx){
  const st=ctx.st,ser=["gp","sbk","live","indy"].indexOf(st.s)>=0?st.s:"f1";
  const r=document.createElement("div");r.className="row";
  r.appendChild(UI.chips([UI.liveChip("moto"),{k:"f1",n:"Formula 1"},{k:"gp",n:"MotoGP"},{k:"sbk",n:"WorldSBK"},{k:"indy",n:"IndyCar"}],ser,v=>SL.go({s:v==="f1"?"":v})));
  ctx.sub.appendChild(r);
  if(ser==="f1"){mountF1(ctx);return;}      /* l'app F1 Pit Wall, dentro la pagina */
  if(ser==="indy"){mountIndy(ctx);return;} /* IndyCar non ha bisogno dell'estensione */
  if(!SL.motoData()&&ser!=="live"){
    const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"need",n:"Dati moto",sz:2}]);UI.tv(cards.tv,"moto");
    const tvLike=SL.isTVLike();
    cards.need.body.innerHTML='<div class="empty" style="text-align:left;line-height:1.6"><b>MotoGP e Superbike non permettono ad altri siti di leggere i loro dati.</b><br>'+
      '<b>Formula 1</b> e <b>IndyCar</b> invece funzionano ovunque: toccale qui sopra.<br><br>'+(tvLike?"Su Smart TV, telefono e tablet servono il <b>proxy dati</b>: si imposta una volta in <b>Impostazioni ⚙ → Proxy dati</b> (le istruzioni sono nel sito, cartella proxy).":"Installa (o aggiorna) l'estensione per Chrome/Edge da <b>Impostazioni ⚙</b>: sblocca live timing, risultati e classifiche. È la stessa estensione della Diretta TV dell'app F1.")+
      '<br><br>'+(SL.ext()?'<span class="tag big">Hai la versione '+h(SL.ext())+': aggiornala con lo zip nuovo.</span>':"")+' <button type="button" class="btn pri" id="motoSet">'+SL.ico("gear")+' Apri impostazioni</button>'+'</div>';
    const b=cards.need.body.querySelector("#motoSet");if(b)b.onclick=()=>UI.openSettings("data");
    return;}
  if(ser==="live")mountLive(ctx);else if(ser==="gp")mountGP(ctx);else mountSBK(ctx);
};

/* ---------- "Live ora": apre la serie che è in pista adesso ---------- */
async function mountLive(ctx){
  const rid=SL.routeId,note=document.createElement("div");note.className="row";ctx.sub.appendChild(note);
  note.appendChild(UI.liveNote("Cerco chi è in pista adesso…"));
  const ext=!!SL.motoData();
  const [lt,sb,ie]=await Promise.all([ext?SL.tryGet(GP+"timing-gateway/livetiming-lite",{ttl:5000}):null,ext?SL.tryGet(SBK+"wsbk-results/v1/sessions/latest",{ttl:20000}):null,indySeason(30000).catch(()=>[])]);
  const indyLive=(ie||[]).find(e=>indyState(e)==="in");
  const f1Live=(await SL.f1.sessions(30000).catch(()=>[])).find(s=>SL.f1.state(s)==="in");
  if(rid!==SL.routeId)return; /* nel frattempo hai cambiato pagina */
  const gpLive=lt&&ltToday(lt)&&ltState(lt)==="in";
  const a=sb&&sb.data&&sb.data.attributes||{},sbkLive=!!(a.effective_start_date&&!a.effective_end_date);
  note.innerHTML="";
  if(f1Live){note.appendChild(UI.liveNote("In pista adesso: Formula 1 · "+SL.f1.sesName(f1Live)+" · "+(f1Live.location||"")));mountF1(ctx);return;}
  if(gpLive){note.appendChild(UI.liveNote("In pista adesso: "+(lt.head.category||"MotoGP")+" · "+lt.head.session_name+" · "+lt.head.event_tv_name));mountGP(ctx);}
  else if(sbkLive){note.appendChild(UI.liveNote("In pista adesso: WorldSBK · "+(SBKN[a.short_name]||a.short_name||"")));mountSBK(ctx);}
  else if(indyLive){note.appendChild(UI.liveNote("In pista adesso: IndyCar · "+indyLive.name));mountIndy(ctx,true);return;}
  else{
    const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"nolive",n:"Live ora",sz:2}]);UI.tv(cards.tv,"moto");
    note.innerHTML='<span class="muted">Nessuna sessione in pista in questo momento. Controllo di nuovo ogni minuto.</span>';
    /* prossima sessione: nel GP di questo weekend, altrimenti in quello successivo */
    let nx="";if(ext)try{const evs=await events(),cur=currentEvent(evs),i=evs.indexOf(cur); /* MotoGP solo con l'estensione: senza, il sito rifiuta la richiesta */
      for(const ev of [cur,evs[i+1]].filter(Boolean)){const cat=await gpCat(ev.id),S=await gpSessions(ev.id,cat.id);const n=S.filter(s=>new Date(s.date)>Date.now()).sort((x,y)=>new Date(x.date)-new Date(y.date))[0];
        if(n){nx="La prossima MotoGP: <b>"+h(sesName(n))+"</b> "+h(SL.when(n.date))+" · "+h(ev.sponsored_name||ev.name)+".";break;}}
      const ne=evs.find(e=>new Date(e.date_start)>Date.now());if(!nx&&ne)nx="Prossimo GP: <b>"+h(ne.sponsored_name||ne.name)+"</b>, dal "+h(SL.fmtDay(ne.date_start))+" (orari non ancora pubblicati).";}catch(e){}
    if(rid!==SL.routeId)return;
    cards.nolive.body.innerHTML='<div class="nolive">'+SL.ico("flag")+'<div>Nessuna sessione di Formula 1, MotoGP, WorldSBK o IndyCar in pista adesso.<br>'+(nx||"")+(ext?"":"<br><span class=\"muted\">Per MotoGP e Superbike serve l'estensione per PC (⚙).</span>")+'</div></div>';
    /* ogni minuto: se parte una sessione (F1 sempre, MotoGP solo con l'estensione) la pagina si apre da sola */
    SL.every(async()=>{const d=ext?await SL.tryGet(GP+"timing-gateway/livetiming-lite",{ttl:5000}):null;const f=(await SL.f1.sessions(60000).catch(()=>[])).some(x=>SL.f1.state(x)==="in");
      if(rid===SL.routeId&&(f||(d&&ltToday(d)&&ltState(d)==="in")))SL.route();},60000,{delay:60000});
  }
  UI.dock(ctx.sub,ctx.main);
}

function mountGP(ctx){
  const cards=UI.mount(ctx.main,DEFS_GP);UI.tv(cards.tv,"moto");UI.matchLayout(ctx.main,{timing:"main",gap:"main",results:"main",weekend:"rail",standings:"rail",cal:"rail"}); /* due colonne su schermi larghi */UI.pageSrc=["api.motogp.pulselive.com"];
  const S={prevPos:{},evs:[],ev:null,cat:null,ses:[],resSel:"",lt:null};
  async function tick(){
    let d;try{d=await live(2500);}catch(e){cards.timing.body.innerHTML=UI.empty("Live timing non raggiungibile. Controlla che l'estensione sia attiva e ricarica.");return;}
    S.lt=d;drawTiming();drawGap();}
  function drawTiming(){const c=cards.timing,d=S.lt,hd=d&&d.head;if(!hd){c.body.innerHTML=UI.empty("Nessuna sessione.");return;}
    const R=ltRiders(d),st=ltState(d),lead=R[0]||{};
    c.sub((hd.category||"")+" · "+hd.session_name+" · "+hd.event_tv_name);
    const lapInfo=hd.num_laps&&+hd.num_laps>0?"Giro "+(lead.num_lap||0)+" / "+hd.num_laps:hd.remaining&&hd.remaining!=="0"?"Mancano "+hd.remaining:"";
    let s='<div class="row" style="justify-content:space-between;margin-bottom:8px">'+(st==="in"?'<span class="tag live">Live</span>':st==="post"?'<span class="tag">Finita</span>':'<span class="tag">In attesa</span>')+'<span class="muted">'+h(hd.circuit_name+" · "+hd.date)+'</span><b>'+h(lapInfo)+'</b></div>';
    s+='<div class="tower"><div class="trow h"><span>POS</span><span></span><span>N.</span><span>Pilota</span><span style="text-align:right">Distacco</span><span style="text-align:right">Prec.</span><span class="lt2" style="text-align:right">Ultimo giro</span></div>';
    R.forEach(r=>{const out=!(r.pos>0),prev=S.prevPos[r.rider_number],mv=prev&&!out?prev-r.pos:0;const nm=r.rider_name+" "+r.rider_surname;
      if(out){s+='<div class="trow out'+(ITA(r.rider_nation)?" ita":"")+'"><span class="p">RIT</span><span class="cbar" style="background:#'+h(r.color||"666")+'"></span><span class="no">'+h(r.rider_number)+'</span><span class="nm">'+h(nameCase(r.rider_surname))+'<small>'+h(r.team_name||"")+'</small></span><span class="g">'+h(r.num_lap?r.num_lap+" giri":"")+'</span><span class="g"></span><span class="lt lt2"></span></div>';return;}
      s+='<div class="trow'+(ITA(r.rider_nation)?" ita":"")+(mv>0?" up":mv<0?" dn":"")+'"><span class="p">'+h(r.pos)+'</span><span class="cbar" style="background:#'+h(r.color||"666")+'"></span><span class="no">'+h(r.rider_number)+'</span><span class="nm">'+h(nameCase(r.rider_surname))+'<small>'+h(r.team_name||"")+'</small>'+(r.on_pit?' <span class="tag">BOX</span>':"")+'</span>'+
        '<span class="g">'+(r.pos===1?h(r.num_lap?r.num_lap+" giri":""):"+"+h(r.gap_first))+'</span><span class="g">'+(r.pos===1?"":"+"+h(r.gap_prev))+'</span><span class="lt lt2">'+h(r.last_lap_time||"")+'</span></div>';});
    c.body.innerHTML=s+'</div>';
    if(st==="in")R.forEach(r=>{if(r.pos>0)S.prevPos[r.rider_number]=r.pos;});}
  function drawGap(){const c=cards.gap,d=S.lt;if(!c.shown||!d)return;const lead=(ltRiders(d)[0]||{}).num_lap||0;
    /* solo piloti in gara e a pieni giri: i doppiati falserebbero la scala */
    const R=ltRiders(d).filter(r=>r.pos>0&&(!lead||(r.num_lap||0)>=lead-1)&&!/lap/i.test(r.gap_first||""));if(!R.length){c.body.innerHTML=UI.empty("Nessun dato.");return;}
    const gaps=R.map(r=>r.pos===1?0:parseLT(r.gap_first)).map(g=>isFinite(g)?g:0);const mx=Math.max(5,...gaps);
    const W=1;let s='<div class="gapstrip">';
    R.forEach((r,i)=>{const x=96-(gaps[i]/mx)*90,y=22+(i%4)*19;s+='<div class="dot" title="'+h(r.pos+". "+r.rider_surname+(r.pos>1?" +"+r.gap_first:""))+'" style="left:'+x.toFixed(2)+'%;top:'+y+'%;background:#'+h(r.color||"666")+(ITA(r.rider_nation)?";box-shadow:0 0 0 3px var(--ita)":"")+'">'+h(r.rider_number)+'</div>';});
    s+='<span class="ax" style="right:2%">Leader</span><span class="ax" style="left:2%">+'+mx.toFixed(1)+'s</span></div><p class="note">Ogni pallino è un pilota, messo in base al distacco dal primo. Contorno verde: piloti italiani.</p>';
    c.body.innerHTML=s;c.sub("scala "+mx.toFixed(1)+" s");}
  async function loadWeekend(){
    try{S.evs=await events();}catch(e){cards.weekend.body.innerHTML=UI.empty("Calendario non raggiungibile.");return;}
    S.ev=currentEvent(S.evs);if(!S.ev)return;S.cat=await gpCat(S.ev.id);S.ses=(await gpSessions(S.ev.id,S.cat.id)).sort((a,b)=>new Date(a.date)-new Date(b.date));
    const c=cards.weekend,now=Date.now(),next=S.ses.find(s=>new Date(s.date)>now);
    c.sub(S.ev.sponsored_name||S.ev.name);
    c.body.innerHTML=(next?'<p class="muted">Prossima: <b>'+h(sesName(next))+'</b> '+h(SL.when(next.date))+'</p><div class="cd" data-cd="'+h(next.date)+'">'+h(SL.countdown(new Date(next.date)-now))+'</div>':"")+
      '<ul class="feed" style="margin-top:8px">'+S.ses.map(s=>'<li class="'+(next&&s.id===next.id?"goal":"")+'"><span class="t">'+h(SL.fmtDay(s.date).split(" ")[0])+'</span><span>'+SL.ico(/RAC|SPR/.test(s.type)?"flag":"stopwatch")+'</span><span class="x"><b>'+h(sesName(s))+'</b> '+h(SL.fmtTime(s.date))+'<small>'+h(s.status==="FINISHED"?"conclusa":new Date(s.date)<now?"":"")+'</small></span></li>').join("")+'</ul>'+
      '<p class="note">'+h([(S.ev.circuit&&S.ev.circuit.name),(S.ev.country&&SL.tr.country(S.ev.country.iso))].filter(Boolean).join(" · "))+' · orari italiani</p>';
    drawResultsPicker();drawCal();}
  async function drawResultsPicker(){const c=cards.results;
    /* sessioni con risultati: quelle di questo evento già iniziate, altrimenti l'evento precedente */
    let ev=S.ev,ses=S.ses.filter(s=>new Date(s.date)<Date.now());
    if(!ses.length){const i=S.evs.indexOf(S.ev);ev=S.evs[i-1];if(!ev){c.body.innerHTML=UI.empty("Nessun risultato.");return;}const cat=await gpCat(ev.id);ses=(await gpSessions(ev.id,cat.id)).sort((a,b)=>new Date(a.date)-new Date(b.date));}
    ses=ses.slice().reverse();if(!S.resSel||!ses.find(s=>s.id===S.resSel))S.resSel=(ses.find(s=>/RAC|SPR/.test(s.type))||ses[0]||{}).id;
    c.tools.querySelectorAll("select").forEach(x=>x.remove());
    const sl=document.createElement("select");sl.className="mbtn";sl.style.background="var(--panel2)";sl.setAttribute("aria-label","Sessione");
    sl.innerHTML=ses.map(s=>'<option value="'+s.id+'"'+(s.id===S.resSel?" selected":"")+'>'+h(sesName(s))+'</option>').join("");sl.onchange=()=>{S.resSel=sl.value;drawResults(ev);};c.tools.prepend(sl);
    drawResults(ev);}
  async function drawResults(ev){const c=cards.results;c.sub(ev.sponsored_name||ev.name);
    const d=await SL.tryGet(GP+"results/session/"+S.resSel+"/classification?test=false",{ttl:60000});const C=(d&&d.classification)||[];
    if(!C.length){c.body.innerHTML=UI.empty("Risultati non ancora pubblicati per questa sessione: durante la sessione usa il live timing.");return;}
    c.body.innerHTML='<div class="scroll"><table class="tbl srt" data-sk="res"><thead><tr><th>#</th><th class="l">Pilota</th><th class="l">Squadra</th><th>Tempo / dist.</th><th>PT</th></tr></thead><tbody>'+C.map(x=>{const rd=x.rider||{},it=ITA(rd.country&&rd.country.iso),nm=rd.full_name||"";
      return'<tr class="'+(it?"ita":"")+(favR(nm)?" me":"")+'"><td>'+h(x.position||"–")+'</td><td class="l"><span class="tn" style="max-width:none"><b>'+h(rd.number||"")+'</b> '+h(nm)+SL.star("moto","rider",rd.id||nm,nm)+'</span></td><td class="l">'+h((x.team||{}).name||"")+'</td><td>'+h(x.position===1?(x.time||x.best_lap&&x.best_lap.time||""):(x.gap&&(x.gap.first||x.gap.prev))?"+"+(x.gap.first||x.gap.prev):x.best_lap&&x.best_lap.time||x.status||"")+'</td><td>'+h(x.points||"")+'</td></tr>';}).join("")+'</tbody></table></div>';}
  async function loadStandings(){const c=cards.standings;try{const s=await season(),ev=S.ev||currentEvent(await events()),cat=S.cat||await gpCat(ev.id);
      const C=await gpStand(s.id,cat.id);if(!C.length)throw new Error("vuota");
      c.sub("MotoGP "+s.year);
      c.body.innerHTML='<div class="scroll"><table class="tbl srt" data-sk="std"><thead><tr><th>#</th><th class="l">Pilota</th><th class="l">Squadra</th><th>Vitt.</th><th>Podi</th><th>Punti</th></tr></thead><tbody>'+C.map(x=>{const rd=x.rider||{},nm=rd.full_name||"",it=ITA(rd.country&&rd.country.iso);
        return'<tr class="'+(it?"ita":"")+(favR(nm)?" me":"")+'"><td>'+h(x.position)+'</td><td class="l"><span class="tn" style="max-width:none">'+h(nm)+(it?' <span class="tag ita" style="padding:1px 4px">ITA</span>':"")+SL.star("moto","rider",rd.id||nm,nm)+'</span></td><td class="l">'+h((x.team||{}).name||"")+'</td><td>'+h(x.race_wins||0)+'</td><td>'+h(x.podiums||0)+'</td><td><b>'+h(x.points)+'</b></td></tr>';}).join("")+'</tbody></table></div>';
    }catch(e){c.body.innerHTML=UI.empty("Classifica non raggiungibile.");}}
  function drawCal(){const c=cards.cal;if(!S.evs.length)return;const now=Date.now();
    c.body.innerHTML='<ul class="feed">'+S.evs.map(e=>{const done=new Date(e.date_end).getTime()+864e5<now,cur=e===S.ev;return'<li class="'+(cur?"goal":"")+'" style="'+(done?"opacity:.55":"")+'"><span class="t">'+h(SL.fmtDay(e.date_start).replace(/^\w+ /,""))+'</span><span><span aria-hidden="true">'+(cur?"▶":done?"✓":"•")+'</span><span class="sr-only">'+(cur?"in corso":done?"finito":"in programma")+'</span></span><span class="x">'+h(e.sponsored_name||e.name)+'<small>'+h((e.circuit&&e.circuit.name)||"")+'</small></span></li>';}).join("")+'</ul>';
    c.sub(S.evs.length+" GP");}
  SL.every(tick,()=>S.lt&&ltState(S.lt)==="in"?3000:30000);
  SL.every(loadWeekend,300000,{delay:300});
  SL.every(loadStandings,600000,{delay:1200});
  SL.every(()=>{const el=cards.weekend.body.querySelector("[data-cd]");if(el)el.textContent=SL.countdown(new Date(el.dataset.cd)-Date.now());},1000,{delay:1000});
}

/* ---------- WorldSBK ---------- */
function mountSBK(ctx){
  const cards=UI.mount(ctx.main,DEFS_SBK);UI.tv(cards.tv,"moto");UI.matchLayout(ctx.main,{latest:"main",round:"rail",standings:"rail",cal:"rail"}); /* due colonne su schermi larghi */UI.pageSrc=["api.pulselive.worldsbk.com"];
  const y=new Date().getFullYear(),S={rounds:[],round:null,ses:"",cat:"SBK"};
  const inc=d=>{const o={};(d.included||[]).forEach(i=>{o[i.type+":"+i.id]=i.attributes||{};});return o;};
  const fmtMs=ms=>{if(!ms&&ms!==0)return"";const m=Math.floor(ms/60000),s=(ms%60000)/1000;return(m?m+"'":"")+s.toFixed(3).padStart(m?6:1,"0");};
  function table(d,cls){const I=inc(d),R=(d.data||[]).slice().sort((a,b)=>(a.attributes.position||99)-(b.attributes.position||99));if(!R.length)return UI.empty("Risultati non disponibili.");
    const win=R[0].attributes;
    return'<div class="scroll"><table class="tbl srt" data-sk="res"><thead><tr><th>#</th><th class="l">Pilota</th><th class="l">Squadra</th><th>Tempo / dist.</th><th>Giro veloce</th></tr></thead><tbody>'+R.map(x=>{const a=x.attributes,rid=x.relationships.rider&&x.relationships.rider.data.id,rd=I["rider:"+rid]||I["riders:"+rid]||{},tm=I["team:"+(x.relationships.team&&x.relationships.team.data.id)]||{};
      const nm=((rd.name||"")+" "+(rd.surname||"")).trim(),it=ITA(rd.country_iso);
      const gap=a.position===1?fmtMs(a.time):a.laps<win.laps?"+"+(win.laps-a.laps)+" giri":a.time?"+"+((a.time-win.time)/1000).toFixed(3):a.status||"";
      return'<tr class="'+(it?"ita":"")+(favR(nm)?" me":"")+'"><td>'+h(a.position||"–")+'</td><td class="l"><span class="tn" style="max-width:none"><b>'+h(a.number||"")+'</b> '+h(nm)+(it?' <span class="tag ita" style="padding:1px 4px">ITA</span>':"")+SL.star("moto","rider",rid,nm)+'</span></td><td class="l">'+h(tm.name||"")+'</td><td>'+h(gap)+'</td><td>'+h(fmtMs(a.fastest_lap_time))+'</td></tr>';}).join("")+'</tbody></table></div>';}
  async function latest(){const c=cards.latest;try{const d=await SL.get(SBK+"wsbk-results/v1/sessions/latest",{ttl:20000});const s=d.data,a=s.attributes||{};
      const round=(s.relationships.round.data.id||"").split("-").pop(),cat=s.relationships.category.data.id,src=a.source_id;
      const res=await SL.get(SBK+"wsbk-results/v1/seasons/"+y+"/categories/"+cat+"/rounds/"+round+"/sessions/"+src+"/results",{ttl:a.effective_end_date?600000:10000});
      const live=!a.effective_end_date;
      c.sub((cat==="SBK"?"WorldSBK":cat)+" · "+(SBKN[a.short_name]||a.short_name)+" · "+round);
      c.body.innerHTML='<div class="row" style="justify-content:space-between;margin-bottom:8px">'+(live?'<span class="tag live">In corso</span>':'<span class="tag">'+h(SL.when(a.effective_end_date))+'</span>')+'<span class="muted">'+h([a.air_temperature!=null?"Aria "+a.air_temperature+"°":"",a.track_temperature!=null?"Pista "+a.track_temperature+"°":""].filter(Boolean).join(" · "))+'</span></div>'+table(res);
    }catch(e){c.body.innerHTML=UI.empty("Dati WorldSBK non raggiungibili. Controlla l'estensione e ricarica.");}}
  async function rounds(){try{const d=await SL.get(SBK+"wsbk-events/v1/seasons/"+y+"/rounds",{ttl:36e5});S.rounds=(d.data||[]).sort((a,b)=>new Date(a.attributes.start_date)-new Date(b.attributes.start_date));
      const now=Date.now();if(!S.round)S.round=(S.rounds.filter(r=>new Date(r.attributes.start_date)<=now).pop()||S.rounds[0]);drawCal();drawRound();}catch(e){cards.cal.body.innerHTML=UI.empty("Calendario non raggiungibile.");}}
  function drawCal(){const c=cards.cal,now=Date.now();c.body.innerHTML='<ul class="feed">'+S.rounds.map(r=>{const a=r.attributes,done=a.status==="FINISHED",cur=r===S.round;
      return'<li class="'+(cur?"goal":"")+'" style="cursor:pointer;'+(done?"opacity:.6":"")+'" data-r="'+h(r.id)+'"><span class="t">'+h(SL.fmtDay(a.start_date).replace(/^\w+ /,""))+'</span><span>'+(done?"✓":"•")+'</span><span class="x">'+h(a.description||a.name)+'<small>'+h(a.name)+'</small></span></li>';}).join("")+'</ul>';
    c.sub(S.rounds.length+" round "+y);}
  cards.cal.body.addEventListener("click",e=>{const li=e.target.closest("[data-r]");if(!li)return;S.round=S.rounds.find(r=>r.id===li.dataset.r);S.ses="";drawCal();drawRound();});
  async function drawRound(){const c=cards.round,r=S.round;if(!r)return;const src=r.attributes.source_id;
    const d=await SL.tryGet(SBK+"wsbk-events/v1/seasons/"+y+"/rounds/"+src+"/sessions",{ttl:600000});
    const L=((d&&d.data)||[]).filter(s=>s.id.indexOf("-"+S.cat+"-")>0).sort((a,b)=>new Date(a.attributes.start_date_utc)-new Date(b.attributes.start_date_utc));
    c.sub(r.attributes.description||r.attributes.name);
    if(!L.length){c.body.innerHTML=UI.empty("Sessioni non disponibili.");return;}
    if(!S.ses||!L.find(s=>s.attributes.source_id===S.ses))S.ses=(L.filter(s=>/^RC|SPRC/.test(s.attributes.short_name)&&new Date(s.attributes.start_date_utc)<Date.now()).pop()||L[L.length-1]).attributes.source_id;
    const res=await SL.tryGet(SBK+"wsbk-results/v1/seasons/"+y+"/categories/"+S.cat+"/rounds/"+src+"/sessions/"+S.ses+"/results",{ttl:120000});
    c.body.innerHTML='<div class="chips" style="margin-bottom:10px">'+L.map(s=>{const a=s.attributes;return'<button type="button" class="chip" data-s="'+h(a.source_id)+'" aria-pressed="'+(a.source_id===S.ses)+'">'+h((SBKN[a.short_name.trim()]||a.short_name)+" · "+SL.fmtDay(a.start_date_utc).split(" ")[0]+" "+SL.fmtTime(a.start_date_utc))+'</button>';}).join("")+'</div>'+(res?table(res):UI.empty("Risultati non ancora disponibili."));}
  cards.round.body.addEventListener("click",e=>{const b=e.target.closest("[data-s]");if(!b)return;S.ses=b.dataset.s;drawRound();});
  async function standings(){const c=cards.standings;try{const d=await SL.get(SBK+"wsbk-results/v1/seasons/"+y+"/categories/"+S.cat+"/riders/standings",{ttl:600000});const I=inc(d);
      c.sub("WorldSBK "+y);
      c.body.innerHTML='<div class="scroll"><table class="tbl srt" data-sk="std"><thead><tr><th>#</th><th class="l">Pilota</th><th class="l">Squadra</th><th>Punti</th></tr></thead><tbody>'+(d.data||[]).sort((a,b)=>a.attributes.position-b.attributes.position).map(x=>{const a=x.attributes,rid=x.relationships.rider.data.id,rd=I["riders:"+rid]||{},tm=I["teams:"+(x.relationships.team&&x.relationships.team.data&&x.relationships.team.data.id)]||{};const nm=((rd.name||"")+" "+(rd.surname||"")).trim(),it=ITA(rd.country_iso);
        return'<tr class="'+(it?"ita":"")+(favR(nm)?" me":"")+'"><td>'+a.position+'</td><td class="l"><span class="tn" style="max-width:none"><b>'+h(a.number||"")+'</b> '+h(nm)+(it?' <span class="tag ita" style="padding:1px 4px">ITA</span>':"")+SL.star("moto","rider",rid,nm)+'</span></td><td class="l">'+h(tm.name||"")+'</td><td><b>'+a.points+'</b></td></tr>';}).join("")+'</tbody></table></div>';
    }catch(e){c.body.innerHTML=UI.empty("Classifica non raggiungibile.");}}
  SL.every(latest,30000);SL.every(rounds,36e5,{delay:400});SL.every(standings,600000,{delay:900});
}

/* ---------- IndyCar ---------- */
function mountIndy(ctx,docked){
  const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"race",n:"Gara",sz:2,hero:true},{k:"next",n:"Prossima gara",sz:2},{k:"standings",n:"Classifica piloti",sz:2},{k:"cal",n:"Calendario",sz:2,couch:false}]);
  UI.tv(cards.tv,"moto");UI.matchLayout(ctx.main,{race:"main",next:"rail",standings:"rail",cal:"rail"}); /* due colonne su schermi larghi */
  const S={evs:[],sel:SL.state.e||""};
  const row=r=>'<tr class="'+(r.ita?"ita":"")+(favR(r.name)?" me":"")+'"><td>'+h(r.pos||"–")+'</td><td class="l"><span class="tn" style="max-width:none">'+(r.flag?'<img class="flag" src="'+h(r.flag)+'" alt="'+h(r.cc)+'">':"")+h(r.name)+(r.win?' <span class="tag ok">Vince</span>':"")+SL.star("moto","rider",r.id,r.name)+'</span></td></tr>';
  async function load(){
    S.evs=await indySeason(20000);const live=S.evs.find(e=>indyState(e)==="in"),now=Date.now();
    const ev=S.evs.find(e=>String(e.id)===S.sel)||live||S.evs.filter(e=>indyState(e)==="post").pop()||S.evs[0];
    const c=cards.race;if(!ev){c.body.innerHTML=UI.empty("Calendario IndyCar non disponibile.");return;}
    const st=indyState(ev),R=indyRows(ev);c.title(st==="in"?"Gara in corso":st==="post"?"Ultima gara":"Gara");c.sub(ev.name+" · "+SL.fmtDay(ev.date));
    c.body.innerHTML='<div class="row" style="justify-content:space-between;margin-bottom:8px">'+(st==="in"?'<span class="tag live">In gara</span>':st==="post"?'<span class="tag">Finale</span>':'<span class="tag">'+h(SL.when(ev.date))+'</span>')+'<span class="muted">'+h(ev.name)+'</span></div>'+
      (R.length?'<div class="scroll"><table class="tbl"><thead><tr><th>#</th><th class="l">Pilota</th></tr></thead><tbody>'+R.map(row).join("")+'</tbody></table></div>':UI.empty("L'ordine d'arrivo compare con la gara."));
    const nx=S.evs.find(e=>new Date(e.date).getTime()>now),n=cards.next;
    if(nx){n.sub(nx.name);n.body.innerHTML='<p class="muted">'+h(SL.fmtDayLong(nx.date))+" · "+h(SL.fmtTime(nx.date))+'</p><div class="cd" data-cd="'+h(nx.date)+'">'+h(SL.countdown(new Date(nx.date)-now))+'</div>';}
    else{n.sub("");n.body.innerHTML=UI.empty("Stagione finita: il calendario "+(new Date().getFullYear()+1)+" non è ancora pubblicato.");}
    const cal=cards.cal;cal.sub(S.evs.length+" gare");
    cal.body.innerHTML='<ul class="feed">'+S.evs.map(e=>{const s2=indyState(e),w=s2==="post"&&indyRows(e).find(r=>r.win);return'<li class="'+(e===ev?"goal":"")+'" style="cursor:pointer;'+(s2==="post"?"opacity:.75":"")+'" data-e="'+h(e.id)+'"><span class="t">'+h(SL.fmtDay(e.date).replace(/^\w+ /,""))+'</span><span>'+SL.ico(s2==="post"?"flag":"clock")+'</span><span class="x">'+h(e.name)+(w?'<small>vince '+h(w.name)+'</small>':"")+'</span></li>';}).join("")+'</ul>';}
  cards.cal.body.addEventListener("click",e=>{const li=e.target.closest("[data-e]");if(!li)return;S.sel=li.dataset.e;SL.setQuiet({e:S.sel});load();});
  async function loadStand(){const c=cards.standings,L=await indyStandings();if(!L.length){c.body.innerHTML=UI.empty("Classifica non disponibile.");return;}
    c.sub("IndyCar "+new Date().getFullYear());
    c.body.innerHTML='<div class="scroll"><table class="tbl srt" data-sk="std"><thead><tr><th>#</th><th class="l">Pilota</th>'+(L[0].wins!=null?'<th>Vitt.</th>':"")+'<th>Punti</th></tr></thead><tbody>'+L.map(r=>'<tr class="'+(r.ita?"ita":"")+(favR(r.name)?" me":"")+'"><td>'+h(r.rank)+'</td><td class="l"><span class="tn" style="max-width:none">'+(r.flag?'<img class="flag" src="'+h(r.flag)+'" alt="">':"")+h(r.name)+SL.star("moto","rider",r.id,r.name)+'</span></td>'+(r.wins!=null?'<td>'+h(r.wins)+'</td>':"")+'<td><b>'+h(r.pts)+'</b></td></tr>').join("")+'</tbody></table></div>';}
  SL.every(load,()=>S.evs.some(e=>indyState(e)==="in")?20000:300000);
  SL.every(loadStand,600000,{delay:600});
  SL.every(()=>{const el=cards.next.body.querySelector("[data-cd]");if(el)el.textContent=SL.countdown(new Date(el.dataset.cd)-Date.now());},1000,{delay:1000});
  if(docked)UI.dock(ctx.sub,ctx.main);
}

/* ---------- Formula 1: l'app F1 Pit Wall dentro la pagina ----------
   È la stessa app del sito principale (pit wall, telemetria, 3D, replay, multi-schermo, Diretta TV):
   qui si apre a tutta larghezza sotto la barra, senza il suo collegamento a Sport LIVE. */
function mountF1(ctx){
  const w=document.createElement("section");w.className="f1wrap";
  w.innerHTML='<div class="f1bar"><span class="f1logo">F1</span><span class="f1txt"><b>App F1 completa</b> · pit wall, telemetria, 3D, replay e Diretta TV. Gran Premio e sessione si scelgono dalla sua barra.</span>'+
    '<button type="button" class="btn pri f1full-go" title="L\'app F1 occupa tutto lo schermo, in questa scheda: la Diretta TV continua senza rifare l\'accesso">⛶ A tutto schermo</button>'+
    '<a class="f1tab" href="../" target="_blank" rel="noopener" title="Apre l\'app F1 in un\'altra scheda: lì la Diretta TV riparte da capo e il servizio può chiedere di nuovo l\'accesso">nuova scheda ↗</a></div>'+
    '<iframe class="f1frame" data-src="../?embed=1&v='+encodeURIComponent(((document.getElementById("appVer")||{}).textContent||"").trim().replace(/^v/,""))+'" title="F1 Pit Wall" allow="fullscreen; autoplay; encrypted-media; picture-in-picture; clipboard-write" allowfullscreen></iframe>';
  ctx.main.appendChild(w);
  /* l'app F1 (con il motore 3D) parte subito dopo il passaggio di pagina, non durante: così il cambio pagina resta fluido */
  {const fr=w.querySelector(".f1frame");const go=()=>{if(fr.isConnected&&!fr.src)fr.src=fr.dataset.src;};
    setTimeout(()=>(window.requestIdleCallback||(f=>setTimeout(f,0)))(go,{timeout:900}),650);} /* dopo l'animazione d'ingresso, appena libero */
  /* A TUTTO SCHERMO nella stessa scheda (non in una nuova): il lettore della Diretta TV resta lo stesso, quindi la diretta continua
     e NOW, Sky Go, DAZN… non chiedono di nuovo l'accesso. Si esce con ✕, Esc o uscendo dallo schermo intero del browser. */
  const gb=w.querySelector(".f1full-go");let fsByUs=false;
  const setFull=on=>{document.body.classList.toggle("f1full",on);gb.textContent=on?"✕ Esci da tutto schermo":"⛶ A tutto schermo";
    if(on&&!document.fullscreenElement){try{const pr=document.documentElement.requestFullscreen();fsByUs=true;pr&&pr.catch&&pr.catch(()=>{fsByUs=false;});}catch(e){fsByUs=false;}}
    if(!on&&fsByUs&&document.fullscreenElement){fsByUs=false;try{document.exitFullscreen();}catch(e){}}
    SL.emit("resize");};
  gb.addEventListener("click",()=>setFull(!document.body.classList.contains("f1full")));
  /* l'app F1 chiede lo schermo intero (il suo pulsante ⛶): lo fa Sport LIVE con A TUTTO SCHERMO, così la Diretta TV
     (che sta in questa pagina, sopra l'app) resta visibile. Se lo facesse l'app F1 da sola, la diretta finirebbe sotto e si vedrebbe nero */
  SL.f1Full=on=>{setFull(on==null?!document.body.classList.contains("f1full"):!!on);return document.body.classList.contains("f1full");};
  SL.onCleanup(()=>{delete SL.f1Full;});
  /* Esc dallo schermo intero della sola diretta: il browser esce da tutto, ma l'app F1 resta grande nella finestra */
  let lastFs=null;
  const onFs=()=>{const was=lastFs;lastFs=document.fullscreenElement;if(!document.fullscreenElement&&fsByUs){fsByUs=false;if(!(was&&was.id==="tvDock"))setFull(false);}};
  const onKey=e=>{if(e.key==="Escape"&&document.body.classList.contains("f1full")){e.preventDefault();e.stopPropagation();setFull(false);}};
  document.addEventListener("fullscreenchange",onFs);document.addEventListener("keydown",onKey,true);
  SL.onCleanup(()=>{document.removeEventListener("fullscreenchange",onFs);document.removeEventListener("keydown",onKey,true);if(document.body.classList.contains("f1full"))setFull(false);});
  /* l'app F1 occupa la pagina: il credito della foto (che resta nelle Impostazioni) le finirebbe sopra */
  document.body.classList.add("f1page");SL.onCleanup(()=>{document.body.classList.remove("f1page");if(UI.tvAnchor)UI.tvAnchor(null);});
  /* SCHERMI in alto: apre gli Schermi dell'app F1 qui dentro (schermo singolo, più schermi, disposizione libera) */
  UI.scrTip="apre gli Schermi dell'app F1";
  UI.scrAlt=()=>{const f=w.querySelector(".f1frame");
    const go=()=>{try{const b=f&&f.contentDocument&&f.contentDocument.getElementById("msBtn");if(b){f.scrollIntoView({block:"start",behavior:"smooth"});b.click();return true;}}catch(e){}return false;};
    if(!go()){SL.toast("Apro gli Schermi dell'app F1…");let n=0;const t=setInterval(()=>{if(go()||++n>40)clearInterval(t);},250);SL.onCleanup(()=>clearInterval(t));}};
}
})();
