# Formulario de sensibilización – PWA (SNGR / DGIR)

Aplicación web instalable en celular que funciona sin conexión. Los registros se guardan en el dispositivo y se envían a una hoja de Google Sheets cuando hay conexión.

## Archivos

| Archivo | Función |
|---|---|
| `index.html` | Formulario, mapa Leaflet/OpenStreetMap, cola local y envío |
| `sw.js` | Service worker: guarda la aplicación para uso sin conexión. `VERSION` se sube en cada cambio |
| `manifest.webmanifest` | Instalación en la pantalla de inicio |
| `catalogos.json` | Cascada DPA (zonas, provincias, cantones, parroquias) y catálogos de actores, temáticas y desgloses |
| `config.example.js` | Plantilla de configuración. Copiar como `config.js` |
| `config.js` | Enlace y token del backend. No compartir el token real |
| `logo_sngr.png`, `icons/`, `img/` | Logos e íconos |

## Cómo replicar este proyecto

1. **Hoja de Google Sheets.** Crear una hoja con dos pestañas: `form_sen` (registros) y `dpa_limites` (catálogo DPA, códigos como texto).
2. **Apps Script.** En la hoja, Extensiones → Apps Script. Pegar el código del backend (archivo Code.gs que entrega el responsable del proyecto) y reemplazar `SPREADSHEET_ID` por el ID de su hoja.
3. **Token.** Generar un token nuevo y guardarlo en Propiedades del script con la clave `TOKEN_FORMULARIO`.
4. **Encabezados.** Vaciar la pestaña `form_sen` y ejecutar una vez `inicializarEncabezados`. Escribe la fila 1 (etiquetas) y la fila 2 (nombres técnicos). Los datos empiezan en la fila 3.
5. **Implementación.** Implementar → Nueva implementación → Aplicación web. Ejecutar como: Yo. Quién tiene acceso: Cualquier persona. Copiar la URL que termina en `/exec`.
6. **Configuración.** Copiar `config.example.js` como `config.js` y poner la URL y el token. No subir el `config.js` real con datos reales a un repositorio público.
7. **GitHub Pages.** Settings → Pages → Branch `main`, carpeta `/ (root)`.
8. **Celular.** Abrir el enlace de GitHub Pages, instalar la app y probar: enviar en línea, guardar sin conexión y enviar pendientes.

## Advertencias

- El código del backend y los datos no están en este repositorio. Los registros con cédulas y nombres viven solo en la hoja de Google Sheets, en la cuenta institucional.

- El repositorio público expone el contenido de `config.js`. Cualquiera que vea el sitio puede leer el token. Por eso el token debe considerarse de uso limitado y cambiarlo si se filtra.
- Cada cambio en `Code.gs` requiere una nueva versión de la implementación. La URL no cambia.
- Cada cambio en archivos de la PWA requiere subir `VERSION` en `sw.js`.
