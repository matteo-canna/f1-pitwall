/* Sport LIVE APP — interfaccia comune: schede S/M/L, schermo intero, impostazioni, multi-schermo, Diretta TV */
(function(){
"use strict";
const $=SL.$,h=SL.h;
const SZN={1:"S",2:"M",3:"L"};
const UI=SL.ui={sport:null,defs:[],cards:{}};

UI.reset=function(sport){if(UI.menuClose)UI.menuClose();UI.sport=sport;UI.defs=[];UI.cards={};UI.scrAlt=null;document.body.classList.remove("has-full");if(UI._ro){UI._ro.disconnect();UI._ro=null;}if(UI.tvState)UI.tvState();};
UI.sizes=()=>{const q=SL.qs.get("sz");if(q&&window.isFollower()){const o={};q.split(",").forEach(p=>{const [k,v]=p.split(":");o[k]=+v;});return o;}return SL.store.get("sz2."+UI.sport,{});};
UI.setSize=(k,v)=>{const s=SL.store.get("sz2."+UI.sport,{});s[k]=v;SL.store.set("sz2."+UI.sport,s);};
UI.hidden=()=>SL.store.get("hid."+UI.sport,[]);
UI.localSolo=()=>SL.store.sget("msolo."+UI.sport,null);

/* crea le schede di una pagina. defs: [{k,n,sz,couch,flush}] — ritorna {k:{el,body,sub(),tools}} */
UI.mount=function(main,defs){
  UI.defs=defs;const sz=UI.sizes(),hid=UI.hidden(),couch=SL.couch(),all=SL.store.get("couchAll",false);
  /* finestra secondaria, finestra principale con più schermi, schermo singolo: mostro solo le sezioni scelte (screens.js) */
  const solo=UI.soloList?UI.soloList():(SL.solo||UI.localSolo());
  const out={};let hiddenCouch=0;const hiddenUser=[];
  defs.forEach(d=>{
    let show=true;
    if(solo)show=solo.indexOf(d.k)>=0;
    else if(d.fixed)show=true; /* la Diretta TV si vede sempre */
    else if(hid.indexOf(d.k)>=0){show=false;hiddenUser.push(d);}
    else if(couch&&d.couch===false&&!all){show=false;hiddenCouch++;}
    const el=document.createElement("article");el.className="card";el.dataset.k=d.k;el.dataset.sz=String(d.fixed?d.sz:(sz[d.k]||d.sz||2));if(d.fixed)el.classList.add("fixed");if(d.hero)el.classList.add("hero");
    el.innerHTML='<header><h2>'+h(d.n)+'</h2><span class="dtags"></span><span class="sub"></span><div class="tools"></div><button type="button" class="mbtn" aria-label="Opzioni sezione '+h(d.n)+'" title="Misura e schermo intero">⋯</button></header><div class="body'+(d.flush?" flush":"")+'">'+UI.skelFor(d.k)+'</div>';
    if(!show)el.hidden=true;
    main.appendChild(el);
    const c={el,def:d,body:el.querySelector(".body"),tools:el.querySelector(".tools"),shown:show,
      sub(t){el.querySelector(".sub").textContent=t||"";},
      title(t){el.querySelector("h2").textContent=t;},
      tag(slot,v){UI.tagSet(this,slot,v);}};
    if(d.est)c.tag("est",d.est);
    el.querySelector(".mbtn").addEventListener("click",ev=>{ev.stopPropagation();UI.menu(c);});
    out[d.k]=c;UI.cards[d.k]=c;
  });
  /* telefono: prima la partita e i dati, la Diretta TV subito dopo le prime due sezioni */
  if(!solo&&out.tv&&window.matchMedia&&matchMedia("(max-width:760px)").matches){
    const vis=[...main.children].filter(e=>e.classList.contains("card")&&!e.hidden&&e.dataset.k!=="tv");const ref=vis[1]||vis[0];if(ref)ref.after(out.tv.el);}
  /* in fondo: sezioni nascoste */
  const extra=document.createElement("div");extra.style.gridColumn="1/-1";extra.className="row";
  if(!solo){
    let s="";
    if(hiddenCouch)s+='<button type="button" class="btn" id="couchAll">＋ Altre sezioni ('+hiddenCouch+')</button>';
    else if(couch&&all)s+='<button type="button" class="btn" id="couchLess">－ Solo le principali</button>';
    extra.innerHTML=s;}
  if(extra.innerHTML)main.appendChild(extra);
  extra.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    if(b.id==="couchAll"){SL.store.set("couchAll",true);SL.route();}
    if(b.id==="couchLess"){SL.store.set("couchAll",false);SL.route();}
    if(b.id==="unsolo"){SL.store.sset("msolo."+UI.sport,null);SL.route();}
    if(b.dataset.unhide){SL.store.set("hid."+UI.sport,UI.hidden().filter(k=>k!==b.dataset.unhide));SL.route();}});
  /* sezioni senza dati: il loro riquadro sta in fondo alla pagina, non dentro i filtri */
  const old=document.getElementById("etray");if(old)old.remove();
  const tray=document.createElement("div");tray.className="etray";tray.id="etray";tray.hidden=true;main.appendChild(tray);
  tray.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
    if(b.dataset.show){const f=UI.forced();if(f.indexOf(b.dataset.show)<0)f.push(b.dataset.show);UI.setForced(f);const c=UI.cards[b.dataset.show];
      if(c){c.autoHidden=false;c.el.hidden=false;UI.drawTray();SL.emit("resize");setTimeout(()=>{c.el.scrollIntoView({block:"nearest",behavior:"smooth"});c.el.classList.add("flash");setTimeout(()=>c.el.classList.remove("flash"),2400);},60);}}
    if(b.dataset.unhide){SL.store.set("hid."+UI.sport,UI.hidden().filter(k=>k!==b.dataset.unhide));SL.route();}});
  UI.fitHeads(Object.values(out).map(c=>c.el));
  UI.pack(main);
  UI.watchEmpty(out,!!solo);
  /* etichette NON AGGIORNATO e IN RITARDO: si ricontrollano da sole */
  UI.pageSrc=ESPNH;SL.every(UI.tagsTick,5000,{delay:400});
  /* pagine che montano le sezioni dopo (Live ora): applico di nuovo la disposizione degli schermi */
  if(SL.screens)SL.screens.refreshSoon();
  return out;
};

/* ---------- etichette sui dati, accanto al titolo della sezione (come SIMULATO nell'app F1) ----------
   STIMATO (giallo): numeri calcolati dall'app o da un modello, non dati ufficiali
   NON AGGIORNATO (rosso): la fonte non risponde e la sezione mostra gli ultimi dati ricevuti
   IN RITARDO (azzurro): TV SYNC acceso, i dati arrivano N secondi dopo per allinearli alla diretta
   Passando sopra col mouse (o toccandola) l'etichetta spiega cosa vuol dire. */
const ESPNH=["site.api.espn.com","sports.core.api.espn.com"];
UI.ESPN_HOSTS=ESPNH;UI.pageSrc=ESPNH;
const SRCN={"site.api.espn.com":"ESPN","sports.core.api.espn.com":"ESPN","feeds.incrowdsports.com":"EuroLega","live.euroleague.net":"EuroLega",
  "api.motogp.pulselive.com":"MotoGP","api.pulselive.worldsbk.com":"Superbike","api.openf1.org":"OpenF1","api.jolpi.ca":"Jolpica"};
const TAGO=["est","stale","sync"];
const agoT=t=>{const s=Math.max(1,Math.round((Date.now()-t)/1000));return s<60?s+" s":s<3600?Math.round(s/60)+" min":Math.round(s/3600)+" h";};
UI.tagSet=function(c,slot,v){
  const box=c.el.querySelector(":scope>header>.dtags");if(!box)return;
  let t=box.querySelector('[data-slot="'+slot+'"]');
  if(!v){if(t)t.remove();return;}
  if(!t){t=document.createElement("span");t.className="dtag t-"+slot;t.dataset.slot=slot;t.setAttribute("role","note");t.tabIndex=0;
    const after=TAGO.indexOf(slot),nx=[...box.children].find(x=>TAGO.indexOf(x.dataset.slot)>after);box.insertBefore(t,nx||null);}
  if(t.textContent!==v[0])t.textContent=v[0];if(t.title!==v[1]){t.title=v[1];t.setAttribute("aria-label",v[0]+": "+v[1]);}
};
/* tocco o Invio sull'etichetta: la spiegazione in un avviso (sul telefono il title non si vede) */
document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest(".dtag");if(!t)return;e.stopPropagation();SL.toast(t.textContent+" · "+t.title);},true);
document.addEventListener("keydown",e=>{if(e.key!=="Enter")return;const t=e.target.closest&&e.target.closest(".dtag");if(t){e.preventDefault();SL.toast(t.textContent+" · "+t.title);}});
UI.tagsTick=function(){
  const now=Date.now(),sync=Math.round(SL.syncMs()/1000);
  Object.values(UI.cards).forEach(c=>{if(c.def.fixed||c.def.nodata||KEEP.indexOf(c.def.k)>=0)return;
    /* fonte ferma: c'era una risposta buona, l'ultima richiesta è fallita e sono passati più di 45 s */
    const hosts=c.def.src||UI.pageSrc||[];let worst=null;
    hosts.forEach(hs=>{const S=SL.src&&SL.src[hs];if(S&&S.ok===false&&S.okT&&now-S.okT>45000&&(!worst||S.okT<worst.S.okT))worst={hs,S};});
    c.tag("stale",worst?["Non aggiornato · "+agoT(worst.S.okT),(SRCN[worst.hs]||worst.hs)+" non risponde ("+(worst.S.msg||"errore")+"): qui vedi gli ultimi dati ricevuti alle "+SL.fmtTime(new Date(worst.S.okT).toISOString())+". Riprovo da solo; lo stato delle fonti è in ⚙ Impostazioni."]:null);
    c.tag("sync",sync?["In ritardo "+sync+" s","TV SYNC acceso: i dati arrivano "+sync+" secondi dopo, per non anticiparti quello che vedi in TV. Si cambia dal pulsante TV SYNC."]:null);});
};

/* ---------- sezioni senza dati: si nascondono da sole e finiscono, raggruppate, in una fila di pulsanti
   nella barra dei filtri. Ogni pulsante riaccende la sua sezione (scelta ricordata su questo dispositivo).
   Appena una sezione nascosta riceve dati, ricompare da sola. ---------- */
