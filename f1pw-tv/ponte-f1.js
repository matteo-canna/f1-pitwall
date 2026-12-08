// Ponte fra la pagina dell'app e tempi-f1.js (vale anche dentro la sezione F1 di Sport LIVE, che è un riquadro).
// Accetta solo messaggi della pagina stessa e li inoltra all'estensione; non legge altro della pagina.
document.documentElement.setAttribute("data-pw-f1lt", "1");
const ports = new Map();
window.addEventListener("message", ev => {
  if (ev.source !== window || !ev.data || typeof ev.data.pwF1lt !== "string") return;
  const { pwF1lt: cmd, id, d } = ev.data; if (typeof id !== "string") return;
  if (cmd === "open" && !ports.has(id)) {
    let port;
    try { port = chrome.runtime.connect({ name: "f1lt" }); } catch (e) { window.postMessage({ pwF1ltIn: "closed", id, code: 1011, reason: "estensione non raggiungibile" }, location.origin); return; }
    ports.set(id, port);
    port.onMessage.addListener(m => { if (m.t === "open") window.postMessage({ pwF1ltIn: "open", id }, location.origin);
      else if (m.t === "msg") window.postMessage({ pwF1ltIn: "msg", id, d: m.d }, location.origin);
      else if (m.t === "closed") { ports.delete(id); window.postMessage({ pwF1ltIn: "closed", id, code: m.code, reason: m.reason }, location.origin); } });
    port.onDisconnect.addListener(() => { if (ports.has(id)) { ports.delete(id); window.postMessage({ pwF1ltIn: "closed", id, code: 1006, reason: "estensione disconnessa" }, location.origin); } });
  } else if (cmd === "send" && typeof d === "string") { const p = ports.get(id); if (p) p.postMessage({ t: "send", d }); }
  else if (cmd === "close") { const p = ports.get(id); if (p) { ports.delete(id); try { p.postMessage({ t: "close" }); p.disconnect(); } catch (e) {} } }
});
