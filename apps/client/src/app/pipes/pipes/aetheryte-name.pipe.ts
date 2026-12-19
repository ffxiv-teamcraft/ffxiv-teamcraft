import { Pipe, PipeTransform } from '@angular/core';
import { I18nName } from '@ffxiv-teamcraft/types';
import { map, Observable, of, switchMap } from 'rxjs';
import { aetheryteNames } from '../../core/data/sources/aetheryte-names';
import { I18nToolsService } from '../../core/tools/i18n-tools.service';
import { LazyDataFacade } from '../../lazy-data/+state/lazy-data.facade';

@Pipe({
    name: 'aetheryteName',
    standalone: true
})
export class AetheryteNamePipe implements PipeTransform {
  constructor(private lazyData: LazyDataFacade, private i18n: I18nToolsService) {
  }

  transform(id: number, placeId: number, preferFrenchPlaceName = false): Observable<I18nName | null> {
    const name: I18nName | undefined = aetheryteNames[id];
    return this.i18n.currentLang$.pipe(
      switchMap(language => {
        const useFrenchPlaceName = preferFrenchPlaceName && language === 'fr';
        const useRegionalPlaceName = language === 'zh' || language === 'ko' || language === 'tw';
        if (name && !useFrenchPlaceName && !useRegionalPlaceName) {
          return of(name);
        }
        return this.lazyData.getI18nName('places', placeId).pipe(
          map(placeName => {
            if (name && useRegionalPlaceName && !placeName?.[language]) {
              return name;
            }
            return placeName;
          })
        );
      })
    );
  }
}
