import { Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LegendPosition, NgxChartsModule } from '@swimlane/ngx-charts';
import { curveMonotoneX } from 'd3-shape';
import { BUCKET_COLORS, DashboardStore } from '../dashboard.store';
import { integer, percent, rating1, year } from '../formatters';

/** Pestaña "Evolución": la nota a lo largo de los años y las décadas. */
@Component({
  selector: 'app-timeline-tab',
  standalone: true,
  imports: [NgxChartsModule, DecimalPipe],
  styleUrl: '../panel-layout.css',
  template: `
    <section class="row">
      <div class="panel full">
        <h3>Nota por año de estreno</h3>
        <p class="hint">
          Línea discontinua = media de las películas filtradas · arrastra en la mini-gráfica de abajo
          para hacer zoom en un periodo
        </p>
        <div class="chart tall">
          @if (store.byYear().length) {
            <ngx-charts-line-chart
              [results]="store.byYear()"
              [scheme]="store.colors()"
              [gradient]="store.gradient()"
              [xAxis]="true"
              [yAxis]="true"
              [legend]="true"
              legendTitle=""
              [legendPosition]="legendBelow"
              [autoScale]="true"
              [timeline]="true"
              [curve]="curve"
              [showRefLines]="true"
              [showRefLabels]="true"
              [referenceLines]="store.referenceLines()"
              [xAxisTickFormatting]="year"
              [yAxisTickFormatting]="rating1"
            />
          } @else {
            <p class="empty">No hay suficientes años con películas para estos filtros.</p>
          }
        </div>
      </div>
    </section>

    <section class="row">
      <div class="panel full">
        <h3>Estrenos por año y tramo de nota</h3>
        <p class="hint">Áreas apiladas: el alto total es el nº de películas de ese año · también con zoom abajo</p>
        <div class="chart tall">
          @if (store.perYear().length) {
            <ngx-charts-area-chart-stacked
              [results]="store.perYear()"
              [scheme]="store.colors()"
              [customColors]="bucketColors"
              [gradient]="store.gradient()"
              [xAxis]="true"
              [yAxis]="true"
              [legend]="true"
              legendTitle="Tramo de nota"
              [legendPosition]="legendBelow"
              [timeline]="true"
              [curve]="curve"
              [xAxisTickFormatting]="year"
              [yAxisTickFormatting]="integer"
            />
          }
        </div>
      </div>
    </section>

    <section class="row">
      <div class="panel full">
        <h3>¿Se hacían mejores películas antes? Tramos de nota por década</h3>
        <p class="hint">
          Cada barra suma el 100 % de las películas de esa década · pincha una década para filtrar esos 10 años
        </p>
        <div class="chart">
          <ngx-charts-bar-vertical-normalized
            [results]="store.byDecade()"
            [scheme]="store.colors()"
            [customColors]="bucketColors"
            [gradient]="store.gradient()"
            [xAxis]="true"
            [yAxis]="true"
            [legend]="true"
            legendTitle="Tramo de nota"
            [legendPosition]="legendBelow"
            [barPadding]="6"
            [yAxisTickFormatting]="percent"
            (select)="$event.series && store.toggleDecade($event.series)"
          >
            <ng-template #tooltipTemplate let-model="model">
              <div class="tip">
                <strong>{{ model.series }} · nota {{ model.name }}</strong>
                <span>{{ model.value | number }} películas</span>
              </div>
            </ng-template>
          </ngx-charts-bar-vertical-normalized>
        </div>
      </div>
    </section>
  `
})
export class TimelineTabComponent {
  protected store = inject(DashboardStore);
  protected readonly legendBelow = LegendPosition.Below;
  protected readonly bucketColors = BUCKET_COLORS;
  protected readonly curve = curveMonotoneX;
  protected readonly year = year;
  protected readonly integer = integer;
  protected readonly rating1 = rating1;
  protected readonly percent = percent;
}
