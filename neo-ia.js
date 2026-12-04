/* NeoStudio · Clave de la IA en un solo lugar.
   La clave se guarda SOLO en este navegador (localStorage "neo_ia_clave").
   Nunca se escribe en ningún archivo del repositorio, así que no se publica.
   Uso en cualquier módulo:
     <script src="neo-ia.js"></script>
     NeoIA.clave()            -> la clave guardada o "" si no hay
     NeoIA.pedir(alGuardar)   -> abre la ventana para pegar, cambiar o borrar la clave
*/
(function(){
  var K = "neo_ia_clave";
  /* Lugares donde las versiones anteriores guardaban la clave (se mudan aquí una sola vez) */
  var VIEJAS = ["ia_clave", "cap_clave"];

  function leer(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function escribir(k, v){ try{ localStorage.setItem(k, v); }catch(e){} }
  function quitar(k){ try{ localStorage.removeItem(k); }catch(e){} }

  function mudarClavesViejas(){
    var actual = (leer(K) || "").trim();
    VIEJAS.forEach(function(k){
      var v = (leer(k) || "").trim();
      if(v && !actual){ actual = v; escribir(K, v); }
      quitar(k);
    });
    /* contenido.html guardaba la clave dentro de "sistema-fabi-ia" junto al modelo y el perfil */
    try{
      var raw = leer("sistema-fabi-ia");
      if(raw){
        var o = JSON.parse(raw);
        if(o && typeof o === "object" && "key" in o){
          var v2 = (o.key || "").trim();
          if(v2 && !actual){ actual = v2; escribir(K, v2); }
          delete o.key;
          escribir("sistema-fabi-ia", JSON.stringify(o));
        }
      }
    }catch(e){}
  }

  function clave(){ return (leer(K) || "").trim(); }

  var dlg = null, alGuardar = null;
  function crearVentana(){
    if(dlg) return dlg;
    var st = document.createElement("style");
    st.textContent =
      "#neoIaDlg{max-width:440px;width:calc(100% - 32px);border:1px solid #3a352b;border-radius:14px;background:#1b1813;color:#f2ede3;padding:20px;font:15px/1.45 'Helvetica Neue',Arial,sans-serif}" +
      "#neoIaDlg::backdrop{background:rgba(0,0,0,.6)}" +
      "#neoIaDlg h2{margin:0 0 8px;font-size:19px}" +
      "#neoIaDlg p{margin:0 0 12px;color:#b9b2a3;font-size:14px}" +
      "#neoIaDlg a{color:#f0c36a}" +
      "#neoIaDlg input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid #4a4436;background:#120f0b;color:#f2ede3;font:inherit}" +
      "#neoIaDlg .fila{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;margin-top:14px}" +
      "#neoIaDlg button{padding:9px 14px;border-radius:999px;border:1px solid #4a4436;background:transparent;color:#f2ede3;font:600 14px 'Helvetica Neue',Arial,sans-serif;cursor:pointer}" +
      "#neoIaDlg button.main{background:#f0c36a;border-color:#f0c36a;color:#14110a}" +
      "#neoIaDlg button.borrar{margin-right:auto;color:#ff8a80;border-color:#5a2f2b}" +
      "#neoIaDlg .estado{margin:10px 0 0;font-size:13px;color:#4cc9b0}" +
      "#neoIaDlg :focus-visible{outline:2px solid #f0c36a;outline-offset:2px}";
    document.head.appendChild(st);
    dlg = document.createElement("dialog");
    dlg.id = "neoIaDlg";
    dlg.setAttribute("aria-labelledby", "neoIaT");
    dlg.innerHTML =
      '<h2 id="neoIaT">Clave de la IA</h2>' +
      '<p>Pega aquí tu clave de la API de Claude (empieza por <b>sk-ant-</b>). Se guarda <b>solo en este navegador</b> y sirve para el Asistente del inicio, Contenido y la Grabadora. Nunca la pongas en un archivo del repositorio: es público.</p>' +
      '<p>¿No tienes una? Créala en <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">platform.claude.com</a>.</p>' +
      '<label for="neoIaIn" style="display:block;margin-bottom:6px;font-size:14px">Tu clave</label>' +
      '<input id="neoIaIn" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-...">' +
      '<p class="estado" id="neoIaEst" role="status"></p>' +
      '<div class="fila"><button type="button" class="borrar" id="neoIaBorrar">Borrar clave</button>' +
      '<button type="button" id="neoIaNo">Cancelar</button><button type="button" class="main" id="neoIaOk">Guardar</button></div>';
    document.body.appendChild(dlg);
    var inp = dlg.querySelector("#neoIaIn"), est = dlg.querySelector("#neoIaEst");
    dlg.querySelector("#neoIaNo").onclick = function(){ dlg.close(); };
    dlg.querySelector("#neoIaOk").onclick = function(){
      var v = inp.value.trim();
      if(v && !/^sk-ant-/.test(v) && !confirm("Esa clave no empieza por «sk-ant-». ¿Guardarla de todos modos?")) return;
      if(v) escribir(K, v); else quitar(K);
      dlg.close();
      if(typeof alGuardar === "function") alGuardar(v);
    };
    dlg.querySelector("#neoIaBorrar").onclick = function(){
      if(!clave() || confirm("¿Borrar la clave de este navegador? Tendrás que pegarla otra vez para usar la IA.")){
        quitar(K); inp.value = ""; est.textContent = "Clave borrada de este navegador.";
        if(typeof alGuardar === "function") alGuardar("");
      }
    };
    dlg.addEventListener("click", function(e){ if(e.target === dlg) dlg.close(); });
    return dlg;
  }

  function pedir(cb){
    alGuardar = cb || null;
    var d = crearVentana();
    d.querySelector("#neoIaIn").value = clave();
    d.querySelector("#neoIaEst").textContent = clave() ? "Ya tienes una clave guardada en este navegador." : "";
    if(typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
    setTimeout(function(){ d.querySelector("#neoIaIn").focus(); }, 30);
  }

  mudarClavesViejas();
  window.NeoIA = { clave: clave, pedir: pedir, tiene: function(){ return !!clave(); }, CLAVE_LS: K };
})();
