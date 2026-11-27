/**
 * Funciones puras que transforman la lista de películas en los formatos de datos
 * que espera ngx-charts:
 *  - "single": [{ name, value }]                        → barras, tarta, treemap, gauge, number-card
 *  - "multi":  [{ name, series: [{ name, value }] }]     → línea, área, polar, heat map, barras apiladas, box plot
 *  - "bubble": [{ name, series: [{ name, x, y, r }] }]   → burbujas
 */
import { Genre, Movie } from '../models/movie.model';

export interface SingleItem<E = unknown> {
  name: string;
  value: number;
  extra?: E;
}

export interface MultiSeries<N extends string | number = string, E = unknown> {
  name: string;
  series: { name: N; value: number; extra?: E }[];
}

export interface MovieExtra {
  id: number;
  poster: string | null;
  votes: number;
  year: string;
}

export interface BubbleItem {
  name: string;
  x: number;
  y: number;
  r: number;
  extra: MovieExtra;
}

export interface BubbleSeries {
  name: string;
  series: BubbleItem[];
}

/** Tramos de nota usados en la tarta, el heat map, las barras apiladas y las burbujas. */
export const RATING_BUCKETS = ['< 5', '5 – 6', '6 – 7', '7 – 8', '8+'] as const;
export type RatingBucket = (typeof RATING_BUCKETS)[number];

export function bucketOf(rating: number): RatingBucket {
  if (rating < 5) return '< 5';
  if (rating < 6) return '5 – 6';
  if (rating < 7) return '6 – 7';
  if (rating < 8) return '7 – 8';
  return '8+';
}

export function yearOf(movie: Movie): number | null {
  return Number(movie.release_date?.slice(0, 4)) || null;
}

