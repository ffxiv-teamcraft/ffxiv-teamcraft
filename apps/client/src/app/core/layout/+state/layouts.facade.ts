import { Injectable } from '@angular/core';

import { Store } from '@ngrx/store';

import { LayoutsState } from './layouts.reducer';
import { LayoutOrderService } from '../layout-order.service';
import { List } from '../../../modules/list/model/list';
import { combineLatest, EMPTY, Observable, of } from 'rxjs';
import { LayoutRowDisplay } from '../layout-row-display';
import { debounceTime, expand, filter, map, shareReplay, startWith, switchMap, withLatestFrom } from 'rxjs/operators';
import { FilterResult } from '../filter-result';
import { ListLayout } from '../list-layout';
import { LayoutService } from '../layout.service';
import { ListRow } from '../../../modules/list/model/list-row';
import { ListDisplay } from '../list-display';
import { AuthFacade } from '../../../+state/auth.facade';
import { LayoutRow } from '../layout-row';
import { LayoutRowOrder } from '../layout-row-order.enum';
import { LayoutRowFilter } from '../layout-row-filter';
import { DataType, getItemSource } from '@ffxiv-teamcraft/types';
import { SettingsService } from '../../../modules/settings/settings.service';
import { TeamcraftGearsetStats } from '../../../model/user/teamcraft-gearset-stats';
import { LazyDataFacade } from '../../../lazy-data/+state/lazy-data.facade';
import { getAllLayouts, getLoaded, getSelectedLayout } from './layouts.selectors';
import { createListLayout, deleteListLayout, loadListLayout, loadListLayouts, selectListLayout, updateListLayout } from './layouts.actions';

@Injectable({
  providedIn: 'root'
})
export class LayoutsFacade {
  loaded$ = this.store.select(getLoaded);

  allLayouts$ = this.store.select(getAllLayouts);

  selectedLayout$: Observable<ListLayout> = this.store.select(getSelectedLayout)
    .pipe(
      map(layout => {
        if (layout === undefined) {
          return this.layoutService.defaultLayout;
        }
        return layout;
      }),
      map(layout => {
        layout.rows = layout.rows.sort((a, b) => a.index - b.index);
        if (!layout.rows.some(row => row.isOtherRow && row.isOtherRow())) {
          layout.rows.push(new LayoutRow('Other', 'NAME', LayoutRowOrder.DESC, LayoutRowFilter.ANYTHING.name,
            7, true, false, true, false, false, true));
        }
        return layout;
      }),
      shareReplay({ bufferSize: 1, refCount: true })
    );

  constructor(private store: Store<{ layouts: LayoutsState }>, private layoutOrder: LayoutOrderService, private layoutService: LayoutService,
              private authFacade: AuthFacade, private settings: SettingsService, private lazyData: LazyDataFacade) {
  }

