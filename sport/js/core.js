/* Sport LIVE APP — nucleo: dati, orari, preferiti, avvisi, navigazione */
(function(){
"use strict";
const SL=window.SL={sports:{},order:["home","calcio","basket","tennis","rugby","moto","golf","hockey"],timers:[],state:{}};
const $=id=>document.getElementById(id);
SL.$=$;
/* bandiere ESPN: a volte {href,alt}, a volte l'indirizzo come testo (con flagAltText a parte) */
SL.flagUrl=f=>typeof f==="string"?f:(f&&f.href)||"";
SL.flagAlt=a=>a?((a.flag&&typeof a.flag==="object"&&a.flag.alt)||a.flagAltText||""):"";
SL.h=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* sagome di caricamento: forme grigie che somigliano a ciò che sta arrivando (righe, tabella, grafico, tabellone, caselle).
   Il testo «Carico…» resta per i lettori di schermo. Classe "loading" tenuta: altri pezzi dell'app la riconoscono. */
SL.skel=(kind,label)=>{kind=kind||"rows";const row='<span class="skr"><i></i><i></i><b></b></span>';let x="";
  if(kind==="chart")x='<span class="skblk"></span>';
  else if(kind==="tv")x='<span class="skblk sk169"></span>';
  else if(kind==="qr")x='<span class="skblk skqr"></span>';
  else if(kind==="match")x='<span class="skm"><b></b><i></i><u></u><i></i><b></b></span><span class="skr skc"><i></i></span>';
  else if(kind==="table")x='<span class="skr skh"><i></i><b></b></span>'+row.replace("skr","skr skt").repeat(6);
  else if(kind==="cards")x=('<span class="skcard">'+row+row+'</span>').repeat(3);
  else if(kind==="days")x=('<span class="skday"><span class="skr skh"><i></i></span>'+row.repeat(3)+'</span>').repeat(2);
  else if(kind==="grid")x=('<span class="skcard">'+'<span class="skr skh"><i></i></span>'+row.repeat(3)+'</span>').repeat(2);
  else if(kind==="line")x=row;
  else x=row.repeat(4);
  return'<div class="loading sk sk-'+kind+'"><span class="sr-only">'+SL.h(label||"Carico")+'…</span>'+x+'</div>';};
SL.qs=new URLSearchParams(location.search);

/* ---------- memoria locale (può mancare: navigazione privata, TV) ---------- */
SL.store={
  get(k,d){try{const v=localStorage.getItem("sl."+k);return v==null?d:JSON.parse(v);}catch(e){return d;}},
  set(k,v){try{localStorage.setItem("sl."+k,JSON.stringify(v));}catch(e){}},
  sget(k,d){try{const v=sessionStorage.getItem("sl."+k);return v==null?d:JSON.parse(v);}catch(e){return d;}},
  sset(k,v){try{sessionStorage.setItem("sl."+k,JSON.stringify(v));}catch(e){}}
};

/* ---------- orari: sempre ora italiana ---------- */
const TZ="Europe/Rome";
const fT=new Intl.DateTimeFormat("it-IT",{timeZone:TZ,hour:"2-digit",minute:"2-digit"});
const fD=new Intl.DateTimeFormat("it-IT",{timeZone:TZ,weekday:"short",day:"numeric",month:"short"});
const fDL=new Intl.DateTimeFormat("it-IT",{timeZone:TZ,weekday:"long",day:"numeric",month:"long"});
SL.fmtTime=d=>{try{return fT.format(new Date(d));}catch(e){return"";}};
SL.fmtDay=d=>{try{return fD.format(new Date(d));}catch(e){return"";}};
SL.fmtDayLong=d=>{try{return fDL.format(new Date(d));}catch(e){return"";}};
/* giorno (AAAAMMGG) nel fuso indicato. Chiamata migliaia di volte: il formattatore si crea una volta per fuso
   (crearlo ogni volta costava mezzo secondo a ogni cambio pagina sul telefono) e i risultati per lo stesso istante si ricordano */
const DKF={},DKC=new Map();
SL.dayKey=(d,tz)=>{const z=tz||TZ,t=new Date(d).getTime(),ck=z+"|"+t;let v=DKC.get(ck);if(v!==undefined)return v;
  const f=DKF[z]||(DKF[z]=new Intl.DateTimeFormat("en-CA",{timeZone:z,year:"numeric",month:"2-digit",day:"2-digit"}));
  const p=f.formatToParts(new Date(t)),g=k=>p.find(x=>x.type===k).value;v=g("year")+g("month")+g("day");
  if(DKC.size>4000)DKC.clear();DKC.set(ck,v);return v;};
SL.addDays=(d,n)=>new Date(new Date(d).getTime()+n*864e5);
SL.relDay=d=>{const k=SL.dayKey(d),t=SL.dayKey(Date.now());if(k===t)return"Oggi";if(k===SL.dayKey(SL.addDays(Date.now(),1)))return"Domani";if(k===SL.dayKey(SL.addDays(Date.now(),-1)))return"Ieri";return SL.fmtDay(d);};
SL.when=d=>SL.relDay(d)+" "+SL.fmtTime(d);
SL.countdown=ms=>{if(ms<=0)return"ora";const s=Math.floor(ms/1000),dd=Math.floor(s/86400),hh=Math.floor(s%86400/3600),mm=Math.floor(s%3600/60);return dd?dd+"g "+hh+"h":hh?hh+"h "+String(mm).padStart(2,"0")+"m":mm+"m "+String(s%60).padStart(2,"0")+"s";};

/* ---------- rete: cache breve, richieste uniche, nessun crash se una fonte cade ---------- */
const cache=new Map(),inflight=new Map();
/* stato delle fonti (pannello "Stato fonti" nelle Impostazioni): per indirizzo del server */
SL.src={};
const hostOf=u=>{try{return new URL(u).host;}catch(e){return"";}};
/* proxy dati (Cloudflare Worker, facoltativo): MotoGP e Superbike senza estensione, su ogni dispositivo */
SL.PROXIED=["api.motogp.pulselive.com","api.pulselive.worldsbk.com","prod-public-api.livescore.com"];
/* versione dei permessi dati dell'estensione: 1 = MotoGP e Superbike, 2 = anche LiveScore (Coppa Davis) */
const EXT_NEED={"prod-public-api.livescore.com":2};
/* indirizzo predefinito del proxy, valido su tutti i dispositivi (vuoto: ognuno lo imposta in ⚙). Istruzioni: proxy/LEGGIMI.md */
SL.DEFAULT_PROXY="";
SL.proxyUrl=()=>{const p=String(SL.settings&&SL.settings.proxy||SL.DEFAULT_PROXY||"").trim();return/^https:\/\//i.test(p)?p.replace(/\/+$/,""):"";};
SL.viaProxy=url=>{const p=SL.proxyUrl(),host=hostOf(url);if(!p||SL.PROXIED.indexOf(host)<0)return url;return(+SL.extData()||0)>=(EXT_NEED[host]||1)?url:p+"/?u="+encodeURIComponent(url);};
/* dati di MotoGP e Superbike disponibili: estensione per PC oppure proxy impostato */
SL.motoData=()=>!!(SL.extData()||SL.proxyUrl());
/* TV SYNC (anti-spoiler): la pagina mostra i dati com'erano N secondi fa, allineati alla diretta in TV.
   Per ogni indirizzo tengo le risposte degli ultimi N secondi e restituisco quella giusta. */
const hist=new Map();
SL.syncMs=()=>Math.max(0,Math.min(90,+(SL.settings&&SL.settings.sync)||0))*1000;
function remember(url,v){const D=SL.syncMs();if(!D){hist.delete(url);return;}
  let H=hist.get(url);if(!H)hist.set(url,H=[]);H.push({t:Date.now(),v});
  const cut=Date.now()-D;let i=0;while(i+1<H.length&&H[i+1].t<=cut)i++;if(i)H.splice(0,i);if(H.length>30)H.splice(0,H.length-30);}
function late(url,v){const D=SL.syncMs();if(!D)return v;const H=hist.get(url);if(!H||!H.length)return v;
  const cut=Date.now()-D;let b=null;for(const e of H){if(e.t<=cut)b=e;else break;}return(b||H[0]).v;}
SL.syncReset=()=>hist.clear();
SL.get=async function(url,opt){
  opt=opt||{};const ttl=opt.ttl==null?8000:opt.ttl,now=Date.now(),c=cache.get(url);
  if(c&&now-c.t<ttl)return late(url,c.v);
  if(inflight.has(url))return inflight.get(url);
  const p=(async()=>{
    const ctl=typeof AbortController!=="undefined"?new AbortController():null;const to=setTimeout(()=>ctl&&ctl.abort(),opt.timeout||15000);
    const host=hostOf(url),real=SL.viaProxy(url),t0=performance.now(),S=SL.src[host]=SL.src[host]||{n:0,e:0};
    try{
      const r=await fetch(real,{signal:ctl?ctl.signal:undefined,cache:"no-store",credentials:"omit"});
      if(!r.ok)throw new Error("HTTP "+r.status);
      const v=await r.json();cache.set(url,{t:Date.now(),v});remember(url,v);
      /* senza rete il service worker restituisce l'ultima risposta salvata: lo dico (sw.js) */
      const off=r.headers.get("X-SL-Offline");if(off)SL.netOffline(+off||0);
      S.ok=true;S.ms=Math.round(performance.now()-t0);S.t=Date.now();S.okT=S.t;S.n++;S.msg="";S.proxy=real!==url;
      if(!off)SL.netOk(url);return late(url,v);
    }catch(e){S.ok=false;S.t=Date.now();S.e++;S.msg=e&&e.name==="AbortError"?"tempo scaduto":(e&&e.message)||"errore";S.proxy=real!==url;
      SL.netErr(url,e);if(c)return late(url,c.v);throw e;}
    finally{clearTimeout(to);inflight.delete(url);}
  })();
  inflight.set(url,p);return p;
};
/* stemma o foto che non si carica: niente icona di immagine rotta (lo spazio resta, la scritta accanto basta) */
document.addEventListener("error",e=>{const t=e.target;if(t&&t.tagName==="IMG"&&!t.dataset.keep)t.style.visibility="hidden";},true);
SL.tryGet=async(url,opt)=>{try{return await SL.get(url,opt);}catch(e){return null;}};
const net={err:0,last:0};
SL.netOk=()=>{net.err=0;if(offT&&navigator.onLine!==false)SL.netBack();};
SL.netErr=(u,e)=>{net.err++;net.last=Date.now();if(net.err===3)SL.toast("Una fonte dati non risponde. Riprovo da solo tra poco.");console.warn("[dati]",u,e&&e.message);};
/* senza rete: barra in alto con l'ora degli ultimi dati salvati; sparisce quando la rete torna */
let offT=0;
SL.netOffline=function(t){if(t&&(!offT||t<offT))offT=t;const b=SL.$("netBar")||(()=>{const x=document.createElement("div");x.id="netBar";x.className="netbar";x.setAttribute("role","status");document.body.appendChild(x);return x;})();
  b.innerHTML='<b>Senza rete</b><span>'+(offT?"Dati salvati alle "+SL.fmtTime(offT)+(SL.dayKey(offT)!==SL.dayKey(Date.now())?" di "+SL.fmtDay(offT):""):"Dati salvati")+'. Si aggiornano da soli quando torna la connessione.</span>';b.hidden=false;
  const tb=SL.$("top");b.style.top=Math.max(8,Math.round(tb&&!tb.hidden?tb.getBoundingClientRect().bottom+8:8))+"px";};
SL.netBack=function(){offT=0;const b=SL.$("netBar");if(b&&!b.hidden){b.hidden=true;SL.toast("Connessione tornata: dati di nuovo in diretta.");SL.timers.forEach(t=>t.now&&t.now());}};
addEventListener("offline",()=>SL.netOffline(0));addEventListener("online",SL.netBack);
SL.ESPN="https://site.api.espn.com/apis/site/v2/sports/";
SL.ESPN2="https://site.api.espn.com/apis/v2/sports/";

/* ---------- aggiornamenti periodici: si fermano a pagina nascosta ---------- */
SL.every=function(fn,ms,opt){
  opt=opt||{};let t=null,stopped=false;
  const run=async()=>{if(stopped)return;if(document.hidden){t=setTimeout(run,1500);return;}
    try{await fn();}catch(e){console.warn(e);}if(!stopped)t=setTimeout(run,Math.max(1000,typeof ms==="function"?ms():ms));};
  if(opt.delay)t=setTimeout(run,opt.delay);else run();
  const h={stop(){stopped=true;clearTimeout(t);},now(){clearTimeout(t);run();}};
  (opt.global?SL.gtimers:SL.timers).push(h);return h;
};
SL.gtimers=[];
SL.clearTimers=()=>{SL.timers.forEach(t=>t.stop());SL.timers=[];(SL.cleanups||[]).forEach(f=>{try{f();}catch(e){}});SL.cleanups=[];};
SL.cleanups=[];SL.onCleanup=f=>SL.cleanups.push(f);

/* ---------- percorso (#/sport?c=..&e=..&d=..) ---------- */
SL.parseHash=()=>{const h=location.hash.replace(/^#\/?/,"");const [p,q]=h.split("?");const sp=new URLSearchParams(q||"");const st={sport:SL.order.indexOf(p)>=0||(SL.sports[p]&&SL.sports[p].page)?p:"home"};sp.forEach((v,k)=>st[k]=v);return st;};
SL.hashOf=st=>{const q=new URLSearchParams();Object.keys(st).forEach(k=>{if(k!=="sport"&&st[k]!=null&&st[k]!=="")q.set(k,st[k]);});const s=q.toString();return"#/"+st.sport+(s?"?"+s:"");};
SL.go=function(patch,replace){
  const st=Object.assign({},patch.sport&&patch.sport!==SL.state.sport?{}:SL.state,patch);
  const h=SL.hashOf(st);if(h===location.hash)return;
  if(replace)history.replaceState(history.state,"",h);else SL.pos.push(h);
  SL.route();
  if(!replace)SL.pos.top(); /* pagina nuova: si parte dall'alto */
};
/* apre la pagina iniziale di uno sport; se ci sei già torna in cima */
SL.goSport=function(s){const h="#/"+s;if(SL.state.sport===s&&location.hash===h){scrollTo({top:0,behavior:"smooth"});return;}
  if(SL.state.sport===s){SL.pos.push(h);SL.route();SL.pos.top();return;}SL.go({sport:s});};
/* aggiorna l'indirizzo senza ridisegnare (es. partita selezionata) */
SL.setQuiet=function(patch){Object.assign(SL.state,patch);history.replaceState(history.state,"",SL.hashOf(SL.state));SL.syncOut();};

/* ---------- ritorno alla posizione ----------
   Tornando indietro (pulsante o gesto del browser) la pagina riprende da dove l'avevi lasciata:
   scorrimento della pagina e delle zone che scorrono da sole (colonne dei giorni, sezioni, tabelle larghe).
   Ogni voce della cronologia ha una chiave; le posizioni restano in sessionStorage, così valgono anche dopo un ricaricamento.
   I dati arrivano dopo: riprovo finché la pagina è abbastanza lunga, e smetto appena tocchi o scorri tu. */
SL.pos=(function(){
  const KEY="sl.pos",INNER="[data-day]>.dbody,.dcols,.card[data-k]>.body,.card[data-k] .scroll";
  let map={},cur=null,uid=0,run=null;
  try{map=JSON.parse(sessionStorage.getItem(KEY)||"{}")||{};}catch(e){}
  try{if("scrollRestoration" in history)history.scrollRestoration="manual";}catch(e){}
  const newKey=()=>Date.now().toString(36)+"."+(uid++);
  const keyNow=()=>{const s=history.state;return s&&typeof s==="object"&&s.slk?s.slk:null;};
  /* zone interne con un nome stabile: giorno, sezione, tipo e numero d'ordine */
  function inner(){const m=document.getElementById("main"),out={},n={};if(!m)return out;
    m.querySelectorAll(INNER).forEach(el=>{const d=el.closest("[data-day]"),c=el.closest(".card[data-k]");
      const b=(d&&d!==el?"d"+d.dataset.day:"")+(c?"c"+c.dataset.k:"")+(el.classList.contains("scroll")?"s":el.classList.contains("dcols")?"x":"b");
      n[b]=(n[b]||0)+1;out[b+n[b]]=el;});return out;}
  function persist(){const k=Object.keys(map);if(k.length>60)k.sort((a,b)=>map[a].t-map[b].t).slice(0,k.length-60).forEach(x=>delete map[x]);
    try{sessionStorage.setItem(KEY,JSON.stringify(map));}catch(e){}}
  function save(){if(!cur||window.isFollower&&window.isFollower())return;const I=inner(),i=[];
    Object.keys(I).forEach(id=>{const el=I[id];if(el.scrollTop>0||el.scrollLeft>0)i.push([id,Math.round(el.scrollTop),Math.round(el.scrollLeft)]);});
    map[cur]={y:Math.round(scrollY),i,t:Date.now()};persist();}
  function stop(){if(!run)return;clearInterval(run.iv);["wheel","touchstart","pointerdown","keydown"].forEach(e=>removeEventListener(e,stop,true));run=null;}
  function restore(p){stop();const t0=Date.now();let last=0,h0=-1;
    const tick=()=>{const H=document.documentElement.scrollHeight,max=H-innerHeight;if(H!==h0){h0=H;last=Date.now();}
      let ok=max>=p.y-2;if(ok&&Math.abs(scrollY-p.y)>1)scrollTo(0,p.y);
      const I=inner();(p.i||[]).forEach(([id,t,l])=>{const el=I[id];
        if(!el||el.scrollHeight-el.clientHeight<t-2||el.scrollWidth-el.clientWidth<l-2){ok=false;return;}
        if(Math.abs(el.scrollTop-t)>1)el.scrollTop=t;if(Math.abs(el.scrollLeft-l)>1)el.scrollLeft=l;});
      /* finito quando tutto è al suo posto e la pagina non cambia più da un attimo; al massimo 6 secondi */
      if(ok&&Date.now()-last>1200)return stop();
      if(Date.now()-t0>6000){if(scrollY<p.y)scrollTo(0,Math.min(p.y,max));stop();}};
    run={iv:setInterval(tick,120)};["wheel","touchstart","pointerdown","keydown"].forEach(e=>addEventListener(e,stop,{capture:true,passive:true}));tick();}
  addEventListener("pagehide",save);
  return{
    /* nuova voce della cronologia (prima salvo dove sei) */
    push(h){save();history.pushState({slk:newKey()},"",h);},
    /* chiamate da SL.route: prima di cambiare pagina e appena la pagina nuova è montata */
    leave(){save();stop();},
    arrive(back,first){let k=keyNow(),fresh=false;if(!k){fresh=true;k=newKey();try{history.replaceState(Object.assign({},history.state||{},{slk:k}),"",location.href);}catch(e){}}
      /* stessa voce ridisegnata (impostazioni, sezione nascosta, aggiornamento automatico): resto dove sono */
      const same=k===cur;cur=k;const p=map[k];
      if((back||same||first)&&p&&(p.y>0||(p.i&&p.i.length)))restore(p);
      else if(back&&fresh&&!first)SL.pos.top(); /* link interno (es. il logo): pagina nuova dall'alto */},
    top(){stop();scrollTo(0,0);},
    stop,map:()=>map
  };
})();

/* ---------- preferiti ---------- */
SL.fav={
  list:SL.store.get("fav",[]),
  key:(sport,kind,id)=>sport+":"+kind+":"+id,
  has(k){return this.list.some(x=>x.k===k);},
  hasName(sport,name){if(!name)return false;const n=SL.norm(name);return this.list.some(x=>x.s===sport&&SL.norm(x.n)===n);},
  toggle(it){const i=this.list.findIndex(x=>x.k===it.k);if(i>=0)this.list.splice(i,1);else this.list.push(it);SL.store.set("fav",this.list);
    document.querySelectorAll('[data-fav="'+CSS.escape(it.k)+'"]').forEach(b=>b.setAttribute("aria-pressed",String(i<0)));
    SL.toast(i<0?"★ "+it.n+" aggiunto ai preferiti":it.n+" tolto dai preferiti");SL.emit("fav");}
};
SL.norm=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().trim();
SL.star=(sport,kind,id,name)=>{const k=SL.fav.key(sport,kind,id);return'<button class="star" type="button" data-fav="'+SL.h(k)+'" data-fn="'+SL.h(name)+'" data-fs="'+sport+'" aria-pressed="'+SL.fav.has(k)+'" aria-label="Preferito: '+SL.h(name)+'" title="Preferito">★</button>';};
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-fav]");if(!b)return;e.preventDefault();e.stopPropagation();SL.fav.toggle({k:b.dataset.fav,n:b.dataset.fn,s:b.dataset.fs});},true);

/* ---------- piccoli eventi interni ---------- */
const bus={};
SL.on=(n,f)=>{(bus[n]=bus[n]||[]).push(f);};
SL.emit=(n,d)=>{(bus[n]||[]).forEach(f=>{try{f(d);}catch(e){console.warn(e);}});};
SL.off=(n,f)=>{bus[n]=(bus[n]||[]).filter(x=>x!==f);};
SL.onPage=(n,f)=>{SL.on(n,f);SL.onCleanup(()=>SL.off(n,f));};

/* ---------- avvisi a schermo (gol, mete, set, sorpassi) ---------- */
SL.settings=Object.assign({style:"pitwall",couch:"auto",alerts:"fav",sound:false},SL.store.get("settings",{}));
SL.saveSettings=()=>SL.store.set("settings",SL.settings);
let audio=null;
function beep(){try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type="triangle";o.frequency.value=880;g.gain.setValueAtTime(.0001,audio.currentTime);g.gain.exponentialRampToValueAtTime(.25,audio.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.5);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.55);}catch(e){}}
const recent=new Map();
SL.alert=function(a){
  /* a: {id, big, title, text, color, important} — important = preferito o Italia */
  if(SL.settings.alerts==="off")return;
  if(SL.settings.alerts==="fav"&&!a.important)return;
  if(window.isFollower&&window.isFollower())return; /* le finestre secondarie non ripetono gli avvisi */
  if(a.id){if(recent.has(a.id)&&Date.now()-recent.get(a.id)<90000)return;recent.set(a.id,Date.now());}
  const el=document.createElement("div");el.className="al sp-"+(a.sport||SL.state.sport||"home");el.style.setProperty("--ac",a.color||"var(--green)");
  el.innerHTML='<span class="big">'+SL.h(a.big||"Live")+'</span><span class="tt">'+(a.icon||a.sport?SL.ico(a.icon||a.sport):"")+SL.h(a.title||"")+'</span><span class="tx">'+SL.h(a.text||"")+'</span>';
  if(a.go){el.style.cursor="pointer";el.addEventListener("click",()=>SL.go(a.go));}
  const box=$("alerts");box.prepend(el);while(box.children.length>4)box.lastChild.remove();
  setTimeout(()=>{el.classList.add("out");setTimeout(()=>el.remove(),450);},a.ms||9000);
  if(SL.settings.sound)beep();
  /* notifiche del sistema (impostazioni → Notifiche): solo quando l'app non si vede, per non ripetere l'avviso a schermo */
  if(SL.settings.push&&document.hidden&&"Notification" in window&&Notification.permission==="granted"){
    const title=(a.big?a.big+" · ":"")+(a.title||"Sport LIVE"),opt={body:a.text||"",tag:a.id||undefined,icon:"img/icona-192.png",badge:"img/icona-192.png"};
    const show=()=>{try{const n=new Notification(title,opt);n.onclick=()=>{window.focus();if(a.go)SL.go(a.go);n.close();};}catch(e){}};
    if(navigator.serviceWorker&&navigator.serviceWorker.getRegistration)navigator.serviceWorker.getRegistration().then(r=>{if(r&&r.showNotification)r.showNotification(title,opt).catch(show);else show();}).catch(show);else show();}
};
/* confronto con il valore precedente: avvisa solo sui cambiamenti, mai al primo caricamento */
const seen=new Map();
SL.track=function(key,val,onChange){const prev=seen.get(key);seen.set(key,val);if(prev!==undefined&&prev!==val)onChange(prev,val);};

/* ---------- messaggio breve ---------- */
let toastT=null;
SL.toast=t=>{const el=$("toast");if(!el)return;el.textContent=t;el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,Math.max(3200,Math.min(9000,String(t).length*55)));};

/* ---------- stile e modalità divano ---------- */
/* telefono: schermo piccolo e dito (il video si apre nell'app o in una nuova scheda, niente finestre appoggiate) */
SL.isPhone=()=>{try{return matchMedia("(pointer:coarse)").matches&&Math.min(screen.width,screen.height)<700;}catch(e){return false;}};
SL.isTVLike=()=>{const ua=navigator.userAgent||"";
  if(/SMART-TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|AFT[A-Z]|CrKey|GoogleTV|Android TV|AppleTV|Viera|Philips|Hisense|VIDAA/i.test(ua))return true;
  const coarse=window.matchMedia&&matchMedia("(pointer:coarse)").matches,big=Math.min(screen.width,screen.height)>=700;
  if(coarse&&big)return true; /* tablet */
  if(/iPad/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1))return true;
  return false;};
