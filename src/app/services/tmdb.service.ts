import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, mergeMap, range, retry, switchMap, tap, timer, toArray } from 'rxjs';
import { environment } from '../../environments/environment';
import { Genre, GenreResponse, Movie, MovieResponse } from '../models/movie.model';

/** TMDB no deja pedir más allá de la página 500 (500 × 20 = 10.000 películas). */
const MAX_PAGES = 500;
/** Peticiones a la vez: suficientes para ir rápido sin que TMDB nos frene. */
const CONCURRENCY = 20;

@Injectable({
  providedIn: 'root'
})
export class TmdbService {
  private http = inject(HttpClient);
  private baseUrl = environment.apiBaseUrl;

  /** Páginas descargadas / total, para la barra de progreso. */
  loadedPages = signal(0);
  totalPages = signal(0);

  private params(extra: Record<string, string> = {}): HttpParams {
    return new HttpParams({
      fromObject: { api_key: environment.apiKey, language: 'es-ES', ...extra }
    });
  }

  private getPage(page: number): Observable<MovieResponse> {
    return this.http
      .get<MovieResponse>(`${this.baseUrl}/movie/popular`, { params: this.params({ page: String(page) }) })
      .pipe(
        // si TMDB responde 429 (demasiadas peticiones) se espera un poco y se reintenta
        retry({ count: 3, delay: (_, attempt) => timer(attempt * 1000) }),
        tap(() => this.loadedPages.update((n) => n + 1))
      );
  }

  /** Descarga todas las películas populares que permite TMDB y las junta en una lista. */
  getPopularMovies(): Observable<Movie[]> {
    this.loadedPages.set(0);

    // 1º la página 1 para saber cuántas hay; luego el resto en paralelo
    return this.getPage(1).pipe(
      switchMap((first) => {
        const pages = Math.min(first.total_pages, MAX_PAGES);
        this.totalPages.set(pages);
        return range(2, pages - 1).pipe(
          mergeMap((page) => this.getPage(page), CONCURRENCY),
          toArray(),
          map((rest) => [first, ...rest])
        );
      }),
      map((responses) => responses.flatMap((r) => r.results)),
      // TMDB a veces repite una película entre páginas: nos quedamos con una
      map((movies) => [...new Map(movies.map((m) => [m.id, m])).values()])
    );
  }

  getGenres(): Observable<Genre[]> {
    return this.http
      .get<GenreResponse>(`${this.baseUrl}/genre/movie/list`, { params: this.params() })
      .pipe(map((r) => r.genres));
  }
}
