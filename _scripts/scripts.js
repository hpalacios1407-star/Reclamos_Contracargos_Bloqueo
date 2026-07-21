(function () {
    "use strict";

    /* ═══════════════════════════════════════════════════════════════
       CONFIGURACIÓN DE SUPABASE  —  RELLENAR ANTES DE USAR
       ───────────────────────────────────────────────────────────────
       1. SUPABASE_URL       : Settings → API → Project URL
       2. SUPABASE_ANON_KEY  : Settings → API → anon public (NO la service_role)
  
       Tablas requeridas en Supabase, ambas con RLS:
         - tarjetas       : políticas de SELECT y UPDATE con anon key
         - usuarios_core   : política de SELECT con anon key (solo lectura)
  
       NOTA DE SEGURIDAD (POC): el login se valida en el navegador contra una
       tabla de usuarios simulada. NO es autenticación real y NO debe usarse con
       credenciales reales. Válido únicamente por ser un entorno de simulación.
       ═══════════════════════════════════════════════════════════════ */
    const SUPABASE_URL = "https://owpygnvgoonxltakaddb.supabase.co";
    const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im93cHlnbnZnb29ueGx0YWthZGRiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM2NzI3NTgsImV4cCI6MjA5OTI0ODc1OH0.qi0YGHXxepKvwVBLTWlerO5AFOXEZyLpx8AKss0aa5s";
    /* ═══════════════════════════════════════════════════════════════ */

    const $ = id => document.getElementById(id);
    let tarjetaActual = null;
    let usuarioSesion = null;

    function headers(extra) {
        return Object.assign({
            "apikey": SUPABASE_ANON_KEY,
            "Authorization": "Bearer " + SUPABASE_ANON_KEY,
            "Content-Type": "application/json"
        }, extra || {});
    }
    function configOk(destino) {
        if (SUPABASE_URL.startsWith("PEGAR_") || SUPABASE_ANON_KEY.startsWith("PEGAR_")) {
            if (destino === "login") {
                const m = $("loginMsg"); m.className = "login-msg err";
                m.textContent = "ERROR: falta configurar SUPABASE_URL / ANON_KEY en el código.";
            } else {
                log("ERROR DE CONFIGURACIÓN: falta SUPABASE_URL o SUPABASE_ANON_KEY.", "err");
            }
            return false;
        }
        return true;
    }

    /* ═══════════ LOGIN ═══════════ */
    $("inputClave").addEventListener("keydown", e => { if (e.key === "Enter") $("btnLogin").click(); });
    $("inputUsuario").addEventListener("keydown", e => { if (e.key === "Enter") $("inputClave").focus(); });

    $("btnLogin").addEventListener("click", async () => {
        if (!configOk("login")) return;
        const usuario = $("inputUsuario").value.trim();
        const clave = $("inputClave").value;
        const msg = $("loginMsg");
        if (!usuario || !clave) {
            msg.className = "login-msg err"; msg.textContent = "Ingrese usuario y contraseña."; return;
        }
        $("btnLogin").disabled = true;
        msg.className = "login-msg"; msg.textContent = "Verificando credenciales...";
        try {
            const url = `${SUPABASE_URL}/rest/v1/usuarios_core`
                + `?username=eq.${encodeURIComponent(usuario)}`
                + `&activo=eq.true&select=username,clave,nombre_rol`;
            const resp = await fetch(url, { headers: headers() });
            if (!resp.ok) { throw new Error("HTTP " + resp.status); }
            const data = await resp.json();
            if (!data || data.length === 0 || data[0].clave !== clave) {
                msg.className = "login-msg err";
                msg.textContent = "✗ Credenciales inválidas o usuario inactivo.";
                $("btnLogin").disabled = false; return;
            }
            usuarioSesion = data[0];
            msg.className = "login-msg ok";
            msg.textContent = "✓ Acceso concedido. Cargando módulo...";
            setTimeout(() => {
                $("vistaLogin").style.display = "none";
                $("vistaApp").classList.add("visible");
                $("dotSesion").classList.add("online");
                $("estadoSesion").textContent = "EN LÍNEA";
                const info = $("sesionInfo"); info.classList.add("visible");
                info.textContent = ` · ${usuarioSesion.username} [${usuarioSesion.nombre_rol}]`;
                log(`Sesión iniciada por ${usuarioSesion.username} (${usuarioSesion.nombre_rol}).`, "ok");
                $("inputTarjeta").focus();
            }, 600);
        } catch (err) {
            msg.className = "login-msg err";
            msg.textContent = "Error de conexión: " + err.message;
            $("btnLogin").disabled = false;
        }
    });

    /* ═══════════ CONSOLA ═══════════ */
    function ahora() {
        const d = new Date();
        return `[${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}]`;
    }
    function log(msg, tipo) {
        const cont = $("logSalida");
        cont.querySelectorAll(".cursor").forEach(el => el.classList.remove("cursor"));
        const linea = document.createElement("div");
        linea.className = `log-linea log-${tipo || "info"} cursor`;
        linea.innerHTML = `<span class="ts">${ahora()}</span> ${msg}`;
        cont.appendChild(linea);
        cont.parentElement.scrollTop = cont.parentElement.scrollHeight;
    }

    /* ═══════════ FORMATEO TARJETA ═══════════ */
    $("inputTarjeta").addEventListener("input", e => {
        const d = e.target.value.replace(/\D/g, "").slice(0, 16);
        e.target.value = d.replace(/(.{4})/g, "$1 ").trim();
    });
    $("inputTarjeta").addEventListener("keydown", e => { if (e.key === "Enter") $("btnConsultar").click(); });

    function pintarEstado(estado) {
        const chip = $("fEstado");
        chip.textContent = estado;
        chip.className = "chip " + (estado === "Activa" ? "activa" : "bloqueada");
    }
    function mostrarFicha(t) {
        $("fTitular").textContent = t.titular || "(sin titular en vista)";
        $("fTarjeta").textContent = t.numero_tarjeta;
        $("fProducto").textContent = t.tipo_producto;
        $("fFranquicia").textContent = t.franquicia;
        pintarEstado(t.estado);
        const bloqueada = t.estado === "Bloqueada";
        $("btnBloquear").style.display = bloqueada ? "none" : "block";
        $("avisoYaBloqueada").style.display = bloqueada ? "block" : "none";
        $("ficha").classList.add("visible");
    }

    /* ═══════════ CONSULTAR (GET) ═══════════ */
    $("btnConsultar").addEventListener("click", async () => {
        if (!configOk() || !usuarioSesion) return;
        const numero = $("inputTarjeta").value.trim();
        if (numero.replace(/\s/g, "").length !== 16) {
            log("Número inválido: se esperan 16 dígitos.", "warn"); return;
        }
        $("btnConsultar").disabled = true;
        log(`Consultando tarjeta ${numero} en el Core...`, "info");
        try {
            const url = `${SUPABASE_URL}/rest/v1/tarjetas`
                + `?numero_tarjeta=eq.${encodeURIComponent(numero)}`
                + `&select=tarjeta_id,numero_tarjeta,tipo_producto,franquicia,estado,clientes(nombres)`;
            const resp = await fetch(url, { headers: headers() });
            if (!resp.ok) { throw new Error("HTTP " + resp.status); }
            const data = await resp.json();
            if (!data || data.length === 0) {
                $("ficha").classList.remove("visible"); tarjetaActual = null;
                log(`Tarjeta ${numero} no encontrada en el Core.`, "err"); return;
            }
            const t = data[0];
            t.titular = (t.clientes && t.clientes.nombres) ? t.clientes.nombres : null;
            tarjetaActual = t;
            mostrarFicha(t);
            log(`Tarjeta localizada. Estado actual: ${t.estado}.`, t.estado === "Activa" ? "ok" : "warn");
            if (t.estado === "Bloqueada") log("La tarjeta ya está bloqueada; no se requiere acción.", "warn");
        } catch (err) {
            log("Error al consultar: " + err.message, "err");
        } finally {
            $("btnConsultar").disabled = false;
        }
    });

    /* ═══════════ BLOQUEAR (PATCH) ═══════════ */
    $("btnBloquear").addEventListener("click", async () => {
        if (!configOk() || !tarjetaActual || !usuarioSesion) return;
        if (tarjetaActual.estado === "Bloqueada") {
            log("Operación cancelada: la tarjeta ya estaba bloqueada.", "warn"); return;
        }
        $("btnBloquear").disabled = true;
        log(`Ejecutando bloqueo por sospecha sobre ${tarjetaActual.numero_tarjeta}...`, "info");
        try {
            const url = `${SUPABASE_URL}/rest/v1/tarjetas`
                + `?numero_tarjeta=eq.${encodeURIComponent(tarjetaActual.numero_tarjeta)}`;
            const resp = await fetch(url, {
                method: "PATCH",
                headers: headers({ "Prefer": "return=representation" }),
                body: JSON.stringify({ estado: "Bloqueada" })
            });
            if (!resp.ok) { throw new Error("HTTP " + resp.status); }
            const data = await resp.json();
            if (data && data.length > 0 && data[0].estado === "Bloqueada") {
                tarjetaActual.estado = "Bloqueada";
                pintarEstado("Bloqueada");
                $("btnBloquear").style.display = "none";
                $("avisoYaBloqueada").style.display = "block";
                log(`BLOQUEO CONFIRMADO por ${usuarioSesion.username}. Tarjeta en estado Bloqueada.`, "ok");
                log("Operación registrada en el Core. Puede continuar el proceso.", "ok");
            } else {
                throw new Error("la respuesta no confirmó el cambio de estado");
            }
        } catch (err) {
            log("FALLO EN EL BLOQUEO: " + err.message, "err");
            log("La tarjeta permanece en su estado anterior. Reintente.", "err");
            $("btnBloquear").disabled = false;
        }
    });

})();