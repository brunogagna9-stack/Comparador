# Cabeceras de seguridad (Cloudflare) — actualización 51

GitHub Pages no permite agregar cabeceras HTTP. Se agregan en Cloudflare con el proxy activado (nube naranja).

## Configuración

1. **SSL/TLS → Overview:** modo **Full** (no «Flexible»: daría un bucle de redirecciones; no «Full (strict)»: si GitHub no
   llegara a renovar su certificado detrás del proxy, el sitio se caería).
2. **SSL/TLS → Edge Certificates:** «Always Use HTTPS» activado.
3. **DNS:** los 4 registros A (185.199.108-111.153) y el CNAME `www` en **Proxied** (nube naranja).
4. **Rules → Transform Rules → Modify Response Header** («Cabeceras de seguridad», todas las solicitudes), *Set static*:
   - `X-Frame-Options: SAMEORIGIN`
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
   - `Content-Security-Policy` (primero como `Content-Security-Policy-Report-Only` para probar):

```
default-src 'self'; script-src 'self' 'unsafe-inline' https://gc.zgo.at https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://zmtawxmplqkiawmtccdq.supabase.co wss://zmtawxmplqkiawmtccdq.supabase.co https://*.goatcounter.com https://cloudflareinsights.com; frame-src 'none'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; worker-src 'self'; manifest-src 'self'; upgrade-insecure-requests
```

5. **SSL/TLS → Edge Certificates → HSTS:** max-age 6 meses, sin «preload» (se puede sumar más adelante).

## Por qué cada fuente de la política

- `'unsafe-inline'` en scripts y estilos: las páginas tienen código propio escrito adentro del HTML. Sacarlo exige mover
  ese código a archivos aparte (tarea futura). Aun así se bloquea cualquier script de otro dominio no listado.
- `gc.zgo.at` / `*.goatcounter.com`: medición de visitas sin cookies (si se activa en config.json).
- `zmtawxmplqkiawmtccdq.supabase.co`: cuentas de usuario.
- `static.cloudflareinsights.com` / `cloudflareinsights.com`: medición sin cookies que Cloudflare agrega sola al activar el proxy.
- `img-src https:`: las fotos vienen de los sitios de cada tienda.
- **Si se activa Google AdSense o Analytics** (config.json → ads), hay que sumar sus dominios a `script-src`,
  `connect-src`, `img-src` y `frame-src`; si no, los anuncios no cargan.

## Verificación

Simulada el 28/11/2026 sobre el sitio publicado (15 páginas + asistente, celular): sin violaciones ni errores. Control
negativo: quitando `'unsafe-inline'` aparecen 8 violaciones, o sea la simulación sí aplica la política.
Para deshacer todo: volver los registros DNS a «DNS only» (nube gris).

28/11/2026: en modo prueba (Report-Only) sobre el sitio real apareció solo el script de medición de Cloudflare; se sumó y la simulación en modo real dio 0 violaciones.