const KEEP=["need","nolive"]; /* messaggi che spiegano cosa fare: restano sempre */
UI.forced=()=>SL.store.get("showEmpty."+UI.sport,[]);
UI.setForced=l=>SL.store.set("showEmpty."+UI.sport,l);
const bodyEmpty=b=>{if(b.querySelector(".loading"))return false;const k=[...b.children];if(!k.length)return!b.textContent.trim();return k.every(x=>x.classList.contains("empty"));};
UI.watchEmpty=function(cards,solo){
  const sport=UI.sport,mid=UI.mountId=(UI.mountId||0)+1,list=Object.values(cards).filter(c=>c.shown&&!c.def.fixed&&KEEP.indexOf(c.def.k)<0);
  let t=0;const sched=()=>{clearTimeout(t);t=setTimeout(apply,150);};
  function apply(){if(UI.sport!==sport||UI.mountId!==mid)return;const forced=UI.forced();let changed=false;
    list.forEach(c=>{const empty=bodyEmpty(c.body),on=forced.indexOf(c.def.k)>=0;c.isEmpty=empty;
      const hide=!solo&&empty&&!on&&!c.el.classList.contains("full");
      if(hide!==!!c.autoHidden){c.autoHidden=hide;c.el.hidden=hide;changed=true;}
      /* sezione riaccesa ma ancora vuota: pulsante per rimetterla nella fila */
      let x=c.tools.querySelector(".unforce");
      if(!solo&&empty&&on){if(!x){x=document.createElement("button");x.type="button";x.className="unforce";x.title="Nascondi finché non ci sono dati";x.textContent="Nascondi se vuota";
        x.addEventListener("click",e=>{e.stopPropagation();UI.setForced(UI.forced().filter(k=>k!==c.def.k));apply();});c.tools.appendChild(x);}}
      else if(x)x.remove();
      c.el.classList.toggle("is-empty",empty);});
    if(!solo)UI.drawTray();
    if(changed)SL.emit("resize");}
  list.forEach(c=>{const mo=new MutationObserver(sched);mo.observe(c.body,{childList:true,subtree:true,characterData:true});SL.onCleanup(()=>mo.disconnect());});
  SL.onCleanup(()=>clearTimeout(t));
  sched();
};
/* intestazioni delle sezioni: titolo sempre intero. Se titolo, sottotitolo e comandi (Singolare/Doppio, Tutto/Azioni…)
   non stanno su una riga, i comandi vanno sotto, a sinistra, e ⋯ resta accanto al titolo */
UI.fitHeads=function(cards){
  const fit=hd=>{const t=hd.querySelector(":scope>.tools");if(!t)return;const dg=hd.querySelector(":scope>.dtags");
    if(!t.children.length&&!(dg&&dg.children.length)){hd.classList.remove("hwrap");return;}
    const h2=hd.querySelector(":scope>h2"),mb=hd.querySelector(":scope>.mbtn"),dt=hd.querySelector(":scope>.dtags");let tw=dt&&dt.children.length?dt.offsetWidth+8:0;
    [...t.children].forEach(x=>{if(x.getClientRects().length)tw+=x.getBoundingClientRect().width+4;});
    const cs=getComputedStyle(hd),pad=parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight),gap=(parseFloat(cs.columnGap)||8)*3;
    const need=(h2?h2.scrollWidth:0)+110+tw+(mb?mb.offsetWidth:0)+pad+gap;
    hd.classList.toggle("hwrap",need>hd.clientWidth);};
  const heads=cards.map(el=>el.querySelector(":scope>header")).filter(Boolean);
  if(window.ResizeObserver){const ro=new ResizeObserver(es=>es.forEach(e=>fit(e.target)));heads.forEach(hd=>ro.observe(hd));SL.onCleanup(()=>ro.disconnect());}
  heads.forEach(hd=>{const t=hd.querySelector(":scope>.tools");if(!t)return;const mo=new MutationObserver(()=>requestAnimationFrame(()=>fit(hd)));mo.observe(t,{childList:true,subtree:true,characterData:true});
    const dt=hd.querySelector(":scope>.dtags");if(dt)mo.observe(dt,{childList:true,subtree:true,characterData:true});SL.onCleanup(()=>mo.disconnect());fit(hd);});
};
UI.drawTray=function(){
  const tr=document.getElementById("etray");if(!tr)return;
  const all=Object.values(UI.cards),empty=all.filter(c=>c.autoHidden),hid=UI.defs.filter(d=>UI.hidden().indexOf(d.k)>=0);
  if(!empty.length&&!hid.length){tr.hidden=true;tr.innerHTML="";return;}
  tr.hidden=false;
  const order=k=>UI.defs.findIndex(d=>d.k===k);
  tr.innerHTML=(empty.length?'<span class="et-l" title="Sezioni nascoste perché adesso non hanno dati: tornano da sole quando arrivano">Senza dati ora <b>'+empty.length+'</b></span>'+
      empty.sort((a,b)=>order(a.def.k)-order(b.def.k)).map(c=>'<button type="button" class="chip et-c" data-show="'+h(c.def.k)+'" title="Mostra comunque questa sezione">＋ '+h(c.def.n)+'</button>').join(""):"")+
    (hid.length?'<span class="et-l">Nascoste da te</span>'+hid.map(d=>'<button type="button" class="chip et-c" data-unhide="'+h(d.k)+'" title="Rimetti questa sezione">＋ '+h(d.n)+'</button>').join(""):"");
};
/* disposizione "a muro": la griglia ha righe da 4px e ogni riquadro ne occupa quante ne servono alla sua altezza.
   Così ogni sezione si appoggia subito sotto quella di sopra, senza i buchi delle righe rigide. Si ricalcola da solo quando un riquadro cambia altezza. */
UI.pack=function(main){
  if(UI._ro)UI._ro.disconnect();
  if(!window.ResizeObserver)return;
  main.classList.add("masonry");
  const ROW=4,gy=()=>parseFloat(getComputedStyle(main).getPropertyValue("--gapy"))||12;
  const fit=el=>{if(el.hidden||el.classList.contains("full"))return;const h=el.offsetHeight;if(!h)return;const n=Math.max(1,Math.ceil((h+gy())/ROW));
    const one=getComputedStyle(main).gridTemplateColumns.split(" ").length<2;
    /* Diretta TV e barra dei filtri stanno sempre in cima (riga 1), una accanto all'altra */
    /* pagina partita (UI.matchLayout): la barra va in cima a tutta larghezza, la Diretta TV subito sotto */
    const ml=!one&&UI.mlayOn(main);
    if(!one&&(ml?el.classList.contains("ingrid"):((el.dataset.k==="tv"&&el.classList.contains("fixed"))||el.classList.contains("ingrid"))))el.style.gridRow="1 / span "+n;
    else{el.style.gridRow="";el.style.gridRowEnd="span "+n;}};
  const ro=new ResizeObserver(es=>es.forEach(e=>fit(e.target)));
  [...main.children].forEach(el=>{ro.observe(el);fit(el);});
  UI._ro=ro;
};
/* ---------- disposizione iniziale della pagina partita (schermi larghi) ----------
   In cima la barra con competizioni, giorno e partite; sotto la Diretta TV grande a sinistra e, accanto, una colonna con
   i dati della partita scelta (risultato, eventi). Le altre sezioni seguono a misure pensate per i loro dati.
   plan: {chiave sezione: "main" (colonna larga) | "rail" (colonna stretta) | "w4" | "w6" | "w12"}. Vale solo per le sezioni a cui non hai dato tu una misura
   (⋯ → S/M/L): quella scelta vince sempre. Disposizione libera, schermi e telefono restano come sono. */
UI.mlayOn=main=>main.classList.contains("mlay")&&getComputedStyle(main).getPropertyValue("--mlay").trim()==="1";
UI.matchLayout=function(main,plan){
  const sz=UI.sizes();main.classList.add("mlay");
  Object.keys(plan).forEach(k=>{const c=UI.cards[k];if(c&&c.el&&sz[k]==null&&!c.def.fixed)c.el.dataset.lay=plan[k];});
  UI.pack(main);};
UI.menuClose=()=>document.querySelectorAll(".menu").forEach(m=>m.remove());
UI.menu=function(c,at){
  /* stesso pulsante premuto di nuovo: chiude */
  const was=document.querySelector(".menu");if(was&&was._c===c){UI.menuClose();return;}
  UI.menuClose();
  /* schermo singolo: S/M/L è lo spazio nella zona (per la TV la sua grandezza); finestre con più schermi: misura nella finestra */
  const SCR=SL.screens,sgl=!!(SCR&&SCR.sglOn()),solo=!!(SCR&&document.body.classList.contains("solo"));
  /* Diretta TV: il menu porta anche servizio e comandi della diretta, e sta sopra al video (fuori dalla sezione) */
  const P=c.menuTop||null,full=c.el.classList.contains("full");
  const cur=sgl?SCR.sglCardCur(c.def.k):solo?SCR.soloCur(c.def.k):+c.el.dataset.sz,m=document.createElement("div");m.className="menu";m.setAttribute("role","menu");m._c=c;
  const fullB=P?(full?'<button type="button" data-a="unfull">✕ Riduci la sezione</button>':'<button type="button" data-a="full" title="La sezione della Diretta TV occupa tutta la finestra">⤢ Sezione a tutta pagina</button>'):'<button type="button" data-a="full">⛶ Schermo intero</button>';
  const std=c.def.fixed&&!sgl&&!solo?fullB:[1,2,3].map(v=>'<button type="button" data-sz="'+v+'" aria-pressed="'+(cur===v)+'">'+SZN[v]+'</button>').join("")+
    (P?fullB:'<button type="button" data-a="full">⛶ Intero</button>')+(SL.solo||sgl||solo||P?"":'<button type="button" data-a="hide">Nascondi</button>');
  let sec=m;
  if(P){m.classList.add("tvmenu");m.setAttribute("aria-label","Diretta TV");m.appendChild(P);
    sec=document.createElement("div");sec.className="tvm-sec";sec.innerHTML='<span class="tvp-h">Sezione</span>'+std;m.appendChild(sec);}
  else m.innerHTML=std;
  if(SL.free)SL.free.menuPrep(c,sec);
  if(P){document.body.appendChild(m);
    /* agganciato al pulsante ⋯ (quello del lettore se la diretta è accesa); si riposiziona scorrendo la pagina */
    const btn=()=>at&&at.isConnected&&at.getClientRects().length?at:c.el.querySelector(".mbtn");
    const place=()=>{if(!m.isConnected){removeEventListener("scroll",place,true);removeEventListener("resize",place);return;}
      const b=btn().getBoundingClientRect(),mw=m.offsetWidth,mh=m.offsetHeight;
      if(b.bottom<0||b.top>innerHeight){UI.menuClose();return;}
      m.style.left=Math.max(8,Math.min(innerWidth-mw-8,b.right-mw))+"px";m.style.top=Math.max(8,Math.min(innerHeight-mh-8,b.bottom+6))+"px";};
    addEventListener("scroll",place,{capture:true,passive:true});addEventListener("resize",place);place();
    (P.querySelector(".go:not([hidden])")||m.querySelector("button")).focus({preventScroll:true});}
  else{c.el.appendChild(m);m.querySelector("button").focus();}
  m.addEventListener("click",e=>{if(P&&e.composedPath().indexOf(P)>=0){e.stopPropagation();return;} /* comandi della diretta: li gestisce il pannello (che può ridisegnarsi) */
    const b=e.target.closest("button");if(!b){if(P)e.stopPropagation();return;}e.stopPropagation();
    if(b.dataset.fr){m.remove();SL.free.act(b.dataset.fr,c);return;}
    if(b.dataset.sz&&sgl){SCR.sglCardSet(c.def.k,+b.dataset.sz);m.remove();return;}
    if(b.dataset.sz&&solo){SCR.soloSet(c.def.k,+b.dataset.sz);m.remove();return;}
    if(b.dataset.sz){c.el.dataset.sz=b.dataset.sz;delete c.el.dataset.lay;if(!SL.solo)UI.setSize(c.def.k,+b.dataset.sz);SL.emit("resize");}
    if(b.dataset.a==="full")UI.enterFull(c);
    if(b.dataset.a==="unfull")UI.exitFull(c.el);
    if(b.dataset.a==="hide"){const hd=UI.hidden();hd.push(c.def.k);SL.store.set("hid."+UI.sport,hd);SL.route();return;}
    m.remove();});
  setTimeout(()=>document.addEventListener("click",function f(){m.remove();document.removeEventListener("click",f);}),0);
};
UI.enterFull=function(c){c.el.classList.add("full");document.body.classList.add("has-full");
  if(c.menuTop){c.el.querySelector(".mbtn").focus();SL.emit("resize");return;} /* Diretta TV: si esce dal ⋯ o con Esc */
  let x=c.el.querySelector(".xfull");if(!x){x=document.createElement("button");x.type="button";x.className="btn xfull";x.textContent="✕ Esci";x.addEventListener("click",()=>UI.exitFull(c.el));c.tools.appendChild(x);}
  x.hidden=false;x.focus();SL.emit("resize");};
