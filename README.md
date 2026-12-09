# Soruna — Catálogo Web de Skincare Coreano (Perú)

Landing page y catálogo interactivo responsivo para **Soruna**, construido con **HTML5**, **CSS3**, **Bootstrap 5** y **JavaScript Vanilla**, estructurado alrededor de `productos.json` para actualizar precios, stock y productos sin tocar código.

## Características principales

- **Catálogo dinámico desde `productos.json`**: los productos, marcas, categorías y filtros de tipo de piel se generan automáticamente a partir del archivo JSON.
- **Buscador instantáneo (sin distinción de tildes)** por nombre, marca, categoría o ingrediente clave.
- **Filtros combinables** por marca, paso de rutina, tipo de piel, disponibilidad en stock y ordenamiento por precio.
- **Precios en Soles Peruanos (`S/`)** con precio anterior tachado opcional y control automático de stock (*En stock*, *Últimas unidades*, *Agotado*).
- **Detalle y modo de uso paso a paso** en modal interactivo con ingredientes clave y *Tip Soruna*.
- **Carrito persistente (`localStorage`) + pedido directo por WhatsApp** con resumen detallado de productos, cantidades, precios unitarios, subtotal, envío gratis configurable y datos opcionales de entrega.

## Estructura del proyecto

```text
soruna-catalogo/
├── index.html          # Landing page, catálogo, modal de uso y carrito offcanvas
├── productos.json      # Configuración de tienda (WhatsApp) y listado de productos
├── css/
│   └── styles.css      # Sistema visual editorial K-Beauty sobre Bootstrap 5
├── js/
│   └── app.js          # Carga de productos.json, filtros, carrito y enlace WhatsApp
└── assets/
    └── img/            # Fotografías de portada y productos
```

## Cómo actualizar stock, precios o tu número de WhatsApp

Edita directamente [`productos.json`](productos.json):

1. **Configuración de tienda** (bloque `"tienda"`):
   ```json
   "tienda": {
     "nombre": "Soruna",
     "whatsapp": "51999999999",
     "moneda": "S/",
     "envioGratisDesde": 199,
     "appsScriptUrl": "",
     "usarPrecioPromo": false
   }
   ```
   - `whatsapp`: formato internacional de Perú sin `+` ni espacios (ejemplo: `51987654321`).
   - `usarPrecioPromo`: cámbialo a `true` si deseas mostrar automáticamente `precioPromo` con el precio de lista tachado.
   - `appsScriptUrl`: opcional; si despliegas un Web App en tu Google Apps Script que devuelva los productos de `PRODUCTOS` + `INVENTARIO` + `PRECIOS` en JSON, el catálogo sincronizará stock, precios y fotos en vivo al abrirse.

2. **Fotos desde Google Drive (columna G de `PRODUCTOS`)**:
   - Pega directamente el enlace compartido de Google Drive (`https://drive.google.com/file/d/.../view?usp=sharing`) en `"imagenUrl"`.
   - El catálogo convierte automáticamente el enlace a una imagen optimizada de Drive (asegúrate de que la carpeta `Fotos` o el archivo tenga acceso *"Cualquier persona con el enlace"*). Si aún no tiene foto en Drive, muestra la imagen de respaldo configurada en `"imagen"`.

3. **Actualizar precio o stock de un producto**:
   - Cambia `"precio"` (precio de lista en Soles) o `"precioPromo"`.
   - Cambia `"stock"`:
     - `0` → muestra etiqueta **Agotado** y botón de consulta de reposición por WhatsApp.
     - `1` a `3` → muestra etiqueta **Últimas unidades**.
     - `4+` → muestra **En stock**.

4. **Agregar un nuevo producto**: copia uno de los objetos dentro de `"productos"`, asigna el `"cod_pro"` como `"id"` y actualiza sus campos. Las marcas o tipos de piel nuevos aparecerán automáticamente en los filtros.

## Vista previa local

Como el catálogo carga `productos.json` mediante `fetch()`, ejecútalo con un servidor local (por ejemplo):

```bash
python3 -m http.server 8080
```

Luego abre `http://localhost:8080` en tu navegador, o activa **GitHub Pages** desde `Settings → Pages` seleccionando la rama `main` y la carpeta `/ (root)`.