SL.couch=()=>SL.settings.couch==="on"||(SL.settings.couch==="auto"&&SL.isTVLike());
/* aspetto chiaro o scuro: segue il sistema (dark-mode.md, nessun interruttore nell'app).
   Restano scuri lo stile «Regia TV» (grafica da TV) e le Smart TV, dove la pagina chiara abbaglierebbe */
SL.isSmartTV=()=>/SMART-TV|SmartTV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|AFT[A-Z]|CrKey|GoogleTV|Android TV|AppleTV|Viera|Philips|Hisense|VIDAA/i.test(navigator.userAgent||"");
SL.light=()=>{try{return SL.settings.style!=="regia"&&!SL.isSmartTV()&&matchMedia("(prefers-color-scheme: light)").matches;}catch(e){return false;}};
SL.applyLook=()=>{const r=document.documentElement;r.dataset.style=SL.settings.style;r.dataset.couch=SL.couch()?"1":"0";
  r.dataset.frame="stadio3d"; /* riquadri: cornice da tabellone + spessore e inclinazione 3D */
  const light=SL.light();r.dataset.scheme=light?"light":"dark";
  const mt=document.querySelector('meta[name="theme-color"]');if(mt)mt.content=light?"#f4f6f9":SL.settings.style==="regia"?"#04060c":"#0f1318"; /* colore della barra del browser: fondo della grafica Equilibrata */};
