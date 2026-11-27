import { Component, OnInit, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { TmdbService } from './services/tmdb.service';
import { Genre, Movie } from './models/movie.model';
import { environment } from '../environments/environment';
import { RatingDashboardComponent } from './charts/rating-dashboard.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RatingDashboardComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {
  protected tmdb = inject(TmdbService);

  movies = signal<Movie[]>([]);
  genres = signal<Genre[]>([]);
  loading = signal(true);
  error = signal('');

  ngOnInit(): void {
    if (!environment.apiKey) {
      this.error.set('Falta la API Key: pégala en src/environments/environment.ts');
      this.loading.set(false);
      return;
    }

    forkJoin({
      movies: this.tmdb.getPopularMovies(),
      genres: this.tmdb.getGenres()
    }).subscribe({
      next: ({ movies, genres }) => {
        this.movies.set(movies);
        this.genres.set(genres);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set('Error al cargar películas. Revisa tu API Key en src/environments/environment.ts');
        this.loading.set(false);
        console.error(err);
      }
    });
  }
}