UI.exitFull=function(el){el.classList.remove("full");document.body.classList.remove("has-full");const x=el.querySelector(".xfull");if(x)x.hidden=true;SL.emit("resize");el.querySelector(".mbtn").focus({preventScroll:true});};
/* bottoni a segmenti dentro l'intestazione della scheda */
UI.seg=function(c,opts,val,on){const w=document.createElement("div");w.className="seg2";w.setAttribute("role","group");
  w.innerHTML=opts.map(o=>'<button type="button" data-v="'+h(o[0])+'" aria-pressed="'+(o[0]===val)+'">'+h(o[1])+'</button>').join("");
  w.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;w.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));on(b.dataset.v);});
  c.tools.prepend(w);return w;};
UI.empty=(t)=>'<div class="empty">'+t+'</div>';
/* sagoma di caricamento adatta alla sezione: grafico, tabellone della partita, tabella o righe */
UI.skelFor=k=>SL.skel(/^(momentum|wp|shots|pitch|gap)$/.test(k)?"chart":k==="tv"?"tv":/^(match|tie)$/.test(k)?"match":/^(table|standings|rank|board|box|results|timing|cal)$/.test(k)?"table":"rows");

/* ---------- sottobarra: competizioni e giorno ---------- */
/* file che scorrono di lato (filtri e partite): sfumatura e freccia solo dal lato dove c'è altro da vedere,
   rotellina del mouse per scorrere; sul telefono si scorre col dito */
/* opt.noWheel: la rotella verticale non fa scorrere di lato (fasce alte, come gli sport della home: la pagina scorre normalmente) */
const HSQ={m:new Map(),r:0,add(w,el){this.m.set(w,el);if(!this.r)this.r=requestAnimationFrame(()=>this.run());},
  run(){this.r=0;const L=[...this.m];this.m.clear();const v=L.map(([w,el])=>{const max=el.scrollWidth-el.clientWidth;return[w,max>2&&el.scrollLeft>2,max>2&&el.scrollLeft<max-2];});
    v.forEach(([w,l,r])=>{if(w.classList.contains("fl")!==l)w.classList.toggle("fl",l);if(w.classList.contains("fr")!==r)w.classList.toggle("fr",r);});}};
UI.hscroll=function(el,opt){
  if(!el||el._hs||!el.parentNode)return;el._hs=1;opt=opt||{};
  const wrap=document.createElement("div");wrap.className="hscr"+(el.classList.contains("strip")?" hscr-strip":"");el.parentNode.insertBefore(wrap,el);wrap.appendChild(el);
  const arrow=(d,t)=>{const b=document.createElement("button");b.type="button";b.className="hscr-a hscr-"+d;b.tabIndex=-1;b.setAttribute("aria-label",t);b.textContent=d==="l"?"‹":"›";
    b.addEventListener("click",()=>el.scrollBy({left:(d==="l"?-1:1)*Math.max(160,el.clientWidth*.7),behavior:"smooth"}));wrap.appendChild(b);};
  arrow("l","Scorri a sinistra");arrow("r","Scorri a destra");
  /* v1.88: le misure di tutte le righe si leggono insieme in un fotogramma, poi si scrivono le classi (prima ogni riga
     misurava e scriveva a turno, e la successiva doveva reimpaginare tutto: quasi mezzo secondo all'apertura sul telefono) */
  const upd=()=>HSQ.add(wrap,el);
  el.addEventListener("scroll",upd,{passive:true});
  if(!opt.noWheel)el.addEventListener("wheel",e=>{const max=el.scrollWidth-el.clientWidth;if(max<=2||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    const nx=Math.max(0,Math.min(max,el.scrollLeft+e.deltaY));if(nx!==el.scrollLeft){el.scrollLeft=nx;e.preventDefault();}},{passive:false});
  if(window.ResizeObserver){const ro=new ResizeObserver(upd);ro.observe(el);SL.onCleanup(()=>ro.disconnect());}
  const mo=new MutationObserver(()=>requestAnimationFrame(upd));mo.observe(el,{childList:true,subtree:true});SL.onCleanup(()=>mo.disconnect());
  requestAnimationFrame(upd);setTimeout(upd,400);
};
/* nella sezione dei filtri: ogni fila di filtri e la striscia delle partite, anche quelle disegnate dopo */
UI.hscrollIn=function(box){if(!box)return;
  const run=()=>box.querySelectorAll(".chips,.strip").forEach(UI.hscroll);run();
  const mo=new MutationObserver(run);mo.observe(box,{childList:true,subtree:true});SL.onCleanup(()=>mo.disconnect());};
UI.chips=function(items,cur,on,extraCls){const w=document.createElement("div");w.className="chips "+(extraCls||"");
  w.innerHTML=items.map(it=>'<button type="button" class="chip'+(it.hot?" hot"+(it.c?"":" zero"):"")+'"'+(it.hot?' data-sp="'+h(it.hot)+'"':"")+' data-v="'+h(it.k)+'" aria-pressed="'+(it.k===cur)+'">'+(it.live||it.hot?'<i class="lv" title="in diretta"></i>':"")+(it.ic?SL.ico(it.ic):"")+h(it.n)+(it.c!=null?' <span class="n">'+it.c+'</span>':"")+(it.ext?SL.ico("ext","sfx"):"")+'</button>').join("");
  w.addEventListener("click",e=>{const b=e.target.closest("button");if(b)on(b.dataset.v);});return w;};
/* filtro "Live ora": eventi in corso adesso in tutte le competizioni dello sport; il numero si aggiorna da solo */
UI.liveCount=sport=>(SL.live.bySport[sport]||[]).filter(x=>x.live).length;
UI.liveChip=sport=>({k:"live",n:"Live ora",hot:sport,c:UI.liveCount(sport)});
UI.refreshLiveChips=()=>document.querySelectorAll(".chip.hot[data-sp]").forEach(b=>{const n=UI.liveCount(b.dataset.sp);const el=b.querySelector(".n");if(el)el.textContent=n;b.classList.toggle("zero",!n);});
UI.liveNote=t=>{const s=document.createElement("span");s.className="muted";s.innerHTML='<span class="tag live">Live</span> '+h(t);return s;};
/* con la Diretta TV in pagina, la barra di competizioni e partite le si affianca a destra */
UI.dock=(sub,main)=>{if(!SL.solo&&main.querySelector('.card[data-k="tv"]:not([hidden])')){sub.classList.add("ingrid");main.prepend(sub);if(main.classList.contains("masonry"))UI.pack(main);}};
UI.daynav=function(off,on){const w=document.createElement("div");w.className="daynav";const d=SL.addDays(Date.now(),off);
  w.innerHTML='<button type="button" data-d="-1" aria-label="Giorno precedente">‹</button><button type="button" class="cur" data-d="0">'+h(off===0?"Oggi · "+SL.fmtDay(d):SL.relDay(d)===SL.fmtDay(d)?SL.fmtDay(d):SL.relDay(d)+" · "+SL.fmtDay(d))+'</button><button type="button" data-d="1" aria-label="Giorno successivo">›</button>';
  w.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const v=+b.dataset.d;on(v===0?0:off+v);});return w;};

/* =====================================================================
   Impostazioni
   ===================================================================== */
function segInit(id,val,on){const w=$(id);w.querySelectorAll("button").forEach(b=>{b.setAttribute("aria-pressed",String(b.dataset.v===val));b.onclick=()=>{w.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));on(b.dataset.v);};});}
/* impostazioni divise in categorie (menu a sinistra, una categoria alla volta). panel: "look", "notif", "fav", "tv",
   "nav", "data", "app"; senza: l'ultima aperta */
const SETP=["look","notif","fav","tv","nav","data","app"];
UI.setPanel=function(k){if(SETP.indexOf(k)<0)k="look";
  SETP.forEach(x=>{const b=$("sett-"+x),pn=$("setp-"+x);if(b){b.setAttribute("aria-selected",String(x===k));b.tabIndex=x===k?0:-1;}if(pn)pn.hidden=x!==k;});
  try{sessionStorage.setItem("sl.setp",k);}catch(e){}const body=document.querySelector("#dlgSettings .setbody");if(body)body.scrollTop=0;};
