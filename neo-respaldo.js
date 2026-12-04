/* NeoStudio · Respaldo completo.
   Descarga en un solo archivo .json los datos de TODOS los módulos guardados en este navegador
   (localStorage e IndexedDB, incluidos audios y fotos) y permite restaurarlos.
   Nunca incluye la clave de la IA ni las sesiones de Supabase.
   Uso: NeoRespaldo.descargar(avisar)  y  NeoRespaldo.restaurar(archivo, avisar)
*/
(function(){
  var FORMATO = "neostudio-respaldo";
  /* Bases que ya conocemos, por si el navegador no sabe listarlas (Firefox antiguo) */
  var BASES_CONOCIDAS = ["hub_mi_estudio", "sistema-fabi", "capturador-samples", "mis-obras", "songdraft"];

  function esSecreto(k){
    return k === "neo_ia_clave" || k === "ia_clave" || k === "cap_clave" ||
           /^sb-/.test(k) || /supabase/i.test(k);
  }

  /* ---------- convertir valores a texto y de vuelta ---------- */
  function blobATexto(b){
    return new Promise(function(ok, no){
      var r = new FileReader();
      r.onload = function(){ ok(String(r.result).split(",")[1] || ""); };
      r.onerror = function(){ no(r.error); };
      r.readAsDataURL(b);
    });
  }
  function textoABytes(b64){
    var s = atob(b64), u = new Uint8Array(s.length);
    for(var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  var SALTAR = {};
  async function codificar(v){
    if(v === null || typeof v !== "object") return v;
    if(typeof Blob !== "undefined" && v instanceof Blob){
      var o = { __neo: "blob", type: v.type, data: await blobATexto(v) };
      if(typeof File !== "undefined" && v instanceof File){ o.__neo = "file"; o.name = v.name; o.lastModified = v.lastModified; }
      return o;
    }
    if(v instanceof Date) return { __neo: "date", v: v.toISOString() };
    if(v instanceof ArrayBuffer) return { __neo: "ab", data: await blobATexto(new Blob([v])) };
    if(ArrayBuffer.isView(v)) return { __neo: "ta", ctor: v.constructor.name, data: await blobATexto(new Blob([v])) };
    if(Array.isArray(v)){
      var a = [];
      for(var i = 0; i < v.length; i++){ var x = await codificar(v[i]); a.push(x === SALTAR ? null : x); }
      return a;
    }
    var p = Object.getPrototypeOf(v);
    if(p !== Object.prototype && p !== null) return SALTAR; /* p. ej. acceso a una carpeta: no se puede copiar */
    var out = {};
    for(var k in v){ if(Object.prototype.hasOwnProperty.call(v, k)){ var y = await codificar(v[k]); if(y !== SALTAR) out[k] = y; } }
    return out;
  }
  function decodificar(v){
    if(v === null || typeof v !== "object") return v;
    if(Array.isArray(v)) return v.map(decodificar);
    if(typeof v.__neo === "string"){
      if(v.__neo === "blob") return new Blob([textoABytes(v.data)], { type: v.type || "" });
      if(v.__neo === "file"){
        try{ return new File([textoABytes(v.data)], v.name || "archivo", { type: v.type || "", lastModified: v.lastModified }); }
        catch(e){ return new Blob([textoABytes(v.data)], { type: v.type || "" }); }
      }
      if(v.__neo === "date") return new Date(v.v);
      if(v.__neo === "ab") return textoABytes(v.data).buffer;
      if(v.__neo === "ta"){
        var C = window[v.ctor] || Uint8Array, b = textoABytes(v.data).buffer;
        return C === DataView ? new DataView(b) : new C(b);
      }
    }
    var out = {};
    for(var k in v) if(Object.prototype.hasOwnProperty.call(v, k)) out[k] = decodificar(v[k]);
    return out;
  }

  /* ---------- IndexedDB ---------- */
  function abrir(nombre, version, alCrear){
    return new Promise(function(ok, no){
      var r = version ? indexedDB.open(nombre, version) : indexedDB.open(nombre);
      r.onupgradeneeded = function(e){ if(alCrear) alCrear(r.result, e); };
      r.onsuccess = function(){ ok(r.result); };
      r.onerror = function(){ no(r.error); };
      r.onblocked = function(){ no(new Error("Cierra las otras pestañas de NeoStudio y vuelve a intentarlo.")); };
    });
  }
  async function nombresDeBases(){
    var n = BASES_CONOCIDAS.slice();
    try{
      if(indexedDB.databases){
        var l = await indexedDB.databases();
        l.forEach(function(d){ if(d.name && n.indexOf(d.name) < 0) n.push(d.name); });
        /* solo las que existen de verdad */
        n = n.filter(function(x){ return l.some(function(d){ return d.name === x; }); });
        return { nombres: n, seguro: true };
      }
    }catch(e){}
    return { nombres: n, seguro: false };
  }
  function leerTodo(db, store){
    return new Promise(function(ok, no){
      var filas = [], st = db.transaction(store, "readonly").objectStore(store), c = st.openCursor();
      c.onsuccess = function(){ var cur = c.result; if(cur){ filas.push([cur.primaryKey, cur.value]); cur.continue(); } else ok(filas); };
      c.onerror = function(){ no(c.error); };
    });
  }
  async function exportarBase(nombre, existeSeguro){
    var creada = false;
    var db = await abrir(nombre, 0, function(){ creada = true; });
    try{
      if(creada && !existeSeguro){ db.close(); indexedDB.deleteDatabase(nombre); return null; } /* no existía */
      var base = { nombre: nombre, version: db.version, almacenes: [] };
      var stores = Array.prototype.slice.call(db.objectStoreNames);
      for(var i = 0; i < stores.length; i++){
        var s = db.transaction(stores[i], "readonly").objectStore(stores[i]);
        var info = { nombre: stores[i], keyPath: s.keyPath, autoIncrement: s.autoIncrement, indices: [], filas: [] };
        Array.prototype.forEach.call(s.indexNames, function(ix){
          var x = s.index(ix); info.indices.push({ nombre: ix, keyPath: x.keyPath, unique: x.unique, multiEntry: x.multiEntry });
        });
        var filas = await leerTodo(db, stores[i]);
        for(var j = 0; j < filas.length; j++){
          var val = await codificar(filas[j][1]);
          if(val === SALTAR) continue;
          info.filas.push({ k: await codificar(filas[j][0]), v: val });
        }
        base.almacenes.push(info);
      }
      return base;
    }finally{ db.close(); }
  }

  async function crearRespaldo(){
    var ls = {};
    for(var i = 0; i < localStorage.length; i++){
      var k = localStorage.key(i);
      if(esSecreto(k)) continue;
      var v = localStorage.getItem(k);
      if(k === "sistema-fabi-ia"){ try{ var o = JSON.parse(v); delete o.key; v = JSON.stringify(o); }catch(e){} }
      ls[k] = v;
    }
    var info = await nombresDeBases(), bases = [];
    for(var b = 0; b < info.nombres.length; b++){
      try{ var r = await exportarBase(info.nombres[b], info.seguro); if(r) bases.push(r); }
      catch(e){ console.warn("No pude copiar", info.nombres[b], e); }
    }
    return { formato: FORMATO, version: 1, fecha: new Date().toISOString(), origen: location.origin + location.pathname, localStorage: ls, indexedDB: bases };
  }

  function bajar(obj, nombre){
    var blob = new Blob([JSON.stringify(obj)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
    return blob.size;
  }
  function hoy(){ var d = new Date(), p = function(n){ return String(n).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "_" + p(d.getHours()) + "h" + p(d.getMinutes()); }
  function tam(b){ return b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }

  async function descargar(avisar){
    avisar = avisar || function(){};
    avisar("Preparando el respaldo… (si tienes muchos audios puede tardar)");
    try{
      var r = await crearRespaldo();
      var filas = r.indexedDB.reduce(function(s, b){ return s + b.almacenes.reduce(function(t, a){ return t + a.filas.length; }, 0); }, 0);
      var size = bajar(r, "neostudio-respaldo-" + hoy() + ".json");
      try{ localStorage.setItem("neo_ultimo_respaldo", r.fecha); }catch(e){}
      avisar("Listo: se descargó tu respaldo (" + tam(size) + ", " + Object.keys(r.localStorage).length + " datos y " + filas + " elementos guardados). Guárdalo en tu nube o en un USB.", "ok");
    }catch(e){
      avisar("No se pudo crear el respaldo: " + (e && e.message || e), "error");
    }
  }

  async function restaurarBase(b){
    var actual = 0;
    try{ if(indexedDB.databases){ var l = await indexedDB.databases(); l.forEach(function(d){ if(d.name === b.nombre) actual = d.version; }); } }catch(e){}
    /* Nunca subimos la versión: si lo hiciéramos, el módulo dejaría de poder abrir su base. */
    var version = Math.max(actual, b.version || 1);
    var db = await abrir(b.nombre, version, function(d){
      b.almacenes.forEach(function(a){
        if(d.objectStoreNames.contains(a.nombre)) return;
        var opt = {}; if(a.keyPath !== null && a.keyPath !== undefined) opt.keyPath = a.keyPath; if(a.autoIncrement) opt.autoIncrement = true;
        var s = d.createObjectStore(a.nombre, opt);
        (a.indices || []).forEach(function(ix){ try{ s.createIndex(ix.nombre, ix.keyPath, { unique: ix.unique, multiEntry: ix.multiEntry }); }catch(e){} });
      });
    });
    try{
      for(var i = 0; i < b.almacenes.length; i++){
        var a = b.almacenes[i];
        if(!db.objectStoreNames.contains(a.nombre)) continue;
        /* Valores que no se pueden copiar (como el acceso a tu carpeta de Artistas) se conservan */
        var conservar = (await leerTodo(db, a.nombre)).filter(function(f){
          var v = f[1]; return v && typeof v === "object" && typeof v.kind === "string" && typeof v.queryPermission === "function";
        });
        await new Promise(function(ok, no){
          var t = db.transaction(a.nombre, "readwrite"), s = t.objectStore(a.nombre);
          s.clear();
          a.filas.forEach(function(f){ var v = decodificar(f.v); if(s.keyPath !== null) s.put(v); else s.put(v, decodificar(f.k)); });
          conservar.forEach(function(f){ if(s.keyPath === null && !a.filas.some(function(x){ return JSON.stringify(x.k) === JSON.stringify(f[0]); })) s.put(f[1], f[0]); });
          t.oncomplete = ok; t.onerror = function(){ no(t.error); }; t.onabort = function(){ no(t.error); };
        });
      }
    }finally{ db.close(); }
  }

  async function restaurar(archivo, avisar){
    avisar = avisar || function(){};
    var datos;
    try{ datos = JSON.parse(await archivo.text()); }catch(e){ return avisar("Ese archivo no es un respaldo de NeoStudio.", "error"); }
    if(!datos || datos.formato !== FORMATO) return avisar("Ese archivo no es un respaldo completo de NeoStudio (fíjate que se llame neostudio-respaldo-….json).", "error");
    var fecha = new Date(datos.fecha).toLocaleString("es");
    if(!confirm("Vas a restaurar el respaldo del " + fecha + ".\n\nLos datos de los módulos en este navegador se reemplazarán por los del respaldo. Antes de hacerlo descargaré automáticamente una copia de lo que tienes ahora, por si acaso.\n\n¿Continuar?")) return avisar("");
    try{
      avisar("Guardando primero una copia de lo que tienes ahora…");
      bajar(await crearRespaldo(), "neostudio-antes-de-restaurar-" + hoy() + ".json");
      avisar("Restaurando…");
      Object.keys(datos.localStorage || {}).forEach(function(k){
        if(esSecreto(k)) return;
        var v = datos.localStorage[k];
        if(k === "sistema-fabi-ia"){ /* no tocar la clave actual si estuviera ahí */ try{ var o = JSON.parse(v); delete o.key; v = JSON.stringify(o); }catch(e){} }
        try{ localStorage.setItem(k, v); }catch(e){ throw new Error("El navegador no tiene espacio para «" + k + "»."); }
      });
      var fallos = [];
      for(var i = 0; i < (datos.indexedDB || []).length; i++){
        try{ await restaurarBase(datos.indexedDB[i]); }catch(e){ fallos.push(datos.indexedDB[i].nombre + " (" + (e && e.message || e) + ")"); }
      }
      if(fallos.length) avisar("Se restauró casi todo, pero falló: " + fallos.join(", ") + ". Cierra las demás pestañas de NeoStudio e inténtalo otra vez.", "error");
      else { avisar("Respaldo restaurado. Recargando…", "ok"); setTimeout(function(){ location.reload(); }, 1200); }
    }catch(e){
      avisar("No se pudo restaurar: " + (e && e.message || e) + ". Tus datos anteriores están en el archivo «neostudio-antes-de-restaurar» que se acaba de descargar.", "error");
    }
  }

  window.NeoRespaldo = { descargar: descargar, restaurar: restaurar, crear: crearRespaldo };
})();
