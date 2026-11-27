/**
 * Formateadores que se pasan a ngx-charts ([xAxisTickFormatting], [valueFormatting]...).
 * Son funciones sueltas (no métodos) para que no pierdan el `this` cuando las llama la librería.
 */
import { environment } from '../../environments/environment';

const es = (n: number, decimals = 0) =>
  n.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export const rating1 = (v: number) => es(v, 1);
export const rating2 = (v: number) => es(v, 2);
export const integer = (v: number) => es(Math.round(v));
export const percent = (v: number) => `${Math.round(v)} %`;
export const year = (v: number) => String(v); // sin separador de miles: 2010, no 2.010
export const rank = (v: number) => (v === 0 ? '' : `#${-v}`);

/** Las tarjetas KPI tienen formatos distintos según cuál sea. */
export const kpiValue = (card: { data: { name: string }; value: number }) => {
  const name = card.data.name;
  if (name === 'Nota media') return rating2(card.value);
  if (name === 'Películas' || name === 'Votos totales') return integer(card.value);
  if (name.startsWith('Notables')) return percent(card.value);
  return rating1(card.value);
};

/** Póster pequeño para los tooltips. */
export const posterThumb = (path: string | null) =>
  path ? environment.imageBaseUrl.replace('/w500', '/w92') + path : '';
