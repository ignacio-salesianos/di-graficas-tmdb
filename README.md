# TMDB – Panel de valoraciones con ngx-charts (Angular 19)

Descarga todas las películas populares que permite TMDB (500 páginas ≈ 9.000 películas sin
repetidas, con barra de progreso) y analiza su **nota (vote_average)** con
[ngx-charts](https://swimlane.gitbook.io/ngx-charts) (`@swimlane/ngx-charts`).

## Pasos para ejecutar
1. Instala las dependencias:
   ```bash
   npm install
   ```
2. Abre `src/environments/environment.ts` y pega tu **API Key** de TMDB en `apiKey`.
3. Arranca el servidor:
   ```bash
   npm start
   ```
4. Abre `http://localhost:4200`.

## Qué hay en el panel

Siempre visibles: **controles** (votos mínimos, rango de años, tamaño del top, nº de burbujas,
paleta, degradado), **filtros activos** (chips), **KPIs** (`number-card`), **velocímetro** (`gauge`)
y la **ficha** de la película que pinches (con en qué percentil está su nota).

| Pestaña | Gráfica | Componente ngx-charts | Interacción |
|---|---|---|---|
| Resumen | Top N mejor valoradas | `bar-horizontal` | tooltip con póster · clic → ficha |
| | Reparto por tramo | `pie-chart` (donut) | clic → filtra por tramo |
| | Histograma de notas (cada 0,5) | `bar-vertical` | resalta el tramo activo · clic → filtra |
| Géneros | Películas por género | `tree-map` | clic → filtra por género |
| | % notables / flojas por género | `polar-chart` (radar) | |
| | Reparto de notas por género | `box-chart` (box plot) | datos al pasar el ratón · clic → filtra |
| | Género × tramo (en %) | `heat-map` | clic → filtra por género y tramo |
| Evolución | Nota por año + tendencia 5 años | `line-chart` + línea de referencia | zoom con *timeline* |
| | Estrenos por año y tramo | `area-chart-stacked` | zoom con *timeline* |
| | Tramos por década (100 %) | `bar-vertical-normalized` | clic → filtra esa década |
| Popularidad | Nota vs puesto en populares | `bubble-chart` | tooltip con póster · clic → ficha |
| | Nota media por idioma original | `bar-vertical` | clic → filtra por idioma |

### Filtros cruzados
Pinchar en una gráfica filtra **todo el panel**. Cada gráfica ignora el filtro de su propia
dimensión (el treemap de géneros no se filtra por género, la tarta no se filtra por tramo...)
para que se pueda seguir eligiendo en ella. Los chips de arriba muestran los filtros y los quitan.

### Colores
- Cada **tramo de nota** tiene siempre el mismo color (rojo = mala → morado = excelente) en la tarta,
  el histograma, las áreas, las barras por década y las burbujas (`[customColors]`).
- El resto de gráficas usan la **paleta** elegida: una propia (`tmdb`, un objeto `Color`) o las de ngx-charts.

### Rendimiento
- Solo se pinta la pestaña activa.
- Los sliders recalculan las gráficas al soltarlos, no en cada paso del arrastre.
- Las burbujas solo pintan las N más populares (control "Burbujas").

## Código (`src/app/charts/`)
- `chart-data.ts` → funciones puras que pasan las películas a los formatos de ngx-charts
  (`single`, `multi` y `bubble`).
- `dashboard.store.ts` → estado compartido con **signals**: filtros, apariencia y todos los datos
  derivados (`computed`). Se provee en el panel y las pestañas lo reciben con `inject()`.
- `rating-dashboard.component.*` → controles, filtros, KPIs, ficha y pestañas.
- `tabs/*.component.ts` → una pestaña por archivo.
- `formatters.ts` → formato de ejes, etiquetas y tooltips (en español).
- `panel-layout.css` → rejilla y paneles compartidos.
- `../services/tmdb.service.ts` → la llamada a la API (las 500 páginas de populares, 20 peticiones
  a la vez con reintento si TMDB frena, + lista de géneros).
