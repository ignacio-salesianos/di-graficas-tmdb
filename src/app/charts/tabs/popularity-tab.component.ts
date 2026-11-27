import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LegendPosition, NgxChartsModule } from '@swimlane/ngx-charts';
import { BUCKET_COLORS, DashboardStore } from '../dashboard.store';
import { posterThumb, rank, rating1, rating2 } from '../formatters';

/** Pestaña "Popularidad": ¿lo más visto es lo mejor valorado? Y la nota por idioma original. */
@Component({
  selector: 'app-popularity-tab',
  standalone: true,
  imports: [NgxChartsModule, DecimalPipe],
  styleUrl: '../panel-layout.css',
  template: `
    <section class="row">
      <div class="panel full">
        <h3>Nota vs popularidad</h3>
        <p class="hint">
          Las {{ store.bubbleLimit() }} más populares · arriba = más popular · tamaño = nº de votos ·
          color = tramo de nota · pincha una burbuja para abrir la ficha
        </p>
        <div class="chart tall">
          <ngx-charts-bubble-chart
            [results]="store.bubbles()"
            [scheme]="store.colors()"
            [customColors]="bucketColors"
            [xAxis]="true"
            [yAxis]="true"
            [showXAxisLabel]="true"
            [showYAxisLabel]="true"
            xAxisLabel="Nota media"
            yAxisLabel="Puesto en populares"
            [yAxisTickFormatting]="rank"
            [xAxisTickFormatting]="rating1"
            [legend]="true"
            legendTitle="Tramo de nota"
            [legendPosition]="legendBelow"
            [minRadius]="3"
            [maxRadius]="22"
            [autoScale]="true"
            [roundDomains]="true"
            (select)="store.selectMovie($event.extra?.id)"
          >
            <ng-template #tooltipTemplate let-model="model">
              <div class="tip with-poster">
                @if (model.extra?.poster) {
                  <img [src]="posterThumb(model.extra.poster)" alt="" />
                }
                <div class="tip">
                  <strong>{{ model.name }}</strong>
                  <span>⭐ {{ model.x | number: '1.1-1' }} · n.º {{ -model.y }} en populares</span>
                  <span>🗳️ {{ model.r | number }} votos · {{ model.extra?.year }}</span>
                </div>
              </div>
            </ng-template>
          </ngx-charts-bubble-chart>
        </div>
      </div>
    </section>

    <section class="row">
      <div class="panel full">
        <h3>Nota media por idioma original</h3>
        <p class="hint">
          Los 12 idiomas con más películas (mínimo 5), ordenados por nota · pincha una barra para filtrar por ese idioma
        </p>
        <div class="chart">
          <ngx-charts-bar-vertical
            [results]="store.byLanguage()"
            [scheme]="store.colors()"
            [customColors]="languageColors()"
            [gradient]="store.gradient()"
            [xAxis]="true"
            [yAxis]="true"
            [showDataLabel]="true"
            [dataLabelFormatting]="rating2"
            [yScaleMin]="0"
            [yScaleMax]="10"
            [roundEdges]="true"
            [barPadding]="10"
            [yAxisTickFormatting]="rating1"
            (select)="$event.extra?.code && store.toggleLanguage($event.extra.code)"
          >
            <ng-template #tooltipTemplate let-model="model">
              <div class="tip">
                <strong>{{ model.name }}</strong>
                <span>⭐ {{ model.value | number: '1.2-2' }} de media · {{ model.extra?.count | number }} películas</span>
              </div>
            </ng-template>
          </ngx-charts-bar-vertical>
        </div>
      </div>
    </section>
  `
})
export class PopularityTabComponent {
  protected store = inject(DashboardStore);
  protected readonly legendBelow = LegendPosition.Below;
  protected readonly bucketColors = BUCKET_COLORS;
  protected readonly posterThumb = posterThumb;
  protected readonly rank = rank;
  protected readonly rating1 = rating1;
  protected readonly rating2 = rating2;

  /** Si hay un idioma filtrado, su barra se queda con color y el resto se apaga. */
  protected languageColors = computed(() => {
    const code = this.store.language();
    if (!code) return [];
    return this.store
      .byLanguage()
      .filter((l) => l.extra?.code !== code)
      .map((l) => ({ name: l.name, value: '#ffffff26' }));
  });
}