UI.openSettings=function(panel){
  const S=SL.settings;
  UI.setPanel(typeof panel==="string"?panel:(()=>{try{return sessionStorage.getItem("sl.setp")||"look";}catch(e){return"look";}})());
  pushInit();
  segInit("setStyle",S.style,v=>{S.style=v;SL.saveSettings();SL.applyLook();bcLook();SL.emit("resize");});
  segInit("setCouch",S.couch,v=>{S.couch=v;SL.saveSettings();SL.applyLook();bcLook();couchNow();SL.route();});
  segInit("setAlerts",S.alerts,v=>{S.alerts=v;SL.saveSettings();UI.bellState();});
  segInit("setIntro",S.intro===false?"off":"on",v=>{S.intro=v==="on";SL.saveSettings();SL.toast(S.intro?"La sigla comparirà alla prossima apertura.":"Sigla d'apertura spenta.");});
  segInit("setTilt",S.tilt===false?"off":"on",v=>{S.tilt=v==="on";SL.saveSettings();if(!S.tilt)document.querySelectorAll(".card.tilting").forEach(c=>{c.classList.remove("tilting");c.style.cssText="";});});
  /* versione della pagina (sul telefono non c'è nella barra in alto) */
  {const v=$("appVer"),t=v?v.textContent.trim():"",dt=v?((v.title||"").match(/del (\S+)/)||[])[1]:"";$("setVer").textContent=t;$("setVerFull").textContent="Sport LIVE APP "+t+(dt?" del "+dt:"");}
  $("setSound").checked=!!S.sound;$("setSound").onchange=e=>{S.sound=e.target.checked;SL.saveSettings();};
  couchNow();favRender();
  const ext=SL.ext(),dat=SL.extData();
  const f1lt=!!document.documentElement.getAttribute("data-pw-f1lt");
  $("extState").innerHTML=ext?((+dat||0)>=2&&f1lt?'<span class="tag ok">Estensione attiva '+h(ext)+'</span> Diretta TV nel riquadro, tempi F1 in diretta, dati moto e Coppa Davis in tempo reale.':
    (+dat||0)>=2?'<span class="tag big">Estensione da aggiornare '+h(ext)+'</span> Funzionano Diretta TV, dati moto e Coppa Davis; per i <b>tempi F1 in diretta</b> scarica la versione nuova qui sotto e premi ↻ in chrome://extensions.':
    dat?'<span class="tag big">Estensione da aggiornare '+h(ext)+'</span> Funzionano Diretta TV e dati moto; per la <b>Coppa Davis in tempo reale</b> scarica la versione nuova qui sotto e premi ↻ in chrome://extensions.':
    '<span class="tag big">Estensione vecchia '+h(ext)+'</span> Funziona la Diretta TV, ma per i dati moto e la Coppa Davis aggiornala con lo zip qui sotto.'):'<span class="tag">Estensione non installata</span>';
  $("dlgSettings").showModal();
  SL.emit("settings"); /* TV SYNC, stato fonti, proxy, aggiornamenti: extra.js */
};
/* notifiche del sistema: il browser chiede il permesso; servono quando l'app è in un'altra scheda o ridotta a icona */
function pushInit(){const c=$("setPush"),m=$("setPushMsg");if(!c)return;const S=SL.settings,ok="Notification" in window;
  c.disabled=!ok;c.checked=ok&&!!S.push&&Notification.permission==="granted";
  m.textContent=!ok?"Questo browser non le permette (su iPhone funzionano solo con l'app installata sulla schermata Home).":Notification.permission==="denied"?"Le hai bloccate nel browser: riattivale dalle impostazioni del sito (lucchetto accanto all'indirizzo).":"";
  c.onchange=()=>{if(!c.checked){S.push=false;SL.saveSettings();UI.bellState();return;}
    Notification.requestPermission().then(p=>{S.push=p==="granted";SL.saveSettings();c.checked=S.push;m.textContent=S.push?"Attive: le vedrai anche fuori dall'app.":"Permesso non concesso: restano gli avvisi dentro l'app.";UI.bellState();}).catch(()=>{c.checked=false;});};}
/* campanella in alto: accesa se gli avvisi sono attivi */
UI.bellState=function(){const b=$("btnNotif");if(!b)return;const S=SL.settings,on=S.alerts!=="off";b.classList.toggle("on",on);
  b.setAttribute("aria-label","Notifiche "+(on?"attive ("+(S.alerts==="all"?"tutte le partite":"preferiti e Italia")+(S.push?", anche fuori dall'app":"")+")":"spente")+": premi per "+(on?"spegnerle":"riaccenderle"));
  b.setAttribute("aria-pressed",String(on));b.title=b.getAttribute("aria-label")+" · tieni premuto per le impostazioni";};
function couchNow(){$("couchNow").textContent=SL.couch()?"Ora è attiva.":"Ora non è attiva.";}
function bcLook(){try{SL.chan&&SL.chan.postMessage({type:"look",settings:{style:SL.settings.style,couch:SL.settings.couch,tilt:SL.settings.tilt}});}catch(e){}}
function favRender(){const L=SL.fav.list;$("favCount").textContent=L.length?"("+L.length+")":"";if(!$("favList"))return;
  $("favList").innerHTML=L.length?L.map((x,i)=>'<li class="sp-'+h(x.s)+'">'+(x.s?SL.ico(x.s):"")+" "+h(x.n)+'<button type="button" data-i="'+i+'" aria-label="Togli '+h(x.n)+'">✕</button></li>').join(""):'<li class="muted">Nessun preferito.</li>';}
$("favList")&&$("favList").addEventListener("click",e=>{const b=e.target.closest("button[data-i]");if(!b)return;const it=SL.fav.list[+b.dataset.i];if(it)SL.fav.toggle(it);favRender();});
SL.on("fav",()=>{if($("dlgSettings").open)favRender();});

/* Più schermi e schermo singolo: vedi screens.js (stesse funzioni del pulsante SCHERMI dell'app F1) */

/* =====================================================================
   Diretta TV
   - con l'estensione per PC il servizio si carica nel riquadro (login compreso)
   - senza estensione si apre in una finestra agganciata sopra il riquadro
   - su Smart TV e tablet si apre il sito/app del servizio
   ===================================================================== */
const SVC={
  dazn:{n:"DAZN",u:"https://www.dazn.com/it-IT/home",frame:true},
  skygo:{n:"Sky Go",u:"https://skygo.sky.it/",frame:true},
  now:{n:"NOW",u:"https://www.nowtv.it/",frame:true},
  /* Prime Video: dentro il riquadro Amazon non riceve i suoi cookie di accesso (sono «SameSite=Lax», il browser non li manda
     a un sito aperto dentro un altro) e resta su una pagina bianca. Si apre quindi sempre nella finestra appoggiata sul riquadro. */
  prime:{n:"Prime Video",u:"https://www.primevideo.com/",frame:false,winOnly:true},
  infinity:{n:"Mediaset Infinity",u:"https://mediasetinfinity.mediaset.it/",frame:true},
  raiplay:{n:"RaiPlay",u:"https://www.raiplay.it/dirette",frame:true},
  tv8:{n:"TV8",u:"https://www.tv8.it/streaming",frame:true},
  f1tv:{n:"F1 TV",u:"https://f1tv.formula1.com/",frame:true},
  nba:{n:"NBA League Pass",u:"https://www.nba.com/watch/league-pass-stream",frame:true},
  elt:{n:"EuroLeague TV",u:"https://euroleague.tv/",frame:true},
  supertennis:{n:"SuperTennis",u:"https://www.supertennis.tv/",frame:true},
  hbomax:{n:"HBO Max (Eurosport)",u:"https://play.hbomax.com/",frame:true},
  custom:{n:"Altro sito…",u:"",frame:false}
};
const SVC_BY={calcio:["dazn","skygo","now","prime","infinity","raiplay","tv8"],basket:["nba","skygo","now","elt"],"basket-eu":["elt","skygo","now","dazn"],tennis:["skygo","now","supertennis","hbomax","raiplay"],rugby:["skygo","now","tv8","raiplay"],moto:["skygo","now","tv8","f1tv"],golf:["skygo","now"],hockey:["skygo","now","dazn","prime"],home:["skygo","now","dazn","prime","raiplay","tv8"]};
const TV=SL.TV={win:null,at:null,card:null,
  /* lettore unico (diretta nel riquadro, con l'estensione): sta fuori dalle pagine, così cambiando pagina o sport
     non si ricarica, non chiede di nuovo l'accesso e continua a trasmettere lo stesso canale */
  dock:null,frame:null,loaded:false,svc:null,name:"",url:"",from:null,small:false,got:false,
  /* anchor: riquadro della Diretta TV dell'app F1 aperta dentro la pagina Motori (il lettore si appoggia lì) */
  anchor:null};
/* finestra appoggiata aperta in questa sessione: dopo un ricaricamento della pagina si riaggancia senza ricaricarla */
/* ---------- finestra agganciata gestita dall'estensione (1.4.0 o più nuova) ----------
   Dopo che nella finestra si carica il servizio (un altro sito), il browser non lascia più all'app spostarla.
   L'estensione invece può: qui c'è un oggetto che si comporta come la finestra (closed, close, moveTo, resizeTo)
   ma manda le richieste all'estensione. In più: si nasconde quando il riquadro non si vede (altra scheda, pagina
   senza Diretta TV, riquadro fuori dallo schermo) e torna davanti quando passi col mouse sul riquadro. */
const XW={ok:()=>document.documentElement.hasAttribute("data-pw-tvwin"),cur:null,
  post(t,o){window.postMessage(Object.assign({pwTvWin:t},o||{}),location.origin);},
  open(u,R){if(XW.cur&&!XW.cur.closed)XW.cur.close();
    let raf=0,hid=false,lastF=0;
    const w={closed:false,ext:true,r:Object.assign({},R),
      close(){if(w.closed)return;w.closed=true;XW.post("close");},
      moveTo(x,y){w.r.x=x;w.r.y=y;w.sync();},resizeTo(a,b){w.r.w=a;w.r.h=b;w.sync();},
      sync(){if(w.closed||raf)return;raf=requestAnimationFrame(()=>{raf=0;if(!w.closed&&!hid)XW.post("move",{r:w.r});});},
      front(){const t=Date.now();if(w.closed||hid||t-lastF<900)return;lastF=t;XW.post("front");},
      hide(){if(w.closed||hid)return;hid=true;XW.post("hide");},
      show(){if(w.closed||!hid)return;hid=false;XW.post("show",{r:w.r});}};
    XW.cur=w;XW.post("open",{url:u,r:R});return w;}};
window.addEventListener("message",e=>{if(e.source!==window||!e.data||typeof e.data.pwTvWinIn!=="string")return;const w=XW.cur;if(!w)return;
  if(e.data.pwTvWinIn==="opened")w.opened=true;
  /* chiusa (da te o dall'estensione); se l'estensione non è riuscita ad aprirla, l'app la apre da sola come prima */
  if(e.data.pwTvWinIn==="closed"&&!w.closed){w.closed=true;if(!w.opened&&w.onfail)w.onfail();}});
/* si vede il riquadro della Diretta TV a cui è agganciata? altrimenti la finestra si mette da parte */
setInterval(()=>{const w=XW.cur;if(!w||w.closed)return;const card=TV.card;
  const r=card&&card.isConnected?card.getBoundingClientRect():null;
  const seen=!document.hidden&&r&&r.width>0&&r.bottom>40&&r.top<innerHeight-40;
  if(seen)w.show();else w.hide();},500);
