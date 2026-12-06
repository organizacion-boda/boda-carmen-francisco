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

## 1. Antes de publicar

Revisa estos datos en `index.html`:

- [ ] **Datos bancarios reales.** Ahora hay valores de ejemplo:
  - Nombre: `Carmen Aguilera / Francisco Angulo`
  - RUT: `12.345.678-9`
  - Banco: `Banco Estado`
  - Cuenta: `Cuenta Corriente`
  - Número: `000-12345678-0`
- [x] **Dominio final.** `index.html` usa `https://organizacion-boda.github.io/boda-carmen-francisco/` en `canonical`, Open Graph y Twitter.
- [ ] **Coordenadas.** Están en `-40.7580833, -72.6981389` en `index.html` y `assets/js/app.js`. Si cambia el punto exacto, actualiza ambos archivos.
- [ ] **Horarios y textos.** Están directamente en `index.html`. La versión del documento fuente es: llegada 12:00, ceremonia 12:30, almuerzo 14:30, fotos 16:30, celebración 18:00.
- [ ] Prueba la instalación y los mapas en un teléfono real.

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

### Sobre `img/originales`

Son los archivos fuente. La página **no los carga**, pero ocupan unos 24 MB. Para publicar puedes excluir esa carpeta del despliegue; las versiones optimizadas de `img/` son las que necesita el sitio. Conserva una copia aparte.

---

## 3. Ver el sitio en tu computador

El sitio debe abrirse con un servidor local para que funcionen el service worker y la instalación. No lo pruebes solo con doble clic en `index.html`.

Opciones:

```bash
# Si tienes Python
python -m http.server 4173

# Si tienes Node.js
npx serve .
```

Luego abre `http://localhost:4173/`.

En Visual Studio Code también sirve la extensión **Live Server**.

---

## 4. Publicar

### Netlify (recomendado)

1. Entra a <https://app.netlify.com/drop>.
2. Arrastra la carpeta `boda-perfil-v2` completa (puedes omitir `img/originales`).
3. Netlify entrega una URL `*.netlify.app`. Si usas otra URL, actualiza las URL canónicas de `index.html`.
4. El archivo `_headers` ya configura caché y cabeceras de seguridad en Netlify.

### Vercel

1. Importa la carpeta como proyecto estático.
2. Framework preset: **Other**.
3. Build command: vacío. Output directory: `.` (o la carpeta donde esté `index.html`).
4. El archivo `_headers` no se aplica en Vercel; si necesitas esas cabeceras, configúralas en `vercel.json`.

### GitHub Pages

1. Sube el contenido a un repositorio.
2. Settings → Pages → Deploy from a branch → carpeta raíz.
3. Las rutas son relativas, así que funciona tanto en la raíz como en un subdirectorio.
4. El archivo `.nojekyll` ya incluido evita que GitHub Pages procese o descarte archivos del sitio.
5. Debe servirse por **HTTPS** para que funcione la instalación como app.
6. Tras publicar, abre la URL final una vez con conexión y prueba el botón **Instalar app**. En Chrome o Edge aparecerá el aviso de instalación; en iPhone/iPad se usa **Compartir → Añadir a pantalla de inicio**.

> El service worker solo se registra en `https://` o en `localhost`. En un hosting sin HTTPS la página se ve, pero no se instala ni funciona offline.

---

## 5. Actualizar contenido y avisar a quienes ya instalaron la app

Cuando cambies textos, fotos, estilos o lógica:

1. Cambia `APP_VERSION` y `BUILD_DATE` en `assets/js/app.js`.
2. Cambia todas las rutas `?v=` de `index.html`:
   - `manifest.webmanifest?v=...`
   - `assets/css/styles.css?v=...`
   - `assets/js/app.js?v=...`
3. Cambia `VERSION` en `sw.js` y las rutas `?v=` de su lista `CORE`.
4. Actualiza `version.json`:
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

## 6. Ajustar la presentación inicial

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

## 7. Reemplazar fotos

La página usa WebP con respaldo JPEG y `srcset`. Para mantener el rendimiento:

- Conserva los nombres y tamaños de las variantes actuales, o genera nuevas variantes y actualiza el `srcset` en `index.html`.
- No subas las fotos originales de varios MB.
- Mantén `width` y `height` correctos para evitar saltos de diseño.
- Las fotos de la galería usan carga diferida; la del hero se precarga.

Variantes actuales:

| Foto | Variantes |
|---|---|
| Hero / foto 1 | 480, 959 |
| Foto 2 | 480, 960 |
| Foto 3 | 480, 800, 1200 |
| Fotos 4–6 | 480, 960 |
| Foto 7 | 480, 960, 1440 |

---

## 8. Mapas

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

## 9. Pruebas recomendadas antes de enviar la invitación

- [ ] Abrir en Chrome/Edge de escritorio y en Safari/Chrome de teléfono.
- [ ] Tocar la foto del hero y comprobar que abre “Información del día”.
- [ ] Abrir regalos, copiar cada dato y “Copiar todos los datos”.
- [ ] Abrir el selector de mapas y probar las tres aplicaciones.
- [ ] Instalar como app en Android y en iPhone.
- [ ] Activar modo avión después de una visita y volver a abrir.
- [ ] Publicar una versión nueva y comprobar el aviso **Actualizar**.
- [ ] Revisar que los datos bancarios sean los definitivos.

---

## 10. Notas técnicas

- Sin dependencias, sin build y sin peticiones a terceros.
- Fuentes locales; no se cargan Google Fonts.
- CSP restrictiva en `index.html`.
- Modales accesibles con foco atrapado, `Escape` y cierre por fondo.
- Los enlaces `#info`, `#mapa`, `#regalo` e `#instalar` funcionan también sin JavaScript mediante `:target`.
- El service worker precarga lo esencial y descarga la galería en segundo plano.
- `version.json` se consulta sin caché.

Versión actual: **1.3.0** · 06.12.2026
# boda-carmen-francisco
