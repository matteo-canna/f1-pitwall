// Tempi ufficiali F1 in diretta per F1 Pit Wall e Sport LIVE APP.
// La pagina non può fare da sola il primo passaggio del collegamento (il browser lo blocca dagli altri siti):
// lo fa l'estensione, poi apre il canale dei tempi e passa i messaggi alla pagina così come arrivano.
// Si collega solo a livetiming.formula1.com e solo su richiesta delle pagine dell'app (ponte-f1.js).
const BASE = "https://livetiming.formula1.com/signalrcore";

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "f1lt" || !port.sender || port.sender.id !== chrome.runtime.id) return;
  let ws = null, closed = false;
  const say = m => { try { port.postMessage(m); } catch (e) {} };
  const end = (code, reason) => { if (closed) return; closed = true; say({ t: "closed", code: code || 1000, reason: reason || "" }); try { port.disconnect(); } catch (e) {} };
  (async () => {
    let token = "";
    try {
      // primo passaggio: assegna il server e l'identificativo del collegamento (e il cookie che tiene sullo stesso server)
      const r = await fetch(BASE + "/negotiate?negotiateVersion=1", { method: "POST", credentials: "include", cache: "no-store" });
      if (!r.ok) throw new Error("negotiate HTTP " + r.status);
      const j = await r.json(); token = j.connectionToken || j.connectionId || "";
    } catch (e) { end(1011, "negotiate: " + (e && e.message || e)); return; }
    if (closed) return;
    try { ws = new WebSocket(BASE.replace(/^https/, "wss") + (token ? "?id=" + encodeURIComponent(token) : "")); }
    catch (e) { end(1011, "websocket: " + (e && e.message || e)); return; }
    ws.onopen = () => say({ t: "open" });
    ws.onmessage = async e => { let d = e.data; if (typeof d !== "string") d = await new Response(d).text(); say({ t: "msg", d }); };
    ws.onerror = () => {};
    ws.onclose = e => end(e.code, e.reason);
  })();
  port.onMessage.addListener(m => {
    if (!m) return;
    if (m.t === "send" && typeof m.d === "string" && ws && ws.readyState === 1) ws.send(m.d);
    if (m.t === "close") { closed = true; try { ws && ws.close(); } catch (e) {} }
  });
  port.onDisconnect.addListener(() => { closed = true; try { ws && ws.close(); } catch (e) {} });
});
