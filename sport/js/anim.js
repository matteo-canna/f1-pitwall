/* Animazioni con Motion (motion.dev, js/vendor/motion-14.14.0.js).
   Solo rifinitura: se Motion non c'è o l'utente ha chiesto «Riduci movimento», l'app è identica a prima.
   1. cambio pagina: le sezioni entrano dal basso una dopo l'altra
   2. dati arrivati: il contenuto prende il posto delle sagome grigie con una dissolvenza
   3. elenchi di partite: le righe compaiono in sequenza la prima volta
   4. tocco su pulsanti, filtri e barra in basso: piccola pressione
   5. risultato che cambia: il numero rimbalza ed è evidenziato un attimo */
(function(){
  const M=window.Motion;if(!M||!M.animate)return;
  const rm=matchMedia("(prefers-reduced-motion: reduce)");
  const off=()=>rm.matches||document.documentElement.dataset.motion==="off";
  const {animate,stagger}=M;
  const EASE=[.22,1,.36,1];
  let main=document.getElementById("main");if(!main)return;
  /* a fine animazione si tolgono gli stili lasciati da Motion: una trasformazione rimasta su una sezione
     romperebbe la Diretta TV a tutto schermo e la disposizione libera */
  const clean=(els,props)=>()=>[].concat(els).forEach(e=>props.forEach(p=>{e.style[p]="";}));

  /* 1. ingresso delle sezioni a ogni cambio di pagina */
  let lastRoute=-1;
  function enter(){
    if(off()||SL.routeId===lastRoute)return;lastRoute=SL.routeId;
    const els=[...main.children].filter(e=>!e.hidden&&e.offsetParent!==null).slice(0,12);
    if(!els.length)return;
    animate(els,{opacity:[0,1],transform:["translateY(14px)","translateY(0)"]},{duration:.42,ease:EASE,delay:stagger(.045)}).then(clean(els,["opacity","transform"]));
    /* rete di sicurezza: se l'animazione viene interrotta (sezione nascosta o ridisegnata) gli stili si tolgono lo stesso */
    setTimeout(clean(els,["opacity","transform"]),420+45*els.length+150);
  }

  /* 2. sagome grigie → dati */
  const wasSkel=new WeakSet();
  function bodyChanged(body){
    if(off())return;
    const sk=body.querySelector(":scope > .loading.sk");
    if(sk){wasSkel.add(body);return;}
    if(!wasSkel.has(body))return;wasSkel.delete(body);
    animate(body,{opacity:[0,1]},{duration:.3,ease:"easeOut"}).then(clean(body,["opacity"]));
    const rows=body.querySelectorAll(".mrow, tbody tr, .crl > *, .feed li");
    if(rows.length){const r=[...rows].slice(0,14);animate(r,{opacity:[0,1],transform:["translateY(6px)","translateY(0)"]},{duration:.3,ease:EASE,delay:stagger(.025)}).then(clean(r,["opacity","transform"]));setTimeout(clean(r,["opacity","transform"]),300+25*r.length+150);}
  }

  /* 5. risultato che cambia */
  const SCORE=".score, .sc, [data-score]"; /* solo risultati: non i marcatori (.sc1) né l'orologio */
  const seen=new WeakMap();
  function scoreCheck(el){
    const t=el.textContent.trim(),p=seen.get(el);seen.set(el,t);
    if(p==null||p===t||off()||!/\d/.test(t))return;
    animate(el,{transform:["scale(1)","scale(1.18)","scale(1)"]},{duration:.5,ease:EASE}).then(clean(el,["transform"]));
    animate(el,{backgroundColor:["rgba(255,90,95,.35)","rgba(255,90,95,0)"]},{duration:1.4,ease:"easeOut"}).then(clean(el,["backgroundColor"]));
  }
  function scanScores(root){(root.matches&&root.matches(SCORE)?[root]:[]).concat([...(root.querySelectorAll?root.querySelectorAll(SCORE):[])]).forEach(scoreCheck);}

  const mo=new MutationObserver(ms=>{
    let routeish=false;const bodies=new Set();
    for(const m of ms){
      if(m.target===main&&m.addedNodes.length)routeish=true;
      const t=m.target.nodeType===1?m.target:m.target.parentElement;if(!t)continue;
      const b=t.closest(".card > .body, .card .body");if(b)bodies.add(b);
      const s=t.closest(SCORE);if(s)scoreCheck(s);
      m.addedNodes.forEach(n=>{if(n.nodeType===1)scanScores(n);});
    }
    if(routeish)requestAnimationFrame(enter);
    bodies.forEach(bodyChanged);
  });
  const watch=()=>{mo.disconnect();mo.observe(main,{childList:true,subtree:true,characterData:true});scanScores(main);};
  watch();
  /* a ogni cambio pagina l'app mette un #main nuovo al posto del vecchio: si segue quello nuovo */
  new MutationObserver(()=>{const m=document.getElementById("main");if(m&&m!==main){main=m;watch();requestAnimationFrame(enter);}})
    .observe(main.parentElement,{childList:true});

  /* 4. pressione sui comandi */
  /* delega sul documento: vale anche per i pulsanti creati dopo */
  const SEL=".chip, .bnav a, .bnav button, .tabs button, .mbtn, .daynav button, .seg2 button, .sptile, .hsp, .hspoff, .mrow, .star";
  document.addEventListener("pointerdown",e=>{
    if(off()||e.button>0)return;const el=e.target.closest&&e.target.closest(SEL);if(!el)return;
    /* le righe e le caselle larghe si abbassano appena: su 350 px anche il 4% sembra un salto */
    const big=el.offsetWidth>200;animate(el,{scale:big?.985:.96},{type:"spring",stiffness:600,damping:30});
    const up=()=>{animate(el,{scale:1},{type:"spring",stiffness:500,damping:22}).then(clean(el,["scale","transform"]));removeEventListener("pointerup",up);removeEventListener("pointercancel",up);};
    addEventListener("pointerup",up);addEventListener("pointercancel",up);
  },{passive:true});
})();