  public getDisplay(list: List, adaptativeFilter: boolean, overrideHideCompleted = false, layout$ = this.selectedLayout$, stepByStepDisplay = false): Observable<ListDisplay> {
    const settingsChange$ = this.settings.settingsChange$.pipe(
      filter(name => name === 'maximum-vendor-price'),
      debounceTime(2000),
      startWith('')
    );
    const user$ = this.authFacade.loggedIn$.pipe(
      switchMap(loggedIn => {
        if (loggedIn) {
          return this.authFacade.user$;
        } else {
          return of(null);
        }
      })
    );
    return combineLatest([layout$, user$, settingsChange$, this.lazyData.getEntry('craftingLevels'), this.lazyData.getEntry('gatheringLevels')])
      .pipe(
        withLatestFrom(this.authFacade.gearSets$),
        switchMap(([[layout, user, _settingsChange, craftingLevels, gatheringLevels], gearsets]) => {
          let starter: ListRow[];
          if (!layout.considerCrystalsAsItems) {
            starter = (list.items || []).filter(row => row.hidden !== true && (row.id < 1 || row.id > 20) || row.id === row.$key);
          } else {
            starter = (list.items || []).filter(row => row.hidden !== true);
          }
          if (layout.includeRecipesInItems) {
            starter.push(...list.finalItems.map(i => {
              i.finalItem = true;
              return i;
            }));
          } else if (stepByStepDisplay) {
            starter.push(...list.finalItems
              .map((row) => {
                const craftedBySource = row.sources?.find(s => s.type === DataType.CRAFTED_BY);
                if (craftedBySource) {
                  row.sources = [craftedBySource];
                }
                row.finalItem = true;
                return row;
              }));
          }

          return of({
            rows: [], unfilteredRows: starter, layoutRows: [...layout.rows.sort((a, b) => {
              // Other has to be last filter applied, as it rejects nothing.
              if (a.isOtherRow()) {
                return 1;
              }
              if (b.isOtherRow()) {
                return -1;
              }
              return a.index - b.index;
            })]
          }).pipe(
            expand(({ rows, unfilteredRows, layoutRows }) => {
              if (unfilteredRows.length === 0 || layoutRows.length === 0) {
                return EMPTY;
              }
              const row = layoutRows.shift();
              const result: FilterResult = row.doFilter(unfilteredRows, user?.itemTags || [], list, this.settings);
              unfilteredRows = result.rejected;
              // If it's using a tiers display, don't sort now, we'll sort later on, inside the display.
              const orderedAccepted$ = row.tiers ? of(result.accepted) : this.layoutOrder.order(result.accepted, row.orderBy, row.order);
              return orderedAccepted$.pipe(
                map(orderedAccepted => {
                  if (row.hideCompletedRows || overrideHideCompleted) {
                    orderedAccepted = orderedAccepted.filter(item => item.done < item.amount);
                  }
                  if (row.hideUsedRows) {
                    orderedAccepted = orderedAccepted.filter(item => item.used < item.amount);
                  }
                  const resultWithLevel: FilterResult = LayoutsFacade.useLevelFiltering(layout, adaptativeFilter) ? orderedAccepted.reduce((acc, item) => {
                    if (row.filterName.includes('IS_GATHERING')) {
                      if (LayoutsFacade.matchesGatheringLevel(item, gearsets, gatheringLevels)) {
                        acc.accepted.push(item);
                      } else {
                        acc.rejected.push(item);
                      }
                    } else if (row.filterName.includes('IS_CRAFT')) {
                      if (LayoutsFacade.matchesCraftingLevel(item, gearsets, craftingLevels)) {
                        acc.accepted.push(item);
                      } else {
                        acc.rejected.push(item);
                      }
                    }
                    return acc;
                  }, { accepted: [], rejected: [] }) : { accepted: orderedAccepted, rejected: [] };
                  orderedAccepted = resultWithLevel.accepted;
                  if (!LayoutsFacade.useLevelFiltering(layout, adaptativeFilter)) {
                    unfilteredRows.push(...resultWithLevel.rejected);
                  }
                  return {
                    layoutRows,
                    unfilteredRows,
                    rows: [
                      ...rows,
                      {
                        title: row.name,
                        rows: orderedAccepted,
                        crafts: orderedAccepted.reduce((acc, r) => acc + (r.requires?.length > 0 ? r.amount_needed : 1), 0),
                        index: row.index,
                        zoneBreakdown: row.zoneBreakdown,
                        npcBreakdown: row.npcBreakdown,
                        tiers: row.tiers,
                        reverseTiers: row.reverseTiers,
                        filterChain: row.filter.name,
                        hideIfEmpty: row.hideIfEmpty,
                        collapsed: row.collapseIfDone ? orderedAccepted.reduce((collapse, r) => r.done >= r.amount && collapse, true) : false,
                        collapsedByDefault: row.collapsedByDefault,
                        layoutRow: row,
                        layout: layout,
                        allHQ: orderedAccepted.every(i => i.forceRequiredHQ)
                      }
                    ]
                  };
                })
              );
            }),
            map(({ rows }) => {
              return {
                crystalsPanel: !layout.considerCrystalsAsItems,
                showInventory: layout.showInventory,
                showFinalItemsPanel: !layout.includeRecipesInItems,
                rows: rows.filter(row => row.rows.length > 0 || !row.hideIfEmpty)
                  .sort((a, b) => a.index - b.index)
              };
            })
          );
        })
      );
  }

