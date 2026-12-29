import { EnvironmentInjector, inject, Inject, Injectable, PLATFORM_ID, runInInjectionContext } from '@angular/core';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { map } from 'rxjs/operators';
import { isPlatformServer } from '@angular/common';
import { IS_HEADLESS } from '../../../environments/is-headless';
import { Database, objectVal, ref } from '@angular/fire/database';

@Injectable()
export class MaintenanceGuard  {

  private injector = inject(EnvironmentInjector);

  constructor(private firebase: Database, @Inject(PLATFORM_ID) private platform: any) {
  }

  canActivate(next: ActivatedRouteSnapshot, state: RouterStateSnapshot): Observable<boolean> {
    if (isPlatformServer(this.platform) || IS_HEADLESS) {
      return of(true);
    }
    // We want to block the route if the maintenance mode is on, meaning that we want to allow it if it's not.
    // AngularFire needs an injection context to bring the answer back into Angular's zone
    return runInInjectionContext(this.injector, () => objectVal<string>(ref(this.firebase, 'maintenance')))
      .pipe(
        map(maintenance => !maintenance || !environment.production)
      );
  }
}
