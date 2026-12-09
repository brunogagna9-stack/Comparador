# Cómo activar el intérprete con IA del asistente (Cloudflare, gratis)

Hacelo **después** de que se publique la etapa 11. Hasta que no lo actives, el asistente funciona igual que siempre, solo con reglas.
Lleva unos 10 minutos. No hace falta tarjeta de crédito y no hay que contratar ningún plan.

## 1. Crear un token en Cloudflare

1. Entrá a https://dash.cloudflare.com con tu cuenta, la misma donde está kyranohard.com.ar.
2. Arriba a la derecha, abrí tu perfil → **My Profile** → **API Tokens** → **Create Token**.
3. En la plantilla **Edit Cloudflare Workers**, tocá **Use template**.
4. Completá dos campos:
   - En **Account Resources**: Include → tu cuenta.
   - En **Zone Resources**: Include → Specific zone → **kyranohard.com.ar**.
5. Tocá **Continue to summary** y después **Create Token**.
6. Copiá el token. Cloudflare lo muestra **una sola vez**. **No lo pegues en el chat ni en ningún archivo.**

## 2. Copiar el identificador de la cuenta

En el panel de Cloudflare, entrá al dominio kyranohard.com.ar. En la columna de la derecha aparece **Account ID**: copialo.

## 3. Guardar los dos datos en GitHub (como secretos)

1. Entrá a https://github.com/brunogagna9-stack/Comparador → **Settings** → **Secrets and variables** → **Actions**.
2. Tocá **New repository secret** y creá estos dos:
   - Nombre `CLOUDFLARE_API_TOKEN`: valor, el token del paso 1.
   - Nombre `CLOUDFLARE_ACCOUNT_ID`: valor, el identificador del paso 2.

## 4. Desplegar

No hace falta hacer nada: cada vez que se publica un cambio en `worker/`, GitHub lo despliega solo
(workflow «Desplegar intérprete con IA del asistente»). El botón **Run workflow** aparece en Actions recién
cuando ese workflow está publicado; sirve para volver a desplegar a mano si alguna vez hiciera falta.
Activado el 7/12/2026.

## Qué tenés que saber

- **Costo:** Cloudflare da 10.000 «neuronas» por día sin cargo. Cada reinterpretación gasta unas 4, así que alcanza para unas 2.500 por día (es una estimación con los tokens medidos en las pruebas). Si se terminan, la IA deja de responder hasta el día siguiente y el asistente sigue con reglas. En el plan gratuito **no se cobra nada**.
- **Qué se envía:** la pregunta y el encabezado de las últimas respuestas del chat. No se envían la cuenta, la lista de productos ni el historial. Esto ya está explicado en la Política de privacidad.
- **Para apagarlo:** en Cloudflare → Workers & Pages → kyranohard-asistente → Settings → borrar la ruta, o borrar el Worker.
