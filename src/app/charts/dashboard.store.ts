import { Injectable, computed, signal } from '@angular/core';
import { Color, ScaleType } from '@swimlane/ngx-charts';
import { Genre, Movie } from '../models/movie.model';
import {
  RatingBucket,
  bucketOf,
  bucketsByDecade,
  genreBoxPlot,
  genreHeatMap,
  genreRadar,
  genreTreeMap,
  kpiCards,
  languageName,
  moviesPerYear,
  percentileOf,
  ratingByLanguage,
  ratingByYear,
  ratingDistribution,
  ratingHistogram,
  ratingVsPopularity,
  topRated,
  yearOf
} from './chart-data';

/** Paleta propia con los colores de TMDB (un objeto Color, como en el ejemplo del profe). */
export const TMDB_SCHEME: Color = {
  name: 'tmdb',
  selectable: true,
  group: ScaleType.Ordinal,
  domain: ['#01b4e4', '#90cea1', '#f5c518', '#ff7a59', '#c084fc', '#3dd6b8', '#f472b6', '#60a5fa', '#facc15', '#a3e635']
};

/** Escala continua para el heat map (de oscuro a claro). */
export const HEAT_SCHEME: Color = {
  name: 'tmdb-heat',
  selectable: true,
  group: ScaleType.Linear,
  domain: ['#14365d', '#01b4e4', '#90cea1', '#f5c518']
};

/**
 * Color fijo para cada tramo de nota (de rojo = mala a morado = excelente).
 * Se pasa como [customColors] a todas las gráficas que separan por tramo,
 * así un mismo tramo tiene el mismo color en la tarta, el histograma, las burbujas...
 */
export const BUCKET_COLORS: { name: RatingBucket; value: string }[] = [
  { name: '< 5', value: '#ff5c5c' },
  { name: '5 – 6', value: '#ff9f43' },
  { name: '6 – 7', value: '#f5c518' },
  { name: '7 – 8', value: '#01b4e4' },
  { name: '8+', value: '#c084fc' }
];

/** 'tmdb' es la nuestra; el resto son paletas que trae ngx-charts de serie (se pasan por nombre). */
export const SCHEMES = ['tmdb', 'vivid', 'cool', 'ocean', 'neons', 'fire', 'nightLights', 'picnic', 'forest'];

/** Cada filtro es una "dimensión". Una gráfica ignora el filtro de su propia dimensión. */
type Dimension = 'bucket' | 'genre' | 'language' | 'years';

/**
 * Estado compartido del panel: filtros, apariencia y todos los datos derivados.
 * Se provee en RatingDashboardComponent, así que cada panel tiene el suyo
 * y las pestañas lo reciben con inject().
 */
@Injectable()
export class DashboardStore {
  // ------------------------------------------------------------ datos de entrada
  readonly movies = signal<Movie[]>([]);
  readonly genres = signal<Genre[]>([]);

  // ------------------------------------------------------------ filtros
  readonly minVotes = signal(100);
  readonly bucket = signal<RatingBucket | null>(null);
  readonly genreId = signal<number | null>(null);
  readonly language = signal<string | null>(null);
  readonly years = signal<[number, number] | null>(null);

  // ------------------------------------------------------------ apariencia
  readonly scheme = signal('tmdb');
  readonly gradient = signal(false);
  readonly topN = signal(15);
  readonly bubbleLimit = signal(300);
  readonly selectedId = signal<number | null>(null);

  /** Lo que recibe [scheme]: el objeto Color propio o el nombre de una paleta de ngx-charts. */
  readonly colors = computed<Color | string>(() => (this.scheme() === 'tmdb' ? TMDB_SCHEME : this.scheme()));

  readonly yearBounds = computed<[number, number]>(() => {
    const years = this.movies().map(yearOf).filter((y): y is number => !!y);
    return years.length ? [Math.min(...years), Math.max(...years)] : [1900, new Date().getFullYear()];
  });

  readonly genreName = computed(() => this.genres().find((g) => g.id === this.genreId())?.name ?? '');

  // ------------------------------------------------------------ filtrado
  /** Películas con suficientes votos (las que tienen 3 votos y un 10 no son fiables). */
  readonly reliable = computed(() => this.movies().filter((m) => m.vote_count >= this.minVotes()));

  private apply(...skip: Dimension[]): Movie[] {
    const bucket = skip.includes('bucket') ? null : this.bucket();
    const genre = skip.includes('genre') ? null : this.genreId();
    const language = skip.includes('language') ? null : this.language();
    const years = skip.includes('years') ? null : this.years();
    if (!bucket && !genre && !language && !years) return this.reliable();

    return this.reliable().filter((m) => {
      if (bucket && bucketOf(m.vote_average) !== bucket) return false;
      if (genre && !m.genre_ids.includes(genre)) return false;
      if (language && m.original_language !== language) return false;
      if (years) {
        const y = yearOf(m);
        if (!y || y < years[0] || y > years[1]) return false;
      }
      return true;
    });
  }

