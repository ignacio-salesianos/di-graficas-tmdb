import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LegendPosition, NgxChartsModule } from '@swimlane/ngx-charts';
import { BUCKET_COLORS, DashboardStore } from '../dashboard.store';
import { bucketOf } from '../chart-data';
import { integer, posterThumb, rating1 } from '../formatters';

/** Pestaña "Resumen": ranking, reparto por tramos e histograma de notas. */
@Component({
  selector: 'app-summary-tab',
  standalone: true,
  imports: [NgxChartsModule, DecimalPipe],
  styleUrl: '../panel-layout.css',
  template: `
    <section class="row">
      <div class="panel wide">
        <h3>Top {{ store.topN() }} mejor valoradas</h3>
        <p class="hint">Pasa el ratón para ver el póster · pincha una barra para abrir la ficha</p>
        <div class="chart" [style.height.px]="Math.max(320, store.top().length * 28)">
          <ngx-charts-bar-horizontal
            [results]="store.top()"
            [scheme]="store.colors()"
            [gradient]="store.gradient()"
            [xAxis]="true"
            [yAxis]="true"
            [showDataLabel]="true"
            [roundEdges]="true"
            [xScaleMin]="0"
            [xScaleMax]="10"
            [maxYAxisTickLength]="28"
            [trimYAxisTicks]="true"
            [xAxisTickFormatting]="rating1"
            [dataLabelFormatting]="rating1"
            (select)="store.selectMovie($event.extra?.id)"
          >
            <ng-template #tooltipTemplate let-model="model">
              <div class="tip with-poster">
                @if (model.extra?.poster) {
                  <img [src]="posterThumb(model.extra.poster)" alt="" />
                }
                <div class="tip">
                  <strong>{{ model.name }}</strong>
                  <span>⭐ {{ model.value | number: '1.1-1' }} · {{ model.extra?.year }}</span>
                  <span>🗳️ {{ model.extra?.votes | number }} votos</span>
                </div>
              </div>
            </ng-template>
          </ngx-charts-bar-horizontal>
        </div>
      </div>

      <div class="panel">
        <h3>Reparto por nota</h3>
        <p class="hint">Pincha un sector para filtrar todo el panel por ese tramo</p>
        <div class="chart">
          <ngx-charts-pie-chart
            [results]="store.distribution()"
            [scheme]="store.colors()"
            [customColors]="bucketColors"
            [gradient]="store.gradient()"
            [doughnut]="true"
            [arcWidth]="0.35"
            [explodeSlices]="false"
            [labels]="true"
            [trimLabels]="false"
            [labelFormatting]="percentLabel"
            [legend]="true"
            legendTitle="Tramos"
            [legendPosition]="legendBelow"
            [activeEntries]="activeBucket()"
            (select)="store.toggleBucket($event.name ?? $event)"
          />
        </div>
      </div>
    </section>

    <section class="row">
      <div class="panel full">
        <h3>Histograma de notas</h3>
        <p class="hint">
          Nº de películas en cada medio punto (6,0 = de 6,0 a 6,5)
          @if (store.bucket()) {
            · resaltado el tramo {{ store.bucket() }}
          }
        </p>
        <div class="chart">
          <ngx-charts-bar-vertical
            [results]="store.histogram()"
            [scheme]="store.colors()"
            [customColors]="histogramColors()"
            [gradient]="store.gradient()"
            [xAxis]="true"
            [yAxis]="true"
            [showXAxisLabel]="true"
            [showYAxisLabel]="true"
            xAxisLabel="Nota"
            yAxisLabel="Películas"
            [barPadding]="3"
            [roundEdges]="false"
            [yAxisTickFormatting]="integer"
            (select)="store.toggleBucket(bucketOfBin($event.name))"
          />
        </div>
      </div>
    </section>
  `
})
export class SummaryTabComponent {
  protected store = inject(DashboardStore);
  protected readonly Math = Math;
  protected readonly legendBelow = LegendPosition.Below;
  protected readonly rating1 = rating1;
  protected readonly integer = integer;
  protected readonly posterThumb = posterThumb;
  protected readonly bucketColors = BUCKET_COLORS;

  protected activeBucket = computed(() => (this.store.bucket() ? [{ name: this.store.bucket() }] : []));

  protected bucketOfBin = (bin: string) => bucketOf(Number(bin));

  /** Etiquetas de la tarta en % del total. */
  protected percentLabel = (label: string) => {
    const items = this.store.distribution();
    const total = items.reduce((acc, i) => acc + i.value, 0) || 1;
    const item = items.find((d) => d.name === label);
    return item ? `${label}: ${Math.round((item.value / total) * 100)} %` : label;
  };

  /**
   * Colorea cada barra del histograma con el color de su tramo y apaga las que no están
   * en el tramo activo. Es un computed para que ngx-charts reciba una función nueva
   * (y repinte) cada vez que cambia el tramo.
   */
  protected histogramColors = computed(() => {
    const active = this.store.bucket();
    return (bin: string) => {
      const bucket = bucketOf(Number(bin));
      const color = BUCKET_COLORS.find((c) => c.name === bucket)!.value;
      return !active || active === bucket ? color : '#ffffff22';
    };
  });
}
