# Formulario de sensibilización – PWA (SNGR / DGIR)

Aplicación web instalable en celular que funciona sin conexión. Los registros se guardan en el dispositivo y se envían a la matriz de Google Sheets cuando hay conexión.

## Archivos

| Archivo | Función |
|---|---|
| `index.html` | Formulario, mapa Leaflet/OpenStreetMap, cola local y envío |
| `sw.js` | Service worker: guarda la aplicación, la cascada DPA, el mapa visto y el logo para uso sin conexión |
| `manifest.webmanifest` | Instalación en pantalla de inicio |
| `catalogos.json` | Cascada DPA (24 provincias, 222 cantones, 1.042 parroquias), actores y temáticas |
| `config.js` | URL de la web app de Apps Script y token |
| `icons/` | Íconos de la aplicación (pin rojo) |

## 1. Preparar Apps Script

1. En el proyecto de Apps Script del formulario, reemplace `Code.gs` por la versión actualizada.
2. En **Configuración del proyecto → Propiedades del script**, agregue:
   - Clave: `TOKEN_FORMULARIO`
   - Valor: un texto largo y aleatorio (por ejemplo, 32 caracteres). Guárdelo; irá en `config.js`.
3. **Implementar → Administrar implementaciones → Editar → Nueva versión → Implementar.**
   Copie la URL que termina en `/exec`.

## 2. Configurar la PWA

Edite `config.js`:

```js
const CONFIG = {
  ENDPOINT: 'https://script.google.com/macros/s/ID_DE_SU_IMPLEMENTACION/exec',
  TOKEN: 'el mismo valor de TOKEN_FORMULARIO'
};
```

## 3. Publicar en GitHub Pages

1. Cree un repositorio y suba todos los archivos de esta carpeta a la raíz.
2. **Settings → Pages → Deploy from a branch → main / (root).**
3. Abra la URL que muestra GitHub Pages (`https://usuario.github.io/repositorio/`) desde el celular.
4. Instálela:
   - **Android (Chrome):** menú ⋮ → *Instalar aplicación* o *Agregar a la pantalla de inicio*.
   - **iPhone (Safari):** botón Compartir → *Agregar a pantalla de inicio*.

Después de cada cambio, suba los archivos de nuevo y cambie `VERSION` en `sw.js` (por ejemplo, `sensib-v2`) para que los celulares descarguen la versión nueva.

## Notas importantes

- **Token:** cualquiera que vea el código de la página puede ver el token. Si el repositorio es público, el token queda expuesto. Se recomienda un repositorio privado (requiere plan de GitHub que permita Pages en repos privados) o un hosting institucional.
- **Acceso a la web app:** en el despliegue, elija quién puede ejecutarla. Para la PWA se necesita acceso *Cualquier persona*, por eso el token es imprescindible.
- **Datos locales:** los registros pendientes quedan en el navegador del celular hasta que se envían. Si se borran los datos del navegador antes de sincronizar, se pierden.
- **Mapa sin conexión:** solo se ven las teselas que el dispositivo ya cargó. El GPS sí funciona sin internet.
- **Duplicados:** cada registro tiene un identificador único; si un envío se repite, la hoja no lo duplica.
