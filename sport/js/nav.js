/* Sport LIVE APP — navigazione
   1. Barra in basso del telefono: Live, gli sport che scegli tu (fino a 3) e «Altro» con tutto il resto: al massimo 5 voci
      (linee guida Apple, tab-bars.md: pochi elementi, personalizzabili, niente schede nascoste).
   2. Ricerca unica: squadre, atleti, piloti, competizioni, eventi e pagine di tutti gli sport. */
(function(){
"use strict";
const h=SL.h,$=id=>document.getElementById(id);
const SP=["calcio","basket","tennis","rugby","moto","golf","hockey"];
const SHORT={home:"Live",moto:"Motori"};
const SPN={calcio:"Calcio",basket:"Basket",tennis:"Tennis",rugby:"Rugby",moto:"Motori",golf:"Golf",hockey:"Hockey"};
const MAX=3,DEF=["calcio","tennis","moto"];
const N=SL.nav={MAX,DEF};
const nameOf=k=>SHORT[k]||(SL.sports[k]&&(SL.sports[k].tab||SL.sports[k].name))||k;

/* ---------- 1. barra in basso ---------- */
N.bar=()=>{const b=SL.settings.bar;return Array.isArray(b)?b.filter(s=>SP.indexOf(s)>=0).slice(0,MAX):DEF.slice();};
N.setBar=L=>{SL.settings.bar=L.slice(0,MAX);SL.saveSettings();N.bnav(true);};
const btn=k=>{const m=SL.sports[k];return'<button type="button" class="sp-'+k+'" data-s="'+k+'" style="--tabc:'+m.color+'" aria-pressed="false" aria-label="'+h(m.name)+'">'+SL.ico(k)+'<span class="bl">'+h(nameOf(k))+'</span><span class="ln"></span></button>';};
N.bnav=function(force){const bn=$("bnav");if(!bn)return;const bar=N.bar(),key=bar.join(",");
  if(force||bn.dataset.k!==key||!bn.children.length){bn.dataset.k=key;
    bn.style.setProperty("--n",bar.length+2);
    bn.innerHTML=["home"].concat(bar).map(btn).join("")+'<button type="button" class="bmore" data-s="altro" aria-haspopup="dialog" aria-pressed="false"><span class="bmi">'+SL.ico("more")+'</span><span class="bl">Altro</span><span class="ln"></span></button>';}
  if(!bn._wired){bn._wired=1;bn.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.s==="altro"){N.openMore();return;}SL.goSport(b.dataset.s);});}
  const cur=SL.state.sport||"home",inBar=cur==="home"||bar.indexOf(cur)>=0;
  bn.querySelectorAll("button[data-s]").forEach(b=>{if(b.dataset.s==="altro")return;const on=b.dataset.s===cur;b.setAttribute("aria-pressed",String(on));if(on)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  /* sport che non è nella barra: «Altro» prende il suo nome e la sua icona, così si vede dove sei */
  const mo=bn.querySelector(".bmore"),hid=!inBar&&SL.sports[cur]&&SP.indexOf(cur)>=0;
  mo.setAttribute("aria-pressed",String(!inBar));if(!inBar)mo.setAttribute("aria-current","page");else mo.removeAttribute("aria-current");
  mo.style.setProperty("--tabc",hid?SL.sports[cur].color:"var(--text)");
  mo.querySelector(".bmi").innerHTML=SL.ico(hid?cur:"more");mo.querySelector(".bl").textContent=hid?nameOf(cur):"Altro";
  mo.setAttribute("aria-label",hid?nameOf(cur):"Altro");
  N.moreCount();};
/* sugli sport fuori dalla barra il numero delle dirette finisce su «Altro» */
N.moreCount=function(){const bn=$("bnav"),mo=bn&&bn.querySelector(".bmore .ln");if(!mo)return;const bar=N.bar();
  const n=SP.filter(s=>bar.indexOf(s)<0).reduce((a,s)=>a+(+SL.liveCount[s]||0),0);mo.textContent=n?String(n):"";
  const b=mo.parentNode,base=(b.getAttribute("aria-label")||"Altro").split(",")[0];b.setAttribute("aria-label",base+(n?", "+n+" in diretta negli altri sport":"")+", altri sport e pagine");};
{const orig=SL.setLive;SL.setLive=(s,n)=>{orig(s,n);N.moreCount();if($("dlgMore")&&$("dlgMore").open)drawMore();};}

/* foglio «Altro»: tutti gli sport, le altre pagine e la scelta della barra */
function sheet(){let d=$("dlgMore");if(d)return d;d=document.createElement("dialog");d.id="dlgMore";d.className="sheet";d.setAttribute("aria-labelledby","moH");
  d.innerHTML='<form method="dialog" class="dlg"><div class="sheet-grab" aria-hidden="true"></div><div class="dlgh"><h2 id="moH" class="disp">Tutti gli sport</h2><button class="x" value="close" aria-label="Chiudi">✕</button></div>'+
    '<div class="mo-grid" id="moGrid"></div>'+
    '<h3>Altre pagine</h3><div class="mo-links">'+
      '<button type="button" class="chip" data-p="search">'+SL.ico("search")+'Cerca</button>'+
      '<button type="button" class="chip" data-p="agenda">'+SL.ico("cal")+'La mia settimana</button>'+
      '<button type="button" class="chip" data-p="multi">'+SL.ico("grid")+'Vista 2×2</button>'+
      '<button type="button" class="chip" data-p="fav">'+SL.ico("star")+'Preferiti</button>'+
      '<button type="button" class="chip" data-p="settings">'+SL.ico("gear")+'Impostazioni</button></div>'+
    '<h3>Barra in basso <small id="moN"></small></h3><p class="hint">Scegli fino a '+MAX+' sport da tenere sempre a portata di pollice. Gli altri restano qui, in «Altro».</p>'+
    '<div class="mo-pick" id="moPick" role="group" aria-label="Sport nella barra in basso"></div></form>';
  document.body.appendChild(d);
  /* sul telefono si chiude anche trascinandolo in basso dalla maniglia o dal titolo */
  let y0=null,dy=0;const form=d.firstChild;
  d.addEventListener("touchstart",e=>{if(!e.target.closest(".sheet-grab,.dlgh")||e.target.closest("button"))return;y0=e.touches[0].clientY;dy=0;form.style.transition="none";},{passive:true});
  d.addEventListener("touchmove",e=>{if(y0==null)return;dy=Math.max(0,e.touches[0].clientY-y0);form.style.transform="translateY("+dy+"px)";},{passive:true});
  d.addEventListener("touchend",()=>{if(y0==null)return;y0=null;form.style.transition="";form.style.transform="";if(dy>70)d.close();});
  d.addEventListener("click",e=>{
    const s=e.target.closest("[data-go]");if(s){e.preventDefault();d.close();SL.goSport(s.dataset.go);return;}
    const p=e.target.closest("[data-p]");if(p){e.preventDefault();d.close();const v=p.dataset.p;
      if(v==="search")N.openSearch();else if(v==="fav")SL.openFavs&&SL.openFavs();else if(v==="settings")SL.ui.openSettings();else SL.go({sport:v});return;}
    const t=e.target.closest("[data-pick]");if(t){e.preventDefault();const k=t.dataset.pick,L=N.bar(),i=L.indexOf(k);
      if(i>=0)L.splice(i,1);else{if(L.length>=MAX){SL.toast("Nella barra stanno al massimo "+MAX+" sport: togline uno prima.");return;}L.push(k);L.sort((a,b)=>SP.indexOf(a)-SP.indexOf(b));}
      N.setBar(L);drawMore();return;}
    if(e.target===d)d.close(); /* tocco fuori dal foglio */
  });
  return d;}
function drawMore(){const bar=N.bar(),cur=SL.state.sport;
  $("moGrid").innerHTML=SP.map(k=>{const m=SL.sports[k],n=+SL.liveCount[k]||0;return'<button type="button" class="mo-sp sp-'+k+'" data-go="'+k+'" style="--tc:'+m.color+'"'+(k===cur?' aria-current="page"':"")+'>'+SL.ico(k)+'<b>'+h(m.name)+'</b>'+(n?'<span class="mo-live"><i class="dot"></i>'+n+' LIVE</span>':'<span class="mo-live off">'+(bar.indexOf(k)>=0?"nella barra":"")+'</span>')+'</button>';}).join("");
  $("moPick").innerHTML=SP.map(k=>'<button type="button" class="chip mo-pk" data-pick="'+k+'" aria-pressed="'+(bar.indexOf(k)>=0)+'" style="--tc:'+SL.sports[k].color+'">'+SL.ico(k)+h(nameOf(k))+'</button>').join("");
  $("moN").textContent="("+bar.length+" di "+MAX+")";}
N.openMore=function(){const d=sheet();drawMore();if(!d.open)d.showModal();};

/* ---------- 2. ricerca ---------- */
/* competizioni: stessi nomi delle schede degli sport, con il percorso della pagina */
function comps(){const C=[],add=(s,n,go,alt)=>C.push({type:"comp",s,n,go:Object.assign({sport:s},go),alt:alt||""});
  (SL.cfg.soccer||[]).forEach(c=>add("calcio",c.n,{c:c.k},c.s+(c.k==="ita"?" italia azzurri":"")));
  (SL.cfg.soccerLS||[]).forEach(c=>add("calcio",c.n,{c:c.k}));
  add("basket","NBA",{c:""});add("basket","EuroLega",{c:"el"},"euroleague");add("basket","EuroCup",{c:"ec"},"eurocoppa");
  (SL.cfg.basketLS||[]).forEach(c=>add("basket",c.k==="naz"?"Nazionale di basket":c.n+" (basket)",{c:c.k},c.k==="lba"?"lba lega basket":c.k==="naz"?"italia italbasket":""));
  add("tennis","ATP · uomini",{tour:""},"atp tennis");add("tennis","WTA · donne",{tour:"wta"},"wta tennis");
  add("tennis","Coppa Davis",{tour:"davis"},"davis cup");add("tennis","Billie Jean King Cup",{tour:"bjk"},"bjk fed cup coppa davis femminile");add("tennis","Laver Cup",{tour:"laver"},"laver");
  add("tennis","Challenger · ITF",{tour:"chal"},"challenger itf");
  (SL.cfg.rugby||[]).forEach(c=>add("rugby",c.n,{c:c.k},"rugby"));add("rugby","Italia (rugby)",{c:"ita"},"azzurri");
  add("golf","PGA Tour",{c:""},"golf");add("golf","DP World Tour",{c:"eur"},"european tour golf");add("golf","LPGA",{c:"lpga"},"golf donne");
  add("moto","Formula 1",{s:""},"f1 formula uno gran premio");add("moto","MotoGP",{s:"gp"},"moto gp motomondiale");add("moto","WorldSBK · Superbike",{s:"sbk"},"sbk superbike");add("moto","IndyCar",{s:"indy"},"indy");
  ((SL.sports.hockey&&SL.sports.hockey.comps)||[]).forEach(c=>add("hockey",c.n,{c:c.k==="nhl"?"":c.k},"hockey"));
  return C;}
const PAGES=[{type:"page",n:"La mia settimana",alt:"agenda calendario settimana",ic:"cal",go:{sport:"agenda"}},{type:"page",n:"Vista 2×2",alt:"multi quattro partite insieme",ic:"grid",go:{sport:"multi"}},
  {type:"page",n:"Preferiti",alt:"stelle segui",ic:"star",act:"fav"},{type:"page",n:"Impostazioni",alt:"settings opzioni proxy estensione tema",ic:"signal",act:"settings"},
  {type:"page",n:"Live ora",alt:"home adesso in diretta",ic:"home",go:{sport:"home"}}];

/* persone e squadre: quelle in campo da ieri a dopodomani + l'elenco completo (squadre dei campionati, NBA, NHL, EuroLega, primi 200 del tennis, piloti F1) */
let IDX=null,idxAsk=false;
function people(){const out=[],seen=new Set(),push=p=>{const id=p.k;if(seen.has(id))return;seen.add(id);out.push(p);};
  const items=SL.favAll?SL.favAll():[];items.forEach(it=>(SL.favPeople?SL.favPeople(it):[]).forEach(p=>push(Object.assign({type:"who"},p))));
  (IDX||[]).forEach(p=>push(Object.assign({type:"who"},p)));
  return out;}
function events(){const items=SL.favAll?SL.favAll():[],seen=new Set();return items.filter(it=>{if(seen.has(it.id))return false;seen.add(it.id);return true;});}
const evTitle=it=>{const L=it.lines||[];if(L.length>=2&&L.every(l=>l.pos==null))return L.slice(0,2).map(l=>String(l.n||"").replace(/^\(\d+\)\s*/,"")).join(" – ");
  const c=String(it.comp||"").split(" · ");return c.length>1?c.slice(-2).join(" · "):(it.comp||"");};

/* punteggio: nome uguale, poi inizio del nome, poi inizio di una parola, poi dentro il nome. Tutte le parole cercate devono comparire */
function score(text,q,toks){const n=SL.norm(text);if(!n)return-1;if(n===q)return 0;
  if(!toks.every(t=>n.indexOf(t)>=0))return-1;if(n.startsWith(q))return 1;if((" "+n).indexOf(" "+toks[0])>=0)return 2;return 3;}
function find(qRaw){const q=SL.norm(qRaw).replace(/\s+/g," "),toks=q.split(" ").filter(Boolean);if(!q)return null;
  const rank=(L,txt)=>L.map(x=>{const a=score(txt(x),q,toks),b=x.alt?score(x.alt,q,toks):-1,s=a<0?(b<0?-1:b+1):a;return{x,s};}).filter(r=>r.s>=0)
    .sort((a,b)=>a.s-b.s||(+SL.fav.has(b.x.k||"")-+SL.fav.has(a.x.k||""))||(+!!b.x.ita-+!!a.x.ita)||String(a.x.n).localeCompare(String(b.x.n))).map(r=>r.x);
  return{who:rank(people(),p=>p.n).slice(0,24),comp:rank(comps(),c=>c.n).slice(0,10),ev:rank(events(),evTitle).sort((a,b)=>(b.live-a.live)||(a.done-b.done)||(new Date(a.date)-new Date(b.date))).slice(0,8),
    page:rank(PAGES.concat(SP.map(s=>({type:"page",n:SL.sports[s].name,alt:SPN[s],ic:s,go:{sport:s}}))),p=>p.n).slice(0,4)};}

const COL=k=>(SL.sports[k]&&SL.sports[k].color)||"#888";
function rowWho(p){const fav=SL.fav.has(p.k)||SL.fav.hasName(p.s,p.n);
  return'<div class="sr-row sp-'+h(p.s)+'" style="--tc:'+COL(p.s)+'"><button type="button" class="sr-main" data-team="'+h(p.k)+'" data-n="'+h(p.n)+'">'+
    (p.img?'<img src="'+h(p.img)+'" alt="" loading="lazy">':'<span class="sr-ic">'+SL.ico(p.s)+'</span>')+'<span class="sr-tx"><b>'+h(p.n)+(p.ita?" "+SL.ico("ita"):"")+'</b><small>'+h(SPN[p.s]||"")+' · apri la scheda</small></span></button>'+
    '<button type="button" class="star sr-star" data-fav="'+h(p.k)+'" data-fn="'+h(p.n)+'" data-fs="'+h(p.s)+'" aria-pressed="'+fav+'" aria-label="Preferito: '+h(p.n)+'" title="Preferito">★</button></div>';}
function rowGo(x,sub,ic){return'<div class="sr-row" style="--tc:'+COL(x.s||(x.go&&x.go.sport))+'"><button type="button" class="sr-main" '+(x.act?'data-act="'+x.act+'"':'data-go="'+h(JSON.stringify(x.go))+'"')+'><span class="sr-ic">'+SL.ico(ic)+'</span><span class="sr-tx"><b>'+h(x.n)+'</b><small>'+h(sub)+'</small></span></button></div>';}
function rowEv(it){const L=it.lines||[],sc=L.length>=2&&L.every(l=>l.pos==null)&&it.state!=="pre"&&L[0].v!==""&&L[0].v!=null?" · "+L[0].v+"–"+L[1].v:"";
  return'<div class="sr-row'+(it.live?" live":"")+'" style="--tc:'+COL(it.sport)+'"><button type="button" class="sr-main" data-go="'+h(JSON.stringify(it.go||{sport:it.sport}))+'"><span class="sr-ic">'+SL.ico(it.sport)+'</span><span class="sr-tx"><b>'+h(evTitle(it))+'</b><small>'+
    (it.live?'<em class="sr-lv"><i class="dot"></i>LIVE</em> ':"")+h((it.live?"":it.done?"Finita":SL.when(it.date))+sc+" · "+(it.comp||SPN[it.sport]||""))+'</small></span></button></div>';}

const recent=()=>SL.store.get("srRecent",[]);
function remember(q){q=String(q||"").trim();if(q.length<2)return;const L=recent().filter(x=>SL.norm(x)!==SL.norm(q));L.unshift(q);SL.store.set("srRecent",L.slice(0,6));}
function drawSearch(){const qv=$("srQ").value,box=$("srRes"),R=find(qv);
  if(!R){const F=SL.fav.list.slice(0,12),RC=recent();
    box.innerHTML='<p class="hint">Scrivi il nome di una squadra, di un tennista, di un pilota o di una competizione. '+(matchMedia("(hover:hover)").matches?'Premi <kbd>/</kbd> da qualsiasi pagina per tornare qui.':"")+'</p>'+
      (RC.length?'<h3>Cercati di recente</h3><div class="sr-recent">'+RC.map(q=>'<button type="button" class="chip" data-q="'+h(q)+'">'+SL.ico("search")+h(q)+'</button>').join("")+'</div>':"")+
      (F.length?'<h3>I tuoi preferiti</h3>'+F.map(f=>rowWho({k:f.k,n:f.n,s:f.s})).join(""):"")+
      '<h3>Competizioni</h3><div class="sr-chips">'+["Serie A","Champions League","NBA","ATP · uomini","Formula 1","MotoGP","Sei Nazioni","Coppa Davis"].map(n=>{const c=comps().find(x=>x.n===n);return c?'<button type="button" class="chip" data-go="'+h(JSON.stringify(c.go))+'">'+SL.ico(c.s)+h(n)+'</button>':"";}).join("")+'</div>';
    return;}
  if(!IDX&&!idxAsk&&SL.extra&&SL.extra.favIndex){idxAsk=true;SL.extra.favIndex().then(L=>{IDX=L;if($("dlgSearch").open)drawSearch();}).catch(()=>{idxAsk=false;});}
  const parts=[];
  if(R.ev.length)parts.push('<h3>Eventi da ieri a dopodomani</h3>'+R.ev.map(rowEv).join(""));
  if(R.who.length)parts.push('<h3>Squadre e atleti</h3>'+R.who.map(rowWho).join(""));
  if(R.comp.length)parts.push('<h3>Competizioni</h3>'+R.comp.map(c=>rowGo(c,SPN[c.s]||"",c.s)).join(""));
  if(R.page.length)parts.push('<h3>Pagine</h3>'+R.page.map(p=>rowGo(p,"pagina",p.ic)).join(""));
  box.innerHTML=parts.length?parts.join("")+(!IDX?'<p class="hint">Cerco anche tra tutte le squadre e gli atleti…</p>':""):
    '<div class="favempty">Nessun risultato per «'+h(qv)+'»'+(IDX?".":"; sto ancora caricando l\'elenco completo…")+' Prova con meno lettere o con il nome in inglese (per esempio «Inter» al posto di «Internazionale»).</div>';}
function searchDlg(){let d=$("dlgSearch");if(d)return d;d=document.createElement("dialog");d.id="dlgSearch";d.className="srchdlg";d.setAttribute("aria-labelledby","srH");
  d.innerHTML='<form method="dialog" class="dlg"><div class="dlgh"><h2 id="srH" class="disp">'+SL.ico("search")+' Cerca</h2><button class="x" value="close" aria-label="Chiudi">✕</button></div>'+
    '<input type="search" class="favq" id="srQ" placeholder="Squadra, tennista, pilota, competizione…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Cerca in tutti gli sport" aria-controls="srRes">'+
    '<div class="srres" id="srRes" aria-live="polite"></div></form>';
  document.body.appendChild(d);
  let t=0;$("srQ").addEventListener("input",()=>{clearTimeout(t);t=setTimeout(drawSearch,90);});
  $("srQ").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();const b=$("srRes").querySelector(".sr-main,[data-go]");if(b)b.click();}
    if(e.key==="ArrowDown"){const b=$("srRes").querySelector("button");if(b){e.preventDefault();b.focus();}}});
  d.addEventListener("click",e=>{
    if(e.target.closest("[data-fav]")){setTimeout(drawSearch,0);return;} /* la ★ la gestisce core.js */
    const rq=e.target.closest("[data-q]");if(rq){e.preventDefault();$("srQ").value=rq.dataset.q;drawSearch();$("srQ").focus();return;}
    if(e.target.closest(".sr-main,[data-go]"))remember($("srQ").value);
    const tm=e.target.closest("[data-team]");if(tm){e.preventDefault();d.close();SL.openTeam(tm.dataset.team,tm.dataset.n);return;}
    const a=e.target.closest("[data-act]");if(a){e.preventDefault();d.close();if(a.dataset.act==="fav")SL.openFavs&&SL.openFavs();else SL.ui.openSettings();return;}
    const g=e.target.closest("[data-go]");if(g){e.preventDefault();d.close();try{SL.go(JSON.parse(g.dataset.go));}catch(x){}return;}
    if(e.target===d)d.close();});
  SL.on("fav",()=>{if(d.open)drawSearch();});
  return d;}
