import { ApplicationConfig, LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeVi from '@angular/common/locales/vi';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { MatDatepickerIntl } from '@angular/material/datepicker';

import { routes } from './app.routes';
import { loadingInterceptor } from './core/interceptors/loading.interceptor';
import { ViDatepickerIntl } from './core/config/vi-datepicker-intl';

// Tiếng Việt: lịch datepicker + pipe date hiển thị dd/mm/yyyy
registerLocaleData(localeVi);

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ anchorScrolling: 'enabled' })),
    provideAnimations(),
    provideHttpClient(withInterceptors([loadingInterceptor])),
    { provide: LOCALE_ID, useValue: 'vi-VN' },
    { provide: MatDatepickerIntl, useClass: ViDatepickerIntl }
  ]
};