  /** Con todos los filtros. */
  readonly filtered = computed(() => this.apply());
  private readonly withoutBucket = computed(() => this.apply('bucket'));
  private readonly withoutGenre = computed(() => this.apply('genre'));
  private readonly withoutLanguage = computed(() => this.apply('language'));
  private readonly withoutYears = computed(() => this.apply('years'));
  private readonly withoutGenreAndBucket = computed(() => this.apply('genre', 'bucket'));
  private readonly withoutYearsAndBucket = computed(() => this.apply('years', 'bucket'));

  // ------------------------------------------------------------ datos para cada gráfica
  readonly kpis = computed(() => kpiCards(this.filtered()));
  readonly gauge = computed(() => this.kpis().slice(0, 1));
  readonly top = computed(() => topRated(this.filtered(), this.topN()));
  readonly distribution = computed(() => ratingDistribution(this.withoutBucket()));
  readonly histogram = computed(() => ratingHistogram(this.withoutBucket()));

  readonly treeMap = computed(() => genreTreeMap(this.withoutGenre(), this.genres()));
  readonly boxPlot = computed(() => genreBoxPlot(this.withoutGenre(), this.genres()));
  readonly radar = computed(() => genreRadar(this.withoutGenre(), this.genres()));
  readonly heatMap = computed(() => genreHeatMap(this.withoutGenreAndBucket(), this.genres()));

  readonly byYear = computed(() => ratingByYear(this.withoutYears()));
  // estas dos ya separan por tramo, así que ignoran también ese filtro
  readonly perYear = computed(() => moviesPerYear(this.withoutYearsAndBucket()));
  readonly byDecade = computed(() => bucketsByDecade(this.withoutYearsAndBucket()));

  readonly bubbles = computed(() => ratingVsPopularity(this.filtered(), this.bubbleLimit()));
  readonly byLanguage = computed(() => ratingByLanguage(this.withoutLanguage()));

  readonly referenceLines = computed(() => {
    const avg = this.kpis()[0]?.value ?? 0;
    return [{ name: `Media ${avg.toFixed(2)}`, value: avg }];
  });

  // ------------------------------------------------------------ película seleccionada
  readonly selected = computed(() => this.movies().find((m) => m.id === this.selectedId()) ?? null);

  readonly selectedInfo = computed(() => {
    const movie = this.selected();
    if (!movie) return null;
    return {
      genres: this.genres().filter((g) => movie.genre_ids.includes(g.id)).map((g) => g.name).join(' · '),
      language: languageName(movie.original_language),
      percentile: percentileOf(movie.vote_average, this.reliable())
    };
  });

  // ------------------------------------------------------------ filtros activos (chips)
  readonly activeFilters = computed(() => {
    const chips: { label: string; clear: () => void }[] = [];
    const bucket = this.bucket();
    const years = this.years();
    const language = this.language();
    if (bucket) chips.push({ label: `Nota ${bucket}`, clear: () => this.bucket.set(null) });
    if (this.genreId()) chips.push({ label: this.genreName(), clear: () => this.genreId.set(null) });
    if (language) chips.push({ label: languageName(language), clear: () => this.language.set(null) });
    if (years) {
      const label = years[0] === years[1] ? `${years[0]}` : `${years[0]} – ${years[1]}`;
      chips.push({ label, clear: () => this.years.set(null) });
    }
    return chips;
  });

  clearFilters(): void {
    this.bucket.set(null);
    this.genreId.set(null);
    this.language.set(null);
    this.years.set(null);
  }

  // ------------------------------------------------------------ acciones (clics en las gráficas)
  toggleBucket(name: string): void {
    this.bucket.update((b) => (b === name ? null : (name as RatingBucket)));
  }

  toggleGenre(nameOrId: string | number): void {
    const id = typeof nameOrId === 'number' ? nameOrId : this.genres().find((g) => g.name === nameOrId)?.id;
    if (id) this.genreId.update((current) => (current === id ? null : id));
  }

  toggleLanguage(code: string): void {
    this.language.update((current) => (current === code ? null : code));
  }

  setYears(from: number, to: number): void {
    const [lo, hi] = this.yearBounds();
    // si el rango cubre todo, no hay filtro
    this.years.set(from <= lo && to >= hi ? null : [Math.min(from, to), Math.max(from, to)]);
  }

  /** Clic en una década de las barras apiladas: filtra esos 10 años (o lo quita si ya estaba). */
  toggleDecade(decade: string): void {
    const start = parseInt(decade, 10);
    const current = this.years();
    if (current && current[0] === start && current[1] === start + 9) this.years.set(null);
    else this.years.set([start, start + 9]);
  }

  selectMovie(id: number | null | undefined): void {
    this.selectedId.set(id ?? null);
  }

  /** Busca una película por el nombre que muestra la gráfica (cuando el evento no trae el id). */
  selectMovieByName(name: string): void {
    const movie = this.movies().find((m) => m.title === name || name.startsWith(`${m.title} (`));
    this.selectMovie(movie?.id);
  }
}
