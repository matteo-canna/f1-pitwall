/* Sport LIVE APP — HOCKEY su ghiaccio
   NHL da ESPN (fonte principale). I campionati europei con le squadre italiane (ICE Hockey League, Alps Hockey League)
   e gli altri tornei europei da LiveScore, perché ESPN non li ha. Stessa pagina per tutti: partite, punteggio per tempo, classifica. */
(function(){
"use strict";
const h=SL.h,UI=SL.ui;
const M=SL.sports.hockey={name:"Hockey",tab:"Hockey",icon:"🏒",color:"#5bc0eb"};
/* squadre italiane (Alto Adige, Veneto, Lombardia, Piemonte): per metterle in evidenza */
const ITA=/Bolzano|S(ü|u)dtirol|Pustertal|Pusteria|Brunico|Asiago|Ritten|Renon|Gherd|Gardena|Cortina|Fassa|Merano|Meran|Vipiteno|Sterzing|Wipptal|Milano|Unterland|Pergine|Caldaro|Kaltern|Appiano|Eppan|Varese|Feltre|Valpellice|Como\b|Bressanone|Brixen|Fiemme|Aosta|Chiavenna|Alleghe|Trento|Dobbiaco/i;
const COMPS=[
  {k:"nhl",n:"NHL",espn:true},
  {k:"ice",n:"ICE Hockey League",groups:[{k:"x",n:"ICE Hockey League",ccd:"austria",snm:/^ICE Hockey League/i}]},
  {k:"alps",n:"Alps Hockey League",groups:[{k:"x",n:"Alps Hockey League",ccd:"international",snm:/^Alps Hockey League/i}]},
  {k:"nl",n:"National League (Svizzera)",groups:[{k:"x",n:"National League",ccd:"switzerland",snm:/^National League/i}]},
  {k:"del",n:"DEL (Germania)",groups:[{k:"x",n:"DEL",ccd:"germany",snm:/^DEL$/i}]},
  {k:"liiga",n:"Liiga (Finlandia)",groups:[{k:"x",n:"Liiga",ccd:"finland",snm:/^Liiga/i}]},
  {k:"shl",n:"SHL (Svezia)",groups:[{k:"x",n:"SHL",ccd:"sweden",snm:/^SHL\b/i}]},
  {k:"cze",n:"Extraliga (Rep. Ceca)",groups:[{k:"x",n:"Extraliga",ccd:"czech-republic",snm:/^Extraliga/i}]}
];
const compOf=k=>COMPS.find(c=>c.k===k);
M.comps=COMPS.map(c=>({k:c.k,n:c.n}));
const itaName=n=>ITA.test(n||"");

/* ---------- NHL da ESPN, nello stesso formato delle partite LiveScore ---------- */
function nhlNorm(ev){const c=(ev.competitions||[])[0]||{},st=(c.status||{}).type||{},state=st.state||"pre";
  const side=ha=>{const t=(c.competitors||[]).find(x=>x.homeAway===ha)||{},tm=t.team||{};return{id:String(tm.id||""),name:tm.shortDisplayName||tm.displayName||"—",abbr:tm.abbreviation||"",logo:tm.logo||"",score:t.score!=null?String(t.score):"",ita:false,red:0,ls:(t.linescores||[]).map(l=>l.value)};};
  const home=side("home"),away=side("away"),n=Math.max(home.ls.length,away.ls.length),per=[];
  for(let i=0;i<n;i++)per.push({l:i<3?(i+1)+"°":i===3?"S":"R",h:home.ls[i]!=null?Math.round(home.ls[i]):"",a:away.ls[i]!=null?Math.round(away.ls[i]):""});
  const per1=(c.status||{}).period||0,clock=(c.status||{}).displayClock||"";
  return{id:"nhl"+ev.id,src:"espn",sport:"hockey",date:ev.date,state:state==="in"?"in":state==="post"?"post":"pre",live:state==="in",done:state==="post",off:false,
    clock:state==="in"?(/half|intermission/i.test(st.detail||"")?"Intervallo":(per1>3?"Supplementare":per1+"° tempo")+(clock?" · "+clock:"")):"",
    short:state==="in"?(/intermission/i.test(st.detail||"")?"INT":(per1>3?"OT":per1+"°")+(clock?" "+clock:"")):"",
    status:state==="post"?(/OT/.test(st.shortDetail||"")?"Finale d.t.s.":/SO/.test(st.shortDetail||"")?"Finale d.s.o.":"Finale"):"",
    home,away,periods:per,comp:"NHL",win:0};}
const NHL={src:["site.api.espn.com"],
  day:async off=>{const d=await SL.tryGet(SL.ESPN+"hockey/nhl/scoreboard?dates="+SL.dayKey(SL.addDays(Date.now(),off)),{ttl:off===0?15000:off<0?36e5:12e4});return((d&&d.events)||[]).map(nhlNorm);},
  table:async()=>{const d=await SL.tryGet(SL.ESPN2+"hockey/nhl/standings",{ttl:6e5});const ch=(d&&d.children)||[];
    const st=(e,k)=>{const s=(e.stats||[]).find(x=>x.name===k);return s?s.value:null;};
    return ch.map(c=>({name:c.name==="Eastern Conference"?"Eastern Conference (Est)":c.name==="Western Conference"?"Western Conference (Ovest)":c.name,
      rows:((c.standings&&c.standings.entries)||[]).map(e=>({name:e.team.shortDisplayName||e.team.displayName,logo:((e.team.logos||[])[0]||{}).href||"",pld:st(e,"gamesPlayed"),w:st(e,"wins"),l:(st(e,"losses")||0)+(st(e,"otLosses")||0),d:null,gf:st(e,"pointsFor"),ga:st(e,"pointsAgainst"),pts:st(e,"points")}))
        .sort((a,b)=>(b.pts||0)-(a.pts||0)||(a.pld||0)-(b.pld||0)).map((r,i)=>Object.assign(r,{rk:i+1}))}));}};

/* ---------- home, "Live ora", avvisi ---------- */
function item(m,c){const sc=m.state!=="pre";
  return{id:"hockey:"+m.id,sport:"hockey",comp:c.n,date:m.date,state:m.state,live:m.live,done:m.done,status:m.live?"LIVE":m.status,important:m.home.ita||m.away.ita,
    ev:{state:m.state,home:{id:(m.src==="espn"?"":"ls")+m.home.id,name:m.home.name,score:m.home.score,logo:m.home.logo},away:{id:(m.src==="espn"?"":"ls")+m.away.id,name:m.away.name,score:m.away.score,logo:m.away.logo},comp:c.n,ita:m.home.ita||m.away.ita},
    sig:m.home.score+"-"+m.away.score+"|"+m.state+"|"+m.periods.length,
    lines:[{n:m.home.name,img:m.home.logo,v:sc?m.home.score:"",lose:m.done&&+m.home.score<+m.away.score},{n:m.away.name,img:m.away.logo,v:sc?m.away.score:"",lose:m.done&&+m.away.score<+m.home.score}],
    foot:m.live?m.clock:"",go:{sport:"hockey",c:c.k,e:m.id,d:SL.dayOff(m.date)||""}};}
M.homeFeed=async function(day,ttl){
  const out=[];const nhl=await NHL.day(day).catch(()=>[]);nhl.forEach(m=>out.push(item(m,COMPS[0])));
  /* Europa: ICE e Alps Hockey League, dove giocano le squadre italiane */
  const L=SL.ls;if(L&&L.ok()){const S=await L.date("hockey",day,ttl).catch(()=>[]);
    [compOf("ice"),compOf("alps")].forEach(c=>{const g=c.groups[0];S.filter(s=>s.Ccd===g.ccd&&g.snm.test(s.Snm||"")).forEach(s=>(s.Events||[]).forEach(e=>{const m=L.norm(e,"hockey",{comp:c.n,ita:itaName});out.push(item(m,c));}));});}
  return out;};
M.onChange=function(p,it){const a=p.ev,b=it.ev,t=b.home.name+" "+b.home.score+"–"+b.away.score+" "+b.away.name;
  if((+b.home.score||0)+(+b.away.score||0)>(+a.home.score||0)+(+a.away.score||0)&&b.state==="in")return{id:"g:"+it.id+":"+b.home.score+"-"+b.away.score,big:"GOL",title:t,text:b.comp,color:"var(--sa)",important:b.ita};
  if(a.state==="in"&&b.state==="post")return{id:"f:"+it.id,big:"FINALE",title:t,text:b.comp,color:"var(--muted)"};
  if(a.state==="pre"&&b.state==="in")return{id:"k:"+it.id,big:"VIA",title:b.home.name+" – "+b.away.name,text:"Ingaggio iniziale · "+b.comp,color:"var(--cyan)",important:b.ita};
  return null;};
M.facts=async function(st){
  const c=compOf(st&&st.c)||COMPS[0],out=[];
  if(c.espn){const T=await NHL.table();const all=[].concat(...T.map(t=>t.rows)).sort((a,b)=>(b.pts||0)-(a.pts||0));if(all[0])out.push({l:"Primi in NHL",v:all[0].name+" · "+all[0].pts+" pt"});
    const L=await NHL.day(0);const lv=L.filter(m=>m.live).length;out.push({l:"NHL oggi",v:L.length?L.length+" partite"+(lv?" · "+lv+" in corso":""):"nessuna partita"});return out;}
  const L=SL.ls;if(!L||!L.ok())return[{l:c.n,v:"con l'estensione aggiornata o il proxy dati (⚙)"}];
  const g=c.groups[0],sp=await L.findStage("hockey",{k:"hockey-"+c.k+":x",ccd:g.ccd,snm:g.snm});if(!sp)return[{l:c.n,v:"dati LiveScore"}];
  const T=L.table(await L.stage("hockey",sp.ccd,sp.scd,6e5)),r=T[0]&&T[0].rows[0];out.push({l:c.n,v:"dati LiveScore"});if(r)out.push({l:"Capolista",v:r.name+" · "+r.pts+" pt"});
  const it=T[0]&&T[0].rows.filter(x=>itaName(x.name)).slice(0,2);if(it&&it.length)out.push({l:"Italiane",v:it.map(x=>x.name+" "+x.rk+"ª").join(" · ")});
  return out;};

/* ---------- pagina ---------- */
M.mount=function(ctx){
  const st=ctx.st,c=compOf(st.c)||COMPS[0];
  const r0=document.createElement("div");r0.className="row";
  r0.appendChild(UI.chips(COMPS.map(x=>({k:x.k,n:x.n})),c.k,v=>SL.go({c:v==="nhl"?"":v,e:"",d:"",g:""})));ctx.sub.appendChild(r0);
  if(c.espn){SL.lsview.mount(ctx,{sport:"hockey",key:"hockey-nhl",tv:"hockey",name:"NHL",groups:[{k:"x",n:"NHL"}],adapter:NHL,note:"NHL: dati ESPN. Orari italiani: le partite si giocano di notte."});return;}
  if(!SL.ls||!SL.ls.ok()){const cards=UI.mount(ctx.main,[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"need",n:c.n,sz:2}]);UI.tv(cards.tv,"hockey");cards.need.body.innerHTML=SL.lsNeedHtml(c.n);SL.lsNeedWire(cards.need.body);return;}
  SL.lsview.mount(ctx,{sport:"hockey",key:"hockey-"+c.k,tv:"hockey",name:c.n,groups:c.groups,ita:itaName,
    note:"Dati LiveScore (non ufficiale): partite, punteggio per tempo e classifica."+(c.k==="ice"||c.k==="alps"?" In evidenza le squadre italiane.":"")});
};
})();
