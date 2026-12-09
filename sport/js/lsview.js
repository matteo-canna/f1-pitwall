/* Sport LIVE APP — pagina di una competizione da LiveScore (o da un adattatore ESPN), uguale per calcio, basket e hockey:
   partite del giorno, partita (punteggio, tempi, stadio), eventi, formazioni con indisponibili, statistiche con xG ufficiale,
   mappa tiri, classifica. Usata per Serie C, Serie D, Primavera, basket italiano e Nazionale, hockey. */
(function(){
"use strict";
const h=SL.h,UI=SL.ui,L=SL.ls;
const V=SL.lsview={};
/* codici degli eventi del calcio su LiveScore */
const INC={36:["gol","⚽","Gol"],37:["gol","⚽","Rigore"],38:["gol","⚽","Autogol"],39:["miss","✕","Rigore sbagliato"],43:["yc","","Ammonito"],44:["rc2","","Espulso (2° giallo)"],45:["rc","","Espulso"],62:["no","⚽","Gol annullato"]};
const POS={1:"Portiere",2:"Difensori",3:"Centrocampisti",4:"Attaccanti"};
const PER={soccer:"tempo",basketball:"quarto",hockey:"tempo"};
const logo=(u,c)=>u?'<img class="'+(c||"logo-t")+'" src="'+h(u)+'" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">':"";
const nm=p=>p?(p.Pn||((p.Fn?p.Fn[0]+". ":"")+(p.Ln||p.Snm||""))):"";
const full=p=>p?((p.Fn?p.Fn+" ":"")+(p.Ln||p.Snm||"")).trim():"";

/* gruppo: stessa nazione/competizione e nome della fase (es. "Serie C: Group A"); "team" = solo le partite di una squadra (Nazionale) */
const inGroup=(g,s)=>(g.ccd instanceof RegExp?g.ccd.test(s.Ccd||""):s.Ccd===g.ccd)&&(!g.snm||g.snm.test(s.Snm||""));
const hasTeam=(g,e)=>!g.team||[].concat(e.T1||[],e.T2||[]).some(t=>t.Nm===g.team);

/* motivo dell'assenza e data di rientro, in italiano */
const RS=[[/injury/i,"infortunio"],[/suspen\w*/i,"squalifica"],[/thigh/i,"coscia"],[/knee/i,"ginocchio"],[/ankle/i,"caviglia"],[/muscle/i,"muscolare"],[/calf/i,"polpaccio"],[/hamstring/i,"bicipite femorale"],[/groin/i,"inguine"],[/back/i,"schiena"],[/foot/i,"piede"],[/shoulder/i,"spalla"],[/illness/i,"malattia"],[/unknown/i,"motivo non noto"]];
const trRs=r=>{if(!r)return"";let s=String(r);RS.forEach(([a,b])=>{s=s.replace(a,b);});return s;};
const MON=["January","February","March","April","May","June","July","August","September","October","November","December"],MIT=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const trBack=r=>{if(!r)return"";let s=String(r).replace(/Early/i,"inizio").replace(/Mid/i,"metà").replace(/Late/i,"fine");MON.forEach((m,i)=>{s=s.replace(m,MIT[i]);});return s;};
V.mount=function(ctx,cfg){
  const sport=cfg.sport,st=ctx.st,G=cfg.groups||[{k:"x"}];
  const g=G.find(x=>x.k===st.g)||G[0],day=+st.d||0;
  const S={list:[],sel:st.e||"",det:null,detId:"",stage:null,table:null,next:null};
  /* sottobarra: gironi (se più d'uno) e giorno */
  if(G.length>1){const r=document.createElement("div");r.className="row";
    r.appendChild(UI.chips(G.map(x=>({k:x.k,n:x.n})),g.k,v=>SL.go({g:v,e:"",d:""})));ctx.sub.appendChild(r);}
  const r2=document.createElement("div");r2.className="row";r2.appendChild(UI.daynav(day,v=>SL.go({d:v||"",e:""})));
  const nextBox=document.createElement("span");nextBox.className="muted";r2.appendChild(nextBox);ctx.sub.appendChild(r2);
  /* fonte dei dati: una piccola etichetta (come STIMATO); la spiegazione completa si apre toccandola */
  if(cfg.note){const r3=document.createElement("div");r3.className="row srcrow";const ls=/LiveScore/.test(cfg.note),lab=cfg.tag||(ls?"LiveScore · non ufficiale":/ESPN/.test(cfg.note)?"Dati ESPN":"Info");
    r3.innerHTML='<button type="button" class="tag srctag'+(ls?" big":"")+'" aria-expanded="false" title="Da dove arrivano i dati">'+lab+' <span aria-hidden="true">ⓘ</span></button><span class="muted srcnote" hidden>'+cfg.note+'</span>';
    r3.firstChild.addEventListener("click",()=>{const n=r3.lastChild,open=n.hidden;n.hidden=!open;r3.firstChild.setAttribute("aria-expanded",String(open));});ctx.sub.appendChild(r3);}
  const per=PER[sport]||"tempo";
  const DEFS=[{k:"tv",n:"Diretta TV",sz:2,fixed:true},{k:"match",n:"Partita",sz:2,hero:true},{k:"multi",n:"Partite",sz:2}];
  if(sport==="soccer")DEFS.push({k:"events",n:"Eventi",sz:2},{k:"lineups",n:"Formazioni",sz:2},{k:"stats",n:"Statistiche",sz:2},{k:"shots",n:"Mappa tiri · xG",sz:2,couch:false});
  if(sport==="basketball")DEFS.push({k:"lineups",n:"Quintetti",sz:2});
  DEFS.push({k:"table",n:"Classifica",sz:2});
  const cards=UI.mount(ctx.main,DEFS);UI.tv(cards.tv,cfg.tv||"home",cfg.tvVariant);
  /* disposizione iniziale su schermi larghi (UI.matchLayout): colonna larga con TV, statistiche, formazioni, tiri e classifica;
     colonna stretta con risultato, eventi e altre partite */
  UI.matchLayout(ctx.main,{match:"rail",multi:"rail",events:"rail",stats:"main",lineups:"main",shots:"main",table:"main"});
  UI.pageSrc=cfg.adapter&&cfg.adapter.src?cfg.adapter.src:[L.HOST];
  const sel=()=>S.list.find(m=>m.id===S.sel);
  ctx.main.addEventListener("click",e=>{const b=e.target.closest("[data-lsm]");if(b&&b.dataset.lsm!==S.sel){S.sel=b.dataset.lsm;SL.setQuiet({e:S.sel});S.det=null;drawMulti();loadDetail();}});

  async function load(){
    let list=[];
    if(cfg.adapter)list=await cfg.adapter.day(day);
    else{const stages=(await L.date(sport,day,day===0?15000:day<0?6*36e5:120000)).filter(s=>inGroup(g,s));
      stages.forEach(s=>{if(!g.team&&!S.stage)S.stage={ccd:s.Ccd,scd:s.Scd,snm:s.Snm};
        (s.Events||[]).filter(e=>hasTeam(g,e)).forEach(e=>list.push(L.norm(e,sport,{comp:cfg.compName?cfg.compName(s):(g.n||cfg.name||""),ccd:s.Ccd,scd:s.Scd,ita:cfg.ita,tr:cfg.tr})));});}
    list.sort((a,b)=>(new Date(a.date)-new Date(b.date))||(a.id<b.id?-1:1));S.list=list;
    if(!S.sel||!sel()){const p=list.find(m=>m.live&&(m.home.ita||m.away.ita))||list.find(m=>m.live)||list.find(m=>m.state==="pre")||list.slice().reverse().find(m=>m.done&&!m.off)||list[0];S.sel=p?p.id:"";if(S.sel)SL.setQuiet({e:S.sel});}
    drawMulti();
    if(!list.length&&!cfg.adapter)nextDate();else nextBox.textContent="";
    await loadDetail();}
  async function nextDate(){
    const spec=S.stage||await L.findStage(sport,{k:cfg.key+":"+g.k,ccd:g.ccd,snm:g.snm,team:g.team});if(!spec){nextBox.textContent="Nessuna partita in questo giorno.";return;}
    const stg=await L.stage(sport,spec.ccd,spec.scd,36e5);const now=SL.addDays(Date.now(),day).getTime();
    const nx=((stg&&stg.Events)||[]).filter(e=>hasTeam(g,e)).map(e=>L.dt(e.Esd)).filter(d=>d&&d.getTime()>now&&SL.dayOff(d.toISOString())>day).sort((a,b)=>a-b)[0];
    nextBox.innerHTML=nx?'Nessuna partita in questo giorno. <button type="button" class="btn">Prossime: '+h(SL.fmtDay(nx))+' →</button>':"Nessuna partita in questo giorno.";
    const b=nextBox.querySelector("button");if(b)b.onclick=()=>SL.go({d:SL.dayOff(nx.toISOString())||"",e:""});}
  async function loadDetail(){
    const m=sel();if(!m){["match","events","lineups","stats","shots"].forEach(k=>{if(cards[k])cards[k].body.innerHTML=UI.empty(S.list.length?"Scegli una partita.":"Nessuna partita in questo giorno.");});cards.match.sub("");return;}
    if(m.src==="ls"){const ttl=m.live?15000:m.done?6e5:12e4;
      const [sb,inc,lu,stt]=await Promise.all([L.detail("scoreboard",sport,m.id,ttl),sport==="soccer"?L.detail("incidents",sport,m.id,ttl):null,
        sport!=="hockey"?L.detail("lineups",sport,m.id,m.state==="pre"?6e5:ttl):null,sport==="soccer"&&m.state!=="pre"?L.detail("statistics",sport,m.id,ttl):null]);
      S.det={sb,inc,lu,stt};}
    else S.det=cfg.adapter&&cfg.adapter.detail?await cfg.adapter.detail(m):null;
    S.detId=m.id;drawMatch();drawEvents();drawLineups();drawStats();drawShots();}
  async function loadTable(){
    const c=cards.table;if(!c.shown)return;
    let T=[];
    if(cfg.adapter&&cfg.adapter.table)T=await cfg.adapter.table();
    else{const spec=S.stage||await L.findStage(sport,{k:cfg.key+":"+g.k,ccd:g.ccd,snm:g.snm,team:g.team});if(spec){const stg=await L.stage(sport,spec.ccd,spec.scd,6e5);T=L.table(stg);}}
    if(cfg.tr)T.forEach(t=>t.rows.forEach(r=>{r.name=cfg.tr(r.name);}));S.table=T;drawTable();}

  /* ---------- disegno ---------- */
  const score=m=>m.state==="pre"?"":h(m.home.score)+"–"+h(m.away.score);
  function drawMulti(){const c=cards.multi,L2=S.list,live=L2.filter(m=>m.live).length;
    c.sub(live?live+" in diretta":L2.length?L2.length+" partite":"");
    if(!L2.length){c.body.innerHTML=UI.empty("Nessuna partita in questo giorno.");return;}
    const groups={};L2.forEach(m=>{(groups[m.comp]=groups[m.comp]||[]).push(m);});const many=Object.keys(groups).length>1;
    c.body.innerHTML='<div class="mlist">'+Object.keys(groups).map(k=>(many?'<div class="grp-h">'+h(k)+'</div>':"")+groups[k].map(m=>{const sc=m.state!=="pre"&&!(m.off&&m.home.score==="");
      return'<button type="button" class="mrow'+(m.id===S.sel?" sel":"")+(m.home.ita||m.away.ita?" ita":"")+'" data-lsm="'+h(m.id)+'"><span class="min'+(m.live?" live":"")+'">'+h(m.live?(m.short||m.clock):m.done?(m.off?"—":"FIN"):SL.fmtTime(m.date))+'</span>'+
        '<span class="tt">'+logo(m.home.logo)+'<span>'+h(m.home.name)+'</span>'+(m.home.red?'<i class="rc"></i>'.repeat(m.home.red):"")+'</span><span class="s">'+(sc?h(m.home.score):"")+'</span>'+
        '<span class="min" style="grid-row:auto;display:none"></span><span class="tt">'+logo(m.away.logo)+'<span>'+h(m.away.name)+'</span>'+(m.away.red?'<i class="rc"></i>'.repeat(m.away.red):"")+'</span><span class="s">'+(sc?h(m.away.score):"")+'</span></button>';}).join("")).join("")+'</div>';}
  function drawMatch(){const c=cards.match,m=sel();if(!m)return;const sb=S.det&&S.det.sb||{},vn=sb.Venue;
    c.sub(m.comp+(m.date?" · "+SL.fmtDay(m.date):""));
    let s='<div class="lsm-hero"><div class="lsm-t">'+logo(m.home.logo,"lsm-logo")+'<b>'+h(m.home.name)+'</b></div><div class="lsm-sc">'+
      (m.live?'<span class="tag live">Live · '+h(m.clock)+'</span>':m.done?'<span class="tag">'+h(m.status)+'</span>':'<span class="tag">'+h(m.date?SL.when(m.date):"Da definire")+'</span>')+
      '<b>'+(m.state==="pre"?"–":score(m))+'</b>'+(m.ht&&sport==="soccer"&&m.state!=="pre"?'<small>1° tempo '+h(m.ht[0])+'–'+h(m.ht[1])+'</small>':"")+'</div><div class="lsm-t">'+logo(m.away.logo,"lsm-logo")+'<b>'+h(m.away.name)+'</b></div></div>';
    if(m.periods.length)s+='<table class="tbl lsm-per"><thead><tr><th class="l"></th>'+m.periods.map(p=>'<th>'+h(p.l)+'</th>').join("")+'<th>TOT</th></tr></thead><tbody>'+
      [["home","h"],["away","a"]].map(([t,k])=>'<tr><td class="l">'+h(m[t].name)+'</td>'+m.periods.map(p=>'<td>'+h(p[k]==null?"":p[k])+'</td>').join("")+'<td><b>'+h(m[t].score)+'</b></td></tr>').join("")+'</tbody></table>';
    if(m.state==="pre"&&m.date)s+='<p class="note">Inizio '+h(SL.when(m.date))+' · tra <b class="cdown">'+h(SL.countdown(new Date(m.date)-Date.now()))+'</b></p>';
    if(vn&&vn.Vnm)s+='<p class="note">🏟 '+h(vn.Vnm)+(vn.Vsp?' · '+Number(vn.Vsp).toLocaleString("it-IT")+' posti':"")+'</p>';
    if(m.src==="ls")s+='<p class="note">Dati LiveScore, aggiornati '+(m.live?"ogni 15 secondi":"da soli")+'.</p>';
    c.body.innerHTML=s;}
  /* eventi del calcio: gol con assist, cartellini, VAR, cambi */
  function drawEvents(){const c=cards.events;if(!c||!c.shown)return;const m=sel(),D=S.det||{};if(!m)return;
    if(m.state==="pre"){c.body.innerHTML=UI.empty("Gli eventi compaiono qui durante la partita.");c.sub("");return;}
    const out=[],lu=D.lu&&D.lu.Lu||[],byId={};lu.forEach(t=>(t.Ps||[]).forEach(p=>{byId[p.Aid||p.Pid]=p;}));
    Object.keys((D.inc&&D.inc.Incs)||{}).forEach(pr=>(D.inc.Incs[pr]||[]).forEach(it=>{const grp=it.Incs||[it],main=grp.find(x=>INC[x.IT])||null;if(!main)return;
      const as=grp.find(x=>x.IT===63);out.push({min:main.Min,ex:main.MinEx||0,side:main.Nm,t:INC[main.IT],who:main.Pn||nm(main),as:as?as.Pn||nm(as):"",sc:main.Sc,var:/VAR/i.test(main.IR||"")});}));
    Object.keys((D.lu&&D.lu.Subs)||{}).forEach(pr=>(D.lu.Subs[pr]||[]).forEach(x=>{if(x.IT!==5)return;const o=byId[x.IDo||x.AIDo];out.push({min:x.Min,ex:x.MinEx||0,side:x.Nm,t:["sub","⇄","Cambio"],who:x.Pn||nm(x),out:o?nm(o):(x.PnumO?"n. "+x.PnumO:"")});}));
    out.sort((a,b)=>(a.min-b.min)||(a.ex-b.ex));
    c.sub(out.filter(e=>e.t[0]==="gol").length+" gol");
    c.body.innerHTML=out.length?'<div class="lsm-ev">'+out.map(e=>'<div class="lsm-e '+(e.side===2?"a":"h")+" "+e.t[0]+'"><span class="mn">'+h(e.min)+(e.ex?"+"+h(e.ex):"")+"'</span>"+
      '<span class="ic">'+(e.t[0]==="yc"?'<i class="lsc y" title="giallo"></i>':e.t[0]==="rc"?'<i class="lsc r" title="rosso"></i>':e.t[0]==="rc2"?'<i class="lsc y"></i><i class="lsc r"></i>':h(e.t[1]))+'</span>'+
      '<span class="tx"><b>'+h(e.who)+'</b>'+(e.t[0]==="gol"&&e.t[2]!=="Gol"?' <span class="dim">('+h(e.t[2].toLowerCase())+')</span>':e.t[0]!=="gol"&&e.t[0]!=="sub"?' <span class="dim">'+h(e.t[2].toLowerCase())+(e.var?" · VAR":"")+'</span>':"")+
      (e.as?'<small>assist '+h(e.as)+'</small>':"")+(e.out?'<small>esce '+h(e.out)+'</small>':"")+'</span>'+(e.sc&&e.t[0]==="gol"?'<span class="sc">'+h(e.sc[0])+'–'+h(e.sc[1])+'</span>':"")+'</div>').join("")+'</div>':UI.empty("Nessun evento per ora.");}
  /* formazioni: modulo, titolari in campo, panchina e indisponibili (infortunati e squalificati) */
  function drawLineups(){const c=cards.lineups;if(!c||!c.shown)return;const m=sel(),lu=S.det&&S.det.lu&&S.det.lu.Lu;if(!m)return;
    if(!lu||!lu.length){c.body.innerHTML=UI.empty(m.state==="pre"?"Le formazioni arrivano circa un'ora prima dell'inizio.":"Formazioni non disponibili.");c.sub("");return;}
    const T=k=>lu.find(t=>t.Tnb===k)||{},A=T(1),B=T(2);
    if(sport==="basketball"){const col=(t,team)=>{const st=(t.Ps||[]).filter(p=>/START/i.test(p.Pon||"")),bn=(t.Ps||[]).filter(p=>!/START|COACH/i.test(p.Pon||""));
        return'<div class="lsm-lu"><h3 data-h4>'+h(team.name)+'</h3><ol>'+st.map(p=>'<li><span class="nb">'+h(p.Snu==null?"":p.Snu)+'</span>'+h(p.Snm||full(p))+'</li>').join("")+'</ol>'+(bn.length?'<p class="dim">Panchina: '+bn.map(p=>h(p.Snm||full(p))).join(", ")+'</p>':"")+'</div>';};
      c.body.innerHTML='<div class="lsm-lus">'+col(A,m.home)+col(B,m.away)+'</div>';c.sub("titolari");return;}
    const fo=t=>(t.Fo||[]).join("-");c.sub([fo(A),fo(B)].filter(Boolean).join(" · "));
    /* campo orizzontale: casa da sinistra, ospiti da destra; righe del modulo (portiere = riga 1) */
    const dots=(t,away)=>{const P=(t.Ps||[]).filter(p=>p.Fp),R=Math.max(2,...P.map(p=>+p.Fp.split(":")[0]));
      return P.map(p=>{const [r,cl]=p.Fp.split(":").map(Number),n=P.filter(q=>+q.Fp.split(":")[0]===r).length;let x=5+(r-1)*(42/(R-1)),y=(cl-.5)/n*68;
        if(away){x=105-x;y=68-y;}return'<g class="pl'+(away?" a":"")+'"><circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="2.6"/><text x="'+x.toFixed(1)+'" y="'+(y+.9).toFixed(1)+'" class="n">'+h(p.Snu==null?"":p.Snu)+'</text><text x="'+x.toFixed(1)+'" y="'+(y+5.1).toFixed(1)+'" class="s">'+h(p.Ln||nm(p))+'</text></g>';}).join("");};
    const bench=t=>(t.Ps||[]).filter(p=>p.Pos===5).map(p=>h((p.Snu!=null?p.Snu+" ":"")+(p.Ln||nm(p)))).join(", "),coach=t=>{const k=(t.Ps||[]).find(p=>p.Pos===10||/COACH/i.test(p.Pon||""));return k?full(k):"";};
    const out=t=>(t.IS||[]).map(p=>{const why=trRs(p.Rs),back=trBack(p.RtonS);return h(full(p))+(why||back?' <span class="dim">('+h([why,back?"rientro: "+back:""].filter(Boolean).join(" · "))+')</span>':"");}).join(", ");
    const side=(t,team)=>'<div class="lsm-lu"><h3 data-h4>'+logo(team.logo)+h(team.name)+(fo(t)?' <span class="dim">'+h(fo(t))+'</span>':"")+'</h3>'+(coach(t)?'<p class="dim">Allenatore: '+h(coach(t))+'</p>':"")+
      (bench(t)?'<p><b>Panchina</b> '+bench(t)+'</p>':"")+(out(t)?'<p><b>Indisponibili</b> '+out(t)+'</p>':"")+'</div>';
    c.body.innerHTML='<svg class="lsm-pitch" viewBox="0 0 105 68" role="img" aria-label="Formazioni in campo">'+pitchLines()+dots(A,false)+dots(B,true)+'</svg>'+
      '<div class="lsm-lus">'+side(A,m.home)+side(B,m.away)+'</div>'+(S.det.lu.Lu.some(t=>t.Ps&&t.Ps.some(p=>p.Fp))?"":'<p class="note">Formazioni probabili.</p>');}
  const pitchLines=()=>'<rect x=".5" y=".5" width="104" height="67" class="ln"/><line x1="52.5" y1=".5" x2="52.5" y2="67.5" class="ln"/><circle cx="52.5" cy="34" r="9.15" class="ln"/>'+
    '<rect x=".5" y="13.85" width="16.5" height="40.3" class="ln"/><rect x="88" y="13.85" width="16.5" height="40.3" class="ln"/><rect x=".5" y="24.85" width="5.5" height="18.3" class="ln"/><rect x="99" y="24.85" width="5.5" height="18.3" class="ln"/>';
  /* statistiche ufficiali, con xG (gol attesi) ufficiale e per tempo */
  const SROWS=[["Pss","Possesso %"],["Xg","xG (gol attesi)"],["Shon","Tiri in porta"],["Shof","Tiri fuori"],["Shbl","Tiri respinti"],["Cos","Calci d'angolo"],["Fls","Falli"],["Ofs","Fuorigioco"],["Ycs","Ammonizioni"],["Rcs","Espulsioni"],["Gks","Rimesse dal fondo"]];
  function drawStats(){const c=cards.stats;if(!c||!c.shown)return;const m=sel(),S2=S.det&&S.det.stt&&S.det.stt.Stat;if(!m)return;
    if(!S2||S2.length<2){c.body.innerHTML=UI.empty(m.state==="pre"?"Le statistiche arrivano con il calcio d'inizio.":"Statistiche non disponibili per questa partita.");c.sub("");return;}
    const a=S2.find(x=>x.Tnb===1)||S2[0],b=S2.find(x=>x.Tnb===2)||S2[1];
    let s='<div class="legend" style="margin:0 0 10px"><span><i class="lh"></i>'+h(m.home.name)+'</span><span><i class="la"></i>'+h(m.away.name)+'</span></div><div class="stats2">';
    SROWS.forEach(([k,lab])=>{if(a[k]==null&&b[k]==null)return;if(k==="Xg"&&!(+a[k]||+b[k]))return;const va=+a[k]||0,vb=+b[k]||0,tot=va+vb||1,f=k==="Xg"?v=>v.toFixed(2):v=>v;
      s+='<div class="stat'+(k==="Xg"?" xg":"")+'"><span class="v">'+h(f(va))+'</span><span class="lab">'+h(lab)+'</span><span class="v r">'+h(f(vb))+'</span><div class="bar"><i class="lh" style="width:'+(va/tot*100).toFixed(1)+'%"></i><i class="la" style="width:'+(vb/tot*100).toFixed(1)+'%"></i></div></div>';});
    s+='</div>';const P=S.det.stt.PStat;
    if(P&&P.length&&P.some(p=>(p[1]&&+p[1].Xg)||(p[2]&&+p[2].Xg))){const xh=P.map(p=>p[1]&&p[1].Xg!=null?(+p[1].Xg).toFixed(2):"–"),xa=P.map(p=>p[2]&&p[2].Xg!=null?(+p[2].Xg).toFixed(2):"–");
      s+='<p class="note">xG per tempo · '+h(m.home.name)+': '+xh.map((v,i)=>(i+1)+"° "+v).join(", ")+' · '+h(m.away.name)+': '+xa.map((v,i)=>(i+1)+"° "+v).join(", ")+'</p>';}
    c.body.innerHTML=s;c.sub(+a.Xg||+b.Xg?"xG "+(+a.Xg||0).toFixed(2)+" – "+(+b.Xg||0).toFixed(2):m.home.name+" – "+m.away.name);}
  /* mappa tiri: posizioni ufficiali; gol, parati, fuori/respinti */
  function drawShots(){const c=cards.shots;if(!c||!c.shown)return;const m=sel(),sm=S.det&&S.det.stt&&S.det.stt.shotsMap;if(!m)return;
    if(!sm||!Object.keys(sm).length){c.body.innerHTML=UI.empty(m.state==="pre"?"I tiri compaiono qui durante la partita.":"Mappa dei tiri non disponibile per questa partita.");c.sub("");return;}
    const lu=S.det.lu&&S.det.lu.Lu||[],byId={};lu.forEach(t=>(t.Ps||[]).forEach(p=>{byId[p.Aid||p.Pid]=p;}));
    const cnt={1:{n:0,on:0,g:0},2:{n:0,on:0,g:0}};let dots="";
    Object.keys(sm).forEach(pr=>(sm[pr]||[]).forEach(t=>{const k=+t.Tnb;(t.shots||[]).forEach(s2=>{const x0=+s2.x,y0=+s2.y;if(!(x0>=0))return;cnt[k].n++;if(s2.ST===1||s2.ST===3)cnt[k].on++;if(s2.ST===3)cnt[k].g++;
      const x=(k===1?x0:100-x0)*1.05,y=(k===1?y0:100-y0)*.68,cl=k===1?"h":"a",p=byId[s2.Aid];
      dots+='<circle class="sh '+cl+(s2.ST===3?" g":s2.ST===1?" on":" off")+'" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(s2.ST===3?2:1.5)+'"><title>'+h((p?nm(p)+" · ":"")+pr+"° tempo · "+(s2.ST===3?"gol":s2.ST===1?"in porta":"fuori o respinto"))+'</title></circle>';});}));
    const st=S.det.stt.Stat||[];let xa=(st.find(x=>x.Tnb===1)||{}).Xg,xb=(st.find(x=>x.Tnb===2)||{}).Xg;if(!(+xa||+xb))xa=xb=null;
    c.body.innerHTML='<svg class="lsm-pitch shots" viewBox="0 0 105 68" role="img" aria-label="Mappa dei tiri">'+pitchLines()+dots+'</svg>'+
      '<div class="legend"><span><i class="lh"></i>'+h(m.home.name)+': '+cnt[1].n+' tiri, '+cnt[1].on+' in porta'+(xa!=null?', xG '+(+xa).toFixed(2):"")+'</span><span><i class="la"></i>'+h(m.away.name)+': '+cnt[2].n+' tiri, '+cnt[2].on+' in porta'+(xb!=null?', xG '+(+xb).toFixed(2):"")+'</span></div>'+
      '<p class="note">Pieno = in porta, vuoto = fuori o respinto, più grande con bordo bianco = gol. '+h(m.home.name)+' attacca verso destra.'+(xa!=null?' xG ufficiale (LiveScore).':'')+'</p>';
    c.sub(xa!=null?"xG "+(+xa).toFixed(2)+" – "+(+xb).toFixed(2):"");}
  function drawTable(){const c=cards.table,T=S.table||[];
    if(!T.length||!T[0].rows.length){c.body.innerHTML=UI.empty("Classifica non disponibile.");c.sub("");return;}
    const m=sel(),hi=new Set(m?[m.home.name,m.away.name]:[]),bk=sport==="basketball",draw=!bk&&T[0].rows.some(r=>+r.d>0);
    c.body.innerHTML=T.map(t=>(T.length>1&&t.name?'<h3 data-h4>'+h(t.name)+'</h3>':"")+'<div class="scroll"><table class="tbl lsm-tab srt" data-sk="tab"><thead><tr><th>#</th><th class="l">Squadra</th><th>G</th><th>V</th>'+(draw?'<th>N</th>':"")+'<th>P</th><th>'+(bk?"PF:PS":"GF:GS")+'</th><th>PT</th></tr></thead><tbody>'+
      t.rows.map(r=>'<tr class="'+(hi.has(r.name)?"me":"")+'"><td>'+h(r.rk)+'</td><td class="l"><span class="tn">'+logo(r.logo)+'<span class="nm">'+h(r.name)+'</span></span></td><td>'+h(r.pld)+'</td><td>'+h(r.w)+'</td>'+(draw?'<td>'+h(r.d)+'</td>':"")+'<td>'+h(r.l)+'</td><td>'+h((r.gf==null?"":r.gf)+":"+(r.ga==null?"":r.ga))+'</td><td><b>'+h(r.pts==null?"":r.pts)+'</b></td></tr>').join("")+'</tbody></table></div>').join("");
    c.sub(T[0].rows.length+" squadre");}

  SL.every(load,()=>S.list.some(m=>m.live)?15000:120000);
  SL.every(loadTable,()=>S.list.some(m=>m.live)?60000:6e5,{delay:600});
};
})();
