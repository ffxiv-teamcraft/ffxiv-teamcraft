import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LayoutEditorComponent } from './layout-editor/layout-editor.component';
import { LayoutModule } from '../../core/layout/layout.module';
import { TranslateModule } from '@ngx-translate/core';
import { CoreModule } from '../../core/core.module';
import { FormsModule } from '@angular/forms';
import { LayoutEditorRowComponent } from './layout-editor-row/layout-editor-row.component';
import { FlexLayoutModule } from '@ngbracket/ngx-layout';
import { PipesModule } from '../../pipes/pipes.module';


import { NgSerializerModule } from '@kaiu/ng-serializer';
import { LayoutRowDisplayEditorComponent } from './layout-row-display-editor/layout-row-display-editor.component';
import { LayoutOrderPopupComponent } from './layout-order-popup/layout-order-popup.component';
import { DragDropModule } from '@angular/cdk/drag-drop';

import { NzRadioModule } from 'ng-zorro-antd/radio';

@NgModule({
    imports: [
    CommonModule,
    FormsModule,
    FlexLayoutModule,
    DragDropModule,
    CoreModule,
    LayoutModule,
    PipesModule,
    NgSerializerModule,
    TranslateModule,
    NzRadioModule,
    LayoutEditorComponent, LayoutEditorRowComponent, LayoutRowDisplayEditorComponent, LayoutOrderPopupComponent
],
    exports: [LayoutEditorComponent, LayoutRowDisplayEditorComponent]
})
export class LayoutEditorModule {
}