export function average(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

export function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Cuántas películas de la lista tienen peor nota que `rating` (en %). */
export function percentileOf(rating: number, movies: Movie[]): number {
  if (!movies.length) return 0;
  return Math.round((movies.filter((m) => m.vote_average < rating).length / movies.length) * 100);
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Agrupa una lista por clave. */
function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

/**
 * ngx-charts usa el nombre como clave del eje: dos títulos iguales se pisarían.
 * Devuelve una función que añade el año (o el id) a los títulos repetidos.
 */
function uniqueTitles(all: Movie[]): (movie: Movie) => string {
  const count = new Map<string, number>();
  for (const m of all) count.set(m.title, (count.get(m.title) ?? 0) + 1);
  return (movie) =>
    (count.get(movie.title) ?? 0) > 1 ? `${movie.title} (${yearOf(movie) ?? movie.id})` : movie.title;
}

function movieExtra(m: Movie): MovieExtra {
  return { id: m.id, poster: m.poster_path, votes: m.vote_count, year: m.release_date?.slice(0, 4) ?? '' };
}

// ---------------------------------------------------------------- idiomas

const languageNames = new Intl.DisplayNames(['es'], { type: 'language' });

export function languageName(code: string): string {
  if (!code || code === 'xx') return 'Sin idioma';
  try {
    const name = languageNames.of(code) ?? code;
    return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    return code;
  }
}

// ---------------------------------------------------------------- KPIs

export function kpiCards(movies: Movie[]): SingleItem<{ id: number }>[] {
  if (!movies.length) return [];
  const ratings = movies.map((m) => m.vote_average);
  const best = movies.reduce((a, b) => (b.vote_average > a.vote_average ? b : a));
  return [
    { name: 'Nota media', value: round2(average(ratings)) },
    { name: 'Mediana', value: round1(median(ratings)) },
    { name: `Mejor: ${best.title}`, value: round1(best.vote_average), extra: { id: best.id } },
    { name: 'Películas', value: movies.length },
    { name: 'Votos totales', value: movies.reduce((acc, m) => acc + m.vote_count, 0) },
    { name: 'Notables (7+)', value: Math.round((ratings.filter((r) => r >= 7).length / ratings.length) * 100) }
  ];
}

// ---------------------------------------------------------------- resumen

export function topRated(movies: Movie[], n: number): SingleItem<MovieExtra>[] {
  const title = uniqueTitles(movies);
  return [...movies]
    .sort((a, b) => b.vote_average - a.vote_average || b.vote_count - a.vote_count)
    .slice(0, n)
    .map((m) => ({ name: title(m), value: round1(m.vote_average), extra: movieExtra(m) }));
}

export function ratingDistribution(movies: Movie[]): SingleItem[] {
  const groups = groupBy(movies, (m) => bucketOf(m.vote_average));
  return RATING_BUCKETS.map((b) => ({ name: b, value: groups.get(b)?.length ?? 0 })).filter(
    (item) => item.value > 0
  );
}

/** Histograma: nº de películas en intervalos de medio punto (6.0 = de 6.0 a 6.5). */
export function ratingHistogram(movies: Movie[]): SingleItem[] {
  if (!movies.length) return [];
  const bins = groupBy(movies, (m) => Math.floor(m.vote_average * 2) / 2);
  const keys = [...bins.keys()];
  const [lo, hi] = [Math.min(...keys), Math.max(...keys)];
  const result: SingleItem[] = [];
  for (let b = lo; b <= hi; b += 0.5) {
    result.push({ name: b.toFixed(1), value: bins.get(b)?.length ?? 0 });
  }
  return result;
}

// ---------------------------------------------------------------- géneros

/** Géneros con al menos `minMovies` películas, ordenados por número de películas. */
function genreGroups(movies: Movie[], genres: Genre[], minMovies: number): [Genre, Movie[]][] {
  const byGenre = new Map<number, Movie[]>();
  for (const m of movies) {
    for (const id of m.genre_ids) {
      const list = byGenre.get(id);
      if (list) list.push(m);
      else byGenre.set(id, [m]);
    }
  }
  return genres
    .map((g) => [g, byGenre.get(g.id) ?? []] as [Genre, Movie[]])
    .filter(([, list]) => list.length >= minMovies)
    .sort((a, b) => b[1].length - a[1].length);
}

/** Treemap: cuántas películas hay de cada género. */
export function genreTreeMap(movies: Movie[], genres: Genre[]): SingleItem<{ id: number; avg: number }>[] {
  return genreGroups(movies, genres, 1).map(([g, list]) => ({
    name: g.name,
    value: list.length,
    extra: { id: g.id, avg: round2(average(list.map((m) => m.vote_average))) }
  }));
}

/** Box plot: reparto de notas de cada género (mediana, cuartiles y extremos). */
export function genreBoxPlot(movies: Movie[], genres: Genre[], limit = 12): MultiSeries<string, { genre: string }>[] {
  return genreGroups(movies, genres, 5)
    .slice(0, limit)
    .map(([g, list]) => ({
      name: g.name,
      series: list.map((m) => ({ name: String(m.id), value: m.vote_average, extra: { genre: g.name } }))
    }))
    // ordenados por mediana para que se lea como un ranking
    .sort((a, b) => median(b.series.map((s) => s.value)) - median(a.series.map((s) => s.value)));
}

/** Estadísticas de una caja del box plot (para el tooltip propio). */
export function boxStats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const q = (p: number) => {
    const i = (sorted.length - 1) * p;
    const lo = Math.floor(i);
    return round2(sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo));
  };
  return { n: sorted.length, min: sorted[0], q1: q(0.25), median: q(0.5), q3: q(0.75), max: sorted[sorted.length - 1] };
}

/**
 * Radar: qué % de cada género es "notable" (7+) y qué % es "flojo" (< 6).
 * Se usan porcentajes y no la nota media porque todas las medias están entre 6 y 7:
 * en un radar que empieza en 0 saldría un círculo, y uno que empieza en 6 exagera las diferencias.
 */
export function genreRadar(movies: Movie[], genres: Genre[]): MultiSeries[] {
  const groups = genreGroups(movies, genres, 3).slice(0, 10);
  if (groups.length < 3) return []; // un radar con menos de 3 ejes no tiene sentido
  const share = (list: Movie[], test: (r: number) => boolean) =>
    Math.round((list.filter((m) => test(m.vote_average)).length / list.length) * 100);
  return [
    { name: 'Notables (7+)', series: groups.map(([g, list]) => ({ name: g.name, value: share(list, (r) => r >= 7) })) },
    { name: 'Flojas (< 6)', series: groups.map(([g, list]) => ({ name: g.name, value: share(list, (r) => r < 6) })) }
  ];
}

/**
 * Heat map: qué % de las películas de cada género cae en cada tramo de nota.
 * En % y no en nº de películas: si no, el género más grande (Drama) lo tapa todo.
 */
export function genreHeatMap(movies: Movie[], genres: Genre[]): MultiSeries<string, { count: number }>[] {
  return genreGroups(movies, genres, 5)
    .slice(0, 12)
    .map(([g, list]) => {
      const byBucket = groupBy(list, (m) => bucketOf(m.vote_average));
      return {
        name: g.name,
        series: RATING_BUCKETS.map((b) => {
          const count = byBucket.get(b)?.length ?? 0;
          return { name: b, value: Math.round((count / list.length) * 1000) / 10, extra: { count } };
        })
      };
    });
}

