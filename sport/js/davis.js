/* Sport LIVE APP — COPPA DAVIS in tempo reale (tennis a squadre, nella sezione Tennis)
   Incontri tra nazioni e singole partite: set, tie-break, game in corso e chi serve. Si aggiorna ogni 10 secondi durante il gioco.
   Dati: LiveScore (servizio pubblico, non ufficiale: può cambiare senza preavviso). ESPN, la fonte del resto del tennis, la Davis non ce l'ha.
   Il browser può leggerli con l'estensione per PC dalla versione 1.2, oppure con il proxy dati (⚙ Impostazioni). */
(function(){
"use strict";
const h=SL.h,UI=SL.ui;
const LS="https://prod-public-api.livescore.com/v1/api/app/";
/* competizioni a squadre con la stessa struttura su LiveScore: incontri tra nazioni (Davis, BJK Cup) o tra due squadre (Laver Cup) */
const CUPS={
  davis:{k:"davis",ccd:"davis-cup",name:"Coppa Davis",tag:"Coppa Davis",idp:"dc"},
  bjk:{k:"bjk",ccd:"fed-cup",name:"Billie Jean King Cup",tag:"BJK CUP",idp:"bjk",women:true,last:{scd:"finals-play-offs",snm:"Finals: Play-Offs"}},
  laver:{k:"laver",ccd:"atp-team-tournaments",snm:/^Laver Cup/i,name:"Laver Cup",tag:"Laver Cup",idp:"lv",laver:true,last:{scd:"laver-cup",snm:"Laver Cup"}}};
const cupOf=k=>CUPS[k]||CUPS.davis;
const inCup=(s,c)=>s.Ccd===c.ccd&&(!c.snm||c.snm.test(s.Snm||""));
const D=SL.davis={name:"Coppa Davis",CUPS};
/* fuso orario: LiveScore restituisce gli orari già nell'ora del dispositivo */
const tz=()=>Math.round(-new Date().getTimezoneOffset()/60);
/* dati leggibili: estensione 1.2 (o più nuova) oppure proxy dati */
D.ok=()=>(+SL.extData()||0)>=2||!!SL.proxyUrl();

/* nazioni: nome inglese di LiveScore → bandiera (codice ESPN) e nome italiano */
const NAT={"Italy":["ita","Italia"],"Spain":["esp","Spagna"],"Czechia":["cze","Rep. Ceca"],"Czech Republic":["cze","Rep. Ceca"],"Canada":["can","Canada"],
  "South Korea":["kor","Corea del Sud"],"Korea":["kor","Corea del Sud"],"Korea Republic":["kor","Corea del Sud"],"Great Britain":["gbr","Gran Bretagna"],"United Kingdom":["gbr","Gran Bretagna"],
  "Germany":["ger","Germania"],"Austria":["aut","Austria"],"Argentina":["arg","Argentina"],"France":["fra","Francia"],"Netherlands":["ned","Paesi Bassi"],"Belgium":["bel","Belgio"],
  "Australia":["aus","Australia"],"USA":["usa","Stati Uniti"],"United States":["usa","Stati Uniti"],"Serbia":["srb","Serbia"],"Croatia":["cro","Croazia"],"Chile":["chi","Cile"],
  "Japan":["jpn","Giappone"],"Switzerland":["sui","Svizzera"],"Denmark":["den","Danimarca"],"Norway":["nor","Norvegia"],"Sweden":["swe","Svezia"],"Finland":["fin","Finlandia"],
  "Hungary":["hun","Ungheria"],"Poland":["pol","Polonia"],"Portugal":["por","Portogallo"],"Brazil":["bra","Brasile"],"Colombia":["col","Colombia"],"Kazakhstan":["kaz","Kazakistan"],
  "Slovakia":["svk","Slovacchia"],"Greece":["gre","Grecia"],"India":["ind","India"],"Ukraine":["ukr","Ucraina"],"China":["chn","Cina"],"Peru":["per","Perù"],"Ecuador":["ecu","Ecuador"],
  "Israel":["isr","Israele"],"Bosnia and Herzegovina":["bih","Bosnia"],"Bosnia & Herzegovina":["bih","Bosnia"],"Uruguay":["uru","Uruguay"],"Mexico":["mex","Messico"],"Bulgaria":["bul","Bulgaria"],
  "Romania":["rou","Romania"],"Turkey":["tur","Turchia"],"Turkiye":["tur","Turchia"],"Türkiye":["tur","Turchia"],"New Zealand":["nzl","Nuova Zelanda"],"South Africa":["rsa","Sudafrica"],"Egypt":["egy","Egitto"],
  "Tunisia":["tun","Tunisia"],"Morocco":["mar","Marocco"],"Lebanon":["lbn","Libano"],"Estonia":["est","Estonia"],"Latvia":["lat","Lettonia"],"Lithuania":["ltu","Lituania"],
  "Slovenia":["slo","Slovenia"],"Bolivia":["bol","Bolivia"],"Paraguay":["par","Paraguay"],"Venezuela":["ven","Venezuela"],"Chinese Taipei":["tpe","Taipei Cinese"],
  "Philippines":["phi","Filippine"],"Thailand":["tha","Thailandia"],"Indonesia":["ina","Indonesia"],"Pakistan":["pak","Pakistan"],"Ireland":["irl","Irlanda"]};
const nat=nm=>{nm=String(nm||"");const k=NAT[nm]||NAT[nm.replace(/^The /,"")];
  return{en:nm,name:k?k[1]:nm||"—",code:k?k[0]:"",flag:k?"https://a.espncdn.com/i/teamlogos/countries/500/"+k[0]+".png":"",ita:!!k&&k[0]==="ita"};};
D.natName=en=>nat(en).name;
/* turno: LiveScore lo indica con un codice (6xxx quarti, 7xxx semifinali, "final") */
const RND=r=>{r=String(r||"");return/^final$/i.test(r)?"Finale":/^7\d{3}$/.test(r)?"Semifinale":/^6\d{3}$/.test(r)?"Quarti di finale":/^5\d{3}$/.test(r)?"Ottavi di finale":"";};
const STAGE=s=>{s=String(s||"");return/play-?offs?|finals?/i.test(s)?"Fase finale":/qualif/i.test(s)?"Qualificazioni":/world group i\b/i.test(s)?"Gruppo Mondiale I":/world group ii/i.test(s)?"Gruppo Mondiale II":s;};
const dt=s=>{s=String(s||"");return s.length>=12?new Date(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8),+s.slice(8,10),+s.slice(10,12)):null;};
const num=v=>v==null||v===""?null:+v;
/* stato: S1…S5 set in corso, FT finita, Ret. ritiro, W.O. walkover, Canc. non giocata */
const stOf=e=>{const p=String(e.Eps||"").trim();
  if(/^(S[1-5]|Set|TB|Int|Susp)/i.test(p))return"in";
  if(/^(FT|Fin|Ret|W\.?\s*O|Walk|AW|Awd|Aban|Def)/i.test(p))return"post";
  if(/Canc|Postp|Del/i.test(p))return"off";
  return"pre";};

function rubber(e,tie,cup){cup=cup||CUPS.davis;
  const st=stOf(e),n=[1,2,3,4,5].filter(i=>e["Tr1S"+i]!=null||e["Tr2S"+i]!=null).length,d=dt(e.Esd);
  const side=k=>{const T=e["T"+k]||[],nt=tie?(k===1?tie.a:tie.b):null,o=3-k,sets=[];
    for(let i=1;i<=n;i++){const v=num(e["Tr"+k+"S"+i]),w=num(e["Tr"+o+"S"+i]),tb=num(e["Tr"+k+"S"+i+"T"]);const closed=i<n||st==="post";
      sets.push({v:v==null?"":v,w:closed&&v!=null&&w!=null&&v>w,tb});}
    const pn=!nt&&T[0]&&T[0].CoNm?nat(T[0].CoNm):null; /* Laver Cup, Challenger: bandiera del giocatore */
    return{id:T.map(x=>x.ID).join("-"),name:T.map(x=>x.Nm).join(" / ")||"—",short:T.map(x=>String(x.Nm||"").split(" ").slice(-1)[0]).join(" / "),
      flag:nt?nt.flag:pn?pn.flag:"",cc:nt?nt.name:pn?pn.name:"",ita:!!(nt?nt.ita:pn&&pn.ita),sets,winner:e.Ewt===k,serve:st==="in"&&e.Esrv===k,pt:e["Tr"+k+"G"]!=null?String(e["Tr"+k+"G"]):""};};
  const m={id:String(e.Eid),tid:tie?tie.id:"",type:(e.Et===11||e.Et===16)?"D":"S",state:st==="off"?"post":st,off:st==="off",live:st==="in",done:st==="post"||st==="off",
    date:d?d.toISOString():"",timeValid:!!d,eps:String(e.Eps||""),period:n,p:[side(1),side(2)],tourn:cup.name,court:"",
    round:tie?(tie.round?tie.round+" · ":"")+tie.a.name+"–"+tie.b.name:cup.name,cat:{k:"team",n:cup.tag},big:true,tour:cup.k,cup:cup.k};
  m.ita=m.p.some(p=>p.ita);m.fav=false;m.important=m.ita;
  m.status=st==="in"?(/Int|Susp/i.test(m.eps)?"Sospesa":(n?n+"° set":"In corso")):st==="post"?(/Ret/i.test(m.eps)?"Ritiro":/W\.?\s*O|Walk/i.test(m.eps)?"Walkover":"Finita"):
    st==="off"?(/Postp/i.test(m.eps)?"Rinviata":"Non giocata"):(d?SL.when(d.toISOString()):"Da definire");
  return m;}

/* da tutti gli eventi della Coppa Davis: incontri tra nazioni con le loro partite */
/* Laver Cup: un solo incontro Team Europe – Team World; ogni partita vale 1 punto il primo giorno, 2 il secondo, 3 il terzo (vince chi arriva a 13) */
function buildLaver(stages,cup){const E=[];stages.forEach(s=>(s.Events||[]).forEach(e=>E.push(e)));if(!E.length)return[];
  const days=[...new Set(E.map(e=>String(e.Esd||"").slice(0,8)))].sort(),eu={name:"Team Europe",en:"Team Europe",flag:"",code:"eu",ita:false},wo={name:"Team World",en:"Team World",flag:"",code:"wo",ita:false};
  const first=dt(E.map(e=>e.Esd).sort()[0]),t={id:"laver"+days[0],rk:"",round:"Laver Cup",stage:"Laver Cup",date:first,a:eu,b:wo,sa:0,sb:0,win:0,r:[],ita:false,points:true};
  E.forEach(e=>{const m=rubber(e,null,cup),di=days.indexOf(String(e.Esd||"").slice(0,8))+1;m.tid=t.id;m.pts=Math.min(3,Math.max(1,di));
    m.round="Laver Cup · giorno "+di;m.lab="Giorno "+di+" · "+(m.type==="D"?"doppio":"singolare")+" · "+m.pts+(m.pts>1?" punti":" punto");
    if(m.done&&!m.off){if(e.Ewt===1)t.sa+=m.pts;else if(e.Ewt===2)t.sb+=m.pts;}
    m.ita=m.p.some(p=>p.ita);m.important=m.ita;if(m.ita)t.ita=true;t.r.push(m);});
  t.r.sort((x,y)=>(new Date(x.date)-new Date(y.date))||(+x.id-+y.id));
  t.live=t.r.some(m=>m.live);t.cur=t.r.find(m=>m.live)||null;
  t.win=t.sa>=13?1:t.sb>=13?2:0;const left=t.r.some(m=>m.state==="pre"||m.live);
  t.done=!!t.win||!left;t.state=t.live?"in":t.done?"post":"pre";if(t.done&&!t.win&&t.sa!==t.sb)t.win=t.sa>t.sb?1:2;
  return[t];}
function build(stages,cup){cup=cup||CUPS.davis;if(cup.laver)return buildLaver(stages,cup);
  const ties=[],rubs=[];
  stages.forEach(s=>(s.Events||[]).forEach(e=>{e._sn=s.Snm;(e.Et===1?ties:rubs).push(e);}));
  const T=ties.map(e=>{const a=nat((e.T1||[])[0]&&e.T1[0].Nm),b=nat((e.T2||[])[0]&&e.T2[0].Nm),st=stOf(e),d=dt(e.Esd);
    return{id:String(e.Eid),rk:String(e.ErnInf||""),round:RND(e.ErnInf),stage:STAGE(e._sn),date:d,state:st==="off"?"post":st,live:st==="in",done:st==="post"||st==="off",
      a,b,sa:num(e.Tr1),sb:num(e.Tr2),win:e.Ewt||0,r:[],ita:a.ita||b.ita};});
  /* ogni partita al suo incontro: stesso turno; se il turno indica un incontro di un altro giorno, conta il giorno */
  rubs.forEach(e=>{const d=dt(e.Esd),sameDay=x=>x.date&&d&&SL.dayKey(x.date)===SL.dayKey(d);let c=T.filter(x=>x.rk&&x.rk===String(e.ErnInf||""));
    if(c.length===1&&!sameDay(c[0])){const c2=T.filter(sameDay);if(c2.length===1)c=c2;}
    if(c.length!==1)c=T.filter(sameDay);
    if(c.length===1)c[0].r.push(rubber(e,c[0],cup));});
  T.forEach(t=>{t.r.sort((x,y)=>(new Date(x.date)-new Date(y.date))||(+x.id-+y.id));
    let si=0;t.r.forEach(m=>{m.lab=m.type==="D"?"Doppio":(++si===1?"1° singolare":si===2?"2° singolare":"Singolare decisivo");});
    t.cur=t.r.find(m=>m.live)||null;if(t.r.some(m=>m.live))t.live=true;});
  return T.sort((x,y)=>(x.date||0)-(y.date||0));}

/* fase della Coppa Davis da mostrare: quella di oggi; altrimenti la più recente degli ultimi 7 giorni, o la prossima entro 7 giorni */
const dayAll=async(off,ttl)=>{const k=SL.dayKey(SL.addDays(Date.now(),off));const d=await SL.tryGet(LS+"date/tennis/"+k+"/"+tz()+"?MD=1",{ttl});return(d&&d.Stages)||[];};
const day=async(off,ttl,cup)=>(await dayAll(off,ttl)).filter(s=>inCup(s,cup||CUPS.davis));
const C={};
D.find=async function(cup){cup=cupOf(cup&&cup.k||cup);const c=C[cup.k]||(C[cup.k]={stage:undefined,t:0});
  if(c.stage!==undefined&&Date.now()-c.t<(c.stage?6*36e5:36e5))return c.stage;
  let S=await day(0,60000,cup);
  if(!S.length){const offs=[-1,-2,-3,-4,-5,-6,-7,1,2,3,4,5,6,7],R=await Promise.all(offs.map(o=>day(o,6*36e5,cup)));for(let i=0;i<R.length&&!S.length;i++)S=R[i];}
  /* più fasi nello stesso giorno (BJK Cup: gironi diversi): la prima che coinvolge l'Italia, altrimenti la più grande */
  const best=S.slice().sort((a,b)=>(+((b.Events||[]).some(e=>[].concat(e.T1||[],e.T2||[]).some(t=>t.Nm==="Italy")))-+((a.Events||[]).some(e=>[].concat(e.T1||[],e.T2||[]).some(t=>t.Nm==="Italy"))))||((b.Events||[]).length-(a.Events||[]).length))[0];
  /* niente in questi giorni: l'ultima edizione della fase finale (BJK Cup, Laver Cup si giocano una volta all'anno) */
  c.stage=best?{scd:best.Scd,snm:best.Snm}:cup.last?Object.assign({old:true},cup.last):null;c.t=Date.now();return c.stage;};
D.load=async function(ttl,cupK){const cup=cupOf(cupK);
  if(!D.ok())return{need:true,ties:[]};
  const s=await D.find(cup);if(!s)return{ties:[],none:true};
  const d=await SL.tryGet(LS+"stage/tennis/"+cup.ccd+"/"+s.scd+"/"+tz()+"?MD=1",{ttl:ttl||10000});
  if(!d)return{ties:[],err:true,stage:s};
  const ties=build(((d.Stages)||[]).filter(x=>inCup(x,cup)),cup);D.lastLive=ties.some(t=>t.live);
  if(s.old&&!ties.length)return{ties:[],none:true};return{ties,stage:s};};

/* home, "Live ora" e avvisi: le partite della Coppa Davis del giorno, come quelle del tennis */
const setsStr=m=>m.p.map(p=>p.sets.map(s=>s.v).join(" ")).join(" | ");
D.item=m=>{const lose=i=>m.done&&!m.off&&!m.p[i].winner&&m.p[1-i]&&m.p[1-i].winner;
  const cup=cupOf(m.cup);
  return{id:"tennis:"+cup.idp+m.id,sport:"tennis",comp:(m.round.indexOf(cup.name)===0?"":cup.name+" · ")+m.round,date:m.date,state:m.state,live:m.live,done:m.done,status:m.live?"Live":m.status,tbd:false,important:m.important,m,
    sig:setsStr(m)+"|"+m.p.map(p=>p.pt).join("-")+"|"+m.state,
    lines:m.p.map((p,i)=>({n:p.name,img:p.flag,ita:p.ita,v:p.sets.map(s=>s.v).join(" ")+(m.live?" · "+(p.pt||"0"):""),lose:lose(i)})),
    foot:cup.tag+" · "+m.lab,go:{sport:"tennis",tour:cup.k,t:m.tid,e:m.id}};};
/* tutte le competizioni a squadre del giorno (una sola richiesta) */
D.day=async function(off,ttl){if(!D.ok())return[];
  const A=await dayAll(off,ttl==null?20000:ttl),out=[];
  Object.values(CUPS).forEach(cup=>{const S=A.filter(s=>inCup(s,cup));if(S.length)build(S,cup).forEach(t=>t.r.forEach(m=>{if(!m.off)out.push(D.item(m));}));});return out;};
D.facts=async function(cupK){const cup=cupOf(cupK);
  if(!D.ok())return[{l:cup.name,v:"in tempo reale con l'estensione aggiornata o il proxy dati (⚙)"}];
  const R=await D.load(60000,cup.k);if(!R.ties.length)return[{l:cup.name,v:"nessun incontro in questi giorni"}];
  const d0=R.ties[0]&&R.ties[0].date,old=R.stage&&R.stage.old;
  const out=[{l:cup.name+(old?" · ultima edizione":""),v:old&&d0?d0.toLocaleDateString("it-IT",{month:"long",year:"numeric"}):STAGE(R.stage&&R.stage.snm)}];
  const t=R.ties.find(x=>x.live)||R.ties.slice().reverse().find(x=>x.done)||R.ties[0];
  if(t)out.push({l:(t.live?"In corso":t.done?"Ultimo incontro":"Prossimo incontro")+(t.round?" · "+t.round:""),v:t.a.name+" "+(t.sa==null?"":t.sa)+"–"+(t.sb==null?"":t.sb)+" "+t.b.name});
  const m=t&&t.cur;if(m)out.push({l:"In campo",v:m.p.map(p=>p.short).join(" – ")+" · "+m.p[0].sets.map((s,i)=>s.v+"-"+((m.p[1].sets[i]||{}).v)).join(" ")});
  return out;};

/* ---------- parti comuni: partita in riga e scheda grande (Coppa Davis, Challenger, ITF) ---------- */
const flagImg=(f,alt)=>f?'<img class="flag" src="'+h(f)+'" alt="'+h(alt||"")+'" loading="lazy">':"";
const SRV='<i class="dsrv" title="al servizio" aria-label="al servizio"></i>';
D.row=(m,selId)=>{const n=Math.max(...m.p.map(p=>p.sets.length),0),lose=i=>m.done&&!m.off&&!m.p[i].winner;
  return'<div role="button" tabindex="0" class="tmatch dcm'+(m.ita?" ita":"")+(m.id===selId?" sel":"")+(m.off?" off":"")+'" data-dcm="'+h(m.id)+'"><span class="hd">'+(m.live?'<span class="tag live">Live</span>':"")+'<span>'+h(m.lab||"")+'</span><span style="margin-left:auto">'+h(m.state==="pre"&&m.date?SL.fmtTime(m.date):m.status)+'</span></span>'+
    m.p.map((p,i)=>'<span class="pl '+(lose(i)?"l":"w")+'">'+(p.serve?SRV:"")+flagImg(p.flag,p.cc)+'<span title="'+h(p.name)+'">'+h(m.type==="D"?p.short:p.name)+(p.winner?" ✓":"")+'</span></span><span class="sets">'+
      Array.from({length:n},(_,k)=>{const x=p.sets[k]||{};return'<b class="'+(x.w?"w":"l")+'">'+h(x.v)+(x.tb!=null?'<sup>'+h(x.tb)+'</sup>':"")+'</b>';}).join("")+(m.live?'<b class="dpt" title="punti nel game in corso">'+h(p.pt||"0")+'</b>':"")+'</span>').join("")+'</div>';};
D.big=(m,tag,info,pre)=>{const n=Math.max(...m.p.map(p=>p.sets.length),1);
  let s='<div class="row tmh" style="justify-content:space-between;margin-bottom:10px"><span class="tag big">'+h(tag)+'</span><span class="muted">'+h(info||"")+'</span>'+(m.live?'<span class="tag live">Live</span>':'<span class="tag">'+h(m.status)+'</span>')+'</div>';
  s+='<table class="tbl dc-big" style="font-size:1.2em"><thead><tr><th class="l">'+(m.type==="D"?"Coppia":"Giocatore")+'</th>'+Array.from({length:n},(_,i)=>'<th>SET '+(i+1)+'</th>').join("")+(m.live?'<th>Game</th>':"")+'</tr></thead><tbody>'+
    m.p.map(p=>'<tr class="'+(p.ita?"ita":"")+'"><td class="l"><span class="tn" style="max-width:none">'+(p.serve?SRV:"")+flagImg(p.flag,p.cc)+'<b>'+h(p.name)+'</b>'+(p.winner?' <span class="tag ok">Vince</span>':"")+'</span></td>'+
      Array.from({length:n},(_,i)=>{const x=p.sets[i]||{};return'<td class="setnum" style="font-size:1.6em;line-height:1;'+(x.w||(m.live&&i===n-1)?"":"color:var(--muted)")+'">'+h(x.v)+(x.tb!=null?'<sup style="font-size:.5em">'+h(x.tb)+'</sup>':"")+'</td>';}).join("")+
      (m.live?'<td class="setnum dpt" style="font-size:1.6em;line-height:1">'+h(p.pt||"0")+'</td>':"")+'</tr>').join("")+'</tbody></table>';
  if(m.live){const sv=m.p.find(p=>p.serve);s+='<p class="note">'+(sv?'● al servizio: <b>'+h(sv.name)+'</b> · ':"")+'game e set in tempo reale (qualche secondo di ritardo rispetto alla TV è normale; TV SYNC lo allinea).</p>';}
  else if(m.state==="pre")s+='<p class="note">'+(m.date?'Inizio previsto '+h(SL.when(m.date))+' · tra <b class="cdown">'+h(SL.countdown(new Date(m.date)-Date.now()))+'</b>.'+(pre?" "+pre:""):"Orario da definire.")+'</p>';
  else if(m.off)s+='<p class="note">Partita non giocata.</p>';
  return s;};

/* ---------- la pagina ---------- */
D.mount=function(ctx){
  const st=ctx.st,cup=cupOf(st.tour);const S={ties:[],tie:st.t||"",sel:st.e||"",stage:null};
  if(!D.ok()){
    const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"need",n:cup.name,sz:2}]);UI.tv(cards.tv,"tennis");
    cards.need.sub("in tempo reale");
    cards.need.body.innerHTML='<div class="nolive">'+SL.ico("tennis")+'<div><b>'+h(cup.k==="davis"?"La Coppa Davis":cup.name)+' in tempo reale arriva da LiveScore</b>, che il browser fa leggere all\'app solo con l\'<b>estensione per PC aggiornata</b> (versione 1.2) oppure con il <b>proxy dati</b>.'+
      '<ol class="steps"><li>⚙ Impostazioni → Estensione per PC → <b>Scarica estensione</b>.</li><li>Estrai lo zip <b>nella stessa cartella</b> di prima (sostituisci i file).</li><li>Apri <b>chrome://extensions</b> e premi ↻ sull\'estensione «Pit Wall – Diretta TV».</li><li>Ricarica questa pagina.</li></ol>'+
      '<p class="row"><button type="button" class="btn pri dc-set">'+SL.ico("gear")+' Apri le impostazioni</button></p></div></div>';
    cards.need.body.querySelector(".dc-set").addEventListener("click",()=>{UI.openSettings("data");setTimeout(()=>{const x=document.getElementById("extState");if(x)x.scrollIntoView({block:"center"});},120);});
    return;}
  const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"tie",n:"Incontro",sz:2,hero:true},{k:"match",n:"Partita",sz:2},{k:"draw",n:"Tabellone",sz:2}]);
  UI.tv(cards.tv,"tennis");UI.matchLayout(ctx.main,{tie:"rail",match:"rail",draw:"main"}); /* due colonne su schermi larghi */UI.pageSrc=["prod-public-api.livescore.com"];
  const note=document.createElement("div");note.className="row";ctx.sub.appendChild(note);
  const T=()=>S.ties.find(t=>t.id===S.tie);
  const pickTie=id=>{S.tie=id;const t=T();S.sel=t?((t.cur||t.r.slice().reverse().find(m=>m.done&&!m.off)||t.r[0]||{}).id||""):"";SL.setQuiet({t:S.tie,e:S.sel});draw();};
  const pick=id=>{S.sel=id;SL.setQuiet({e:id});draw();};
  ctx.main.addEventListener("click",e=>{if(e.target.closest(".star"))return;const r=e.target.closest("[data-dcm]");if(r){pick(r.dataset.dcm);return;}const t=e.target.closest("[data-dct]");if(t)pickTie(t.dataset.dct);});
  ctx.main.addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const r=e.target.closest("[data-dcm],[data-dct]");if(!r)return;e.preventDefault();r.click();});
  async function load(){
    const R=await D.load(S.ties.some(t=>t.live)?8000:30000,cup.k);S.stage=R.stage;
    if(R.none){S.ties=[];note.innerHTML='<span class="tag big">'+h(cup.tag)+'</span><span class="muted">Nessun incontro negli ultimi o nei prossimi 7 giorni.'+(cup.laver?" La Laver Cup si gioca una volta all'anno, a settembre.":"")+'</span>';draw();return;}
    if(R.err&&!S.ties.length){note.innerHTML='<span class="muted">LiveScore non risponde. Riprovo da solo.</span>';draw();return;}
    if(!R.err)S.ties=R.ties;
    if(!S.tie||!T()){const t=S.ties.find(x=>x.live&&x.ita)||S.ties.find(x=>x.live)||S.ties.find(x=>x.ita&&!x.done)||S.ties.find(x=>!x.done)||S.ties.slice().reverse().find(x=>x.done)||S.ties[0];S.tie=t?t.id:"";}
    const t=T();if(t&&(!S.sel||!t.r.find(m=>m.id===S.sel)||(t.cur&&!t.r.find(m=>m.id===S.sel&&(m.live||m.done)))))S.sel=(t.cur||t.r.slice().reverse().find(m=>m.done&&!m.off)||t.r[0]||{}).id||"";
    const live=S.ties.some(x=>x.live);
    const old=S.stage&&S.stage.old,d0=S.ties[0]&&S.ties[0].date;
    note.innerHTML=(live?'<span class="tag live">Live</span> ':'')+'<span class="tag big">'+h(cup.tag)+'</span><span class="muted">'+h(STAGE(S.stage&&S.stage.snm))+
      (old?' · ultima edizione'+(d0?", "+h(d0.toLocaleDateString("it-IT",{month:"long",year:"numeric"})):"")+' · nessun incontro in questi giorni':' · dati LiveScore, aggiornati ogni 10 secondi durante il gioco')+'</span>';
    draw();}
  const row=m=>D.row(m,S.sel);
  function drawTie(){const c=cards.tie,t=T();
    if(!t){c.sub("");c.body.innerHTML=UI.empty(S.ties.length?"Scegli un incontro nel tabellone.":"Nessun incontro di "+cup.name+" in questi giorni.");return;}
    const win=k=>t.done&&t.win===k;
    c.sub((t.round||t.stage)+(t.date?" · "+SL.fmtDay(t.date):""));
    c.body.innerHTML='<div class="dc-tie'+(t.ita?" ita":"")+'"><div class="dc-sc">'+
      '<div class="dc-n'+(win(2)?" l":"")+'">'+flagImg(t.a.flag,t.a.name)+'<b>'+h(t.a.name)+'</b></div>'+
      '<div class="dc-res">'+(t.live?'<span class="tag live">Live</span>':t.done?'<span class="tag">Finale</span>':'<span class="tag">'+h(t.date?SL.when(t.date.toISOString()):"")+'</span>')+'<b>'+h(t.sa==null?"–":t.sa)+'<i>–</i>'+h(t.sb==null?"–":t.sb)+'</b><small>'+(t.points?"punti · vince chi arriva a 13":"partite vinte")+'</small></div>'+
      '<div class="dc-n r'+(win(1)?" l":"")+'"><b>'+h(t.b.name)+'</b>'+flagImg(t.b.flag,t.b.name)+'</div></div>'+
      (t.done&&t.win?'<p class="dc-win">'+h((t.win===1?t.a:t.b).name)+(t.points?" vince la Laver Cup":' vince l\'incontro'+(t.round==="Finale"?" e la "+cup.name:""))+'</p>':"")+
      '<div class="dc-rubs">'+(t.r.length?t.r.map(row).join(""):UI.empty("Partite non ancora annunciate."))+'</div></div>';}
  function drawMatch(){const c=cards.match,t=T(),m=t&&t.r.find(x=>x.id===S.sel);
    if(!m){c.sub("");c.body.innerHTML=UI.empty("Scegli una partita dell'incontro.");return;}
    c.body.innerHTML=D.big(m,cup.tag,[m.lab,t.points?"":t.round].filter(Boolean).join(" · "),"L'orario dipende anche dalla partita precedente.")+(m.off?'<p class="note">L\'incontro era già deciso.</p>':"");c.sub(m.p.map(p=>p.short).join(" – "));}
  function drawDraw(){const c=cards.draw;if(!c.shown)return;
    if(!S.ties.length){c.body.innerHTML=UI.empty("Tabellone non disponibile.");c.sub("");return;}
    const R={},order=[];S.ties.forEach(t=>{const k=t.round||t.stage||"Incontri";if(!R[k]){R[k]=[];order.push(k);}R[k].push(t);});
    c.body.innerHTML='<div class="rounds dc-draw">'+order.map(k=>'<div class="col"><h3 data-h4>'+h(k)+' · '+R[k].length+'</h3>'+R[k].map(t=>{const w=i=>t.done&&t.win&&t.win!==i;
      return'<div role="button" tabindex="0" class="tmatch dct'+(t.ita?" ita":"")+(t.id===S.tie?" sel":"")+'" data-dct="'+h(t.id)+'"><span class="hd">'+(t.live?'<span class="tag live">Live</span>':"")+'<span>'+h(t.date?SL.fmtDay(t.date):"")+'</span><span style="margin-left:auto">'+h(t.live?"In corso":t.done?"Finale":t.date?SL.fmtTime(t.date.toISOString()):"")+'</span></span>'+
        [[t.a,t.sa,1],[t.b,t.sb,2]].map(([n,v,i])=>'<span class="pl '+(w(i)?"l":"w")+'">'+flagImg(n.flag,n.name)+'<span>'+h(n.name)+'</span></span><span class="sets"><b class="'+(t.done&&t.win===i?"w":"l")+'">'+h(v==null?"":v)+'</b></span>').join("")+'</div>';}).join("")+'</div>').join("")+'</div>';
    c.sub(STAGE(S.stage&&S.stage.snm));}
  function draw(){drawTie();drawMatch();drawDraw();}
  SL.every(load,()=>S.ties.some(t=>t.live)?10000:60000);
};