try{matchMedia("(prefers-color-scheme: light)").addEventListener("change",()=>{SL.applyLook();SL.emit("scheme");});}catch(e){}

/* ---------- estensione per PC ---------- */
SL.ext=()=>document.documentElement.getAttribute("data-f1pw-tv");
SL.extData=()=>document.documentElement.getAttribute("data-pw-dati");
SL.inFrame=(()=>{try{return window.self!==window.top;}catch(e){return true;}})();

/* ---------- navigazione col telecomando (frecce) ---------- */
const FOCUSABLE='button:not([disabled]),a[href],select,input,[tabindex]:not([tabindex="-1"])';
function visible(el){if(!el.offsetParent&&getComputedStyle(el).position!=="fixed")return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0;}
function scope(){const d=document.querySelector("dialog[open]");if(d)return d;const f=document.querySelector(".card.full");if(f)return f;return document.body;}
function moveFocus(dir){
  const cur=document.activeElement&&document.activeElement!==document.body?document.activeElement:null;
  const all=[...scope().querySelectorAll(FOCUSABLE)].filter(visible);
  if(!all.length)return false;
  if(!cur||!scope().contains(cur)){all[0].focus();return true;}
  const a=cur.getBoundingClientRect(),ax=a.left+a.width/2,ay=a.top+a.height/2;
  let best=null,bs=Infinity;
  for(const el of all){if(el===cur)continue;const b=el.getBoundingClientRect(),bx=b.left+b.width/2,by=b.top+b.height/2;
    let dx=bx-ax,dy=by-ay,main,cross;
    if(dir==="right"){if(b.left<a.right-4&&bx<=ax+2)continue;main=dx;cross=Math.abs(dy);}
    else if(dir==="left"){if(b.right>a.left+4&&bx>=ax-2)continue;main=-dx;cross=Math.abs(dy);}
    else if(dir==="down"){if(b.top<a.bottom-4&&by<=ay+2)continue;main=dy;cross=Math.abs(dx);}
    else{if(b.bottom>a.top+4&&by>=ay-2)continue;main=-dy;cross=Math.abs(dx);}
    if(main<=0)continue;
    const overlap=(dir==="left"||dir==="right")?Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)):Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left));
    const sc=main+cross*(overlap>0?0.3:2.2);
    if(sc<bs){bs=sc;best=el;}}
  if(best){best.focus({preventScroll:false});best.scrollIntoView({block:"nearest",inline:"nearest",behavior:"smooth"});return true;}
  return false;
}
document.addEventListener("keydown",e=>{
  const t=e.target,tag=(t&&t.tagName)||"";
  const typing=tag==="INPUT"&&!/checkbox|radio|button/.test(t.type)||tag==="TEXTAREA";
  const k=e.key,code=e.keyCode;
  const back=k==="Escape"||k==="GoBack"||k==="BrowserBack"||code===10009||code===461||(k==="Backspace"&&!typing);
  if(back){
    const m=document.querySelector(".menu");if(m){e.preventDefault();const c=m._c;m.remove();if(c&&c.el){const b=c.el.querySelector(".mbtn");if(b)b.focus({preventScroll:true});}return;}
    const full=document.querySelector(".card.full");if(full){e.preventDefault();SL.ui&&SL.ui.exitFull(full);return;}
    if(document.querySelector("dialog[open]"))return; /* lo chiude il browser */
    if(SL.state.sport!=="home"&&k!=="Escape"){e.preventDefault();SL.go({sport:"home"});}
    return;}
  if(typing||tag==="SELECT")return;
  if((k==="Enter"||k===" ")&&t.getAttribute&&t.getAttribute("role")==="button"&&tag!=="BUTTON"){e.preventDefault();t.click();return;}
  const dir={ArrowRight:"right",ArrowLeft:"left",ArrowDown:"down",ArrowUp:"up"}[k];
  if(dir&&!e.altKey&&!e.ctrlKey&&!e.metaKey){if(moveFocus(dir))e.preventDefault();}
});

