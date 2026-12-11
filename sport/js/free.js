/* Sport LIVE APP — DISPOSIZIONE LIBERA (come nell'app F1 Pit Wall)
   - tieni premuto sulla barra in alto (il titolo) di una sezione e trascinala dove vuoi
   - trascina un bordo o un angolo per ingrandirla o rimpicciolirla, con guide di allineamento
   - vale nelle pagine degli sport e nello schermo singolo, su schermi larghi almeno 900 px (computer, tablet, TV);
     sul telefono resta la colonna
   - resta salvata su questo dispositivo, una per pagina; Ctrl+Z annulla; ⋯ → Torna alla griglia
   Le finestre con più schermi seguono la loro griglia: lì non si attiva. */
(function(){
"use strict";
const UI=SL.ui,SC=SL.screens,$=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const F=SL.free={on:false,ctx:null,key:null,items:[],W:0,op:null,undo:[],kb:null,q:0,cv:null,hovR:0,hovE:null};
const load=()=>{const c=SL.store.get("free",{});return c&&typeof c==="object"&&!Array.isArray(c)?c:{};};
let CFG=load();
const save=()=>SL.store.set("free",CFG);
const INT="button,a,input,select,textarea,label,summary,[role=button],[tabindex],.dtag";
const MIN={tv:[320,200],sub:[300,90]};
const CTXN={page:"pagina",sgl:"schermo singolo"};

/* ---------- dove vale ---------- */
/* larghezza della finestra ricordata: leggerla qui (chiamata subito dopo ogni ridisegno) costringeva il browser a reimpaginare */
let VW=innerWidth;addEventListener("resize",()=>{VW=innerWidth;},{passive:true});
function ctxOf(){
  if(VW<900)return null;
  const b=document.body;if(b.classList.contains("solo"))return null;
  if(window.isFollower&&window.isFollower())return null;
  if(!UI.defs||!UI.defs.length||!$("main"))return null;
  return b.classList.contains("sgl")?"sgl":"page";
}
/* una disposizione per pagina: sport + sezioni della pagina (MotoGP e Superbike, NBA ed EuroLega restano separate) */
const keyOf=ctx=>ctx+":"+UI.sport+":"+UI.defs.map(d=>d.k).slice().sort().join(",");
const nameOf=(id,el)=>id==="sub"?"Partite e filtri":(UI.cards[id]?UI.cards[id].def.n:(el.querySelector("h2")||{}).textContent||id);
function itemsFor(ctx){
  const main=$("main"),L=[];if(!ctx||!main)return L;
  const add=el=>{if(!el||el.hidden)return;const id=el.classList.contains("subbar")?"sub":el.dataset.k;if(!id||L.some(i=>i.id===id))return;
    L.push({id,el,name:nameOf(id,el),min:MIN[id]||[220,110]});};
  if(ctx==="sgl"){add(main.querySelector(':scope>.card[data-k="tv"]'));main.querySelectorAll(":scope>.sglz:not([hidden])>*").forEach(add);}
  else main.querySelectorAll(":scope>.card,:scope>.subbar.ingrid").forEach(add);
  return L;
}
const itemOf=(t,list)=>t?list.find(i=>i.el===t||i.el.contains(t)):null;
const bounds=()=>({l:0,r:F.W,t:0});
const gapOf=()=>F.ctx==="sgl"?10:(parseFloat(getComputedStyle($("main")).columnGap)||12);

/* ---------- accendere e spegnere ---------- */
function freeOn(ctx,cap){
  if(F.on)freeOff(true);
  const items=itemsFor(ctx);if(!items.length)return false;
  const main=$("main"),key=keyOf(ctx),sv=CFG[key],y0=scrollY,R={};
  /* fotografa dove sono adesso le sezioni: entrando in libera nulla si sposta */
  if(cap)items.forEach(it=>{const b=it.el.getBoundingClientRect();if(b.width&&b.height)R[it.id]={x:b.left,y:b.top+scrollY,w:b.width,h:b.height};});
  const cv=document.createElement("div");cv.className="freecv";cv.setAttribute("aria-label","Sezioni in disposizione libera");
  F.sp=document.createElement("i");F.sp.className="fr-sp";F.gx=document.createElement("i");F.gx.className="fr-guide fr-gx";F.gy=document.createElement("i");F.gy.className="fr-guide fr-gy";
  F.badge=document.createElement("i");F.badge.className="fr-badge";[F.gx,F.gy,F.badge].forEach(e=>{e.hidden=true;e.setAttribute("aria-hidden","true");});cv.append(F.sp,F.gx,F.gy,F.badge);
  if(ctx==="sgl"){cv.classList.add("fr-scroll");cv.style.gridArea="1 / 1 / -1 / -1";main.appendChild(cv);}
  else{if(UI._ro){UI._ro.disconnect();UI._ro=null;}main.classList.remove("masonry");
    [...main.children].forEach(el=>{el.style.gridRow="";el.style.gridRowEnd="";});main.prepend(cv);}
  F.on=true;F.ctx=ctx;F.key=key;F.items=items;F.cv=cv;
  document.body.classList.add("free");document.body.classList.toggle("free-sgl",ctx==="sgl");
  const o=cv.getBoundingClientRect(),ox=o.left,oy=o.top+scrollY;
  if(ctx!=="sgl"){let b=0;Object.keys(R).forEach(k=>{b=Math.max(b,R[k].y+R[k].h-oy);});if(sv&&sv.R)Object.keys(sv.R).forEach(k=>{b=Math.max(b,sv.R[k].y+sv.R[k].h);});
    cv.style.height=Math.max(b+20,innerHeight-oy-4,240)+"px";}
  F.W=cv.clientWidth;
  const k=sv&&sv.W>0?F.W/sv.W:1;
  items.forEach(it=>{
    const b=R[it.id],s=sv&&sv.R&&sv.R[it.id];
    it.r=cap&&b?{x:b.x-ox,y:b.y-oy,w:b.w,h:b.h,z:0}:s?{x:s.x*k,y:s.y,w:s.w*k,h:s.h,z:s.z||0}:null;
    it.ph=document.createComment("libera "+it.id);it.el.before(it.ph);
    it.el.classList.add("fr-it");cv.appendChild(it.el);
    const g=document.createElement("i");g.className="fr-grip";g.title="Trascina per ridimensionare";g.setAttribute("aria-hidden","true");cv.appendChild(g);it.grip=g;});
  /* sezioni senza posizione salvata: in fila sotto le altre */
  const B=bounds(),G=gapOf();let by=B.t,cx=B.l,rowH=0;
  items.forEach(it=>{if(it.r)by=Math.max(by,it.r.y+it.r.h+G);});
  items.forEach(it=>{if(it.r)return;const w=Math.min(B.r-B.l,Math.max(it.min[0],Math.round((B.r-B.l-G)/2))),hh=Math.max(it.min[1],it.id==="sub"?160:380);
    if(cx>B.l&&cx+w>B.r){cx=B.l;by+=rowH+G;rowH=0;}it.r={x:cx,y:by,w,h:hh,z:0};cx+=w+G;rowH=Math.max(rowH,hh);});
  zNorm();items.forEach(it=>{clampR(it);place(it);});
  fit();if(Math.abs(scrollY-y0)>1)scrollTo(scrollX,y0);
  SL.onCleanup(drop);
  if(window.ResizeObserver){F.ro=new ResizeObserver(()=>{if(F.on&&!F.op)relayout();});F.ro.observe(cv);}
  ui();SL.emit("resize");
  return true;
}
/* la pagina se ne va (nuovo disegno): dimentico lo stato senza toccare la pagina vecchia */
function drop(){if(F.ro){F.ro.disconnect();F.ro=null;}if(!F.on)return;F.on=false;F.ctx=F.key=null;F.items=[];F.op=null;F.kb=null;F.cv=null;document.body.classList.remove("free","free-sgl","fr-moving");ui();}
function freeOff(noLayout){
  if(!F.on)return;
  kbEnd(true);if(F.op)opCancel();
  const ctx=F.ctx,main=$("main");
  F.items.forEach(it=>{const s=it.el.style;s.left=s.top=s.width=s.height=s.zIndex="";it.el.classList.remove("fr-it","fr-lift","fr-kb");if(it.grip)it.grip.remove();
    if(it.ph&&it.ph.isConnected)it.ph.replaceWith(it.el);else if(main)main.appendChild(it.el);});
  if(F.cv)F.cv.remove();
  drop();
  if(noLayout||!main)return;
  if(ctx==="sgl"){if(SC&&SC.relayout)SC.relayout();}
  else UI.pack(main);
  SL.emit("resize");
}
function sync(){
  F.q=0;
  /* durante un trascinamento o con la tastiera non ricompongo nulla */
  if(F.op&&F.op.active||F.kb){relayout();return;}
  const ctx=ctxOf(),key=ctx?keyOf(ctx):null,want=!!(key&&CFG[key]&&CFG[key].on);
  if(F.on&&(F.key!==key||!want)){freeOff();}
  if(want&&!F.on){freeOn(ctx,false);return;}
  if(F.on){
    /* una sezione è comparsa o sparita (dati arrivati, sezione vuota): ricompongo con le posizioni salvate */
    const vis=F.items.filter(i=>!i.el.hidden).map(i=>i.id),extra=itemsFor(ctx).filter(i=>vis.indexOf(i.id)<0);
    if(extra.length||vis.length!==F.items.length){saveCfg();freeOff(true);freeOn(ctx,false);return;}
    relayout();}
  ui();
}
const syncSoon=F.syncSoon=()=>{if(F.q)return;F.q=1;Promise.resolve().then(sync);};
F.off=noLayout=>freeOff(noLayout);
F.sglOn=()=>F.on&&F.ctx==="sgl";

/* ---------- posizione, misura, ordine ---------- */
function place(it){const r=it.r,s=it.el.style;s.left=r.x+"px";s.top=r.y+"px";s.width=r.w+"px";s.height=r.h+"px";s.zIndex=r.z;
  const g=it.grip;if(g){g.style.left=(r.x+r.w-1)+"px";g.style.top=(r.y+r.h-1)+"px";g.style.zIndex=r.z;g.hidden=it.el.hidden;}}
function clampR(it){const r=it.r,B=bounds(),mw=Math.max(80,B.r-B.l);
  r.w=Math.round(Math.min(Math.max(r.w,60),mw));r.h=Math.round(Math.max(r.h,40));
  r.x=Math.round(clamp(r.x,B.l,B.r-r.w));r.y=Math.round(Math.max(B.t,r.y));}
function zNorm(){F.items.slice().sort((a,b)=>(a.r.z||999)-(b.r.z||999)).forEach((i,n)=>{i.r.z=n+1;});}
function front(it){const L=F.items.filter(i=>i!==it).sort((a,b)=>a.r.z-b.r.z);L.push(it);L.forEach((i,n)=>{i.r.z=n+1;place(i);});}
function fit(extra){
  const cv=F.cv;if(!cv)return;let b=0;F.items.forEach(it=>{if(!it.el.hidden)b=Math.max(b,it.r.y+it.r.h);});
  if(F.ctx==="sgl"){cv.style.height="";F.sp.style.top=Math.max(0,b+(extra||0)-1)+"px";return;}
  F.sp.style.top="0px";const top=cv.getBoundingClientRect().top;
  cv.style.height=Math.max(b+20+(extra||0),innerHeight-(top+scrollY)-4,240)+"px";
}
function relayout(){
  if(!F.on||!F.cv)return;const W=F.cv.clientWidth;
  if(W>0&&Math.abs(W-F.W)>1){const k=W/F.W;F.items.forEach(it=>{it.r.x*=k;it.r.w*=k;});F.W=W;}
  if(!F.op)F.items.forEach(it=>{clampR(it);place(it);});
  fit(F.op?260:0);
}
F.relayout=relayout;
function rects(){const R={};F.items.forEach(it=>{const r=it.r;R[it.id]={x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.w),h:Math.round(r.h),z:r.z};});return R;}
/* salvo anche le sezioni che adesso sono nascoste (senza dati): quando tornano, tornano al loro posto */
function saveCfg(){if(!F.on)return;const old=CFG[F.key]&&CFG[F.key].R||{},k=CFG[F.key]&&CFG[F.key].W>0?F.W/CFG[F.key].W:1,R={};
  Object.keys(old).forEach(id=>{const s=old[id];R[id]={x:Math.round(s.x*k),y:s.y,w:Math.round(s.w*k),h:s.h,z:s.z};});
  Object.assign(R,rects());CFG[F.key]={on:true,W:Math.round(F.W),R};save();}
function push(s){if(!s)return;F.undo.push(s);if(F.undo.length>40)F.undo.shift();}
const snap0=()=>F.on?{key:F.key,kind:"rects",W:F.W,R:rects()}:{key:keyOf(ctxOf()),kind:"grid"};
function forget(key,noUndo){
  if(!noUndo&&F.on&&F.key===key)push(snap0());
  delete CFG[key];save();
  if(F.on&&F.key===key)freeOff();
  ui();
}
const canUndo=()=>{const c=ctxOf();if(!c)return false;const k=keyOf(c);return F.undo.some(s=>s.key===k);};
function undo(){
  const c=ctxOf();if(!c)return;const k=keyOf(c);
  let i=-1;for(let j=F.undo.length-1;j>=0;j--)if(F.undo[j].key===k){i=j;break;}
  if(i<0){SL.toast("Niente da annullare.");return;}
  const s=F.undo.splice(i,1)[0];
  if(s.kind==="grid"){forget(k,true);SL.toast("Annullato: le sezioni sono tornate nella griglia automatica.");return;}
  CFG[k]={on:true,W:s.W,R:s.R};save();freeOff(true);freeOn(c,false);SL.toast("Ultima modifica annullata.");
}

/* ---------- guide, misura, aggancio ---------- */
function guides(gx,gy){
  if(!F.gx)return;F.gx.hidden=gx==null;F.gy.hidden=gy==null;
  if(gx!=null){F.gx.style.left=Math.round(gx)+"px";F.gx.style.height=Math.max(F.cv.scrollHeight,F.cv.offsetHeight)+"px";}
  if(gy!=null)F.gy.style.top=Math.round(gy)+"px";
}
function badge(it){const b=F.badge,r=it.r;b.hidden=false;b.textContent=Math.round(r.w)+" × "+Math.round(r.h);b.style.left=(r.x+r.w-6)+"px";b.style.top=(r.y+r.h-6)+"px";}
function targets(it,ax){
  const B=bounds(),g=gapOf(),T=ax==="x"?[B.l,B.r]:[B.t];
  F.items.forEach(i=>{if(i===it||i.el.hidden)return;const o=i.r;if(ax==="x")T.push(o.x,o.x+o.w,o.x-g,o.x+o.w+g);else T.push(o.y,o.y+o.h,o.y-g,o.y+o.h+g);});
  return T;
}
function snapTo(edges,T,thr){let best=null;if(!thr)return null;
  edges.forEach(e=>T.forEach(t=>{const d=t-e;if(Math.abs(d)<=thr&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,t};}));return best;}
function pt(cx,cy){const b=F.cv.getBoundingClientRect();return{x:cx-b.left+F.cv.scrollLeft,y:cy-b.top+F.cv.scrollTop};}

/* ---------- bordi: dove si può ridimensionare ---------- */
const NOHIT=".top,.menu,dialog,.toast,.alerts,.fr-grip,.fr-badge,#frPill,.bnav,.ticker,.updbar";
function hit(x,y,touch,list){
  const tin=touch?12:4,tout=touch?10:7,cn=touch?24:14;
  const t=document.elementFromPoint(x,y);
  if(!t||(t.closest&&t.closest(NOHIT)))return null;
  const under=itemOf(t,list);
  const test=it=>{const b=it.el.getBoundingClientRect();if(!b.width||!b.height)return null;
    const dl=x-b.left,dr=b.right-x,dt=y-b.top,db=b.bottom-y;
    if(dl<-tout||dr<-tout||dt<-tout||db<-tout)return null;
    const nr=v=>v<=tin&&v>=-tout;
    let v=nr(dt)?"n":nr(db)?"s":"",h=nr(dl)?"w":nr(dr)?"e":"";
    if(v&&!h){if(dl<cn)h="w";else if(dr<cn)h="e";}
    if(h&&!v){if(dt<cn)v="n";else if(db<cn)v="s";}
    if(!v&&!h)return null;
    return{it,dir:v+h,dist:Math.min(Math.abs(dl),Math.abs(dr),Math.abs(dt),Math.abs(db))};};
  /* vale il bordo della sezione sotto il puntatore, oppure di una sezione che le sta davanti */
  const z=it=>F.on&&it.r?it.r.z:0;
  let best=null;list.forEach(it=>{if(under&&it!==under&&z(it)<=z(under))return;const r=test(it);if(r&&(!best||r.dist<best.dist||(r.dist===best.dist&&z(r.it)>z(best.it))))best=r;});
  return best;
}

/* ---------- trascinamento: spostare e ridimensionare ---------- */
function barOf(t,list){
  const hd=t.closest(".card>header");if(hd){const it=itemOf(hd,list);return it&&it.el===hd.parentElement?it:null;}
  const sb=t.closest(".subbar");if(sb){const it=itemOf(sb,list);return it&&it.id==="sub"?it:null;}
  /* Diretta TV (solo lo schermo, senza barra del titolo): in libera si sposta trascinando lo schermo */
  if(F.on){const st=t.closest('.card[data-k="tv"] .tvstage');if(st){const it=itemOf(st,list);return it&&it.el.dataset.k==="tv"?it:null;}}
  return null;
}
function down(e){
  if(F.op||e.isPrimary===false)return;
  if(e.pointerType==="mouse"&&e.button!==0)return;
  const t=e.target;if(!t||!t.closest||t.closest(".menu,dialog,#frPill"))return;
  if(F.kb&&!F.kb.it.el.contains(t))kbEnd();
  const ctx=ctxOf(),touch=e.pointerType!=="mouse";if(!ctx)return;
  if(t.classList.contains("fr-grip")){const it=F.items.find(i=>i.grip===t);if(it){e.preventDefault();e.stopPropagation();opNew("resize",it.id,"se",e,0);}return;}
  const list=F.on?F.items:itemsFor(ctx);
  const hh=hit(e.clientX,e.clientY,touch,list);
  if(hh){if(!touch){e.preventDefault();e.stopPropagation();}
    /* col mouse: in libera parte subito; dalla griglia solo quando il puntatore si muove (un clic resta un clic) */
    if(touch)opNew("resize",hh.it.id,hh.dir,e,320,10);else if(F.on)opNew("resize",hh.it.id,hh.dir,e,0);else opNew("resize",hh.it.id,hh.dir,e,0x7fffffff,0,3);
    return;}
  const it=barOf(t,list);if(!it)return;
  const inter=t.closest(INT),onInter=!!(inter&&it.el.contains(inter)&&inter!==it.el);
  /* sui pulsanti della barra e col dito: tieni premuto; col mouse sul resto della barra basta trascinare */
  if(touch||onInter)opNew("move",it.id,"",e,onInter?450:380,10,0);
  else opNew("move",it.id,"",e,350,0,5);
}
function opNew(type,id,dir,e,hold,cancelD,dragD){
  const op={type,id,dir,pid:e.pointerId,touch:e.pointerType!=="mouse",cx:e.clientX,cy:e.clientY,x0:e.clientX,y0:e.clientY,active:false,lp:false,alt:e.altKey,shift:e.shiftKey,cancelD:cancelD||8,dragD:dragD||0};
  F.op=op;
  if(!hold){opGo();return;}
  if(hold<1e9)op.timer=setTimeout(()=>{if(F.op===op&&!op.active){op.lp=true;opGo();if(op.touch&&navigator.vibrate)try{navigator.vibrate(12);}catch(_){}}},hold);
}
function opGo(){
  const op=F.op;if(!op||op.active)return;clearTimeout(op.timer);
  const ctx=ctxOf();if(!ctx){F.op=null;return;}
  const key=keyOf(ctx),snap=F.on&&F.key===key?snap0():{key,kind:"grid"};
  if(!(F.on&&F.key===key)){F.op=null;const ok=freeOn(ctx,true);F.op=op;if(!ok){F.op=null;return;}}
  const it=F.items.find(i=>i.id===op.id);if(!it){F.op=null;return;}
  op.it=it;op.active=true;op.snap=snap;op.r0=Object.assign({},it.r);op.p0=pt(op.cx,op.cy);op.moved=false;
  op.tx=targets(it,"x");op.ty=targets(it,"y");
  front(it);it.el.classList.add("fr-lift");
  document.body.classList.add("fr-moving");document.body.dataset.frop=op.type==="move"?"move":op.dir;
  delete document.documentElement.dataset.frc;
  try{document.documentElement.setPointerCapture(op.pid);}catch(_){}
  if(op.type==="resize")badge(it);
  requestAnimationFrame(tick);
}
function move(e){
  const op=F.op;
  if(!op){if(e.pointerType==="mouse"&&!e.buttons)hoverQ(e);return;}
  if(e.pointerId!==op.pid)return;
  op.cx=e.clientX;op.cy=e.clientY;op.alt=e.altKey;op.shift=e.shiftKey;
  if(!op.active){const d=Math.hypot(op.cx-op.x0,op.cy-op.y0);if(op.dragD&&d>op.dragD)opGo();else if(!op.dragD&&d>op.cancelD)opCancel();return;}
  if(e.cancelable)e.preventDefault();
  apply();
}
function apply(){
  const op=F.op;if(!op||!op.active)return;
  const it=op.it,r=it.r,r0=op.r0,m=it.min,B=bounds(),p=pt(op.cx,op.cy),dx=p.x-op.p0.x,dy=p.y-op.p0.y,thr=op.alt?0:(op.touch?12:8);
  if(Math.abs(dx)+Math.abs(dy)>3)op.moved=true;
  let gx=null,gy=null;
  if(op.type==="move"){
    let x=r0.x+dx,y=r0.y+dy;
    const sx=snapTo([x,x+r0.w],op.tx,thr),sy=snapTo([y,y+r0.h],op.ty,thr);
    if(sx){x+=sx.d;gx=sx.t;}if(sy){y+=sy.d;gy=sy.t;}
    r.x=clamp(x,B.l,B.r-r.w);r.y=Math.max(B.t,y);
  }else{
    const d=op.dir,E=d.indexOf("e")>=0,Wd=d.indexOf("w")>=0,S=d.indexOf("s")>=0,N=d.indexOf("n")>=0;
    let w=r0.w+(E?dx:Wd?-dx:0),hh=r0.h+(S?dy:N?-dy:0);
    if(op.shift&&(E||Wd)&&(S||N)){const a=r0.w/r0.h;if(Math.abs(w/r0.w-1)>Math.abs(hh/r0.h-1))hh=w/a;else w=hh*a;}
    else{
      if(E){const s=snapTo([r0.x+w],op.tx,thr);if(s){w+=s.d;gx=s.t;}}
      if(Wd){const s=snapTo([r0.x+r0.w-w],op.tx,thr);if(s){w-=s.d;gx=s.t;}}
      if(S){const s=snapTo([r0.y+hh],op.ty,thr);if(s){hh+=s.d;gy=s.t;}}
      if(N){const s=snapTo([r0.y+r0.h-hh],op.ty,thr);if(s){hh-=s.d;gy=s.t;}}
    }
    w=Math.max(Math.min(m[0],B.r-B.l),w);hh=Math.max(m[1],hh);
    let x=r0.x,y=r0.y;
    if(Wd){x=r0.x+r0.w-w;if(x<B.l){w-=B.l-x;x=B.l;}}else if(x+w>B.r)w=B.r-x;
    if(N){y=r0.y+r0.h-hh;if(y<B.t){hh-=B.t-y;y=B.t;}}
    r.x=x;r.y=y;r.w=w;r.h=hh;
  }
  r.x=Math.round(r.x);r.y=Math.round(r.y);r.w=Math.round(r.w);r.h=Math.round(r.h);
  place(it);guides(gx,gy);if(op.type==="resize")badge(it);
  fit(op.type==="move"||op.dir.indexOf("s")>=0?260:0);
}
/* vicino al bordo dello schermo la pagina scorre da sola */
function tick(){
  const op=F.op;if(!op||!op.active||!F.cv)return;
  const sgl=F.ctx==="sgl",cv=F.cv;let top=0,bot=innerHeight;
  if(sgl){const b=cv.getBoundingClientRect();top=b.top;bot=b.bottom;}else{const tp=document.querySelector(".top");if(tp)top=tp.getBoundingClientRect().bottom;}
  const E=46,y=op.cy;let v=0;
  if(y>bot-E)v=Math.min(20,(y-(bot-E))/2.2);else if(y<top+E&&(sgl?cv.scrollTop>0:scrollY>0))v=-Math.min(20,((top+E)-y)/2.2);
  if(v){if(sgl)cv.scrollTop+=v;else scrollBy(0,v);apply();}
  requestAnimationFrame(tick);
}
function up(e){const op=F.op;if(!op||e.pointerId!==op.pid)return;if(!op.active){opCancel();return;}opEnd(e.type==="pointercancel");}
function opCancel(){const op=F.op;if(!op)return;clearTimeout(op.timer);if(op.active){opEnd(true);return;}F.op=null;}
function opEnd(cancel){
  const op=F.op;F.op=null;if(!op)return;clearTimeout(op.timer);
  try{document.documentElement.releasePointerCapture(op.pid);}catch(_){}
  document.body.classList.remove("fr-moving");delete document.body.dataset.frop;
  guides(null,null);if(F.badge)F.badge.hidden=true;
  if(op.it)op.it.el.classList.remove("fr-lift");
  if(op.lp||op.moved)eatClick();
  if(cancel&&op.it){Object.assign(op.it.r,op.r0);place(op.it);}
  if(!op.moved||cancel){
    /* nessuno spostamento: se la libera era partita adesso si torna com'era */
    if(op.snap&&op.snap.kind==="grid")freeOff();else{saveCfg();fit();}
    return;
  }
  push(op.snap);saveCfg();fit();tip();
  if(op.type==="resize")SL.emit("resize");
}
function eatClick(){const f=ev=>{ev.stopPropagation();ev.preventDefault();off();},off=()=>{clearTimeout(tm);window.removeEventListener("click",f,true);},tm=setTimeout(off,120);window.addEventListener("click",f,true);}
function tip(){
  if(SL.store.get("freeTip",0))return;SL.store.set("freeTip",1);
  SL.toast("Disposizione libera: sposti dalla barra del titolo, ridimensioni dai bordi. Ctrl+Z annulla; per tornare alla griglia usa ⊞ GRIGLIA in basso a destra.");
}
function hoverQ(e){
  F.hovE=e;if(F.hovR)return;
  F.hovR=requestAnimationFrame(()=>{F.hovR=0;const ev=F.hovE,ctx=ctxOf();let d="";
    if(ctx&&!F.op)try{const hh=hit(ev.clientX,ev.clientY,false,F.on?F.items:itemsFor(ctx));if(hh)d=hh.dir;}catch(_){}
    const de=document.documentElement;if(d){if(de.dataset.frc!==d)de.dataset.frc=d;}else if(de.dataset.frc)delete de.dataset.frc;});
}
document.addEventListener("pointerdown",down,true);
addEventListener("pointermove",move,{capture:true,passive:false});
addEventListener("pointerup",up,true);
addEventListener("pointercancel",up,true);
document.addEventListener("touchmove",e=>{if(F.op&&F.op.active&&e.cancelable)e.preventDefault();},{passive:false});
document.addEventListener("contextmenu",e=>{if(F.op)e.preventDefault();},true);
document.addEventListener("dragstart",e=>{if(F.op)e.preventDefault();},true);
document.documentElement.addEventListener("mouseleave",()=>{delete document.documentElement.dataset.frc;});

/* ---------- tastiera: frecce per spostare, Maiusc+frecce per ridimensionare, Ctrl+Z per annullare ---------- */
function kbStart(c){
  const ctx=ctxOf();if(!ctx)return;const key=keyOf(ctx);
  let it=F.on&&F.key===key?itemOf(c.el,F.items):null,snap;
  if(it)snap=snap0();else{snap={key,kind:"grid"};if(!freeOn(ctx,true))return;it=itemOf(c.el,F.items);if(!it){freeOff();return;}}
  F.kb={it,snap,changed:false};it.el.classList.add("fr-kb");front(it);
  try{it.el.scrollIntoView({block:"nearest"});}catch(_){}
  SL.toast(it.name+": frecce per spostare · Maiusc+frecce per ridimensionare · Alt per passi di 1 px · Invio o Esc per finire.");
}
function kbEnd(silent){
  const kb=F.kb;if(!kb)return;F.kb=null;kb.it.el.classList.remove("fr-kb");
  if(kb.changed){push(kb.snap);saveCfg();if(!silent)SL.toast(kb.it.name+": nuova posizione salvata.");}
  else if(!silent&&kb.snap.kind==="grid")freeOff();
}
document.addEventListener("keydown",e=>{
  if(F.op&&F.op.active&&e.key==="Escape"){e.preventDefault();e.stopPropagation();opEnd(true);return;}
  const kb=F.kb;
  if(kb){
    const A={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(A){e.preventDefault();e.stopPropagation();const st=e.altKey?1:10,r=kb.it.r,m=kb.it.min;
      if(e.shiftKey){r.w=Math.max(m[0],r.w+A[0]*st);r.h=Math.max(m[1],r.h+A[1]*st);}else{r.x+=A[0]*st;r.y+=A[1]*st;}
      clampR(kb.it);place(kb.it);fit();kb.changed=true;return;}
    if(e.key==="Enter"||e.key==="Escape"||e.key==="Tab"){e.preventDefault();e.stopPropagation();kbEnd();return;}
  }
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&(e.key==="z"||e.key==="Z")){
    const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;
    if(!canUndo())return;e.preventDefault();e.stopPropagation();undo();
  }
},true);

/* ---------- menu ⋯ delle sezioni ---------- */
F.menuPrep=function(c,m){
  const ctx=ctxOf(),it=ctx?itemOf(c.el,F.on?F.items:itemsFor(ctx)):null;if(!it)return;
  const on=F.on&&F.key===keyOf(ctx),own=it.el===c.el;
  /* in libera la misura si cambia dai bordi: via S/M/L */
  if(on&&own)m.querySelectorAll("[data-sz]").forEach(b=>b.remove());
  m.classList.add("fr-mn");
  m.insertAdjacentHTML("beforeend",'<span class="fr-mh">Disposizione libera</span>'+
    (on?'':'<button type="button" data-fr="start" title="Sposta e ridimensiona le sezioni come vuoi">✥ Libera</button>')+
    '<button type="button" data-fr="kb" title="Sposta e ridimensiona con le frecce">⌨ Tastiera</button>'+
    (on?'<button type="button" data-fr="front">▲ Davanti</button>':'')+
    (on||canUndo()?'<button type="button" data-fr="undo"'+(canUndo()?'':' aria-disabled="true"')+'>↶ Annulla</button>':'')+
    (on?'<button type="button" data-fr="reset" title="Torna alla griglia automatica">⊞ Griglia</button>':''));
};
F.act=function(v,c){
  const ctx=ctxOf();
  if(!ctx){SL.toast(innerWidth<900?"La disposizione libera serve uno schermo largo almeno 900 px: computer, tablet in orizzontale o TV.":"Qui le sezioni seguono la griglia della finestra: usa ⋯ per cambiare la misura.");return;}
  const key=keyOf(ctx);
  if(v==="kb"&&c){kbStart(c);return;}
  if(v==="undo"){if(canUndo())undo();else SL.toast("Niente da annullare.");return;}
  if(v==="start"){if(F.on&&F.key===key){SL.toast("La disposizione libera è già attiva: sposta le sezioni dalla barra del titolo, ridimensionale dai bordi.");return;}
    if(freeOn(ctx,true)){push({key,kind:"grid"});saveCfg();SL.toast("Disposizione libera attiva: sposta le sezioni dalla barra del titolo e ridimensionale dai bordi o dall'angolo. Ctrl+Z annulla.");}return;}
  if(!F.on)return;
  if(v==="front"&&c){const it=itemOf(c.el,F.items);if(it){front(it);saveCfg();SL.toast(it.name+" in primo piano.");}return;}
  if(v==="reset"){forget(F.key);SL.toast("Griglia automatica ripristinata ("+CTXN[ctx]+"). Ctrl+Z per riavere la tua disposizione.");}
};

/* ---------- pastiglia in basso a destra quando la libera è attiva: annulla e torna alla griglia ---------- */
const pill=document.createElement("div");pill.id="frPill";pill.hidden=true;pill.setAttribute("role","toolbar");pill.setAttribute("aria-label","Disposizione libera");
pill.innerHTML='<span class="fr-pl" title="Sposti dalla barra del titolo, ridimensioni dai bordi o dall\'angolo">✥ Libera</span><button type="button" data-fr="undo" title="Annulla l\'ultima modifica (Ctrl+Z)">↶ Annulla</button><button type="button" data-fr="reset" title="Torna alla griglia automatica">⊞ Griglia</button>';
document.body.appendChild(pill);
pill.addEventListener("click",e=>{const b=e.target.closest("[data-fr]");if(b)F.act(b.dataset.fr,null);});
function ui(){
  const ctx=ctxOf();
  document.body.classList.toggle("free-ok",!!ctx);
  pill.hidden=!F.on;const u=pill.querySelector('[data-fr="undo"]');if(u)u.setAttribute("aria-disabled",String(!canUndo()));
  const cand=F.on?F.items:itemsFor(ctx);
  document.querySelectorAll(".fr-cand").forEach(el=>{if(!cand.some(i=>i.el===el))el.classList.remove("fr-cand");});
  cand.forEach(i=>i.el.classList.add("fr-cand"));
}

/* ---------- Schermi: terza scelta "Disposizione libera" ---------- */
(function(){const opts=document.querySelector("#dlgScr .scr-opts");if(!opts)return;
  const b=document.createElement("button");b.type="button";b.className="scr-opt";b.id="scrOptFree";
  b.innerHTML='<svg viewBox="0 0 160 96" aria-hidden="true"><rect class="il-fr" x="2" y="2" width="156" height="80" rx="7"/><rect class="il-a" x="12" y="10" width="62" height="38" rx="3"/><rect class="il-b" x="82" y="10" width="66" height="22" rx="3"/><rect class="il-b" x="96" y="38" width="52" height="36" rx="3"/><rect class="il-a" x="12" y="54" width="76" height="20" rx="3"/><path d="M126 50l8 8m0-8v8h-8" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>'+
    '<b>Disposizione libera</b><span>Sposta ogni sezione dove vuoi tenendo premuta la barra del titolo e ridimensionala dai bordi, come nell\'app F1.</span><em>PC, tablet e TV</em>';
  opts.appendChild(b);
  b.addEventListener("click",()=>{const d=$("dlgScr");if(d&&d.open)d.close();setTimeout(()=>F.act("start",null),60);});
})();

/* ---------- aggancio al resto dell'app ---------- */
if(SC){
  const _r=SC.refresh;SC.refresh=function(){if(F.on)freeOff(true);const r=_r.apply(this,arguments);syncSoon();return r;};
  /* applicando un preset dello schermo singolo si torna alla sua disposizione organizzata */
  const go=$("sglGo");if(go)go.addEventListener("click",()=>{const k="sgl:"+UI.sport+":"+UI.defs.map(d=>d.k).slice().sort().join(",");
    if(CFG[k]){if(F.on&&F.key===k)push(snap0());delete CFG[k];save();}},true);
}
SL.on("resize",syncSoon);
addEventListener("resize",syncSoon);
})();
