import { ApplicationConfig, LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { provideHttpClient } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';

// los pipes (number, date...) formatean en español: 8,5 y 21.139.763
registerLocaleData(localeEs);

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    // ngx-charts usa las animaciones de Angular
    provideAnimations(),
    { provide: LOCALE_ID, useValue: 'es-ES' }
  ]
};
