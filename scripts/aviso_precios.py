"""Avisa por correo si los precios publicados quedaron congelados (19/12/2026: estuvieron 22 h sin actualizarse y el
único aviso quedó mezclado con otros en la vigilancia diaria).

Mira la fecha de los precios de la web PUBLICADA. Si tienen más de UMBRAL_HORAS (12), abre un aviso en la pestaña
«Issues» y manda UN correo con la causa probable. Mientras el aviso siga abierto no repite el correo (recuerda cada 24 h).
Cuando los precios vuelven a estar al día, manda un correo de «resuelto» y cierra el aviso. No cambia nada de la web.

Uso: python scripts/aviso_precios.py            (SIMULAR=1: muestra lo que haría, sin mandar ni abrir nada)
Variables: GH_TOKEN, REPO, URL, BREVO_API_KEY, NOTIFY_FROM, AVISO_PARA, UMBRAL_HORAS.
"""
import datetime as dt, html as H, json, os, subprocess, sys, time, urllib.request

TITULO = "Precios congelados: la web no se actualiza"
RECORDAR_HORAS = 24


def horas_desde(fecha, ahora):
    return (ahora - dt.datetime.fromisoformat(fecha.replace("Z", "+00:00"))).total_seconds() / 3600


def decidir(horas, aviso, ahora, umbral=12):
    """horas: antigüedad de los precios (None si no se pudo leer la web). aviso: el aviso abierto ({"updated_at"}) o None.
    Devuelve "nada", "avisar", "recordar" o "resuelto"."""
    if horas is None:
        return "nada"      # si la web no responde, no sabemos si los precios están viejos: eso lo mira la vigilancia diaria
    if horas <= umbral:
        return "resuelto" if aviso else "nada"
    if not aviso:
        return "avisar"
    return "recordar" if horas_desde(aviso["updated_at"], ahora) >= RECORDAR_HORAS else "nada"


def causa(corridas, pasos):
    """Explica, sin tecnicismos, qué pasó con las últimas actualizaciones. corridas: de la más nueva a la más vieja."""
    listas = [c for c in corridas if c.get("status") == "completed"]
    fallidas = 0
    for c in listas:
        if c.get("conclusion") != "failure":
            break
        fallidas += 1
    if fallidas:
        donde = f" El paso que falló es «{pasos[0]}»." if pasos else ""
        return (f"Las últimas {fallidas} actualizaciones fallaron." if fallidas > 1 else "La última actualización falló.") + donde
    if any(c.get("status") != "completed" for c in corridas):
        return "Hay una actualización en curso; si termina bien, se resuelve sola."
    return "Las últimas actualizaciones no fallaron: lo más probable es que GitHub esté demorando las tareas programadas."


def correo(que, horas, fecha, motivo, enlace):
    if que == "resuelto":
        return "✅ KyraNoHard: los precios volvieron a actualizarse", "<p>Hola Bruno:</p><p>Los precios de la web ya están al día. No tenés que hacer nada.</p>"
    asunto = f"⚠️ KyraNoHard: los precios no se actualizan hace {horas:.0f} horas"
    return asunto, (f"<p>Hola Bruno:</p><p><b>Qué pasó:</b> los precios de la web son del {H.escape(fecha)} (hora de Argentina). {H.escape(motivo)}</p>"
                    "<p><b>Qué ve la gente:</b> la web funciona, pero con precios viejos.</p>"
                    "<p><b>Qué hacer:</b> pasale este enlace a Claude y pedile que lo revise:<br>"
                    f"<a href=\"{H.escape(enlace)}\">{H.escape(enlace)}</a></p>")


def gh(*args):
    for i in range(3):
        r = subprocess.run(["gh", "api", *args], capture_output=True, text=True)
        if r.returncode == 0:
            return json.loads(r.stdout) if r.stdout.strip() else {}
        time.sleep(10 * (i + 1))
    raise RuntimeError("GitHub no respondió: " + r.stderr[:200])


