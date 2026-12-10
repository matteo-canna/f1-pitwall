/* Sport LIVE APP — LiveScore: base comune
   ESPN resta la fonte principale. LiveScore aggiunge solo quello che ESPN non ha:
   xG ufficiale nel calcio, punti del game e servizio nel tennis, Challenger e ITF, Coppa Davis,
   Serie C, Serie D e Primavera, basket italiano e Nazionale, hockey europeo.
   Servizio pubblico ma non ufficiale: può cambiare senza preavviso. Il browser lo legge con
   l'estensione per PC dalla versione 1.2 oppure con il proxy dati (⚙ Impostazioni). */
(function(){
"use strict";
const L=SL.ls={};
L.HOST="prod-public-api.livescore.com";
const API="https://"+L.HOST+"/v1/api/app/";
L.ok=()=>(+SL.extData()||0)>=2||!!SL.proxyUrl();
/* LiveScore restituisce gli orari nell'ora del dispositivo */
L.tz=()=>Math.round(-new Date().getTimezoneOffset()/60);
L.img=p=>p?(/^https?:/.test(p)?p:"https://lsm-static-prod.livescore.com/medium/"+String(p).replace(/^\/+/,"")):"";
L.dt=s=>{s=String(s||"");return s.length>=12?new Date(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8),+s.slice(8,10),+s.slice(10,12)):null;};
L.key=off=>SL.dayKey(SL.addDays(Date.now(),off||0));

/* richieste */
L.date=async(sport,off,ttl)=>{if(!L.ok())return[];const d=await SL.tryGet(API+"date/"+sport+"/"+L.key(off)+"/"+L.tz()+"?MD=1",{ttl:ttl==null?20000:ttl});return(d&&d.Stages)||[];};
L.live=async(sport,ttl)=>{if(!L.ok())return[];const d=await SL.tryGet(API+"live/"+sport+"/"+L.tz()+"?MD=1",{ttl:ttl==null?10000:ttl});return(d&&d.Stages)||[];};
L.stage=async(sport,ccd,scd,ttl)=>{if(!L.ok()||!ccd||!scd)return null;const d=await SL.tryGet(API+"stage/"+sport+"/"+ccd+"/"+scd+"/"+L.tz()+"?MD=1",{ttl:ttl==null?60000:ttl});
  return d&&d.Stages&&d.Stages[0]||null;};
L.detail=(kind,sport,eid,ttl)=>L.ok()&&eid?SL.tryGet(API+kind+"/"+sport+"/"+eid+"?locale=en",{ttl:ttl==null?15000:ttl}):Promise.resolve(null);

/* stato della partita: in programma, in corso, finita, non giocata */
L.state=(e,sport)=>{const p=String(e.Eps||"").trim();
  let st="in";
  if(!p||/^NS$/i.test(p)||/^\d{1,2}:\d{2}$/.test(p))st="pre";
  else if(/^(FT|AET|AP|AOT|AW|Awd|Aband|Fin|Ret|W\.?\s*O|Walk|Def)/i.test(p))st="post";
  else if(/Canc|Postp|Abd|Del|Susp\.?$|TBA/i.test(p))st="off";
  const sp=sport||"";
  const clock=st!=="in"?"":/^HT$/i.test(p)?"Intervallo":/^(Q|S)(\d)$/i.test(p)?p.slice(1)+(sp==="tennis"?"° set":"° quarto"):/^P(\d)$/i.test(p)?p.slice(1)+"° tempo":
    /^OT$/i.test(p)?"Supplementare":/^(Pen|SO)/i.test(p)?(sp==="hockey"?"Shootout":"Rigori"):/^BT$/i.test(p)?"Pausa":/^ET$/i.test(p)?"Supplementari":/^Int/i.test(p)?"Sospesa":p;
  const status=st==="pre"?"":st==="in"?clock:st==="off"?(/Postp/i.test(p)?"Rinviata":/Canc/i.test(p)?"Annullata":"Sospesa"):
    /^AET|^AOT/i.test(p)?"Finale d.t.s.":/^AP/i.test(p)?(sp==="hockey"?"Finale d.s.o.":"Finale d.c.r."):/^Ret/i.test(p)?"Ritiro":/W\.?\s*O|Walk/i.test(p)?"Walkover":/^AW|Awd/i.test(p)?"A tavolino":"Finale";
  /* versione corta per le liste (casella del minuto) */
  const short=st!=="in"?"":/^HT$/i.test(p)?"INT":/^Q(\d)$/i.test(p)?"Q"+p.slice(1):/^P(\d)$/i.test(p)?p.slice(1)+"°T":/^S(\d)$/i.test(p)?"SET "+p.slice(1):/^OT$/i.test(p)?(sp==="soccer"?"SUPPL":"OT"):/^(Pen|SO)/i.test(p)?(sp==="hockey"?"SO":"RIG"):/^ET$/i.test(p)?"SUPPL":/^BT$/i.test(p)?"PAUSA":/^Int/i.test(p)?"SOSP":p;
  return{state:st,live:st==="in",done:st==="post"||st==="off",off:st==="off",clock,short,status};};

/* partita in un formato comune (calcio, basket, hockey) */
L.norm=(e,sport,meta)=>{meta=meta||{};const S=L.state(e,sport),d=L.dt(e.Esd);
  const side=k=>{const t=(e["T"+k]||[])[0]||{},v=e["Tr"+k];
    return{id:String(t.ID||""),name:(meta.tr?meta.tr(t.Nm||""):t.Nm)||"—",abbr:t.Abr||"",logo:L.img(t.Img),co:t.CoNm||"",ita:t.CoId==="ITA"||t.CoNm==="Italy"||!!(meta.ita&&meta.ita(t.Nm||"")),
      score:v==null||v===""?"":String(v),red:+e["Tr"+k+"RC"]||0};};
  const per=[];for(let i=1;i<=9;i++){const kq=e["Tr1Q"+i]!=null?"Q":e["Tr1Pe"+i]!=null?"Pe":null;if(!kq){if(i>4)break;continue;}
    per.push({l:kq==="Q"?(i<=4?i+"°":"S"+(i-4)):(i<=3?i+"°":i===4?"S":"R"),h:e["Tr1"+kq+i],a:e["Tr2"+kq+i]});}
  return Object.assign({id:String(e.Eid),src:"ls",sport,date:d?d.toISOString():"",ht:e.Trh1!=null?[e.Trh1,e.Trh2]:null,periods:per,
    home:side(1),away:side(2),win:e.Ewt||0,raw:e,comp:meta.comp||"",ccd:meta.ccd||"",scd:meta.scd||""},S);};

/* trova la fase di una competizione (lo slug cambia da una stagione all'altra): dai dati di oggi, poi dei giorni vicini.
   Lo slug trovato resta salvato una settimana su questo dispositivo */
L.findStage=async function(sport,spec){
  const key="lsStage:"+sport+":"+spec.k,c=SL.store.get(key,null);
  if(c&&c.t>Date.now()-7*864e5&&c.scd)return c;
  const test=s=>(spec.ccd instanceof RegExp?spec.ccd.test(s.Ccd||""):s.Ccd===spec.ccd)&&(!spec.snm||spec.snm.test(s.Snm||""))&&
    (!spec.team||(s.Events||[]).some(e=>[].concat(e.T1||[],e.T2||[]).some(t=>t.Nm===spec.team)));
  for(const offs of [[0],[-1,-2,-3,1,2,3],[-4,-5,-6,-7,4,5,6,7],[-10,-14,10,14]]){
    const R=await Promise.all(offs.map(o=>L.date(sport,o,o===0?60000:6*36e5)));
    for(const S of R){const s=S.find(test);if(s){const v={ccd:s.Ccd,scd:s.Scd,snm:s.Snm,t:Date.now()};SL.store.set(key,v);return v;}}}
  return c&&c.scd?c:null;};

/* classifica (LeagueTable) in righe semplici */
L.table=st=>{const T=st&&st.LeagueTable&&st.LeagueTable.L&&st.LeagueTable.L[0]&&st.LeagueTable.L[0].Tables;if(!T||!T.length)return[];
  return T.filter(t=>!t.LTT||t.LTT===1).map(t=>({name:t.name||t.Nm||"",rows:(t.team||[]).map(r=>({rk:r.rnk,id:String(r.Tid||""),name:r.Tnm,logo:L.img(r.Img),pld:r.pld,w:r.win,d:r.drw,l:r.lst,gf:r.gf,ga:r.ga,gd:r.gd,pts:r.pts,pct:r.pct||r.winp||""}))}));};

/* abbinare una partita ESPN alla stessa partita su LiveScore: stesso giorno e stessi nomi (normalizzati) */
const STOP=new Set(["fc","cf","ac","as","ss","ssc","us","usd","sc","afc","club","calcio","de","of","the","and","1907","1909","sad","bc","cd","rc","sv","vfb","vfl","tsg","fk","sk","bk","if","hc","ec","ehc","sporting","clube","football"]);
const ALIAS={internazionale:"inter",manchester:"man",munchen:"munich",muenchen:"munich",borussia:"",olympique:"",paris:"psg",saint:"",germain:""};
L.tokens=n=>String(n||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9 ]+/g," ").split(/\s+/).map(w=>ALIAS[w]!=null?ALIAS[w]:w).filter(w=>w&&!STOP.has(w));
L.sim=(a,b)=>{const A=L.tokens(a),B=L.tokens(b);if(!A.length||!B.length)return 0;const sb=new Set(B);let n=0;A.forEach(w=>{if(sb.has(w)||B.some(x=>x.length>3&&w.length>3&&(x.startsWith(w)||w.startsWith(x))))n++;});
  return n/Math.min(A.length,B.length);};
