// Finestra agganciata della Diretta TV (lato pagina). Vale solo nella pagina principale dell'app.
// L'app chiede di aprire, spostare, nascondere o chiudere la finestra del servizio; questo file inoltra le richieste
// a finestre-tv.js, che le esegue. Non legge altro della pagina.
if (window.top === window) {
  document.documentElement.setAttribute("data-pw-tvwin", "1");
  let port = null, ping = null;
  const back = t => window.postMessage({ pwTvWinIn: t }, location.origin);
  const conn = () => {
    if (port) return port;
    port = chrome.runtime.connect({ name: "tvwin" });
    port.onMessage.addListener(m => { if (m && typeof m.t === "string") back(m.t); });
    port.onDisconnect.addListener(() => { port = null; clearInterval(ping); ping = null; back("closed"); });
    // un segnale ogni 20 secondi tiene sveglia l'estensione finché la finestra è aperta
    ping = setInterval(() => { try { port && port.postMessage({ t: "ping" }); } catch (e) {} }, 20000);
    return port;
  };
  const OPS = ["open", "move", "front", "hide", "show", "close"];
  const num = v => (Number.isFinite(+v) ? Math.round(+v) : 0);
  window.addEventListener("message", ev => {
    if (ev.source !== window || !ev.data || typeof ev.data.pwTvWin !== "string") return;
    const t = ev.data.pwTvWin; if (OPS.indexOf(t) < 0) return;
    if (t !== "open" && !port) return;
    const r = ev.data.r && typeof ev.data.r === "object" ? { x: num(ev.data.r.x), y: num(ev.data.r.y), w: num(ev.data.r.w), h: num(ev.data.r.h) } : null;
    const url = typeof ev.data.url === "string" ? ev.data.url : "";
    if (t === "open" && !/^https:\/\//i.test(url)) return;
    try { conn().postMessage({ t, url, r }); } catch (e) { port = null; back("closed"); }
  });
}