def mandar(asunto, html, env):
    clave, de, para = env.get("BREVO_API_KEY"), env.get("NOTIFY_FROM"), env.get("AVISO_PARA")
    if not (clave and de and para):
        print("::warning::No se mandó el correo: falta BREVO_API_KEY, NOTIFY_FROM o AVISO_PARA.")
        return False
    cuerpo = {"sender": {"name": "KyraNoHard (avisos)", "email": de}, "to": [{"email": para}], "subject": asunto, "htmlContent": html}
    req = urllib.request.Request("https://api.brevo.com/v3/smtp/email", data=json.dumps(cuerpo).encode(), method="POST",
                                 headers={"api-key": clave, "content-type": "application/json", "accept": "application/json"})
    try:
        urllib.request.urlopen(req, timeout=30).read()
        print("Correo enviado:", asunto)
        return True
    except Exception as e:
        print("::warning::No se pudo mandar el correo:", type(e).__name__, getattr(e, "code", ""))
        return False


def main(env=os.environ):
    repo, ahora = env["REPO"], dt.datetime.now(dt.timezone.utc)
    simular, umbral = env.get("SIMULAR") == "1", float(env.get("UMBRAL_HORAS") or 12)
    try:
        # con el nombre que manda Python por defecto, Cloudflare rechaza el pedido
        req = urllib.request.Request(f"{env['URL']}?v={int(time.time())}", headers={"User-Agent": "KyraNoHard-aviso/1.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            upd = json.load(r)["updated"]
        horas = horas_desde(upd, ahora)
    except Exception as e:
        print("::warning::No se pudo leer la fecha de los precios publicados:", type(e).__name__, getattr(e, "code", ""))
        upd, horas = "", None
    avisos = [i for i in gh(f"repos/{repo}/issues?state=open&per_page=100") if i["title"] == TITULO and "pull_request" not in i]
    aviso = avisos[0] if avisos else None
    que = decidir(horas, aviso, ahora, umbral)
    print(f"Precios publicados: {upd or 'sin dato'}" + (f" (hace {horas:.1f} h; límite {umbral:.0f} h)" if horas is not None else "") + f" → {que}")
    if que == "nada":
        return 0
    motivo, enlace, fecha = "", f"https://github.com/{repo}/actions", ""
    if que != "resuelto":
        runs = gh(f"repos/{repo}/actions/workflows/actualizar.yml/runs?per_page=10").get("workflow_runs", [])
        mala = next((c for c in runs if c.get("status") == "completed"), None)
        pasos = []
        if mala and mala.get("conclusion") == "failure":
            enlace = mala["html_url"]
            jobs = gh(f"repos/{repo}/actions/runs/{mala['id']}/jobs").get("jobs", [])
            pasos = [s["name"] for j in jobs for s in j.get("steps") or [] if s.get("conclusion") == "failure"]
        motivo = causa(runs, pasos)
        fecha = (dt.datetime.fromisoformat(upd.replace("Z", "+00:00")) - dt.timedelta(hours=3)).strftime("%d/%m a las %H:%M")
    asunto, html = correo(que, horas, fecha, motivo, enlace)
    if simular:
        print("(simulación: no se manda ni se abre nada)\nAsunto:", asunto, "\n", html)
        return 0
    texto = f"{asunto}\n\n{motivo}\n\n{enlace}" if que != "resuelto" else "Los precios volvieron a actualizarse: se cierra solo."
    # primero el aviso de GitHub, que es lo que evita repetir el correo en cada revisión
    if que == "avisar":
        gh(f"repos/{repo}/issues", "-f", f"title={TITULO}", "-f", f"body={texto}")
    else:
        gh(f"repos/{repo}/issues/{aviso['number']}/comments", "-f", f"body={texto}")
        if que == "resuelto":
            gh("-X", "PATCH", f"repos/{repo}/issues/{aviso['number']}", "-f", "state=closed")
    mandar(asunto, html, env)
    return 0


if __name__ == "__main__":
    sys.exit(main())