/* ---------- Challenger e ITF (LiveScore): i tornei che ESPN non ha ---------- */
const TOUR=/challenger|itf/i;
const RNDT=r=>{r=String(r||"");return/^final$/i.test(r)?"Finale":/^7\d{3}$/.test(r)?"Semifinale":/^6\d{3}$/.test(r)?"Quarti":/^5\d{3}$/.test(r)?"Ottavi":"";};
const PAESI={"Italy":"Italia","Spain":"Spagna","France":"Francia","Germany":"Germania","Turkey":"Turchia","Brazil":"Brasile","Greece":"Grecia","Australia":"Australia","Japan":"Giappone","Tunisia":"Tunisia","Argentina":"Argentina","El Salvador":"El Salvador","USA":"Stati Uniti","China":"Cina","Portugal":"Portogallo","Egypt":"Egitto","Mexico":"Messico","Chile":"Cile","Peru":"Perù","Colombia":"Colombia","Czech Republic":"Rep. Ceca","Czechia":"Rep. Ceca","Austria":"Austria","Switzerland":"Svizzera","Belgium":"Belgio","Netherlands":"Paesi Bassi","Great Britain":"Gran Bretagna","India":"India","Korea":"Corea","South Korea":"Corea","Thailand":"Thailandia","Morocco":"Marocco","Croatia":"Croazia","Serbia":"Serbia","Slovakia":"Slovacchia","Poland":"Polonia","Romania":"Romania","Bulgaria":"Bulgaria","Hungary":"Ungheria","Canada":"Canada","Uruguay":"Uruguay","Bolivia":"Bolivia","Ecuador":"Ecuador","Kazakhstan":"Kazakistan","Israel":"Israele","Indonesia":"Indonesia","Philippines":"Filippine","Taiwan":"Taiwan","Vietnam":"Vietnam","Dominican Republic":"Rep. Dominicana","Guatemala":"Guatemala","Paraguay":"Paraguay","Sweden":"Svezia","Denmark":"Danimarca","Norway":"Norvegia","Finland":"Finlandia","Slovenia":"Slovenia","Bosnia and Herzegovina":"Bosnia","South Africa":"Sudafrica","Cyprus":"Cipro","Estonia":"Estonia","Latvia":"Lettonia","Lithuania":"Lituania","Ukraine":"Ucraina","Georgia":"Georgia","Armenia":"Armenia","Uzbekistan":"Uzbekistan","Nigeria":"Nigeria","Kenya":"Kenya","Qatar":"Qatar","UAE":"Emirati Arabi","Saudi Arabia":"Arabia Saudita","Hong Kong":"Hong Kong","Singapore":"Singapore","New Zealand":"Nuova Zelanda","Ireland":"Irlanda","Luxembourg":"Lussemburgo","Monaco":"Monaco"};
const tname=s=>{const [city,...rest]=String(s.Snm||"").split(",");const c=rest.join(",").trim();const kind=/wta/i.test(s.Ccd)?"WTA Challenger":/atp/i.test(s.Ccd)?"Challenger":/women|-w\b/i.test(s.Ccd+" "+s.Cnm)?"ITF donne":/itf/i.test(s.Ccd)?"ITF":(s.Cnm||"");
  return{short:city.replace(/\s+\d+$/,m=>m),kind,full:kind+" "+city+(c?" ("+(PAESI[c]||c)+")":"")};};
