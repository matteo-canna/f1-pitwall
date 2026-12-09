/* Sport LIVE APP — service worker
   - l'app si apre anche senza rete (pagina, stili e script salvati alla prima visita)
   - i dati (ESPN, LiveScore, F1…) arrivano sempre dalla rete; se la rete manca, l'ultima risposta salvata,
     segnata con l'intestazione X-SL-Offline (l'ora in cui era stata salvata) così l'app lo dice chiaramente
   - niente salvataggi di dirette TV, immagini di altri siti o del telecomando */
const V="1.64";
const STATIC="sl-static-"+V,DATA="sl-data",FONTS="sl-fonts";
const DATA_HOSTS=/^(site\.api\.espn\.com|site\.web\.api\.espn\.com|sports\.core\.api\.espn\.com|prod-public-api\.livescore\.com|api\.jolpi\.ca|api\.openf1\.org|feeds\.incrowdsports\.com|live\.euroleague\.net|api\.motogp\.pulselive\.com|api\.pulselive\.worldsbk\.com|[\w-]+\.[\w-]+\.workers\.dev)$/;
const FONT_HOSTS=/^(fonts\.googleapis\.com|fonts\.gstatic\.com)$/;
const MAX_DATA=320;

self.addEventListener("install",e=>{e.waitUntil((async()=>{
  const c=await caches.open(STATIC);
  try{const r=await fetch("./",{cache:"no-store"});if(r.ok){const t=await r.clone().text();await c.put("./",r);
    /* stili e script della versione appena pubblicata (con ?v=) */
    const urls=[...t.matchAll(/(?:href|src)="((?:js\/)?[\w.-]+\.(?:css|js)\?v=[^"]+)"/g)].map(m=>m[1]);
    await Promise.all(urls.concat(["manifest.webmanifest","img/icona-192.png","img/icona.svg"]).map(u=>c.add(u).catch(()=>{})));}}catch(err){}
  await self.skipWaiting();})());});

self.addEventListener("activate",e=>{e.waitUntil((async()=>{
  const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith("sl-static-")&&k!==STATIC).map(k=>caches.delete(k)));
  await self.clients.claim();})());});

async function trim(c){const k=await c.keys();if(k.length>MAX_DATA)await Promise.all(k.slice(0,k.length-MAX_DATA+40).map(x=>c.delete(x)));}

/* dati: prima la rete; senza rete l'ultima risposta salvata */
async function data(req){const c=await caches.open(DATA);
  try{const r=await fetch(req);
    if(r.ok&&(r.type==="cors"||r.type==="basic")){const copy=r.clone(),b=await copy.blob();
      const h=new Headers(copy.headers);h.set("X-SL-Saved",String(Date.now()));
      c.put(req.url,new Response(b,{status:copy.status,statusText:copy.statusText,headers:h})).then(()=>trim(c)).catch(()=>{});}
    return r;
  }catch(err){const m=await c.match(req.url);if(!m)throw err;
    const h=new Headers(m.headers);h.set("X-SL-Offline",h.get("X-SL-Saved")||"1");
    return new Response(await m.blob(),{status:m.status,statusText:m.statusText,headers:h});}}

/* pagina: prima la rete (così una versione nuova arriva subito), senza rete quella salvata */
async function page(req){const c=await caches.open(STATIC);
  try{const r=await fetch(req);if(r.ok)c.put("./",r.clone()).catch(()=>{});return r;}
  catch(err){return(await c.match(req,{ignoreSearch:true}))||(await c.match("./"))||Response.error();}}

/* stili, script e icone: con ?v= non cambiano mai, quindi prima la copia salvata */
async function asset(req,name){const c=await caches.open(name);const m=await c.match(req);if(m)return m;
  const r=await fetch(req);if((r.ok&&(r.type==="basic"||r.type==="cors"))||(name===FONTS&&r.type==="opaque"))c.put(req,r.clone()).catch(()=>{});return r;}

self.addEventListener("fetch",e=>{const req=e.request;if(req.method!=="GET")return;
  let u;try{u=new URL(req.url);}catch(err){return;}
  if(req.mode==="navigate"&&u.origin===location.origin){e.respondWith(page(req));return;}
  if(u.origin===location.origin){
    if(u.searchParams.has("vc"))return; /* controllo della versione nuova: sempre dalla rete */
    if(/\.(css|js|png|jpg|webp|svg|webmanifest)$/.test(u.pathname)&&u.pathname.indexOf("/sport/")>=0){e.respondWith(asset(req,STATIC).catch(()=>fetch(req)));return;}
    return;}
  if(FONT_HOSTS.test(u.hostname)){e.respondWith(asset(req,FONTS).catch(()=>fetch(req)));return;}
  if(DATA_HOSTS.test(u.hostname)){e.respondWith(data(req));return;}
});