L.surname=n=>{const t=L.tokens(n);return t.length?t[t.length-1]:"";};
/* events: stadi del giorno; restituisce {e, swap} con la partita più simile (o null) */
L.pair=(stages,home,away,opt)=>{opt=opt||{};let best=null;
  stages.forEach(s=>(s.Events||[]).forEach(e=>{const a=(e.T1||[]).map(x=>x.Nm).join(" / "),b=(e.T2||[]).map(x=>x.Nm).join(" / ");
    const f=opt.person?(x,y)=>(L.surname(x)&&L.surname(x)===L.surname(y)?1:0):L.sim;
    const s1=Math.min(f(home,a),f(away,b)),s2=Math.min(f(home,b),f(away,a)),sc=Math.max(s1,s2);
    if(sc>=(opt.min||.5)&&(!best||sc>best.sc))best={e,sc,swap:s2>s1,stage:s};}));
  return best;};
})();
/* messaggio comune: dati LiveScore senza estensione aggiornata né proxy */
(function(){const h=SL.h;
SL.lsNeedHtml=name=>'<div class="nolive"><div><b>'+h(name)+'</b> arriva da LiveScore, che il browser fa leggere all\'app solo con l\'<b>estensione per PC aggiornata</b> (versione 1.2) oppure con il <b>proxy dati</b>.'+
  '<ol class="steps"><li>⚙ Impostazioni → Estensione per PC → <b>Scarica estensione</b>.</li><li>Estrai lo zip <b>nella stessa cartella</b> di prima (sostituisci i file).</li><li>Apri <b>chrome://extensions</b> e premi ↻ sull\'estensione «Pit Wall – Diretta TV».</li><li>Ricarica questa pagina.</li></ol>'+
  '<p class="row"><button type="button" class="btn pri ls-set">'+SL.ico("gear")+' Apri le impostazioni</button></p></div></div>';
SL.lsNeedWire=el=>{const b=el&&el.querySelector(".ls-set");if(b)b.addEventListener("click",()=>{SL.ui.openSettings("data");setTimeout(()=>{const x=document.getElementById("extState");if(x)x.scrollIntoView({block:"center"});},120);});};
})();