/* ---------- sincronizzazione tra finestre (multi-schermo) ---------- */
SL.chan=null;try{SL.chan=new BroadcastChannel("sl-sync");}catch(e){}
window.isFollower=()=>SL.qs.get("follow")==="1";
SL.solo=SL.qs.get("solo")?SL.qs.get("solo").split(",").filter(Boolean):null;
SL.syncOut=()=>{if(!window.isFollower()&&SL.chan)try{SL.chan.postMessage({type:"nav",hash:location.hash});}catch(e){}};
if(SL.chan)SL.chan.onmessage=ev=>{const m=ev.data||{};
  if(m.type==="nav"&&window.isFollower()&&m.hash&&m.hash!==location.hash){history.replaceState(null,"",m.hash);SL.route();}
  if(m.type==="look"){Object.assign(SL.settings,m.settings);SL.applyLook();}
  if(m.type==="ping"&&!window.isFollower())SL.syncOut();
  if(m.type==="closeall"&&window.isFollower())window.close();
  if(m.type==="tvrect"&&window.tvOnRect)window.tvOnRect(m.r);
};

/* ---------- disegno della pagina ---------- */
SL.routeId=0;
SL.route=function(){
  const st=SL.parseHash();SL.state=st;SL.routeId++;
  const back=SL.pos.popping;SL.pos.popping=false;SL.pos.leave();
  SL.clearTimers();
  document.body.dataset.sport=st.sport;
  SL.renderTabs();
  /* contenitori nuovi a ogni pagina: niente ascoltatori rimasti dalla pagina precedente */
  const oldSub=$("subbar"),oldMain=$("main"),sub=oldSub.cloneNode(false),main=oldMain.cloneNode(false);
  /* la copia si porterebbe dietro la disposizione della pagina di prima (due colonne, misure della griglia, posto della barra dei filtri) */
  sub.classList.remove("ingrid");sub.removeAttribute("style");main.classList.remove("mlay","masonry");main.removeAttribute("style");oldMain.replaceWith(main);if(oldSub.isConnected)oldSub.remove();main.before(sub);
  SL.ui.reset(st.sport);
  const mod=SL.sports[st.sport];
  const head=SL.icons.head(st.sport);if(head)sub.appendChild(head);
  SL.icons.credit(st.sport);
  try{mod.mount({st,sub,main});}catch(e){console.error(e);main.innerHTML='<div class="empty" style="grid-column:1/-1">Qualcosa è andato storto in questa sezione. <b>Ricarica la pagina.</b></div>';}
  /* Diretta TV in alto a sinistra: la barra di competizioni e partite le si affianca a destra */
  SL.ui.dock(sub,main);
  if(SL.ui.hscrollIn)SL.ui.hscrollIn(sub);
  if(SL.screens)SL.screens.refresh(); /* schermo singolo, finestra principale o secondaria con più schermi */
  SL.syncOut();
  if(SL.ticker)SL.ticker.page(mod.tickerAs||st.sport);
  document.title=(st.sport==="home"?"Live ora":mod.name)+" · Sport LIVE APP";
  /* indietro/avanti o pagina ricaricata: riprendo la posizione salvata */
  SL.pos.arrive(back,SL.routeId===1);
  /* cambio pagina: lo annuncio ai lettori di schermo senza spostare il fuoco */
  const ann=$("srAnn");if(ann&&SL.routeId>1){ann.textContent="";setTimeout(()=>{ann.textContent="Pagina: "+(st.sport==="home"?"Live ora":mod.name);},60);}
};
SL.liveCount={};
SL.setLive=(sport,n)=>{SL.liveCount[sport]=n;document.querySelectorAll('#tabs [data-s="'+sport+'"] .ln,#bnav [data-s="'+sport+'"] .ln').forEach(b=>{b.textContent=n?String(n):"";});
  /* il numero lo legge anche il lettore di schermo, con la parola che lo spiega */
  const m=SL.sports[sport];if(m)document.querySelectorAll('#tabs [data-s="'+sport+'"],#bnav [data-s="'+sport+'"]').forEach(b=>b.setAttribute("aria-label",m.name+(n?", "+n+(n===1?" evento in diretta":" eventi in diretta"):"")));
  /* i numeri cambiano la larghezza della barra: ricontrollo se i nomi ci stanno */
  clearTimeout(SL.fitT);SL.fitT=setTimeout(()=>SL.fitTabs&&SL.fitTabs(),120);};