// ---------------------------------------------------------------- evolución

/**
 * Línea: nota media según el año de estreno.
 * El año va como número para que ngx-charts use un eje lineal y no pinte una etiqueta por año.
 * Se descartan los años con muy pocas películas (una sola película no es una media).
 */
export function ratingByYear(movies: Movie[], minPerYear = 3): MultiSeries<number>[] {
  const byYear = groupBy(movies.filter(yearOf), (m) => yearOf(m)!);
  const valid = [...byYear.entries()].filter(([, list]) => list.length >= minPerYear).sort(([a], [b]) => a - b);
  if (valid.length < 2) return [];
  const yearly = valid.map(([year, list]) => ({ name: year, value: round2(average(list.map((m) => m.vote_average))) }));

  // tendencia: media de todas las películas de los 5 años alrededor (suaviza los picos de un año suelto)
  const trend = valid.map(([year]) => {
    const window = valid.filter(([y]) => Math.abs(y - year) <= 2).flatMap(([, list]) => list);
    return { name: year, value: round2(average(window.map((m) => m.vote_average))) };
  });

  return [
    { name: 'Nota media del año', series: yearly },
    { name: 'Tendencia (5 años)', series: trend }
  ];
}

/** Área: cuántas películas de cada tramo de nota se estrenaron cada año (apiladas). */
export function moviesPerYear(movies: Movie[]): MultiSeries<number>[] {
  const byYear = groupBy(movies.filter(yearOf), (m) => yearOf(m)!);
  const years = [...byYear.keys()].sort((a, b) => a - b);
  if (years.length < 2) return [];
  return RATING_BUCKETS.map((b) => ({
    name: b,
    series: years.map((y) => ({ name: y, value: byYear.get(y)!.filter((m) => bucketOf(m.vote_average) === b).length }))
  }));
}

/** Barras 100 % apiladas: qué parte de cada década cae en cada tramo de nota. */
export function bucketsByDecade(movies: Movie[], minPerDecade = 10): MultiSeries[] {
  const byDecade = groupBy(movies.filter(yearOf), (m) => Math.floor(yearOf(m)! / 10) * 10);
  return [...byDecade.entries()]
    .filter(([, list]) => list.length >= minPerDecade)
    .sort(([a], [b]) => a - b)
    .map(([decade, list]) => {
      const byBucket = groupBy(list, (m) => bucketOf(m.vote_average));
      return {
        name: `${decade}s`,
        series: RATING_BUCKETS.map((b) => ({ name: b, value: byBucket.get(b)?.length ?? 0 }))
      };
    });
}

// ---------------------------------------------------------------- popularidad

/**
 * Burbujas: nota (x) frente al puesto en el ranking de popularidad (y); el tamaño es el nº de votos.
 * Se usa el puesto y no el valor de "popularity" porque este último tiene picos enormes
 * (una película puede tener 10 veces más que el resto) y aplastaría la gráfica.
 */
export function ratingVsPopularity(movies: Movie[], limit: number): BubbleSeries[] {
  // con miles de burbujas el SVG va a tirones: solo se pintan las `limit` más populares
  const mostPopular = [...movies].sort((a, b) => b.popularity - a.popularity).slice(0, limit);
  const rank = new Map(mostPopular.map((m, i) => [m.id, i + 1]));
  const title = uniqueTitles(movies);
  const groups = groupBy(mostPopular, (m) => bucketOf(m.vote_average));
  return RATING_BUCKETS.filter((b) => groups.has(b)).map((b) => ({
    name: b,
    series: groups.get(b)!.map((m) => ({
      name: title(m),
      x: round1(m.vote_average),
      // en negativo para que el n.º 1 quede arriba (el eje lo vuelve a mostrar en positivo)
      y: -rank.get(m.id)!,
      r: m.vote_count,
      extra: movieExtra(m)
    }))
  }));
}

/** Barras: nota media por idioma original (los idiomas con más películas). */
export function ratingByLanguage(movies: Movie[], limit = 12): SingleItem<{ code: string; count: number }>[] {
  return [...groupBy(movies, (m) => m.original_language).entries()]
    .filter(([, list]) => list.length >= 5)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, limit)
    .map(([code, list]) => ({
      name: languageName(code),
      value: round2(average(list.map((m) => m.vote_average))),
      extra: { code, count: list.length }
    }))
    .sort((a, b) => b.value - a.value);
}
