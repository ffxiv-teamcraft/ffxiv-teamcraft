import { ModuleWithProviders, NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MapService } from './map.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { MapPositionComponent } from './map-position/map-position.component';
import { PipesModule } from '../../pipes/pipes.module';
import { CoreModule } from '../../core/core.module';
import { MapComponent } from './map/map.component';
import { FlexLayoutModule } from '@ngbracket/ngx-layout';
import { NavigationMapComponent } from './navigation-map/navigation-map.component';
import { WorldNavigationMapComponent } from './world-navigation-map/world-navigation-map.component';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { NzTooltipModule } from 'ng-zorro-antd/tooltip';

@NgModule({
  exports: [
    MapPositionComponent,
    MapComponent
  ],
  imports: [
    CommonModule,
    FlexLayoutModule,
    FormsModule,
    RouterModule,
    NzTooltipModule,
    PipesModule,
    CoreModule,
    MapPositionComponent,
    MapComponent,
    NavigationMapComponent,
    WorldNavigationMapComponent
  ],
  providers: [provideHttpClient(withInterceptorsFromDi())]
})
export class MapModule {

  static forRoot(): ModuleWithProviders<MapModule> {
    return {
      ngModule: MapModule,
      providers: [
        MapService
      ]
    };
  }
}
