// Finestra agganciata della Diretta TV (lato estensione).
// Apre il servizio (es. Prime Video) in una finestra a sé, della misura del riquadro, e la sposta quando l'app lo chiede:
// l'app non può farlo da sola dopo che nella finestra si è caricato un altro sito. Il sito resta aperto «da solo»
// (non dentro l'app), così l'accesso al tuo account funziona normalmente.
// Un'app = una finestra. Si chiude quando l'app la chiude, quando chiudi o ricarichi la pagina dell'app.
chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "tvwin" || !port.sender || port.sender.id !== chrome.runtime.id) return;
  let winId = null, hidden = false, last = null, busy = Promise.resolve();
  const say = t => { try { port.postMessage({ t }); } catch (e) {} };
  const box = r => ({ left: r.x, top: r.y, width: Math.max(320, r.w), height: Math.max(200, r.h) });
  const onRemoved = id => { if (id === winId) { winId = null; say("closed"); } };
  chrome.windows.onRemoved.addListener(onRemoved);
  // una richiesta alla volta, nell'ordine in cui arrivano. Se una non riesce: se la finestra non c'è più lo dico all'app (che allora apre la finestra da sola)
  const run = f => { busy = busy.then(f).catch(async () => {
    const ok = winId !== null && await chrome.windows.get(winId).then(() => true, () => false);
    if (!ok) { winId = null; say("closed"); } }); };
  port.onMessage.addListener(m => {
    if (!m || typeof m.t !== "string" || m.t === "ping") return;
    if (m.t === "open") run(async () => {
      if (!/^https:\/\//i.test(m.url || "") || !m.r) return;
      if (winId !== null) { const old = winId; winId = null; await chrome.windows.remove(old).catch(() => {}); }
      // se il riquadro è in parte fuori dallo schermo Chrome rifiuta la posizione: la apro comunque, poi la sposto
      const w = await chrome.windows.create(Object.assign({ url: m.url, type: "popup", focused: true }, box(m.r)))
        .catch(() => chrome.windows.create({ url: m.url, type: "popup", focused: true, width: box(m.r).width, height: box(m.r).height }));
      winId = w.id; last = m.r; hidden = false; say("opened");
      // alcune versioni di Chrome aprono la finestra con la misura predefinita: la rimetto subito come il riquadro
      await chrome.windows.update(winId, box(m.r)).catch(() => {});
    });
    else if (winId === null) return;
    else if (m.t === "move" && m.r) run(async () => { last = m.r; if (!hidden && winId !== null) await chrome.windows.update(winId, box(m.r)); });
    else if (m.t === "front") run(async () => { if (!hidden && winId !== null) await chrome.windows.update(winId, { focused: true }); });
    else if (m.t === "hide") run(async () => { if (!hidden && winId !== null) { hidden = true; await chrome.windows.update(winId, { state: "minimized" }); } });
    else if (m.t === "show") run(async () => {
      if (m.r) last = m.r; if (!hidden || winId === null) return; hidden = false;
      await chrome.windows.update(winId, { state: "normal" });
      if (last) await chrome.windows.update(winId, Object.assign({ focused: true }, box(last)));
    });
    else if (m.t === "close") run(async () => { const id = winId; winId = null; if (id !== null) await chrome.windows.remove(id).catch(() => {}); });
  });
  port.onDisconnect.addListener(() => {
    chrome.windows.onRemoved.removeListener(onRemoved);
    if (winId !== null) { chrome.windows.remove(winId).catch(() => {}); winId = null; }
  });
});
