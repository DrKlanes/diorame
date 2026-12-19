# Enlace de 24 h para «Enviar al móvil»: investigación (19 dic 2026)

**Estado: aparcado por decisión de Moisés (19 dic 2026). Nada construido, ninguna cuenta creada.**
Pregunta: que un enlace siga funcionando unas 24 h con el ordenador de quien envía apagado, gratis y sin sorpresas.
Hecha en una sesión aparte. Las marcas [VERIFICADO] son de esa sesión; las condiciones de los proveedores cambian: releerlas antes de construir.

## 0. Conclusión

**Recomendación: un buzón cifrado propio en el plan gratuito de Cloudflare (Workers + KV).** El dibujo se cifra en el navegador, la clave viaja solo tras el `#` del enlace y el buzón lo borra a las 24 h. Es la única opción encontrada que cumple a la vez: gratis sin tarjeta, al pasarse corta en vez de cobrar, borrado automático y un proveedor que no es una sola persona. Además no depende de relés, de la hora del móvil ni de que los dos equipos se alcancen. El envío directo de hoy se queda.

- **Cabida:** 1 GB en total, unos 650 dibujos de 1,5 MB a la vez. Tope propuesto: 10 MB por dibujo.
- **Lo que tiene en contra:** Diorame deja de ser «sin servidor»; alguien puede llenar el cupo (ese día no hay enlace de 24 h, nunca una factura); se guardan 24 h archivos de otros que no se pueden ver; un dibujo recién subido puede tardar ~60 s en verse desde otra red.
- **Mejor alternativa:** la nube de quien envía (Dropbox o Drive) y un enlace del visor que la lea. Sin servidor, pero con cuatro pasos para quien envía y sobre direcciones no documentadas.
- **No hay** una vía fiable sin servidor propio (§4) ni una idea inesperada que aguante (§6).

**Qué tendría que aportar Moisés:** crear la cuenta de Cloudflare (correo, sin tarjeta) y aceptar sus condiciones; una línea nueva en Privacidad y un correo de contacto; el tope por dibujo y la duración.

**Plan, si se retoma:** (1) una prueba de una hora con la cuenta: subir 10 MB aleatorios, medir el retraso entre redes y confirmar el borrado; si falla, se para ahí. (2) El buzón: subir, descargar, caducidad, tope, límite por IP, Turnstile. (3) En Diorame: cifrar antes de subir, opción «Enlace de 24 h», y el visor descarga, descifra y reintenta. (4) Mensajes para buzón lleno y enlace caducado. (5) Textos en los dos idiomas, tests, Privacidad y docs. (6) Vigilancia diaria junto a la de los relés, y prueba en Pixel e iPad.

**Mejora aparte, sin construir:** un formato compacto para los puntos bajaría un dibujo de 1,4–1,6 MB a 0,2–0,3 MB (§1). También aceleraría el envío directo con datos móviles. Redondea las coordenadas a 0,1 px: habría que demostrar que no cambia nada en pantalla.

## 1. Tamaños medidos [VERIFICADO, Node 24, 19 dic 2026]

| Dibujo | JSON | gzip (lo que viaja hoy) | brotli 11 | Binario compacto + brotli (0,1 px) |
|---|---|---|---|---|
| `public/examples/diorame_onboarding.dior` (2 369 trazos, 105 002 puntos) | 5,48 MB | 1,60 MB | 1,25 MB | 0,18 MB |
| `public/viewer/diorama-3d.json` (768 trazos, 51 649 puntos, 1 imagen) | 3,13 MB | 0,73 MB | 0,53 MB | 0,10 MB |
| `public/viewer/nazgul.json` (2 778 trazos, 114 054 puntos) | 7,09 MB | 1,44 MB | 1,10 MB | 0,26 MB |

- El 99 % del peso son los puntos (`points`: `{x, y, pressure}` como texto).
- «Binario compacto» = puntos como diferencias enteras (x, y a 0,1 px; presión a 1/255) en varint, el resto del JSON igual, y brotli. Es una estimación de laboratorio: no existe en la app, y el redondeo a 0,1 px cambia los datos (habría que demostrar 0 px de cambio en pantalla o aceptarlo solo para el visor).
- Solo redondear a 0,1 px y gzip: 0,56 / 0,28 / 0,64 MB.
- Con imágenes importadas el `.dior` no baja (ya medido en `docs/mobile-parallax-investigacion.md` §15: 4,9–17,8 MB).