const winMark=()=>{try{return JSON.parse(sessionStorage.getItem("sl.tvwin")||"null");}catch(e){return null;}};
const setWinMark=v=>{try{if(v)sessionStorage.setItem("sl.tvwin",JSON.stringify(v));else sessionStorage.removeItem("sl.tvwin");}catch(e){}};
/* conferma in due tocchi per le azioni che chiudono la diretta (per riprenderla il servizio potrebbe chiedere di nuovo l'accesso) */
UI.tvArm=function(btn,fn,again){if(!btn){fn();return;}
  if(btn.dataset.arm==="1"){clearTimeout(btn._armT);btn.dataset.arm="";if(btn._armTxt!=null)btn.textContent=btn._armTxt;fn();return;}
  btn.dataset.arm="1";btn._armTxt=btn.textContent;btn.textContent=again||"Confermi?";
  SL.toast("Premi di nuovo per confermare: chiudendo la diretta "+(TV.name||"il servizio")+" potrebbe chiederti di nuovo l'accesso.");
  btn._armT=setTimeout(()=>{btn.dataset.arm="";if(btn._armTxt!=null)btn.textContent=btn._armTxt;},4000);};
const SANDBOX='allow="autoplay; encrypted-media; fullscreen; picture-in-picture; storage-access" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-storage-access-by-user-activation"';
/* Diretta TV accesa (nel riquadro o nella finestra appoggiata): la pagina toglie gli effetti che pesano sul video
   (inclinazione 3D, riflesso, sfocature, viste 3D che girano) così la diretta resta fluida come nell'app F1 */
UI.tvState=function(){const on=TV.loaded||!!(TV.win&&!TV.win.closed);
  if(document.body.classList.contains("tv-playing")!==on){document.body.classList.toggle("tv-playing",on);SL.emit("tvplaying",on);}};
const sportName=s=>SL.sports[s]?SL.sports[s].name:s;
function tvDock(){
  if(TV.dock)return TV.dock;
  const d=document.createElement("div");d.id="tvDock";d.className="tvdock";d.hidden=true;d.setAttribute("role","region");d.setAttribute("aria-label","Diretta TV");
  d.innerHTML='<div class="tvd-bar"><span class="tvd-n"></span><button type="button" data-a="go" title="Torna alla pagina da cui guardavi">↩ Torna</button>'+
    '<button type="button" data-a="min" title="Nascondi o mostra il video: l\'audio continua">▁</button><button type="button" data-a="fs" title="Schermo intero">⛶</button>'+
    '<button type="button" data-a="x" title="Ferma la diretta">✕</button></div><div class="tvd-v"><iframe title="Diretta TV" '+SANDBOX+'></iframe>'+
    '<button type="button" class="tvd-m" aria-label="Diretta TV: servizio, comandi e misura" title="Servizio, comandi e misura">⋯</button></div>';
  document.body.appendChild(d);TV.dock=d;TV.frame=d.querySelector("iframe");
  d.querySelector(".tvd-bar").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
    if(a==="go"&&TV.from)SL.go(TV.from);
    if(a==="min"){TV.small=!TV.small;d.classList.toggle("small",TV.small);b.textContent=TV.small?"▢":"▁";}
    if(a==="fs")UI.tvFull();
    if(a==="x")UI.tvArm(b,UI.tvStop,"✕ ?");});
  /* ⋯ sopra il video: apre il menu della Diretta TV su cui è appoggiato il lettore (Sport LIVE o app F1) */
  d.querySelector(".tvd-m").addEventListener("click",e=>{e.stopPropagation();const b=e.currentTarget;
    if(dockK.indexOf("an|")===0&&TV.anchor&&TV.anchor.menu){try{TV.anchor.menu();}catch(x){}return;}
    const c=UI.cards.tv;if(c&&c.menuTop)UI.menu(c,b);});
  return d;
}
/* dove sta il lettore: sopra il riquadro della Diretta TV della pagina; se la pagina non ce l'ha, piccolo in basso a destra */
let dockK="",noStage=0,loopR=0,loopN=0;
function dockPlace(force){
  const d=TV.dock;if(!d)return;if(!TV.loaded){d.hidden=true;dockK="";return;}
  if(document.fullscreenElement===d)return; /* a schermo intero: lo gestisce il browser */
  d.hidden=false;
  const card=document.querySelector('#main .card[data-k="tv"].tv-on'),st=card&&!card.hidden?card.querySelector(".tvstage"):null,r=st?st.getBoundingClientRect():null;
  if(r&&r.width>40&&r.height>40){noStage=0;
    const full=card.classList.contains("full"),x=full?r.left:r.left+scrollX,y=full?r.top:r.top+scrollY;
    const k="in|"+(full?1:0)+"|"+Math.round(x)+"|"+Math.round(y)+"|"+Math.round(r.width)+"|"+Math.round(r.height);
    if(k===dockK&&!force)return;dockK=k;
    d.classList.remove("mini","infree");d.classList.add("docked");d.classList.toggle("onfull",full);
    const s=d.style;s.position=full?"fixed":"absolute";s.left=x+"px";s.top=y+"px";s.width=r.width+"px";s.height=r.height+"px";s.clipPath="";s.visibility="";return;}
  /* app F1 nella pagina Motori: il lettore si appoggia sul riquadro della sua Diretta TV (tagliato ai bordi dell'app) */
  let a=null;if(TV.anchor)try{a=TV.anchor();}catch(e){a=null;}
  /* se il riquadro F1 è fuori vista (scorrendo dentro l'app), il lettore resta piccolo in basso a destra: si continua a vedere */
  let ci="",vis=false;
  if(a&&a.w>40&&a.h>40){const c=a.clip;vis=true;let l=0,t=0,rr=0,b=0;
    if(c){l=Math.max(0,c.x-a.x);t=Math.max(0,c.y-a.y);rr=Math.max(0,a.x+a.w-(c.x+c.w));b=Math.max(0,a.y+a.h-(c.y+c.h));
      /* visibile per meno di un terzo: meglio piccolo */
      vis=(a.w-l-rr)*(a.h-t-b)>a.w*a.h/3&&l+rr<a.w&&t+b<a.h;if(l||t||rr||b)ci="inset("+Math.round(t)+"px "+Math.round(rr)+"px "+Math.round(b)+"px "+Math.round(l)+"px)";}
    /* menu ⋯ dell'app F1 aperto sopra la diretta: il lettore gli lascia un buco, così il menu si vede e si tocca */
    const H=(a.holes||[]).map(o=>({l:Math.max(l,o.x-a.x),t:Math.max(t,o.y-a.y),r:Math.min(a.w-rr,o.x+o.w-a.x),b:Math.min(a.h-b,o.y+o.h-a.y)})).filter(o=>o.r-o.l>2&&o.b-o.t>2);
    if(H.length){const R=Math.round;ci='path(evenodd,"M'+R(l)+' '+R(t)+'H'+R(a.w-rr)+'V'+R(a.h-b)+'H'+R(l)+'Z'+H.map(o=>'M'+R(o.l)+' '+R(o.t)+'H'+R(o.r)+'V'+R(o.b)+'H'+R(o.l)+'Z').join("")+'")';}}
  if(vis){noStage=0;
    const x=a.x+scrollX,y=a.y+scrollY;
    const k="an|"+Math.round(x)+"|"+Math.round(y)+"|"+Math.round(a.w)+"|"+Math.round(a.h)+"|"+ci+"|"+(a.free?1:0);
    if(k===dockK&&!force)return;dockK=k;
    d.classList.remove("mini","onfull");d.classList.add("docked");d.classList.toggle("infree",!!a.free);
    const s=d.style;s.position="absolute";s.left=x+"px";s.top=y+"px";s.width=a.w+"px";s.height=a.h+"px";s.clipPath=ci;s.visibility="";return;}
  /* cambio pagina: lascio qualche istante alla pagina nuova per disegnare il suo riquadro */
  if(!noStage)noStage=performance.now();
  if(!force&&performance.now()-noStage<400&&dockK.indexOf("in|")===0)return;
  if(dockK==="mini"&&!force)return;dockK="mini";
  d.classList.remove("docked","onfull","infree");d.classList.add("mini");
  const s=d.style;s.position="fixed";s.left=s.top=s.width=s.height="";s.clipPath="";s.visibility="";
  const n=d.querySelector(".tvd-n");if(n)n.textContent=TV.name+(TV.from&&TV.from.sport?" · "+sportName(TV.from.sport):"");
}
/* controllo leggero: ogni 3 fotogrammi (a ogni fotogramma mentre sposti le sezioni) */
function dockLoop(){loopR=0;if(!TV.loaded)return;loopN++;if(loopN%3===0||TV.anchor||document.body.classList.contains("fr-moving"))dockPlace(false);loopR=requestAnimationFrame(dockLoop);}
UI.tvAnchor=function(fn){TV.anchor=fn||null;dockK="";if(TV.loaded)dockPlace(true);};
UI.tvPlay=function(o){const d=tvDock();
  if(o.anchor!==undefined)TV.anchor=o.anchor||null;
  TV.loaded=true;TV.svc=o.svc;TV.name=o.name;TV.url=o.url;TV.from=o.from||null;TV.got=false;TV.frame.onload=()=>{TV.got=true;};
  TV.frame.src=o.url;TV.small=false;d.classList.remove("small");const mb=d.querySelector('[data-a="min"]');if(mb)mb.textContent="▁";
  dockK="";dockPlace(true);if(!loopR)loopR=requestAnimationFrame(dockLoop);UI.tvState();SL.emit("tvchange");};
UI.tvStop=function(){if(TV.frame)TV.frame.removeAttribute("src");TV.loaded=false;TV.svc=null;TV.from=null;if(TV.dock)TV.dock.hidden=true;dockK="";
  try{TV.win&&!TV.win.closed&&TV.win.close();}catch(e){}TV.win=null;TV.card=null;setWinMark(null);UI.tvState();SL.emit("tvchange");};
UI.tvFull=function(){const d=TV.dock;if(!d||!TV.loaded)return;try{const p=d.requestFullscreen();p&&p.catch&&p.catch(()=>{});}catch(e){}};
addEventListener("resize",()=>{if(TV.loaded)dockPlace(true);});
document.addEventListener("fullscreenchange",()=>{if(TV.loaded)requestAnimationFrame(()=>dockPlace(true));});