  public getFinalItemsDisplay(list: List, adaptativeFilter: boolean, overrideHideCompleted = false, layout$ = this.selectedLayout$): Observable<LayoutRowDisplay> {
    return layout$.pipe(
      switchMap(layout => {
        return this.layoutOrder.order(list.finalItems, layout.recipeOrderBy, layout.recipeOrder).pipe(
          map(ordered => ({ rows: ordered.filter(row => (layout.recipeHideCompleted || overrideHideCompleted) ? row.done < row.amount : true), layout }))
        );
      }),
      withLatestFrom(this.authFacade.gearSets$, this.lazyData.getEntry('craftingLevels'), this.lazyData.getEntry('gatheringLevels')),
      map(([{ rows, layout }, gearsets, craftingLevels, gatheringLevels]) => {
        if (LayoutsFacade.useLevelFiltering(layout, adaptativeFilter)) {
          rows = rows.filter(item => LayoutsFacade.matchesCraftingLevel(item, gearsets, craftingLevels) && LayoutsFacade.matchesGatheringLevel(item, gearsets, gatheringLevels));
        }
        return {
          title: 'Items',
          rows: rows,
          crafts: rows.reduce((acc, r) => acc + (r.requires?.length > 0 ? r.amount_needed : 1), 0),
          // Random number, as this panel isn't ordered at all
          index: 10000,
          hideIfEmpty: false,
          zoneBreakdown: layout.recipeZoneBreakdown,
          npcBreakdown: false,
          tiers: false,
          reverseTiers: false,
          filterChain: '',
          collapsed: false,
          layoutRow: null,
          layout: layout,
          allHQ: rows.every(i => i.forceRequiredHQ)
        };
      })
    );
  }

  public createNewLayout(name = 'New layout', baseLayout?: ListLayout): void {
    const layout = new ListLayout();
    Object.assign(layout, baseLayout);
    layout.name = (baseLayout && baseLayout.name) || name;
    layout.rows = layout.rows || this.layoutService.defaultLayout.rows;
    this.store.dispatch(createListLayout({ layout }));
  }

  public deleteLayout(id: string): void {
    this.store.dispatch(deleteListLayout({ id }));
  }

  public updateLayout(layout: ListLayout): void {
    this.store.dispatch(updateListLayout({ layout }));
  }

  select(layout: ListLayout): void {
    this.store.dispatch(selectListLayout({ key: layout.$key }));
    localStorage.setItem('layout:selected', layout.$key);
  }

  selectFromOverlay(key: string): void {
    this.store.dispatch(selectListLayout({ key }));
  }

  loadAll(): void {
    this.store.dispatch(loadListLayouts());
    const selectedKey = localStorage.getItem('layout:selected');
    if (selectedKey !== null) {
      this.store.dispatch(selectListLayout({ key: selectedKey }));
    }
  }

  load(key: string): void {
    this.store.dispatch(loadListLayout({ key }));
  }

  private static useLevelFiltering(layout: ListLayout, adaptativeFilter: boolean): boolean {
    return layout.filterBasedOnLevel || adaptativeFilter;
  }

  private static matchesCraftingLevel(item: ListRow, sets: TeamcraftGearsetStats[], craftingLevels: Record<number, number>): boolean {
    const craftedBy = getItemSource(item, DataType.CRAFTED_BY);
    if (craftedBy === undefined)
      return true;
    return craftedBy.length === 0 || craftedBy.some(craft => {
      const requiredLevel = Math.max(craftingLevels[craft.id] || 0, craft.lvl - 5);
      return this.matchesLevel(sets, craft.job, requiredLevel);
    });
  }

  private static matchesGatheringLevel(item: ListRow, sets: TeamcraftGearsetStats[], gatheringLevels: Record<number, number>): boolean {
    const gatheredBy = getItemSource(item, DataType.GATHERED_BY);
    if (gatheredBy === undefined)
      return true;
    const gatherJob = [16, 16, 17, 17, 18, 18][gatheredBy.type];
    const requiredLevel = Math.min(gatheringLevels[item.id] || 0, gatheredBy.level);
    return this.matchesLevel(sets, gatherJob, requiredLevel);
  }

  private static matchesLevel(sets: TeamcraftGearsetStats[], job: number, level: number): boolean {
    const set = sets.find(s => s.jobId === job);
    // If we don't find a matching set, return true, they just didn't fill this one.
    return !set || set.level === 0 || set.level >= level;
  }
}