const TABSHORT={home:"Live",moto:"Motori"};
SL.renderTabs=function(){
  const t=$("tabs");
  if(!t.children.length){
    /* nome intero e nome corto: sugli schermi meno larghi la barra usa quello corto (e sotto i 1200 px solo l'icona per gli sport non scelti) */
    t.innerHTML=SL.order.map(k=>{const m=SL.sports[k],full=m.tab||m.name,short=TABSHORT[k]||full;return'<button type="button" class="sp-'+k+'" data-s="'+k+'" style="--tabc:'+m.color+'" aria-pressed="false" title="'+SL.h(m.name)+'" aria-label="'+SL.h(m.name)+'">'+SL.ico(k)+'<span class="tl">'+SL.h(full)+'</span>'+(short!==full?'<span class="ts">'+SL.h(short)+'</span>':'')+'<span class="ln"></span></button>';}).join("");
    t.addEventListener("click",e=>{const b=e.target.closest("button");if(b)SL.goSport(b.dataset.s);});
  }
  /* telefono: barra in basso con Live, gli sport scelti e «Altro» (nav.js) */
  t.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.s===SL.state.sport)));
  if(SL.nav)SL.nav.bnav();
  Object.keys(SL.liveCount).forEach(k=>SL.setLive(k,SL.liveCount[k]));
  requestAnimationFrame(SL.fitTabs);
};
/* barra degli sport: se i nomi non ci stanno tutti, gli sport non scelti mostrano solo l'icona (il nome compare passandoci sopra) */
SL.fitTabs=function(){if(matchMedia("(max-width:760px)").matches)return; /* telefono: la barra degli sport è nascosta, niente misure */
  const t=$("tabs");if(!t||!t.offsetParent)return;t.classList.remove("compact","tight");const over=()=>t.scrollWidth>t.clientWidth+2;
  /* prima i numeri delle dirette diventano bollini sopra l'icona; se ancora non basta, solo icone per gli sport non scelti */
  if(over()&&t.querySelector(".ln:not(:empty)"))t.classList.add("tight");
  if(over())t.classList.add("compact");
  const a=t.querySelector('[aria-pressed="true"]');if(a&&t.scrollWidth>t.clientWidth+2)a.scrollIntoView({block:"nearest",inline:"nearest"});};
{let ft=0;addEventListener("resize",()=>{clearTimeout(ft);ft=setTimeout(SL.fitTabs,150);});if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>SL.fitTabs());}

