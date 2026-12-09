/* NeoStudio · neo-sync.js — "Tocar juntos"
   Sincroniza el play entre los dispositivos de la banda (SongDraft, NeoTune…).
   Cómo funciona:
   1. Cada dispositivo que toca "Tocar juntos" entra a la misma sala en tiempo real
      (Supabase Realtime, canal secreto del estudio, o una sala con nombre).
   2. Los dispositivos se mandan "pings" para medir la diferencia entre sus relojes.
   3. Quien da play no dice "toca ya": dice "todos empiezan en el instante X"
      (1,5 s en el futuro). Cada dispositivo convierte X a su propio reloj y
      agenda el sonido con el reloj de audio, así la demora de internet no importa.
   4. Quien llega tarde entra en el compás correcto. Quien detiene, detiene a todos.

   Uso:
     NeoSync.iniciar({
       cliente: function(){ return clienteSupabase },   // obligatorio (puede devolver una Promise)
       app: "SongDraft", nombre: "Juan – batería",
       caja: elemento,                      // donde se dibuja el panel
       claseBoton: "sm",                    // clase para los botones del panel
       alActivar: function(){},             // se llama dentro del toque (desbloquear audio)
       alTocar: function(estado, inicioReloj){},  // otro dispositivo dio play
       alParar: function(){},               // otro dispositivo detuvo
       sonando: function(){ return bool }
     })
     NeoSync.activo()                    -> true si está en una sala
     NeoSync.tocar(estado[, mismo])      -> inicioReloj (ms, reloj local). Avisa a todos.
     NeoSync.parar()                     -> avisa a todos que se detuvo
     NeoSync.aAudio(inicioReloj, ctx)    -> tiempo del AudioContext en que debe sonar
*/
(function () {
  var ANTICIPO = 1500;      // ms entre el play y el arranque común
  var o = {}, sb = null, canal = null, sala = null, yo = rid(), on = false, conectado = false;
  var pares = {};           // id -> {n, app, m:[{rtt,off,ts}], visto}
  var ultimo = null, lider = null, offUsado = 0, timerPing = 0, nPing = 0, caja = null, el = {};

  function rid() { return Math.random().toString(36).slice(2, 10); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function sesgo() { return +(window.__neoSyncSesgo || 0); }   // solo para pruebas
  function reloj() { return performance.timeOrigin + performance.now() + sesgo(); }
  function ajuste() { return +(ls("neo_sync_ajuste") || 0); }

  /* ---------- Reloj: diferencia con cada dispositivo ---------- */
  function offDe(id) {     // reloj del otro − mi reloj (ms), con la medición de menor demora
    var p = pares[id]; if (!p || !p.m.length) return null;
    // la medición con menos demora es la más exacta (como hace NTP)
    var b = p.m[0]; p.m.forEach(function (x) { if (x.rtt < b.rtt) b = x; });
    return b;
  }
  function precision() {
    var peor = 0, alguno = false;
    for (var id in pares) { var b = offDe(id); if (b) { alguno = true; peor = Math.max(peor, b.rtt / 2); } }
    return alguno ? Math.round(peor) : null;
  }
  function ping() { enviar({ k: "ping", t0: reloj() }); }
  function cicloPing() {
    clearTimeout(timerPing); if (!on) return;
    ping(); nPing++;
    timerPing = setTimeout(cicloPing, nPing < 16 ? 250 : 10000);   // 16 rápidos al entrar, luego cada 10 s
    // olvida dispositivos que ya no responden
    var ahora = Date.now();
    for (var id in pares) if (ahora - pares[id].visto > 20000) delete pares[id];
    pintar();
  }

  /* ---------- Mensajes ---------- */
  function enviar(m) {
    if (!canal) return;
    m.de = yo;
    try { canal.send({ type: "broadcast", event: "s", payload: m }); } catch (e) { }
  }
  function par(id) { return pares[id] || (pares[id] = { n: "", app: "", m: [], visto: Date.now() }); }
  function recibir(m) {
    if (!m || m.de === yo || !on) return;
    if (m.para && m.para !== yo) return;
    var p = par(m.de); p.visto = Date.now();
    if (m.n) p.n = m.n; if (m.app) p.app = m.app;
    if (m.k === "ping") { enviar({ k: "pong", para: m.de, t0: m.t0, t1: reloj(), n: o.nombre, app: o.app }); return; }
    if (m.k === "pong") {
      var t2 = reloj(), rtt = t2 - m.t0;
      if (rtt < 0 || rtt > 5000) return;
      p.m.push({ rtt: rtt, off: m.t1 - (m.t0 + t2) / 2, ts: Date.now() });
      if (p.m.length > 30) p.m.shift();
      pintar(); return;
    }
    if (m.k === "hola") { ping(); if (lider === yo && ultimo && o.sonando && o.sonando()) enviar({ k: "play", para: m.de, at: ultimo.at, e: ultimo.e }); return; }
    if ((m.k === "play" || m.k === "stop") && !mismaFamilia(m.app)) return;   // NeoPads y el metrónomo (SongDraft/NeoTune) no se mezclan
    if (m.k === "u") { if (mismaFamilia(m.app) && o.alMensaje) { try { o.alMensaje(m.d, m.de); } catch (e) { } } return; }   // mensajes sueltos de la app (ediciones en vivo)
    if (m.k === "play") { llegaPlay(m); return; }
    if (m.k === "stop") { cancelarEntrada(); lider = null; ultimo = null; if (o.alParar) o.alParar(); aviso((p.n || "Otro dispositivo") + " detuvo"); return; }
  }
  function familia(a) { return a === "NeoPads" ? "pads" : "metro"; }
  function mismaFamilia(a) { return !a || !o.app || familia(a) === familia(o.app); }
  function llegaPlay(m) {
    var hecho = false;
    function seguir() {
      if (hecho) return; hecho = true;
      var b = offDe(m.de), at = m.at - (b ? b.off : 0);
      lider = m.de; ultimo = { at: m.at, e: m.e }; offUsado = b ? b.off : 0;
      var quien = (pares[m.de] && pares[m.de].n) || "Otro dispositivo";
      aviso("▶ " + quien + " dio play" + (b ? "" : " (reloj aún sin medir)"));
      if (o.alTocar) o.alTocar(m.e || {}, at);
    }
    if (offDe(m.de)) seguir();
    else { ping(); var n = 0, w = setInterval(function () { n++; if (offDe(m.de) || n > 8) { clearInterval(w); seguir(); } }, 100); }
  }

  /* ---------- Sala ---------- */
  async function salaEstudio() {
    try {
      var r = await sb.from("neo_docs").select("data").eq("key", "sala-sync").maybeSingle();
      if (!r.error && r.data && r.data.data && r.data.data.token) return r.data.data.token;
      var tok = rid() + rid() + rid();
      var w = await sb.from("neo_docs").insert({ key: "sala-sync", vis: "banda", data: { token: tok }, rev: 1 }).select("data");
      if (!w.error && w.data && w.data.length) return w.data[0].data.token;
      r = await sb.from("neo_docs").select("data").eq("key", "sala-sync").maybeSingle();
      if (!r.error && r.data && r.data.data && r.data.data.token) return r.data.data.token;
    } catch (e) { }
    return null;
  }
  function limpia(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40); }

  var entrando = false;
  async function entrar() {
    if (entrando || on) return false;
    entrando = true;
    try { return await entrar2(); } finally { entrando = false; }
  }
  async function entrar2() {
    estado("Conectando…");
    try { sb = o.cliente && await o.cliente(); } catch (e) { sb = null; }
    if (!sb || !sb.channel) { estado("No hay conexión con la nube. Revisa tu internet."); return false; }
    estado("Buscando la sala del estudio…");
    var manual = limpia(ls("neo_sync_sala"));
    var nombreSala = null;
    if (!manual) { var t = await salaEstudio(); if (t) nombreSala = "neo-sync-" + t; }
    if (!nombreSala) {
      if (!manual) {
        manual = limpia(prompt("No encontré la sala del estudio (este dispositivo no ha entrado con el código del estudio).\n\nEscribe un nombre de sala y usa el MISMO en los otros dispositivos:", ""));
        if (!manual) { estado(""); return false; }
        ls("neo_sync_sala", manual);
      }
      nombreSala = "neo-sync-m-" + manual;
    }
    sala = nombreSala; on = true; conectado = false;
    canal = sb.channel(sala, { config: { broadcast: { self: false, ack: false }, presence: { key: yo } } });
    canal.on("broadcast", { event: "s" }, function (x) { recibir(x && x.payload); });
    canal.on("presence", { event: "sync" }, function () {
      try { var st = canal.presenceState(); for (var k in st) { if (k === yo) continue; var d = st[k][0] || {}; var p = par(k); p.n = d.n || p.n; p.app = d.app || p.app; p.visto = Date.now(); } } catch (e) { }
      pintar();
    });
    canal.subscribe(function (s) {
      if (s === "SUBSCRIBED") {
        conectado = true;
        try { canal.track({ n: o.nombre || "", app: o.app || "" }); } catch (e) { }
        enviar({ k: "hola", n: o.nombre, app: o.app }); nPing = 0; cicloPing();
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") { conectado = false; estado("⚠ No se pudo conectar a la sala · reintentando"); }
      else if (s === "CLOSED") conectado = false;
      pintar();
    });
    ls("neo_sync_on", "1");
    return true;
  }
  function salir() {
    on = false; conectado = false; clearTimeout(timerPing);
    try { if (canal) { canal.untrack && canal.untrack(); sb.removeChannel ? sb.removeChannel(canal) : canal.unsubscribe(); } } catch (e) { }
    canal = null; pares = {}; lider = null; ultimo = null; ls("neo_sync_on", "0"); pintar();
  }

  /* ---------- Panel ---------- */
  function css() {
    if (document.getElementById("neo-sync-css")) return;
    var s = document.createElement("style"); s.id = "neo-sync-css";
    s.textContent = ".neo-sync{margin-top:10px;padding:10px 12px;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:12px;font-size:14px}" +
      ".neo-sync .ns-f{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.neo-sync .ns-b.on{background:#d9a441;border-color:#d9a441;color:#14110a;font-weight:700}" +
      ".neo-sync .ns-e{opacity:.8;font-size:13px;margin-top:6px;min-height:1.2em}.neo-sync .ns-l{font-size:13px;margin-top:4px;opacity:.9}" +
      ".neo-sync .ns-a{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:13px}.neo-sync .ns-a input{flex:1;min-width:90px}" +
      ".neo-sync .ns-c{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:13px;cursor:pointer}.neo-sync .ns-c input{width:20px;height:20px;margin:0;accent-color:#d9a441}.neo-sync[data-on='0'] .ns-c{display:none}" +
      ".neo-sync .ns-a b{min-width:62px;text-align:right;font-variant-numeric:tabular-nums}.neo-sync[data-on='0'] .ns-a,.neo-sync[data-on='0'] .ns-l,.neo-sync[data-on='0'] .ns-x{display:none}" +
      "#neo-sync-toque{position:fixed;inset:0;z-index:90;background:rgba(10,10,12,.88);display:flex;align-items:center;justify-content:center;padding:20px}" +
      "#neo-sync-toque button{font-family:inherit;font-weight:700;font-size:20px;line-height:1.3;padding:22px 28px;border-radius:16px;border:0;background:#d9a441;color:#14110a;max-width:340px}";
    document.head.appendChild(s);
  }
  function construir() {
    css(); caja = o.caja; if (!caja) return;
    var c = o.claseBoton || "";
    caja.classList.add("neo-sync");
    caja.innerHTML = '<div class="ns-f"><button class="ns-b ' + c + '" type="button">🔗 Tocar juntos</button>' +
      '<button class="ns-x ' + c + '" type="button" title="Cambiar de sala">Sala…</button></div>' +
      '<div class="ns-e" role="status"></div><div class="ns-l"></div>' +
      '<label class="ns-c"><input type="checkbox"> Click de entrada (2 compases antes de arrancar)</label>' +
      '<label class="ns-a" title="Si este dispositivo suena tarde (por ejemplo con parlante Bluetooth), mueve a la izquierda; si suena antes, a la derecha.">Ajuste fino <small>(− si suena tarde)</small><input type="range" min="-300" max="300" step="5"><b></b></label>';
    el.b = caja.querySelector(".ns-b"); el.x = caja.querySelector(".ns-x"); el.e = caja.querySelector(".ns-e");
    el.l = caja.querySelector(".ns-l"); el.a = caja.querySelector(".ns-a input"); el.av = caja.querySelector(".ns-a b");
    el.c = caja.querySelector(".ns-c input"); el.c.checked = ls("neo_sync_conteo") === "1";
    el.c.onchange = function () { ls("neo_sync_conteo", this.checked ? "1" : "0"); };
    el.a.value = ajuste();
    el.a.oninput = function () { ls("neo_sync_ajuste", this.value); pintar(); };
    el.b.onclick = async function () {
      if (on) { salir(); estado("Este dispositivo toca solo"); return; }
      if (o.alActivar) try { o.alActivar(); } catch (e) { }
      await entrar();
    };
    el.x.onclick = function () {
      var v = prompt("Nombre de la sala (el mismo en todos los dispositivos).\nDéjalo vacío para usar la sala del estudio:", ls("neo_sync_sala") || "");
      if (v === null) return;
      ls("neo_sync_sala", limpia(v)); salir(); entrar();
    };
    pintar();
  }
  var avisoTxt = "", avisoT = 0;
  function aviso(t) { avisoTxt = t; avisoT = Date.now(); pintar(); setTimeout(pintar, 4100); }
  var estTxt = "";
  function estado(t) { estTxt = t; pintar(); }
  function pintar() {
    if (!caja) return;
    caja.dataset.on = on ? "1" : "0";
    el.b.classList.toggle("on", on);
    el.b.textContent = on ? "🔗 Tocando juntos · salir" : "🔗 Tocar juntos";
    var aj = ajuste(); el.av.textContent = (aj > 0 ? "+" : "") + aj + " ms";
    var lst = [], n = 0;
    for (var id in pares) { n++; lst.push((pares[id].n || "Sin nombre") + (pares[id].app ? " · " + pares[id].app : "")); }
    var pr = precision();
    var t;
    if (!on) t = estTxt || "Toca para que el play de un dispositivo arranque a todos";
    else if (!conectado) t = estTxt || "Conectando a la sala…";
    else t = (Date.now() - avisoT < 4000 && avisoTxt) ? avisoTxt :
      (n ? "✓ Conectado con " + n + (n === 1 ? " dispositivo" : " dispositivos") + (pr !== null ? " · reloj medido (red " + pr + " ms)" : " · midiendo reloj…") : "✓ En la sala · esperando a los demás") +
      (ls("neo_sync_sala") ? " · sala «" + ls("neo_sync_sala") + "»" : "");
    el.e.textContent = t;
    el.l.textContent = lst.length ? lst.join(" — ") : "";
  }

  /* ---------- iOS: si el audio está bloqueado, pedir un toque ---------- */
  function pedirToque(fn) {
    var v = document.getElementById("neo-sync-toque"); if (v) v.remove();
    v = document.createElement("div"); v.id = "neo-sync-toque";
    v.innerHTML = '<button type="button">▶ Toca para entrar al ritmo de la banda</button>';
    document.body.appendChild(v);
    v.querySelector("button").onclick = function () { v.remove(); fn(); };
  }

  /* ---------- Tiempo común → tiempo de audio ---------- */
  function aAudio(inicio, ac) {
    // si manda otro dispositivo y el reloj se midió mejor después del play, se corrige aquí
    var b = lider && lider !== yo ? offDe(lider) : null;
    if (b) inicio += offUsado - b.off;
    var perf = inicio - sesgo() - performance.timeOrigin + ajuste();
    var ts = null; try { ts = ac.getOutputTimestamp && ac.getOutputTimestamp(); } catch (e) { }
    if (ts && ts.contextTime > 0 && ts.performanceTime > 0) return ts.contextTime + (perf - ts.performanceTime) / 1000;
    var lat = (ac.outputLatency || 0) + (ac.baseLatency || 0);
    return ac.currentTime + (perf - performance.now()) / 1000 - lat;
  }

  function tocar(e, mismo) {   // mismo: reusar un arranque aún pendiente (cambio de tempo justo después del play)
    if (!on) return null;
    var nuevo = !ultimo;   // play desde cero (no un cambio de tempo mientras suena)
    if (mismo && ultimo && ultimo.e && ultimo.e.ci) e.ci = ultimo.e.ci;
    else if (nuevo && ls("neo_sync_conteo") === "1") e.ci = conteoDe(e);
    var at = mismo && mismo > reloj() + 250 ? mismo : reloj() + ANTICIPO + (e.ci ? e.ci.n * e.ci.ms : 0);
    lider = yo; ultimo = { at: at, e: e };
    enviar({ k: "play", at: at, e: e, n: o.nombre, app: o.app });
    aviso(e.ci ? "▶ Click de entrada: " + e.ci.n + " golpes" : "▶ Arrancan todos en 1,5 s");
    return at;
  }
  function mensaje(d) { if (!on || !canal) return false; enviar({ k: "u", d: d, app: o.app }); return true; }
  function parar() { cancelarEntrada(); if (!on) return; lider = null; ultimo = null; enviar({ k: "stop", n: o.nombre, app: o.app }); }

  /* ---------- Click de entrada: 2 compases antes del arranque común ---------- */
  function conteoDe(e) {
    var sg = String((e.modo === "rit" && e.r && e.r.s) || e.sig || "4/4").split("/"), n = +sg[0] || 4, ocho = sg[1] === "8";
    var bpm = Math.max(20, Math.min(320, +e.bpm || 100));
    // x/4: un golpe por negra · x/8: un golpe por corchea (el BPM marca la negra con puntillo)
    return { n: 2 * n, pb: n, ms: ocho ? 60000 / bpm / 3 : 60000 / bpm };
  }
  var entradaNodos = [], entradaT = [];
  function cancelarEntrada() {
    entradaNodos.forEach(function (x) { try { x.stop(); } catch (e) { } }); entradaNodos = [];
    entradaT.forEach(clearTimeout); entradaT = [];
  }
  // La app la llama al arrancar con un instante común (inicio = el mismo que usa para el ritmo)
  function entrada(ac, inicio) {
    cancelarEntrada();
    var ci = ultimo && ultimo.e && ultimo.e.ci; if (!ci || !ac) return;
    for (var k = 0; k < ci.n; k++) {
      var tw = inicio - (ci.n - k) * ci.ms, ta = aAudio(tw, ac);
      if (ta < ac.currentTime + .01) continue;   // si entró tarde, se salta lo que ya pasó
      var fuerte = k % ci.pb === 0;
      try {
        var o2 = ac.createOscillator(), g = ac.createGain();
        o2.frequency.value = fuerte ? 1500 : 1000;
        g.gain.setValueAtTime(.0001, ta); g.gain.exponentialRampToValueAtTime(fuerte ? .5 : .3, ta + .002); g.gain.exponentialRampToValueAtTime(.0001, ta + .07);
        o2.connect(g); g.connect(ac.destination); o2.start(ta); o2.stop(ta + .09); entradaNodos.push(o2);
      } catch (e) { }
      (function (num) { entradaT.push(setTimeout(function () { aviso("Entrada… " + num + " / " + ci.n); if (o.alPulso) o.alPulso((num - 1) % ci.pb === 0); }, Math.max(0, (ta - ac.currentTime) * 1000))); })(k + 1);
    }
  }

  function iniciar(op) {
    o = op || {};
    construir();
    // Si estaba activo antes de recargar, vuelve a la sala (el audio se desbloquea al primer toque).
    if (ls("neo_sync_on") === "1") setTimeout(function () { entrar(); }, 50);
  }

  window.NeoSync = {
    iniciar: iniciar, activo: function () { return on; }, tocar: tocar, parar: parar, mensaje: mensaje,
    aAudio: aAudio, reloj: reloj, entrada: entrada, pedirToque: pedirToque, salir: salir,
    _pares: function () { return pares; }
  };
})();