D.tourDay=async function(day,ttl){if(!D.ok())return[];const S=(await SL.ls.date("tennis",day,ttl==null?20000:ttl)).filter(s=>TOUR.test(s.Ccd||""));
  const out=[];S.forEach(s=>{const t=tname(s);(s.Events||[]).forEach(e=>{const m=rubber(e,null);m.tourn=t.full;m.tk=s.Scd;m.round=t.full+(RNDT(e.ErnInf)?" · "+RNDT(e.ErnInf):"");
    m.lab=[RNDT(e.ErnInf),m.type==="D"?"Doppio":""].filter(Boolean).join(" · ");m.cat={k:"chal",n:t.kind.toUpperCase()};m.big=false;m.tour="chal";out.push(m);});});
  return out;};
D.mountTour=function(ctx){
  const st=ctx.st,day=+st.d||0;
  if(!D.ok()){const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"need",n:"Challenger e ITF",sz:2}]);UI.tv(cards.tv,"tennis");
    cards.need.body.innerHTML=SL.lsNeedHtml("Challenger e ITF in tempo reale");SL.lsNeedWire(cards.need.body);return;}
  const S={ms:[],sel:st.e||"",t:st.t||"all",type:"S"};
  const r1=document.createElement("div");r1.className="row";const r2=document.createElement("div");r2.className="row";r2.appendChild(UI.daynav(day,v=>SL.go({d:v||"",e:""})));
  ctx.sub.append(r1,r2);
  const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"match",n:"Partita",sz:2,hero:true},{k:"today",n:"Partite",sz:2}]);
  UI.tv(cards.tv,"tennis");UI.matchLayout(ctx.main,{match:"rail",today:"main"}); /* due colonne su schermi larghi */UI.pageSrc=[SL.ls.HOST];
  UI.seg(cards.today,[["S","Singolare"],["D","Doppio"]],"S",v=>{S.type=v;drawList();});
  ctx.main.addEventListener("click",e=>{const r=e.target.closest("[data-dcm]");if(r){S.sel=r.dataset.dcm;SL.setQuiet({e:S.sel});drawList();drawMatch();}});
  ctx.main.addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const r=e.target.closest("[data-dcm]");if(!r)return;e.preventDefault();r.click();});
  async function load(){S.ms=await D.tourDay(day,day===0?10000:day<0?6*36e5:120000);
    const T={};S.ms.forEach(m=>{if(!T[m.tk])T[m.tk]={k:m.tk,n:m.tourn,live:false};if(m.live)T[m.tk].live=true;});
    if(S.t!=="all"&&!T[S.t])S.t="all";
    r1.innerHTML="";r1.appendChild(UI.chips([{k:"all",n:"Tutti i tornei",live:S.ms.some(m=>m.live)}].concat(Object.values(T)),S.t,v=>{S.t=v;SL.setQuiet({t:v==="all"?"":v,e:""});S.sel="";load();}));
    const vis=S.ms.filter(m=>S.t==="all"||m.tk===S.t);
    if(!S.sel||!vis.find(m=>m.id===S.sel)){const p=vis.find(m=>m.live&&m.type==="S")||vis.find(m=>m.live)||vis.find(m=>m.state==="pre"&&m.type==="S")||vis.filter(m=>m.done&&!m.off).slice(-1)[0]||vis[0];S.sel=p?p.id:"";}
    drawList();drawMatch();}
  function drawList(){const c=cards.today;let L=S.ms.filter(m=>(S.t==="all"||m.tk===S.t)&&m.type===S.type);
    L.sort((a,b)=>(b.live-a.live)||(a.done-b.done)||(new Date(a.date)-new Date(b.date)));c.sub((L.filter(m=>m.live).length?L.filter(m=>m.live).length+" in corso · ":"")+L.length+" partite");
    if(!L.length){c.body.innerHTML=UI.empty("Nessuna partita "+(S.type==="D"?"di doppio ":"")+"in questo giorno.");return;}
    const G={};L.forEach(m=>{(G[m.tourn]=G[m.tourn]||[]).push(m);});const many=Object.keys(G).length>1;
    c.body.innerHTML='<div class="scroll" style="display:flex;flex-direction:column;gap:6px">'+Object.keys(G).map(k=>(many?'<div class="grp-h">'+h(k)+'</div>':"")+G[k].map(m=>D.row(m,S.sel)).join("")).join("")+'</div>';}
  function drawMatch(){const c=cards.match,m=S.ms.find(x=>x.id===S.sel);
    if(!m){c.sub("");c.body.innerHTML=UI.empty(S.ms.length?"Scegli una partita.":"Nessun torneo Challenger o ITF in questo giorno.");return;}
    c.body.innerHTML=D.big(m,m.cat.n,m.round,"L'orario dipende dalle partite precedenti sullo stesso campo.")+'<p class="note">Dati LiveScore: set, game in corso e chi serve, aggiornati ogni 10 secondi durante il gioco.</p>';c.sub(m.p.map(p=>p.short).join(" – "));}
  SL.every(load,()=>S.ms.some(m=>m.live)?10000:120000);
};
})();