## 2. Cloudflare, plan gratuito [VERIFICADO en documentación oficial, leída el 19 dic 2026]

- Workers KV gratis: 1 GB almacenado, 1 000 escrituras/día, 100 000 lecturas/día, 1 000 borrados/día, valor máximo 25 MiB. Al superar un límite diario «further operations of that type will fail with an error»; se reinicia a las 00:00 UTC. https://developers.cloudflare.com/kv/platform/pricing/ (modificada 24 nov 2026) y https://developers.cloudflare.com/kv/platform/limits/ (30 oct 2026)
- Caducidad nativa: `expirationTtl` en segundos, mínimo 60. https://developers.cloudflare.com/kv/api/write-key-value-pairs/
- Consistencia: un valor recién escrito puede tardar «up to 60 seconds or more» en verse desde otra zona; los «no existe» también se cachean. https://developers.cloudflare.com/kv/concepts/how-kv-works/
- Workers gratis: 100 000 peticiones/día (después, error 1027), 10 ms de CPU por petición, 128 MB de memoria, cuerpo de subida hasta 100 MB, 5 cron. https://developers.cloudflare.com/workers/platform/limits/
- Sin tarjeta: «Start building for free — no credit card» (https://www.cloudflare.com/plans/). Sin tarjeta en la cuenta no hay nada que cobrar.
- R2 (10 GB gratis) SÍ pide pasar por un «checkout» para suscribirse y factura lo que pase del gratuito; los límites de gasto de Cloudflare solo cubren Workers y Durable Objects, no R2 ni KV. https://developers.cloudflare.com/r2/get-started/ · https://developers.cloudflare.com/r2/pricing/ · https://developers.cloudflare.com/billing/manage/spend-management/
- `*.workers.dev` sirve sin dominio propio; Cloudflare lo describe como para «personal or hobby projects»; pasa un «Browser Integrity Check» que no se puede quitar (afecta a clientes con User-Agent de librería, no a navegadores). https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- Turnstile (comprobación «no soy un robot» invisible): gratis, 20 widgets, desafíos ilimitados. https://developers.cloudflare.com/turnstile/plans/
- Condiciones: la cláusula de «archivos grandes» habla de la CDN y remite precisamente a la Developer Platform para servirlos (texto leído, actualizado 14 dic 2026; la interpretación para blobs cifrados pequeños queda [POR CONFIRMAR]). https://www.cloudflare.com/service-specific-terms-application-services/

- El DNS de `dumaker.com` lo lleva cdmon, no Cloudflare [VERIFICADO, nslookup]: el servicio iría en una dirección `*.workers.dev`, no en un subdominio propio.
- Sin probar [POR CONFIRMAR, hace falta una prueba con cuenta]: que una subida de 10 MB pase por el Worker a KV dentro de los 10 ms de CPU, y cuánto tarda de verdad un dibujo recién subido en verse desde otra red.

## 3. Otros proveedores gratuitos (búsqueda delegada; lo marcado ✔ lo releí yo en la página oficial)

- **Vercel Blob, plan Hobby** ✔: 1 GB, 10 GB de transferencia, 2 000 operaciones «avanzadas» al mes (subir = 1, poner caducidad = 1 más → ~1 000 envíos/mes). Al pasarse: «you lose access to Blob and must wait 30 days… You won't incur overage charges». Caducidad `ttlDays` en días enteros, aplicada a medianoche UTC (vive 24–48 h). Necesita una función propia que emita el permiso de subida. https://vercel.com/docs/vercel-blob/usage-and-pricing · https://vercel.com/docs/vercel-blob/using-blob-sdk. Cláusula «no comercial» del plan Hobby: no la encontré en las páginas leídas [POR CONFIRMAR].
- **Supabase** y **Appwrite**: gratis sin cargos, pero el proyecto se pausa tras 1 semana sin actividad. https://supabase.com/pricing · https://appwrite.io/pricing
- **Firebase Cloud Storage**: exige plan de pago por uso (tarjeta) desde el 3 feb 2026. https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024. Firebase Spark (base de datos, sin método de pago) obligaría a trocear el archivo.
- **Backblaze B2**: bucket público exige tarjeta o historial de pago; factura. **Tigris**: mide y cobra. **Storj**: solo prueba de 30 días. **Upstash**: el permiso de escritura no puede ir en la página. **Netlify Blobs**: sin caducidad nativa, solo mediante funciones.
- La búsqueda delegada dice que **Deno Deploy** cierra en abril de 2027 y **Val Town** el 10 ene 2027 (https://deno.com/blog/cloudflare, https://www.val.town/pricing): no lo releí yo [POR CONFIRMAR]; no afecta a la recomendación.

## 4. Almacenes públicos sin cuenta (búsqueda delegada, medido con curl el 19 dic 2026)

- **Litterbox** (litterbox.catbox.moe): el único que funciona de punta a punta desde una página: sin cuenta, permite subir y descargar desde otro sitio web, 1 GB, caducidad de 1/12/24/72 h. Probado con 16 KB aleatorios (caducados en 1 h). En contra: una sola persona con donaciones; sus dominios están bloqueados por DNS en Australia y por filtros de varios operadores (lo dice su propia FAQ, https://catbox.moe/faq.php); sus condiciones piden permiso para uso comercial o como CDN (https://catbox.moe/legal.php); guarda IP; sin garantía.
- **tmpfiles.org, tempfile.org, filebin, gofile, pixeldrain, file.io**: aceptan la subida pero ya no dejan descargar el archivo directamente desde otra página (página intermedia, cuenta o pago). **0x0.st, temp.sh, uguu.se, bashupload, transfer.sh, x0.at**: caídos o sin permiso de origen cruzado ese día. **ntfy.sh**: 3 h como máximo.
- **Blossom (Nostr)**: se puede subir con una clave desechable, pero los servidores grandes rechazan lo que no sea imagen/vídeo (nostr.build, nostrcheck, azzamo; Primal rechaza por código cualquier archivo cifrado). Aceptaron la sonda sin datos: nostr.download, blossom.data.haus, blossom.yakihonne.com, blossom.ditto.pub y dos personales. Ninguno publica retención ni condiciones. Caídos: cdn.satellite.earth, files.v0l.io.
- **IPFS**: no hay forma de añadir contenido sin cuenta (las pasarelas escribibles se retiraron; Storacha/web3.storage redirigen a un servicio con cuenta; Pinata y Filebase piden clave). Sin «pinning» el contenido se borra.
- **Relés de Nostr como almacén**: 131 KB–1 MB por mensaje según el relé (NIP-11); 2 MB serían 20–40 notas; sin retención garantizada (uno de los nuestros, bucket.coracle.social, guarda 30 s); es abuso de una infraestructura de voluntarios.

## 5. La nube del propio usuario (búsqueda delegada, medido con curl; sin probar en navegador ni en móvil)

- **Dropbox**: un enlace público se puede leer desde otra página cambiando el servidor a `dl.dropboxusercontent.com` (responde con permiso de origen cruzado). No está documentado. El «Chooser» oficial sí lo está, pero su enlace directo caduca a las 4 h. https://docs.dropboxapi.com/dropbox-api/docs/pre-built-components/chooser
- **Google Drive**: `drive.usercontent.google.com/download?id=…&export=download` respondió bien para un archivo pequeño (no documentado); uno de 476 MB devuelve una página de aviso de virus. Vía documentada: API de Drive con una clave gratuita. https://developers.google.com/workspace/drive/api/guides/limits
- **OneDrive, iCloud**: no se pueden leer desde otra página de forma fiable; solo entregar el archivo a mano.

## 6. Ideas no obvias, con el dato que las tumba

1. Meter el dibujo en el propio enlace o QR: aun con formato compacto pesa 100–260 KB; un QR lleva 2,9 KB. 35–90 veces más de lo que cabe.
2. Que el móvil que ya lo recibió lo siga sirviendo: el navegador del móvil duerme la página en segundo plano (iOS la corta). No es un servidor. Queda como «reenviar en mano» de móvil a móvil.
3. Relés de Nostr como almacén: ver §4.
4. Esconder el dibujo dentro de una imagen para que viaje como foto: las apps de chat recomprimen las fotos; la capacidad que sobrevive a eso es de decenas de KB [estimación propia, sin medir].
5. Enlace que vale mientras Diorame esté abierto en cualquier pestaña (no solo la ventana de envío): no cumple «ordenador apagado».
