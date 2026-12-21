import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AlarmsOverlayComponent } from './alarms-overlay/alarms-overlay.component';
import { RouterModule, Routes } from '@angular/router';
import { FlexLayoutModule } from '@ngbracket/ngx-layout';
import { TranslateModule } from '@ngx-translate/core';
import { MapModule } from '../../modules/map/map.module';
import { CoreModule } from '../../core/core.module';
import { PipesModule } from '../../pipes/pipes.module';
import { ItemIconModule } from '../../modules/item-icon/item-icon.module';
import { AlarmsModule } from '../../core/alarms/alarms.module';
import { SettingsModule } from '../../modules/settings/settings.module';

import { FullpageMessageModule } from '../../modules/fullpage-message/fullpage-message.module';
import { AlarmsSidebarModule } from '../../modules/alarms-sidebar/alarms-sidebar.module';
import { FormsModule } from '@angular/forms';
import { MaintenanceGuard } from '../maintenance/maintenance.guard';
import { VersionLockGuard } from '../version-lock/version-lock.guard';
import { OverlayContainerModule } from '../../modules/overlay-container/overlay-container.module';


const routes: Routes = [
  {
    path: '',
    component: AlarmsOverlayComponent,
    canActivate: [MaintenanceGuard, VersionLockGuard]
  }
];

@NgModule({
    imports: [
    CommonModule,
    FlexLayoutModule,
    FormsModule,
    RouterModule.forChild(routes),
    TranslateModule,
    MapModule,
    CoreModule,
    PipesModule,
    ItemIconModule,
    AlarmsModule,
    SettingsModule,
    FullpageMessageModule,
    AlarmsSidebarModule,
    OverlayContainerModule,
    AlarmsOverlayComponent
]
})
export class AlarmsOverlayModule {
}
