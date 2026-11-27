import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Color, LegendPosition, NgxChartsModule, ScaleType } from '@swimlane/ngx-charts';
import { BUCKET_COLORS, DashboardStore, HEAT_SCHEME } from '../dashboard.store';
import { boxStats } from '../chart-data';
import { integer, rating1 } from '../formatters';

/** Pestaña "Géneros": treemap, radar, box plot y mapa de calor. */
@Component({
  selector: 'app-genres-tab',
  standalone: true,
  imports: [NgxChartsModule, DecimalPipe],
  styleUrl: '../panel-layout.css',
  template: `
    <section class="row">
      <div class="panel wide">
        <h3>Películas por género</h3>
        <p class="hint">
          El tamaño es el nº de películas · pincha un género para filtrar
          @if (store.genreName()) {
            (activo: <strong>{{ store.genreName() }}</strong>, pincha otra vez para quitarlo)
          }
        </p>
        <div class="chart">
          <ngx-charts-tree-map
            [results]="store.treeMap()"
            [scheme]="store.colors()"
            [gradient]="store.gradient()"
            [valueFormatting]="integer"
            (select)="store.toggleGenre($event.name ?? $event.label)"
          >
            <ng-template #tooltipTemplate let-model="model">
              <div class="tip">
                <strong>{{ model.name }}</strong>
                <span>{{ model.value | number }} películas · nota media {{ model.extra?.avg | number: '1.2-2' }}</span>
              </div>
            </ng-template>
          </ngx-charts-tree-map>
        </div>
      </div>

      <div class="panel">
        <h3>Perfil de cada género</h3>
        <p class="hint">% de películas notables (7+) y flojas (&lt; 6) en los 10 géneros con más películas</p>
        <div class="chart">
          @if (store.radar().length) {
            <ngx-charts-polar-chart
              [results]="store.radar()"
              [scheme]="radarScheme"
              [gradient]="store.gradient()"
              [xAxis]="true"
              [yAxis]="false"
              [showGridLines]="true"
              [legend]="true"
              legendTitle=""
              [legendPosition]="legendBelow"
              [autoScale]="false"
              [yAxisMinScale]="50"
              [rangeFillOpacity]="0.2"
            >
              <ng-template #tooltipTemplate let-model="model">
                <div class="tip">
                  <strong>{{ model.name }}</strong>
                  <span>{{ model.series }}: {{ model.value }} %</span>
                </div>
              </ng-template>
            </ngx-charts-polar-chart>
          } @else {
            <p class="empty">Hacen falta al menos 3 géneros.</p>
          }
        </div>
      </div>
    </section>

    <section class="row">
      <div class="panel full">
        <h3>Reparto de notas por género (box plot)</h3>
        <p class="hint">
          Caja = el 50 % central de las notas · raya = mediana · bigotes = mínima y máxima ·
          ordenados por mediana · pincha una caja para filtrar
        </p>
        <!--
          El box chart de ngx-charts siempre pinta su propio tooltip (en inglés y sin redondear),
          así que se desactiva y los datos de la caja se enseñan aquí al pasar el ratón.
        -->
        <p class="box-info" aria-live="polite">
          @if (hoveredBox(); as s) {
            <strong>{{ s.genre }}</strong> · {{ s.n | number }} películas ·
            mediana <strong>{{ s.median | number: '1.2-2' }}</strong> ·
            el 50 % central entre {{ s.q1 | number: '1.2-2' }} y {{ s.q3 | number: '1.2-2' }} ·
            de {{ s.min | number: '1.1-1' }} a {{ s.max | number: '1.1-1' }}
          } @else {
            Pasa el ratón por una caja para ver sus datos
          }
        </p>
        <div class="chart tall">
          @if (store.boxPlot().length) {
            <ngx-charts-box-chart
              [results]="store.boxPlot()"
              [scheme]="store.colors()"
              [gradient]="store.gradient()"
              [xAxis]="true"
              [yAxis]="true"
              [showYAxisLabel]="true"
              yAxisLabel="Nota"
              [roundEdges]="true"
              strokeColor="#e6f4ff"
              [strokeWidth]="2"
              [legend]="false"
              [tooltipDisabled]="true"
              (activate)="hoverBox($event)"
              (deactivate)="hoveredBox.set(null)"
              (select)="selectBox($event)"
            />
          } @else {
            <p class="empty">No hay géneros con al menos 5 películas con estos filtros.</p>
          }
        </div>
      </div>
    </section>

    <section class="row">
      <div class="panel full">
        <h3>Mapa de calor: género × tramo de nota</h3>
        <p class="hint">
          % de las películas de cada género que cae en cada tramo (cada columna suma 100 %) ·
          pincha una celda para filtrar por ese género y ese tramo
        </p>
        <div class="chart tall">
          <ngx-charts-heat-map
            [results]="store.heatMap()"
            [scheme]="heatScheme"
            [xAxis]="true"
            [yAxis]="true"
            [gradient]="true"
            [legend]="true"
            [legendPosition]="legendBelow"
            [innerPadding]="3"
            [trimXAxisTicks]="false"
            (select)="selectCell($event)"
          >
            <ng-template #tooltipTemplate let-model="model">
              <div class="tip">
                <strong>{{ model.series }} · nota {{ model.name }}</strong>
                <span>{{ model.value | number: '1.1-1' }} % de sus películas</span>
              </div>
            </ng-template>
          </ngx-charts-heat-map>
        </div>
      </div>
    </section>
  `
})
export class GenresTabComponent {
  protected store = inject(DashboardStore);
  protected readonly legendBelow = LegendPosition.Below;
  protected readonly heatScheme = HEAT_SCHEME;
  /** Notables en el color del tramo 8+ y flojas en el del tramo < 5: se entiende sin leer la leyenda. */
  protected readonly radarScheme: Color = {
    name: 'radar',
    selectable: true,
    group: ScaleType.Ordinal,
    domain: [BUCKET_COLORS[4].value, BUCKET_COLORS[0].value]
  };
  protected readonly integer = integer;
  protected readonly rating1 = rating1;

  /** Estadísticas de la caja que tiene el ratón encima. */
  protected hoveredBox = signal<(ReturnType<typeof boxStats> & { genre: string }) | null>(null);

  protected hoverBox(items: { value: number; extra?: { genre: string } }[]): void {
    if (!Array.isArray(items) || !items.length) return;
    this.hoveredBox.set({ ...boxStats(items.map((d) => d.value)), genre: items[0].extra?.genre ?? '' });
  }

  /** El box chart no emite el nombre de la caja sino sus valores: el género va en el `extra` de cada uno. */
  protected selectBox(event: { extra?: { genre: string } }[]): void {
    const genre = event?.[0]?.extra?.genre;
    if (genre) this.store.toggleGenre(genre);
  }

  /** Clic en el mapa de calor: filtra por el género (fila) y el tramo (columna) de esa celda. */
  protected selectCell(event: { name: string; series: string }): void {
    const genre = this.store.genres().find((g) => g.name === event.series);
    if (!genre) return;
    const same = this.store.genreId() === genre.id && this.store.bucket() === event.name;
    this.store.genreId.set(same ? null : genre.id);
    this.store.bucket.set(same ? null : (event.name as never));
  }
}
