/* NeoStudio · neo-nube.js
   Conexión común con la nube (Supabase) para las herramientas que comparten datos
   con el estudio. Usa el mismo proyecto, la misma sesión y el mismo código del
   estudio que Crear canción y Stage plot.
   Roles: "editor" (cambia todo) y "lector" (solo ve lo marcado como "banda").

   Uso en una página:
     NeoNube.iniciar({ estado: elementoDeEstado, alCambiarRol: fn(rol), alCambiarNube: fn(clave),
                       nombre: "nombre sugerido", alNoSerMiembro: fn() })   (alNoSerMiembro: en vez de abrir la ventana sola)
     NeoNube.leer(clave)              -> Promise<{data, rev} | null>
     NeoNube.guardar(clave, vis, fn)  -> fn(datosEnLaNube | null) devuelve los datos a guardar.
                                         Si otro editor guardó antes, vuelve a llamar fn con lo nuevo.
*/
(function () {
  var SB_URL = "https://mrxgujweqbfaluxiwlcc.supabase.co";
  var SB_KEY = "sb_publishable_LAGMYm2V3vFUe5LW6EJ98g_2BBcmFe7";
  var sb = null, user = null, rol = null, opts = {}, canal = null, estadoActual = "loc";
  try { sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); } catch (e) { sb = null; }

  var TXT = {
    loc: "Solo en este equipo · toca aquí para entrar con el código del estudio",
    sync: "☁ Sincronizando…",
    ok: "☁ Sincronizado con el estudio",
    ro: "☁ Solo lectura · conectado al estudio",
    offline: "⚠ Sin conexión · se guardará al volver",
    err: "⚠ No se pudo sincronizar · reintentando"
  };
  function estado(k, extra) {
    estadoActual = k;
    var e = opts.estado; if (!e) return;
    e.textContent = TXT[k] + (extra ? " — " + String(extra).slice(0, 70) : "");
    e.style.color = k === "offline" || k === "err" ? "#ff6b6b" : k === "loc" ? "" : "#d9a441";
    e.style.cursor = k === "loc" ? "pointer" : "";
  }

  /* ---------- Ventana "Entra al estudio" ---------- */
  function ventana() {
    var v = document.getElementById("neo-lg");
    if (v) return v;
    var css = document.createElement("style");
    css.textContent = "#neo-lg{display:none;position:fixed;inset:0;background:rgba(10,10,12,.96);z-index:60;align-items:center;justify-content:center;padding:18px;font:16px/1.5 'Helvetica Neue',Arial,sans-serif;color:#f3efe6}" +
      "#neo-lg.on{display:flex}#neo-lg .c{width:min(420px,100%);background:#141417;border:1px solid #2b2b31;border-radius:14px;padding:20px}" +
      "#neo-lg h2{margin:0 0 6px;font-size:1.1rem}#neo-lg p{margin:0 0 8px;color:#9b978d;font-size:.9rem}" +
      "#neo-lg label{display:block;font-size:.82rem;color:#9b978d;margin-top:10px}" +
      "#neo-lg input{width:100%;margin-top:4px;padding:10px 12px;background:#0e0e11;border:1px solid #2b2b31;border-radius:8px;color:#f3efe6;font:inherit;font-size:16px;box-sizing:border-box}" +
      "#neo-lg button{font:inherit;cursor:pointer;border-radius:8px;padding:10px 13px;border:1px solid #2b2b31;background:transparent;color:#f3efe6}" +
      "#neo-lg .p{width:100%;margin-top:14px;background:#d9a441;border-color:#d9a441;color:#14110a;font-weight:700}" +
      "#neo-lg .m{min-height:1.4em;margin:10px 0;font-weight:600;font-size:.9rem}";
    document.head.appendChild(css);
    v = document.createElement("div"); v.id = "neo-lg"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true");
    v.innerHTML = '<div class="c"><h2>Entra al estudio</h2><p>Así ves los datos del estudio en cualquier equipo. Solo se pide una vez en cada navegador.</p>' +
      '<label>Tu nombre<input id="neo-lnm" maxlength="40" placeholder="Ej.: Juan – bajo" autocomplete="name"></label>' +
      '<label>Código del estudio<input id="neo-lcod" placeholder="El código que te dieron" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>' +
      '<button class="p" id="neo-lsend">Entrar</button><div class="m" id="neo-lmsg" role="status"></div>' +
      '<button id="neo-lskip">Usar solo en este equipo por ahora</button></div>';
    document.body.appendChild(v);
    var cod = v.querySelector("#neo-lcod"), msg = v.querySelector("#neo-lmsg"), btn = v.querySelector("#neo-lsend");
    btn.onclick = async function () {
      var c = cod.value.trim(); if (!c) { msg.textContent = "Escribe el código."; return; }
      if (!user) { msg.textContent = "Sin conexión con la nube. Revisa tu internet y recarga la página."; return; }
      btn.disabled = true; msg.textContent = "Verificando…";
      var r = await unirse(c, v.querySelector("#neo-lnm").value.trim());
      btn.disabled = false;
      if (r) { cod.value = ""; v.classList.remove("on"); try { localStorage.removeItem("neo_sin_estudio"); } catch (e) { } await entrar(r); }
      else msg.textContent = "Código incorrecto, o demasiados intentos. Espera unos minutos.";
    };
    cod.onkeydown = function (e) { if (e.key === "Enter") btn.click(); };
    v.querySelector("#neo-lskip").onclick = function () { v.classList.remove("on"); try { localStorage.setItem("neo_sin_estudio", "1"); } catch (e) { } };
    return v;
  }
  function abrirVentana() {
    var v = ventana();
    try { v.querySelector("#neo-lnm").value = localStorage.getItem("neo_nombre") || opts.nombre || ""; } catch (e) { }
    v.querySelector("#neo-lmsg").textContent = "";
    v.classList.add("on");
  }

  /* ---------- Rol ---------- */
  async function miRol() {
    try { var r = await sb.from("studio_members").select("*").maybeSingle(); if (r.error) return null; return r.data ? (r.data.role || "editor") : false; }
    catch (e) { return null; }
  }
  async function unirse(code, who) {
    try { if (who) localStorage.setItem("neo_nombre", who); } catch (e) { }
    try {
      var r = await sb.rpc("join_studio_v2", { code: code, who: who || null });
      return !r.error && r.data ? r.data : false;
    } catch (e) { return false; }
  }
  async function entrar(r) {
    rol = r;
    try { localStorage.setItem("neo_rol", r); } catch (e) { }
    estado(r === "lector" ? "ro" : "ok");
    escuchar();
    if (opts.alCambiarRol) await opts.alCambiarRol(r);
  }
  function escuchar() {
    if (canal || !sb) return;
    try {
      canal = sb.channel("neo-docs-" + Math.random().toString(36).slice(2))
        .on("postgres_changes", { event: "*", schema: "public", table: "neo_docs" }, function (p) {
          var k = (p.new && p.new.key) || (p.old && p.old.key);
          if (k && opts.alCambiarNube) opts.alCambiarNube(k);
        }).subscribe();
    } catch (e) { }
  }

  /* ---------- Documentos ---------- */
  async function leer(clave) {
    if (!rol) return null;
    var r = await sb.from("neo_docs").select("data,rev").eq("key", clave).maybeSingle();
    if (r.error) throw r.error;
    return r.data;
  }
  // fn(datosNube|null) -> datos a guardar. Reintenta si otro editor guardó al mismo tiempo.
  async function guardar(clave, vis, fn) {
    if (rol !== "editor") return false;
    if (!navigator.onLine) { estado("offline"); return false; }
    estado("sync");
    try {
      for (var i = 0; i < 4; i++) {
        var cur = await leer(clave), data = fn(cur ? cur.data : null), r;
        if (!cur) r = await sb.from("neo_docs").insert({ key: clave, vis: vis, data: data, rev: 1 }).select("rev");
        else r = await sb.from("neo_docs").update({ data: data, vis: vis, rev: cur.rev + 1 }).eq("key", clave).eq("rev", cur.rev).select("rev");
        if (r.error && r.error.code !== "23505") throw r.error;
        if (!r.error && r.data && r.data.length) { estado("ok"); return true; }
      }
      throw new Error("Otro editor está guardando al mismo tiempo");
    } catch (e) { estado(navigator.onLine ? "err" : "offline", e && e.message); return false; }
  }

  async function iniciar(o) {
    opts = o || {};
    if (opts.estado) opts.estado.onclick = function () { if (!rol && sb) abrirVentana(); };
    estado("loc");
    if (!sb) return;
    try {
      var s = await sb.auth.getSession();
      if (s.data && s.data.session) user = s.data.session.user;
      else { var a = await sb.auth.signInAnonymously(); if (a.error) throw a.error; user = a.data.user; }
    } catch (e) { estado(navigator.onLine ? "err" : "offline", e && e.message); return; }
    var r = await miRol();
    if (r === null) { try { r = localStorage.getItem("neo_rol") || null; } catch (e) { } if (!r) { estado(navigator.onLine ? "err" : "offline"); return; } }
    if (r) await entrar(r);
    else {
      estado("loc");
      var saltar = false;
      try { localStorage.removeItem("neo_rol"); saltar = localStorage.getItem("neo_sin_estudio") === "1"; } catch (e) { }
      // Si este equipo todavía no entró al estudio, muestra la ventana (salvo que hayan elegido "solo en este equipo").
      if (!saltar) { if (opts.alNoSerMiembro) opts.alNoSerMiembro(); else abrirVentana(); }
    }
  }

  window.NeoNube = {
    iniciar: iniciar, leer: leer, guardar: guardar, abrirVentana: abrirVentana,
    rol: function () { return rol; }, estado: estado, estadoActual: function () { return estadoActual; },
    cliente: function () { return sb; }
  };
})();
