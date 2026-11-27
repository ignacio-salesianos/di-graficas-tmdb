import { Component, effect, inject, input, signal } from '@angular/core';
import { DecimalPipe, SlicePipe } from '@angular/common';
import { NgxChartsModule } from '@swimlane/ngx-charts';
import { Genre, Movie } from '../models/movie.model';
import { environment } from '../../environments/environment';
import { DashboardStore, SCHEMES } from './dashboard.store';
import { kpiValue, rating2 } from './formatters';
import { SummaryTabComponent } from './tabs/summary-tab.component';
import { GenresTabComponent } from './tabs/genres-tab.component';
import { TimelineTabComponent } from './tabs/timeline-tab.component';
import { PopularityTabComponent } from './tabs/popularity-tab.component';

type Tab = 'summary' | 'genres' | 'timeline' | 'popularity';

@Component({
  selector: 'app-rating-dashboard',
  standalone: true,
  imports: [
    NgxChartsModule,
    DecimalPipe,
    SlicePipe,
    SummaryTabComponent,
    GenresTabComponent,
    TimelineTabComponent,
    PopularityTabComponent
  ],
  // un store por panel: lo comparten este componente y sus pestañas
  providers: [DashboardStore],
  templateUrl: './rating-dashboard.component.html',
  styleUrls: ['./panel-layout.css', './rating-dashboard.component.css']
})
export class RatingDashboardComponent {
  movies = input.required<Movie[]>();
  genres = input.required<Genre[]>();

  protected store = inject(DashboardStore);

  protected readonly tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'summary', label: 'Resumen', icon: '📊' },
    { id: 'genres', label: 'Géneros', icon: '🎭' },
    { id: 'timeline', label: 'Evolución', icon: '📈' },
    { id: 'popularity', label: 'Popularidad', icon: '🔥' }
  ];
  /** Solo se pinta la pestaña activa: menos gráficas a la vez = menos trabajo para el navegador. */
  protected tab = signal<Tab>('summary');

  protected readonly schemes = SCHEMES;
  protected readonly imageBaseUrl = environment.imageBaseUrl;
  protected readonly kpiValue = kpiValue;
  protected readonly rating2 = rating2;

  /*
   * Valor que se ve mientras arrastras un slider. Las gráficas solo se recalculan al soltarlo
   * (evento change): con miles de películas, recalcular y animar todo en cada paso va a tirones.
   */
  protected minVotesDraft = signal(this.store.minVotes());
  protected topNDraft = signal(this.store.topN());
  protected bubbleLimitDraft = signal(this.store.bubbleLimit());
  protected yearFromDraft = signal(0);
  protected yearToDraft = signal(0);

  constructor() {
    // pasa las entradas del componente al store
    effect(() => {
      this.store.movies.set(this.movies());
      this.store.genres.set(this.genres());
    });
    // los sliders de años siguen al filtro (por ejemplo, al pinchar una década)
    effect(() => {
      const [lo, hi] = this.store.years() ?? this.store.yearBounds();
      this.yearFromDraft.set(lo);
      this.yearToDraft.set(hi);
    });
  }

  protected value(event: Event): number {
    return Number((event.target as HTMLInputElement).value);
  }

  protected commitYears(): void {
    this.store.setYears(this.yearFromDraft(), this.yearToDraft());
  }

  protected setScheme(event: Event): void {
    this.store.scheme.set((event.target as HTMLSelectElement).value);
  }

  /** Clic en una tarjeta KPI: la de "Mejor" abre la ficha de esa película. */
  protected onKpiSelect(event: { name: string }): void {
    const card = this.store.kpis().find((k) => k.name === event.name);
    if (card?.extra) this.store.selectMovie(card.extra.id);
  }
}