N.openSearch=function(q){const d=searchDlg();$("srQ").value=q||"";drawSearch();if(!d.open)d.showModal();$("srQ").focus();
  if(SL.extra&&SL.extra.favIndex&&!IDX&&!idxAsk){idxAsk=true;SL.extra.favIndex().then(L=>{IDX=L;if(d.open&&$("srQ").value)drawSearch();}).catch(()=>{idxAsk=false;});}};
/* pagina della squadra o dell'atleta */
SL.openTeam=(k,n)=>SL.go({sport:"squadra",k,n});

/* tasto / (o Ctrl+K) da qualsiasi pagina */
document.addEventListener("keydown",e=>{const t=e.target,tag=(t&&t.tagName)||"";if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(t&&t.isContentEditable))return;
  if(document.querySelector("dialog[open]"))return;
  if((e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey)||((e.ctrlKey||e.metaKey)&&(e.key==="k"||e.key==="K"))){e.preventDefault();N.openSearch();}});

/* ---------- 3. installa l'app (manifest.webmanifest + sw.js) ---------- */
let instEv=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();instEv=e;drawInstall();});
addEventListener("appinstalled",()=>{instEv=null;drawInstall();SL.toast("Sport LIVE è installata: la trovi tra le tue app.");});
const standalone=()=>{try{return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;}catch(e){return false;}};
const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
function drawInstall(){const t=$("instTxt"),b=$("setInstall");if(!t||!b)return;b.hidden=!instEv;
  t.textContent=standalone()?"L'app è installata: la apri dalla sua icona.":instEv?"Aggiungi Sport LIVE alla schermata Home o al computer.":
    ios()?"Su iPhone e iPad: tocca Condividi (il quadrato con la freccia) e poi «Aggiungi alla schermata Home».":
    "Dal menu del browser scegli «Installa app» o «Aggiungi alla schermata Home» (Chrome, Edge, Safari).";}
N.install=async function(){if(!instEv)return;instEv.prompt();try{await instEv.userChoice;}catch(e){}instEv=null;drawInstall();};
SL.on("settings",drawInstall);

function init(){const b=$("btnSearch");if(b)b.addEventListener("click",()=>N.openSearch());
  const s=$("setBar");if(s)s.addEventListener("click",()=>{$("dlgSettings").close();N.openMore();});
  const i=$("setInstall");if(i)i.addEventListener("click",N.install);drawInstall();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
