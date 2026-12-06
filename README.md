# Carmen & Francisco · Invitación web

Sitio estático de la boda del **sábado 6 de febrero de 2027** en **Desagüe Rupanco, Km 40, Osorno, Chile**.

Incluye:

- Presentación inicial de unos **7 segundos** con la silueta de la pareja. Se mantiene mientras se carga la foto del hero y las fuentes, con un máximo de 12 segundos.
- Portada con foto presionable: al tocar la fotografía se abre **Información del día**.
- Accesos rápidos a información, regalos y ubicación.
- Selector de ruta para **Google Maps, Waze y Apple Maps**.
- Datos de transferencia con botones para copiar.
- Botón para agregar el evento al calendario.
- Instalación como app (PWA) y aviso cuando hay una versión nueva.
- Funcionamiento sin conexión después de la primera visita.

---

## 1. Detalle

> El botón de la esquina inferior derecha permite instalar la página como app. En iPhone/iPad se instala desde **Compartir → Añadir a pantalla de inicio**. En Android, desde el menú **⋮ → Instalar aplicación**.

---

## 2. Estructura

```text
boda-perfil-v2/
├── index.html                  Página principal
├── manifest.webmanifest        Nombre, iconos y accesos directos de la app
├── sw.js                       Service worker: caché, offline y actualizaciones
├── version.json                Versión publicada; activa el aviso de actualización
├── offline.html                Pantalla de respaldo sin conexión
├── _headers                    Cabeceras de caché/seguridad para Netlify
├── favicon.ico
├── assets/
│   ├── css/styles.css          Estilos, animaciones y presentación de 7 s
│   ├── css/noscript.css        Ajustes cuando JavaScript está desactivado
│   ├── js/app.js               Modales, mapas, calendario, PWA y copiar datos
│   ├── fonts/                  Fuentes locales WOFF2
│   └── icons/                  Iconos de instalación
└── img/
    ├── foto*-*.webp/.jpg       Variantes optimizadas y responsive
    ├── silueta-*.webp/.jpg     Imagen de la presentación
    └── originales/             Fotos fuente (no se usan en la página)
```



## 3. Actualizar contenido y avisar a quienes ya instalaron la app

Cuando cambies textos, fotos, estilos o lógica:

1. Cambiar `APP_VERSION` y `BUILD_DATE` en `assets/js/app.js`.
2. Cambiar todas las rutas `?v=` de `index.html`:
   - `manifest.webmanifest?v=...`
   - `assets/css/styles.css?v=...`
   - `assets/js/app.js?v=...`
3. Cambiar `VERSION` en `sw.js` y las rutas `?v=` de su lista `CORE`.
4. Actualizar `version.json`:
   ```json
   {
     "version": "1.3.0",
     "built": "2026-12-06",
     "notes": "Describe el cambio."
   }
   ```
5. Publica.

La página compara `version.json` con su propia versión al abrirse, al volver a la pestaña, al recuperar conexión y cada cinco minutos mientras permanece abierta. Si no coinciden, muestra **Actualizar** en el botón del borde y un aviso, una vez por cada versión nueva. Al aceptar, recarga con el contenido nuevo.

**Importante:** si cambias una foto manteniendo el mismo nombre, sube también la versión. Así se borra la caché anterior y se descargan las variantes nuevas.

---

## 4. Ajustar la presentación inicial

En `assets/css/styles.css`:

```css
--presentation-duration: 7000ms;  /* tiempo mínimo visible */
--presentation-max: 12000ms;      /* espera máxima si la red es lenta */
```

La presentación espera:

- que la foto principal esté cargada,
- que las fuentes estén listas,
- que termine la carga de la página.

Si todo está listo antes de 7 segundos, igualmente se respeta el mínimo. Si el fondo tarda más, se mantiene hasta 12 segundos. El botón **Entrar** permite saltarla.

---

## 5. Mapas

Los enlaces están en `index.html` (selector de apps) y en `assets/js/app.js` (`MAP_LINKS`).

- Google Maps: `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG&travelmode=driving`
- Apple Maps: `https://maps.apple.com/?daddr=LAT,LNG&dirflg=d`
- Waze: `https://waze.com/ul?ll=LAT,LNG&navigate=yes&zoom=17`

Si cambian las coordenadas, actualízalas en:
1. Los enlaces de `#mapa` en `index.html`.
2. `LAT`, `LNG` y `MAP_LINKS` en `assets/js/app.js`.
3. El texto visible de coordenadas y el `<noscript>`.
4. El archivo `.ics` si corresponde (se genera desde `app.js`).

---

## 6. Notas técnicas

- Sin dependencias, sin build y sin peticiones a terceros.
- Fuentes locales; no se cargan Google Fonts.
- CSP restrictiva en `index.html`.
- Modales accesibles con foco atrapado, `Escape` y cierre por fondo.
- Los enlaces `#info`, `#mapa`, `#regalo` e `#instalar` funcionan también sin JavaScript mediante `:target`.
- El service worker precarga lo esencial y descarga la galería en segundo plano.
- `version.json` se consulta sin caché.

Versión actual: **1.3.0** · 06.12.2026
# boda-carmen-francisco