SL.start=function(){
  SL.icons.init();
  /* tastiera: «Vai al contenuto» come primo tasto; zona per gli annunci dei lettori di schermo */
  {const sk=document.createElement("button");sk.type="button";sk.className="skip";sk.textContent="Vai al contenuto";
    sk.addEventListener("click",()=>{const m=$("main");if(m){m.focus();m.scrollIntoView({block:"start"});}});document.body.prepend(sk);
    const an=document.createElement("div");an.id="srAnn";an.className="sr-only";an.setAttribute("role","status");an.setAttribute("aria-live","polite");document.body.appendChild(an);}
  /* altezza della barra in alto: serve a non nascondere sotto di lei il pulsante con il fuoco */
  {const setTop=()=>{const t=$("top");if(t&&!t.hidden)document.documentElement.style.setProperty("--toph",t.offsetHeight+"px");};setTop();addEventListener("resize",setTop);setTimeout(setTop,800);}
  SL.applyLook();
  window.addEventListener("resize",()=>{if(SL.settings.couch==="auto")SL.applyLook();});
  window.addEventListener("popstate",()=>{SL.pos.popping=true;SL.route();});
  window.addEventListener("hashchange",()=>{if(SL.hashOf(SL.parseHash())!==SL.hashOf(SL.state))SL.route();});
  const tick=()=>{const c=$("clock");if(c)c.textContent=SL.fmtDay(Date.now())+" · "+fT.format(new Date());};tick();setInterval(tick,15000);
  SL.ui.init();
  SL.ticker.init();
  if(SL.screens)SL.screens.boot();
  if(window.isFollower()){$("top").hidden=true;try{SL.chan&&SL.chan.postMessage({type:"ping"});}catch(e){}}
  SL.route();
  SL.sports.home.background&&SL.sports.home.background();
  if(window.SLintro)window.SLintro.ready(); /* pagina pronta: la sigla d'apertura può chiudersi */
  /* app installabile e utilizzabile senza rete (sw.js); non nelle finestre secondarie né dentro un riquadro */
  if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")&&!SL.inFrame)
    addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(e=>console.warn("[sw]",e&&e.message)));
  if(navigator.onLine===false)SL.netOffline(0);
};
})();