UI.tv=function(c,sport,variant){
  /* variant: stessa pagina ma servizi diversi (es. basket europeo: prima EuroLeague TV), scelta ricordata a parte */
  const list0=(SVC_BY[variant?sport+"-"+variant:sport]||SVC_BY[sport]||SVC_BY.home).concat("custom"),skey="tv."+sport+(variant?"-"+variant:"");
  let cfg=SL.store.get(skey,{svc:list0[0],url:"",embed:false});if(list0.indexOf(cfg.svc)<0)cfg.svc=list0[0];
  const save=()=>SL.store.set(skey,cfg);
  const svc=()=>SVC[cfg.svc]||SVC[list0[0]];
  const url=()=>{const u=cfg.svc==="custom"?cfg.url:svc().u;return/^https:\/\//i.test(u||"")?u:"";};
  const inline=()=>!!url()&&!SL.inFrame&&((svc().frame&&!!SL.ext())||(cfg.svc==="custom"&&cfg.embed));
  const phone=SL.isPhone(),tvLike=SL.isTVLike()||phone;
  const alive=()=>!!(TV.win&&!TV.win.closed);
  const on=()=>TV.loaded||alive();
  /* il servizio in onda (anche se avviato da un altro sport) resta selezionato; lo cambi tu */
  const cur=()=>on()&&TV.svc?TV.svc:cfg.svc;
  const list=()=>{const L=list0.slice();const k=cur();if(L.indexOf(k)<0&&SVC[k])L.unshift(k);return L;};
  /* la sezione è solo lo schermo 16:9: accesa ci sta sopra il lettore unico (a tutta sezione), spenta c'è solo ▶.
     Scritte e comandi (servizio, collega, stop, schermo intero, partite in diretta, misura) stanno tutti nel pulsante ⋯ */
  c.el.classList.add("tvmin");c.el.setAttribute("aria-label","Diretta TV");c.body.classList.add("flush");
  c.body.innerHTML='<div class="tvstage"><button type="button" class="tvplay"><span aria-hidden="true">▶</span></button></div>';
  const stage=c.body.querySelector(".tvstage"),play=stage.querySelector(".tvplay");
  const P=document.createElement("div");P.className="tvp";
  P.innerHTML='<div class="tvp-st"></div><div class="tvwarn" role="note" hidden></div>'+
    '<span class="tvp-h">Servizio</span><div class="tvsvc" role="group" aria-label="Servizio"></div>'+
    '<div class="tvcustom"><input type="url" placeholder="https://…" aria-label="Indirizzo del sito" value="'+h(cfg.url)+'"><label class="chk emb"><input type="checkbox"'+(cfg.embed?" checked":"")+'> nel riquadro</label></div>'+
    '<div class="tvacts"><button type="button" class="btn pri go"></button><button type="button" class="btn stop">■ Stop</button><button type="button" class="btn fs">⛶ Schermo intero</button></div>'+
    '<p class="note msg" hidden></p><p class="tvtxt"></p><div class="tvlive"></div>';
  c.menuTop=P;
  const q=s=>P.querySelector(s),inp=q(".tvcustom input[type=url]"),emb=q(".emb input");
  /* finestra appoggiata già aperta da un'altra pagina: la adotto e la sposto sopra questo riquadro */
  if(alive()){TV.card=c.el;TV.at=null;}
  /* finestra del servizio aperta prima (stessa sessione) che si può riagganciare senza ricaricarla */
  const reH=()=>{const mk=!TV.loaded&&!alive()&&!inline()&&!tvLike?winMark():null;return!!(mk&&mk.svc===cfg.svc);};
  /* ▶ fa partire la diretta solo dentro il riquadro (o riprende quella già aperta): non apre mai da solo un'altra finestra o scheda */
  const direct=()=>TV.loaded||alive()||inline()||reH();
  const render=()=>{const playing=TV.loaded,win=alive(),k=cur(),s=SVC[k]||svc(),nm=k==="custom"?"sito":s.n,name=(playing||win)&&TV.name?TV.name:s.n;
    const re=reH(),canIn=inline(),need=!playing&&!win&&!re&&!canIn;
    const other=(playing||win)&&TV.from&&TV.from.sport&&TV.from.sport!==sport;
    c.el.classList.toggle("tv-on",playing||win);UI.tvState();
    q(".tvsvc").innerHTML=list().map(x=>'<button type="button" class="chip" data-svc="'+x+'" aria-pressed="'+(x===k)+'">'+h(SVC[x].n)+'</button>').join("");
    q(".tvcustom").hidden=cfg.svc!=="custom"||playing||win;
    q(".go").textContent=playing?"↻ Ricarica":win?"↻ Riposiziona":re?"▶ Riaggancia "+nm:canIn?"▶ Collega "+nm:tvLike?"↗ Apri "+nm:"↗ Apri "+nm+" In una finestra";
    /* non si può vedere dentro il riquadro: si spiega perché e cosa fare; la finestra a parte si apre solo col pulsante ↗ */
    const w=q(".tvwarn");w.hidden=!need;
    w.innerHTML=!need?"":tvLike?'<b>Su questo dispositivo '+h(s.n)+' non si vede dentro l\'app.</b> L\'estensione che lo permette esiste solo per Chrome ed Edge su computer. Con il pulsante ↗ qui sotto '+h(s.n)+' si apre nella sua app o nel suo sito.':
      k==="custom"?(url()?'<b>Questo sito si apre in una finestra a parte</b>, appoggiata sul riquadro. Se il sito lo consente, spunta «nel riquadro».':'<b>Scrivi l\'indirizzo del sito</b> (deve iniziare con https://).'):
      s.winOnly?'<b>'+h(s.n)+' si apre in una finestra appoggiata sopra il riquadro.</b> Dentro il riquadro '+h(s.n)+' non tiene l\'accesso e resta su una pagina bianca. Premi ↗ qui sotto.'+
        (XW.ok()?'<span>La finestra segue il riquadro quando scorri la pagina, si mette da parte quando cambi pagina o scheda e torna davanti quando passi col mouse sul riquadro.</span>':
          '<span>Con l\'estensione «Diretta TV» 1.4.0 (⚙ Impostazioni) la finestra segue anche il riquadro quando scorri la pagina.</span>'):
      SL.inFrame?'<b>Qui dentro '+h(s.n)+' non si può mostrare nel riquadro.</b> Apri Sport LIVE in una scheda normale.':
      '<b>Per vedere '+h(s.n)+' qui dentro serve l\'estensione «Diretta TV», ma in questa pagina non la trovo.</b>'+
      '<span>Già installata? Apri <b>chrome://extensions</b> (Edge: edge://extensions), controlla che «Pit Wall – Diretta TV» sia attiva e che in Dettagli → Accesso ai siti ci sia «Su tutti i siti», poi ricarica la pagina.</span>'+
      '<span class="tvwarn-b"><button type="button" class="btn rl">↻ Ricarica la pagina</button><button type="button" class="btn ist">'+SL.ico("gear")+' Installarla</button></span>'+
      '<span>Senza estensione '+h(s.n)+' si può aprire solo in una finestra a parte, con il pulsante ↗ qui sotto.</span>';
    q(".stop").hidden=!(win||playing);q(".fs").hidden=!playing;
    const st=playing?name+" nel riquadro"+(other?" · da "+sportName(TV.from.sport):""):win?name+" in finestra agganciata"+(other?" · da "+sportName(TV.from.sport):""):"spenta";
    c.sub(st);q(".tvp-st").innerHTML='<b>Diretta TV</b><span class="'+(playing||win?"on":"")+'">'+h(st)+'</span>';
    play.hidden=playing||win;{const t=need?"Diretta TV: come vederla":(re?"Riaggancia ":"Collega ")+(k==="custom"?"il sito":s.n);play.setAttribute("aria-label",t+" · altri comandi nel pulsante ⋯");play.title=t;}
    q(".tvtxt").hidden=need;q(".tvtxt").textContent=playing?"Cambiando pagina o sport la diretta continua, senza rifare l'accesso. Ricarica la fa ripartire da capo: "+name+" potrebbe chiederti di nuovo l'accesso.":tvLike?(phone?"Sul telefono":"Su Smart TV e tablet")+" il video si apre nell'app o nel sito di "+s.n+": torna qui con il tasto indietro.":
      win?"La diretta è nella finestra di "+name+" sopra questo riquadro. Se hai spostato la pagina, premi Riposiziona.":
      re?"La finestra di "+s.n+" aperta prima è ancora lì: premi Riaggancia per rimetterla sopra il riquadro, senza ricaricarla né rifare l'accesso.":
      inline()?"Premi Collega (o ▶ nel riquadro): "+s.n+" si carica qui dentro, con il tuo abbonamento. Cambiando pagina continua a trasmettere.":
      s.winOnly?"Premi ↗: "+s.n+" si apre in una finestra appoggiata sul riquadro, dove l'accesso funziona.":
      s.frame?"Premi COLLEGA: "+s.n+" si apre in una finestra appoggiata sul riquadro. Con l'estensione per PC (⚙) si vede dentro il riquadro.":
      "Premi Collega: il sito si apre in una finestra appoggiata sul riquadro.";
    liveList();};
  /* finché è spenta: le partite in diretta di questo sport, toccabili */
  const liveList=()=>{const box=q(".tvlive");if(!box)return;if(on()){box.innerHTML="";return;}
    const L=(SL.live.bySport[sport]||[]);const live=L.filter(x=>x.live).sort((a,b)=>b.important-a.important).slice(0,4);
    const fmt=x=>{const l=x.lines||[];if(x.sport==="moto")return l.slice(0,2).map(y=>y.n).join(" · ");const a=l[0]||{},b=l[1]||{};const num=v=>v!==""&&v!=null&&!isNaN(+v);
      return h(a.n||"")+(num(a.v)&&num(b.v)?" <b>"+h(a.v)+"-"+h(b.v)+"</b> ":" – ")+h(b.n||"");};
    if(live.length){box.innerHTML='<h3 data-h4><span class="tag live">Live</span> In diretta ora · tocca per aprire</h3>'+live.map(x=>'<button type="button" class="tvl" data-go="'+h(JSON.stringify(x.go||{sport}))+'">'+SL.ico(x.sport)+'<span class="tvl-t">'+fmt(x)+(x.sport==="calcio"&&x.ev&&SL.espn.lastGoal&&SL.espn.lastGoal(x.ev)?'<small class="tvl-g">⚽ '+h(SL.espn.lastGoal(x.ev))+'</small>':"")+'</span><span class="tvl-s">'+h(x.status||"")+'</span></button>').join("");return;}
    const nx=L.filter(x=>x.state==="pre").sort((a,b)=>new Date(a.date)-new Date(b.date))[0];
    box.innerHTML=nx?'<h3 data-h4>Nessuna partita in diretta · la prossima</h3><button type="button" class="tvl" data-go="'+h(JSON.stringify(nx.go||{sport}))+'">'+SL.ico(nx.sport)+'<span class="tvl-t">'+fmt(nx)+'</span><span class="tvl-s">'+h(SL.when(nx.date))+'</span></button>':'<h3 data-h4>Nessuna partita in diretta in questo momento</h3>';};
  P.addEventListener("click",e=>{const g=e.target.closest(".tvl[data-go]");if(g){UI.menuClose();try{SL.go(JSON.parse(g.dataset.go));}catch(x){}return;}
    if(e.target.closest(".tvwarn .rl")){location.reload();return;}
    if(e.target.closest(".tvwarn .ist")){UI.menuClose();UI.openSettings("data");setTimeout(()=>{const x=document.getElementById("extState");if(x)x.scrollIntoView({block:"center"});},120);return;}
    /* un altro servizio: fermo quello in onda e preparo il nuovo (poi COLLEGA) */
    const b=e.target.closest("[data-svc]");if(b&&b.dataset.svc!==cur()){if(on())stop();if(list0.indexOf(b.dataset.svc)>=0){cfg.svc=b.dataset.svc;save();}render();if(cfg.svc==="custom")inp.focus();else{const g2=q(".go");if(g2)g2.focus();}}});
  SL.onPage("live",liveList);
  SL.onPage("tvchange",render);
  /* avvisi: nel pannello del ⋯ se è aperto, altrimenti in un avviso che compare in basso */
  const msg=(t)=>{const m=q(".msg");m.hidden=!t;m.textContent=t||"";if(t&&!P.isConnected)SL.toast(t);};
  /* la finestra appoggiata lascia libera la fascia in alto, dove c'è il pulsante ⋯ */
  const TOP=52;
  const rect=()=>{const r=stage.getBoundingClientRect();if(!r.width)return null;const bx=Math.max(0,(window.outerWidth-window.innerWidth)/2),by=Math.max(0,window.outerHeight-window.innerHeight-bx);
    const t=r.height>TOP*3?TOP:0;
    return{x:Math.round(window.screenX+bx+r.left),y:Math.round(window.screenY+by+r.top+t),w:Math.round(r.width),h:Math.round(r.height-t)};};
  const here=()=>Object.assign({},SL.state);
  const openWin=noExt=>{const u=url();if(!u){msg("Scrivi l'indirizzo del sito (deve iniziare con https://).");return;}
    if(tvLike){window.open(u,"_blank");return;}
    if(SL.inFrame){msg("Dentro un riquadro non si possono aprire finestre: apri il sito direttamente.");return;}
    c.el.classList.add("tv-on");
    const R=rect()||{x:screenX+40,y:screenY+40,w:960,h:540};try{TV.win&&!TV.win.closed&&TV.win.close();}catch(e){}
    /* con l'estensione 1.4.0 la finestra la apre e la sposta lei: resta agganciata anche dopo che il servizio si è caricato */
    if(XW.ok()&&noExt!==true){const w=XW.open(u,R);w.onfail=()=>{if(TV.win===w){TV.win=null;openWin(true);}};TV.win=w;TV.at=R;TV.card=c.el;TV.svc=cfg.svc;TV.name=svc().n;TV.from=here();setWinMark(null);msg("");SL.emit("tvchange");return;}
    /* stesso nome di finestra: se quella del servizio è ancora aperta (es. dopo un ricaricamento della pagina) la riprendo così com'è */
    let w=null;try{w=window.open("","sl_tv","popup=yes,left="+R.x+",top="+R.y+",width="+R.w+",height="+R.h);}catch(e){}
    if(!w){c.el.classList.remove("tv-on");msg("Il browser ha bloccato la finestra: consenti i popup per questo sito e riprova.");return;}
    let fresh=true;try{fresh=!w.location.href||w.location.href==="about:blank";}catch(e){fresh=false;}
    const mk=winMark(),keep=!fresh&&mk&&mk.svc===cfg.svc;
    try{w.moveTo(R.x,R.y);w.resizeTo(R.w,R.h);if(!keep)w.location.href=u;}catch(e){}
    TV.win=w;TV.at=R;TV.card=c.el;TV.svc=cfg.svc;TV.name=svc().n;TV.from=keep&&mk.from?mk.from:here();
    setWinMark({svc:TV.svc,name:TV.name,from:TV.from});msg(keep?"Finestra di "+TV.name+" riagganciata: niente da ricaricare.":"");SL.emit("tvchange");};
  /* più schermi: la finestra del servizio si apre sullo schermo scelto e resta lì (non segue il riquadro) */
  UI.tvOpenAt=R=>{const u=url();if(!u)return false;let w=null;
    if(alive()){try{if(R){TV.win.moveTo(R.x,R.y);TV.win.resizeTo(R.w,R.h);}}catch(e){}TV.card=null;return true;}
    try{w=window.open("about:blank","sl_tv","popup=yes"+(R?",left="+R.x+",top="+R.y+",width="+R.w+",height="+R.h:",width=1280,height=720"));}catch(e){}
    if(!w)return false;try{if(R){w.moveTo(R.x,R.y);w.resizeTo(R.w,R.h);}w.location.href=u;}catch(e){}TV.win=w;TV.card=null;TV.svc=cfg.svc;TV.name=svc().n;TV.from=here();
    setWinMark({svc:TV.svc,name:TV.name,from:TV.from});return true;};
  const connect=()=>{
    if(TV.loaded){UI.tvArm(q(".go"),()=>UI.tvPlay({svc:TV.svc,name:TV.name,url:TV.url,from:TV.from}),"↻ Confermi?");return;} /* ↻ RICARICA */
    if(alive()){TV.card=c.el;TV.at=null;place();if(TV.win.front)TV.win.front();return;}  /* ↻ RIPOSIZIONA */
    if(inline()){UI.tvPlay({svc:cfg.svc,name:svc().n,url:url(),from:here()});msg("");
      setTimeout(()=>{if(TV.loaded&&!TV.got)msg("Il sito non risponde nel riquadro. Se resta nero, apri ⋯ e premi ■ Stop, poi apri in finestra togliendo l'estensione.");},12000);return;}
    openWin();};
  const stop=()=>{UI.tvStop();render();};
  inp.onchange=()=>{cfg.url=inp.value.trim();save();render();};
  emb.onchange=()=>{cfg.embed=emb.checked;save();render();};
  /* dopo un comando il pannello si chiude, così si vede la diretta (resta aperto se chiede conferma o se c'è un avviso) */
  const after=b=>{if(b.dataset.arm!=="1"&&q(".msg").hidden)UI.menuClose();};
  q(".go").onclick=()=>{connect();after(q(".go"));};
  q(".stop").onclick=()=>{const b=q(".stop");if(on())UI.tvArm(b,stop,"■ Confermi?");else stop();after(b);};
  q(".fs").onclick=()=>{UI.menuClose();UI.tvFull();};
  play.onclick=()=>{if(direct())connect();else UI.menu(c);};
  /* finestra agganciata dall'estensione: se un clic sulla pagina l'ha coperta, passando col mouse sul riquadro torna davanti */
  stage.addEventListener("mouseenter",()=>{if(alive()&&TV.card===c.el&&TV.win.front)TV.win.front();});
  /* la finestra agganciata segue il riquadro; se l'hai chiusa a mano il riquadro torna compatto */
  const place=()=>{if(!alive()||TV.card!==c.el)return;const r=rect();if(!r)return;const a=TV.at||{};
    const mv=Math.abs(a.x-r.x)>2||Math.abs(a.y-r.y)>2,rs=Math.abs(a.w-r.w)>2||Math.abs(a.h-r.h)>2;
    try{if(mv)TV.win.moveTo(r.x,r.y);if(rs)TV.win.resizeTo(r.w,r.h);if(mv||rs)TV.at=r;}catch(e){}};
  const follow=setInterval(()=>{if(TV.win&&TV.win.closed){TV.win=null;TV.card=null;setWinMark(null);UI.tvState();render();return;}place();},400);
  let pr=0;const soon=()=>{if(!alive()||TV.card!==c.el||pr)return;pr=requestAnimationFrame(()=>{pr=0;place();});};
  addEventListener("scroll",soon,{passive:true});addEventListener("resize",soon);
  SL.onCleanup(()=>{clearInterval(follow);removeEventListener("scroll",soon);removeEventListener("resize",soon);cancelAnimationFrame(pr);});
  render();
  if(TV.loaded)requestAnimationFrame(()=>dockPlace(true));
};

/* ---------- riquadri 3D: inclinazione e riflesso seguono il mouse (solo con mouse, non su TV/touch) ---------- */
UI.tilt=function(){
  let cur=null,raf=0,ev=null;
  const reset=c=>{if(!c)return;c.classList.remove("tilting");c.style.removeProperty("--rx");c.style.removeProperty("--ry");c.style.removeProperty("--gx");c.style.removeProperty("--gy");};
  document.addEventListener("pointermove",e=>{
    if(SL.settings.tilt===false||e.pointerType!=="mouse"||SL.couch()||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    let c=e.target.closest&&e.target.closest(".card:not(.full)");
    if(c&&(c.dataset.k==="tv"||document.body.classList.contains("tv-playing")||c.classList.contains("fr-it")))c=null;
    if(c!==cur){reset(cur);cur=c;}
    if(!c)return;ev=e;if(raf)return;
    raf=requestAnimationFrame(()=>{raf=0;const r=c.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;
      const max=r.width>900?1.2:r.width>600?2.2:3.5; /* le schede grandi si inclinano meno, per leggere comodi */
      c.classList.add("tilting");c.style.setProperty("--ry",((x-.5)*2*max).toFixed(2)+"deg");c.style.setProperty("--rx",((.5-y)*2*max).toFixed(2)+"deg");
      c.style.setProperty("--gx",(x*100).toFixed(1)+"%");c.style.setProperty("--gy",(y*100).toFixed(1)+"%");});
  },{passive:true});
  document.addEventListener("pointerleave",()=>{reset(cur);cur=null;});
};

/* ---------- avvio ---------- */
/* ---------- classifiche ordinabili ----------
   Le tabelle con classe "srt" hanno le intestazioni da toccare: primo tocco dal valore migliore
   (più punti, posizione 1, tempo più basso), secondo tocco al contrario, terzo tocco di nuovo l'ordine ufficiale.
   L'ordine scelto resta quando la tabella si aggiorna da sola (vale per pagina e competizione).
   Le righe «TOTALE» e «Non ha giocato» restano in fondo. */
UI.sort=(function(){
  const ST={};
  const keyOf=t=>(t.dataset.sk||"t")+"|"+(SL.state.sport||"")+"|"+(SL.state.c||SL.state.tour||SL.state.s||"");
  const MISS=/^[–—\-−]?$/;
  function num(t){t=t.replace(/[\u2212\u2013]/g,"-").replace(/\s+/g," ").trim();let m;
    if(MISS.test(t))return null;
    if(t==="E")return 0; /* golf: in par */
    if(/^F\*?$/.test(t))return 18; /* golf: giro finito */
    if((m=t.match(/^T(\d+)$/)))return +m[1]; /* golf: pari merito */
    if((m=t.match(/^([WL])(\d+)$/)))return m[1]==="W"?+m[2]:-m[2]; /* serie NBA */
    if(/^([VPN] ?)+$/.test(t))return (t.match(/V/g)||[]).length*3+(t.match(/N/g)||[]).length; /* forma: V=3, N=1 */
    if((m=t.match(/^\+?(\d+):(\d{2}(?:[.,]\d+)?)$/)))return +m[1]*60+parseFloat(m[2].replace(",",".")); /* tempo m:ss.sss (o GF:GS: conta prima GF) */
    if((m=t.match(/^\+(\d+) giri?$/)))return 1e6+ +m[1]; /* doppiati: dopo tutti i distacchi */
    if(/^[+-]?\d{1,3}(\.\d{3})+$/.test(t)&&t[0]!=="+")return +t.replace(/\./g,""); /* migliaia all'italiana: 9.590 */
    if((m=t.match(/^[+-]?(\d+(?:[.,]\d+)?|[.,]\d+)/)))return parseFloat(m[0].replace(",","."));
    return NaN;}
  function txt(td){const n=[...td.querySelectorAll(".nl,.ns")].find(e=>e.getClientRects().length)||td.querySelector(".nl")||td.querySelector(".nm"); /* nome lungo o breve: quello che si vede */return((n||td).textContent||"").replace(/^\s*\d+\s+/,"").trim();}
  function colInfo(t,col){const R=rows(t).main,V=R.map(r=>r.cells[col]?num(r.cells[col].textContent):null);
    const ok=V.filter(v=>v!=null),isNum=ok.length&&ok.filter(v=>!isNaN(v)).length>=ok.length*.6;
    const th=t.tHead.rows[0].cells[col],lab=(th.textContent||"").trim().toUpperCase();
    const timeLike=R.some(r=>r.cells[col]&&/^\+\d+[.,]\d{3}$|^\+\d+ giri?$|^\d+:\d\d[.,]\d/.test(r.cells[col].textContent.trim()));
    /* primo tocco: dall'alto per i numeri (punti, vittorie), dal basso per posizione, tempi e golf; A→Z per i nomi */
    const first=!isNum?1:(/^(#|POS\.?|RANK)$/i.test(lab)||t.hasAttribute("data-asc")||timeLike&&!/^(PT|PUNTI)$/i.test(lab))?1:-1;
    return{isNum,first,lab:(th.textContent||"").trim()};}
  function rows(t){const tb=t.tBodies[0],all=tb?[...tb.rows]:[];const pin=all.filter(r=>r.classList.contains("tot")||r.querySelector("td[colspan]"));
    return{tb,main:all.filter(r=>pin.indexOf(r)<0),pin};}
  function enhance(t){if(t.dataset.srtOk||!t.tHead||!t.tHead.rows[0]||!t.tBodies[0])return false;t.dataset.srtOk="1";
    [...t.tHead.rows[0].cells].forEach((th,i)=>{if(!th.textContent.trim()||th.colSpan>1||th.hasAttribute("data-nosort"))return;
      th.dataset.col=i;th.classList.add("srth");
      th.innerHTML='<button type="button" class="srtb" title="Ordina per '+h(th.textContent.trim())+'">'+th.innerHTML+'<i class="srti" aria-hidden="true"></i></button>';});
    [...t.tBodies[0].rows].forEach((r,i)=>r.dataset.o=i);
    /* finché non l'hai usata una volta, una riga spiega che le intestazioni si toccano */
    if(!SL.store.get("srtTip",false)){const box=t.closest(".body")||t.parentElement;if(box&&!box.querySelector(".srt-tip"))box.insertAdjacentHTML("beforeend",'<p class="note srt-tip">Tocca le intestazioni per ordinare; un terzo tocco torna all\'ordine ufficiale.</p>');}
    return true;}
  function apply(t,col,dir){const{tb,main,pin}=rows(t);if(!tb)return;const o=r=>+r.dataset.o;let order;
    if(col==null||col<0||!dir||!t.tHead.rows[0].cells[col])order=main.slice().sort((a,b)=>o(a)-o(b));
    else{const ci=colInfo(t,col),val=r=>{const c=r.cells[col];if(!c)return null;if(!ci.isNum){const x=txt(c);return x?x:null;}const v=num(c.textContent);return v==null||isNaN(v)?null:v;};
      order=main.map(r=>({r,v:val(r)})).sort((a,b)=>{if(a.v==null||b.v==null)return(a.v==null)-(b.v==null)||o(a.r)-o(b.r);
        const d=ci.isNum?a.v-b.v:a.v.localeCompare(b.v,"it",{sensitivity:"base",numeric:true});return d*dir||o(a.r)-o(b.r);}).map(x=>x.r);}
    const f=document.createDocumentFragment();order.concat(pin.sort((a,b)=>o(a)-o(b))).forEach(r=>f.appendChild(r));tb.appendChild(f);
    [...t.tHead.rows[0].cells].forEach((th,i)=>{if(i===col&&dir)th.setAttribute("aria-sort",dir>0?"ascending":"descending");else th.removeAttribute("aria-sort");});
    t.classList.toggle("srt-on",!!dir&&col>=0);}
  function scan(root){if(!root||root.nodeType!==1)return;
    const L=root.matches&&root.matches("table.srt")?[root]:root.querySelectorAll?root.querySelectorAll("table.srt"):[];
    L.forEach(t=>{if(enhance(t)){const s=ST[keyOf(t)];if(s)apply(t,s.col,s.dir);}});}
  /* tabella appena disegnata (anche dagli aggiornamenti automatici): rimetto l'ordine scelto prima che si veda */
  new MutationObserver(M=>{for(const m of M)for(const n of m.addedNodes)if(n.nodeType===1&&(n.tagName==="TABLE"||n.firstElementChild))scan(n);})
    .observe(document.body,{childList:true,subtree:true});
  document.addEventListener("click",e=>{const b=e.target.closest(".srtb");if(!b)return;const th=b.closest("th"),t=b.closest("table");if(!th||!t)return;
    const col=+th.dataset.col,k=keyOf(t),cur=ST[k],ci=colInfo(t,col);let dir;
    if(!cur||cur.col!==col)dir=ci.first;else if(cur.dir===ci.first)dir=-ci.first;else dir=0;
    if(dir)ST[k]={col,dir};else delete ST[k];
    if(!SL.store.get("srtTip",false)){SL.store.set("srtTip",true);document.querySelectorAll(".srt-tip").forEach(x=>x.remove());}
    document.querySelectorAll("table.srt").forEach(x=>{if(keyOf(x)===k)apply(x,dir?col:-1,dir);});
    const ann=$("srAnn");if(ann){ann.textContent="";setTimeout(()=>{ann.textContent=dir?"Ordinata per "+ci.lab+(ci.isNum?(dir>0?", dal valore più basso":", dal valore più alto"):(dir>0?", dalla A alla Z":", dalla Z alla A")):"Ordine ufficiale";},40);}});
  scan(document.body);
  return{apply,scan,state:ST};
})();

UI.init=function(){
  UI.tilt();
  $("btnSettings").addEventListener("click",()=>UI.openSettings());
  /* campanella: un tocco spegne tutte le notifiche, un altro le riaccende come erano; tenendo premuto (o clic destro)
     si apre la finestra con tutte le impostazioni delle notifiche */
  {const b=$("btnNotif");if(b){let t=0,long=false,sx=0,sy=0;
    const toggle=()=>{const S=SL.settings;if(S.alerts!=="off"){S.alertsPrev=S.alerts;S.alerts="off";}else S.alerts=S.alertsPrev&&S.alertsPrev!=="off"?S.alertsPrev:"fav";
      SL.saveSettings();UI.bellState();SL.toast(S.alerts==="off"?"Notifiche spente. Ritocca la campanella per riaccenderle; tienila premuta per le impostazioni.":"Notifiche riaccese: "+(S.alerts==="all"?"tutte le partite":"preferiti e Italia")+".");};
    b.addEventListener("pointerdown",e=>{if(e.button>0)return;long=false;sx=e.clientX;sy=e.clientY;clearTimeout(t);t=setTimeout(()=>{long=true;b.classList.add("held");try{navigator.vibrate&&navigator.vibrate(15);}catch(x){}if(!$("dlgSettings").open)UI.openSettings("notif");},550);});
    b.addEventListener("pointermove",e=>{if(Math.abs(e.clientX-sx)+Math.abs(e.clientY-sy)>12)clearTimeout(t);});
    ["pointerup","pointercancel","pointerleave"].forEach(ev=>b.addEventListener(ev,()=>{clearTimeout(t);b.classList.remove("held");}));
    b.addEventListener("click",e=>{if(long){long=false;e.preventDefault();return;}toggle();});
    b.addEventListener("contextmenu",e=>{e.preventDefault();if(!$("dlgSettings").open){clearTimeout(t);long=e.pointerType!=="mouse";UI.openSettings("notif");}});}
    UI.bellState();}
  /* menu delle categorie: clic e frecce della tastiera */
  {const nv=document.querySelector("#dlgSettings .setnav");if(nv){nv.addEventListener("click",e=>{const b=e.target.closest("[data-p]");if(b)UI.setPanel(b.dataset.p);});
    nv.addEventListener("keydown",e=>{const i=SETP.indexOf((document.activeElement.dataset||{}).p);if(i<0)return;let j=-1;
      if(e.key==="ArrowDown"||e.key==="ArrowRight")j=(i+1)%SETP.length;if(e.key==="ArrowUp"||e.key==="ArrowLeft")j=(i+SETP.length-1)%SETP.length;
      if(j>=0){e.preventDefault();UI.setPanel(SETP[j]);$("sett-"+SETP[j]).focus();}});}}
  {const f2=$("setFav2");if(f2)f2.addEventListener("click",()=>{const f=$("setFav");if(f)f.click();});}
  $("setResetCards").addEventListener("click",()=>{SL.order.forEach(s=>{SL.store.set("sz."+s,{});SL.store.set("sz2."+s,{});SL.store.set("showEmpty."+s,[]);SL.store.set("hid."+s,[]);SL.store.sset("msolo."+s,null);});SL.store.set("couchAll",false);$("dlgSettings").close();SL.route();SL.toast("Sezioni e misure ripristinate.");});
  window.addEventListener("beforeunload",()=>{try{TV.win&&!TV.win.closed&&TV.win.close();}catch(e){}});
  let rt=null;window.addEventListener("resize",()=>{clearTimeout(rt);rt=setTimeout(()=>SL.emit("resize"),200);});
};
})();

/* v1.86 · riga dei riquadri informativi (.facts) sul telefono: sfumatura solo sui bordi dove c'è altro da scorrere.
   v1.88: si misura solo quando la riga cambia misura (ResizeObserver, dopo l'impaginazione), non a ogni modifica della pagina */
(function(){const upd=el=>{const fit=el.scrollWidth<=el.clientWidth+2;el.classList.toggle("f-fit",fit);
    el.classList.toggle("f-l",!fit&&el.scrollLeft>4);el.classList.toggle("f-e",!fit&&el.scrollLeft+el.clientWidth>=el.scrollWidth-4);};
  document.addEventListener("scroll",e=>{const t=e.target;if(t&&t.classList&&t.classList.contains("facts"))upd(t);},true);
  if(!window.ResizeObserver||!window.MutationObserver)return;
  const seen=new WeakSet(),ro=new ResizeObserver(en=>en.forEach(x=>{const el=x.target.classList.contains("facts")?x.target:x.target.parentElement;if(el)upd(el);}));
  let q=0;const scan=()=>{q=0;document.querySelectorAll(".facts").forEach(el=>{if(!seen.has(el)){seen.add(el);ro.observe(el);}[...el.children].forEach(c=>{if(!seen.has(c)){seen.add(c);ro.observe(c);}});});};
  new MutationObserver(()=>{if(!q)q=requestAnimationFrame(scan);}).observe(document.body,{childList:true,subtree:true});})();
