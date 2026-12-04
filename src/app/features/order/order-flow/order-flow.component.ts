import { Component, inject, computed, signal, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OrderService } from '../../../shared/services/order.service';
import { OrderItem, Category, IngredientDetail } from '../../../shared/modals/order.model';
import { CATEGORY_EXTRA_EXCLUSIONS, EXTRAS_LIST, SAUCE_INFO_LIST } from '../../../shared/modals/extras.data';
import { NeonButtonComponent } from '../../../shared/ui/neon-button/neon-button.component';
import { DataService } from '../../../shared/services/data.services';
import { OrderSummaryComponent } from '../order-summary/order-summary.component';

type CategoryFilterKey = 'all' | 'meat' | 'oven' | 'veggie' | 'drinks';

interface CategoryFilterOption {
  key: CategoryFilterKey;
  label: string;
}

const CATEGORY_FILTER_GROUPS: Record<Exclude<CategoryFilterKey, 'all'>, string[]> = {
  meat: ['doener', 'dueruem', 'doener-box', 'doener-teller', 'lahmacun'],
  oven: ['pide', 'pizza', 'casserole', 'taco', 'kumpir', 'noodle', 'pommes'],
  veggie: ['doener-veg', 'dueruem-veg', 'salad', 'veg-teller'],
  drinks: ['alkfree', 'bottle'],
};

@Component({
  selector: 'app-order-flow',
  standalone: true,
  imports: [CommonModule, FormsModule, NeonButtonComponent, OrderSummaryComponent],
  templateUrl: './order-flow.component.html',
  styleUrls: ['./order-flow.component.scss'],
})
export class OrderFlowComponent {
  public readonly order = inject(OrderService);
  public dataService = inject(DataService);
  private readonly destroyRef = inject(DestroyRef);

  menuItems = this.dataService.menuItems;
  categories = this.dataService.categories;

  readonly EXTRAS = signal<OrderItem[]>(EXTRAS_LIST);
  readonly TACO_ID = 'CVnnpJ5lvCwIeOHeEc0Z';
  readonly activeCategoryFilter = signal<CategoryFilterKey>('all');
  readonly categoryFilterOptions: CategoryFilterOption[] = [
    { key: 'all', label: 'Alle' },
    { key: 'meat', label: 'Vom Spieß' },
    { key: 'oven', label: 'Teig & Ofen' },
    { key: 'veggie', label: 'Vegetarisch' },
    { key: 'drinks', label: 'Getränke' },
  ];

  readonly filteredCategories = computed<Category[]>(() => {
    const activeFilter = this.activeCategoryFilter();
    const allCategories = this.categories() as Category[];
    if (activeFilter === 'all') return allCategories;
    const allowedKeys = CATEGORY_FILTER_GROUPS[activeFilter];
    return allCategories.filter(cat => allowedKeys.includes(cat.key?.toLowerCase()));
  });

  setCategoryFilter(filterKey: CategoryFilterKey): void {
    this.activeCategoryFilter.set(filterKey);
  }

  selectedItem = signal<OrderItem | null>(null);
  selectedIngredientInfo = signal<IngredientDetail[] | null>(null);
  readonly toastMessage = signal<string | null>(null);
  private toastTimerHandle?: ReturnType<typeof setTimeout>;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.toastTimerHandle) clearTimeout(this.toastTimerHandle);
    });
  }

  readonly previewItem = signal<OrderItem | null>(null);

  readonly isDrinkCategory = computed(() => {
    const categoryKey = this.order.category()?.toLowerCase();
    return categoryKey === 'bottle' || categoryKey === 'alkfree';
  });

  readonly currentCategory = computed<Category | null>(() => {
    const currentKey = this.order.category();
    const allCategories = this.categories() as Category[];
    return allCategories.find(cat => cat.key === currentKey) || null;
  });

  readonly activeHeroItem = computed<OrderItem | null>(() => {
    return this.previewItem() ?? this.filteredItems()[0] ?? null;
  });

  setPreviewItem(item: OrderItem | null): void {
    this.previewItem.set(item);
  }

  getItemNumber(item: OrderItem, fallbackIndex: number): string {
    const volume = this.getDrinkVolume(item);
    if (volume) return volume;
    const match = item.name.match(/^(\d{1,2})/);
    return match ? match[1].padStart(2, '0') : (fallbackIndex + 1).toString().padStart(2, '0');
  }

  getCleanItemName(item: OrderItem): string {
    return item.name.replace(/(0[.,]\d+\s*l)/i, '').replace(/^\d{1,2}\s*/, '').trim();
  }

  getDrinkVolume(item: OrderItem): string {
    const match = item.name.match(/(0[.,]\d+)\s*l/i);
    return match ? `${match[1].replace('.', ',')} l` : '';
  }

  getDrinkTitle(item: OrderItem): string {
    return this.getCleanItemName(item);
  }

  availableExtras = computed(() => {
    const currentItem = this.selectedItem();
    const categoryKey = currentItem?.category?.toLowerCase();
    if (!currentItem || !categoryKey) return [];

    const excludedExtraIds = CATEGORY_EXTRA_EXCLUSIONS[categoryKey] ?? [];
    return this.EXTRAS().filter(extra => !excludedExtraIds.includes(extra.id));
  });

  selectedCategoryLabel = computed(() => {
    const currentKey = this.order.category();
    const allCategories = this.categories() as Category[];
    return allCategories.find(cat => cat.key === currentKey)?.label || 'Menü';
  });

  filteredItems = computed(() => {
    const categoryKey = this.order.category()?.toLowerCase();
    const allProducts = this.menuItems() as OrderItem[];
    return categoryKey ? allProducts.filter(item => item.category?.toLowerCase() === categoryKey) : [];
  });

  isSauceMode = computed(() => {
    const infoList = this.selectedIngredientInfo();
    return !!infoList?.length && SAUCE_INFO_LIST.some(sauce => sauce.id === infoList[0].id);
  });

  toggleExtra(extra: OrderItem, event: Event): void {
    const isChecked = (event.target as HTMLInputElement).checked;
    isChecked ? this.order.addExtra(extra) : this.order.removeExtraById(extra.id);
  }

  getFreeExtraLabel(extra: OrderItem): string {
    const isPizza = this.selectedItem()?.category?.toLowerCase() === 'pizza';
    return isPizza && ['100', '101', '102'].includes(extra.id) ? 'Extrawunsch' : 'Inklusive';
  }

  handleNext(): void {
    if (this.canProceed()) this.order.next();
  }

  protected readonly canProceed = computed(() => this.order.totalItemsCount() > 0);

  openExtras(item: OrderItem, event: Event): void {
    event.stopPropagation();
    if (this.isDrink(item)) {
      this.order.addItem(item);
      this.showToast(item.name);
      return;
    }
    this.selectedItem.set(item);
  }

  showToast(productName: string): void {
    if (this.toastTimerHandle) clearTimeout(this.toastTimerHandle);
    this.toastMessage.set(`${productName} zum Warenkorb hinzugefügt`);
    this.toastTimerHandle = setTimeout(() => this.toastMessage.set(null), 2500);
  }

  private isDrink(item: OrderItem): boolean {
    const category = item.category?.toLowerCase();
    return category === 'bottle' || category === 'alkfree';
  }

  confirmOrder(): void {
    if (this.selectedItem()) this.order.addItem(this.selectedItem()!);
    this.cancelSelection();
  }

  cancelSelection(): void {
    this.selectedItem.set(null);
    this.order.resetExtras();
  }

  getIngredientName(idOrObject: string | number | { name?: string } | null | undefined): string {
    if (!idOrObject) return '';
    if (typeof idOrObject === 'object') return idOrObject.name || 'Unbekannt';
    const foundIngredient = this.dataService.getIngredient(idOrObject.toString());
    return foundIngredient ? (foundIngredient.detail || foundIngredient.name) : idOrObject.toString();
  }

  getIngredients(rawIngredients: string | string[] | undefined): string[] {
    if (!rawIngredients) return [];
    const text = Array.isArray(rawIngredients) ? rawIngredients.join(', ') : rawIngredients;
    return text.split(',').map(token => token.trim()).filter(token => token.length > 0);
  }

  showAllIngredients(identifiers: string[] | undefined, event: Event): void {
    event.stopPropagation();
    const resolvedIds = identifiers ?? [];
    if (resolvedIds.length > 0) {
      this.selectedIngredientInfo.set(resolvedIds.map(id => this.mapIdToDetail(id)));
    }
  }

  private mapIdToDetail(id: string): IngredientDetail {
    const foundIngredient = this.dataService.getIngredient(id);
    return {
      id,
      name: foundIngredient?.name ?? id,
      detail: foundIngredient?.detail ?? (this.isSauceMode() ? 'Sauce' : 'Basis-Zutat'),
      composition: foundIngredient?.composition ?? ''
    };
  }

  passCategory(categoryKey: string, event: Event): void {
    event.stopPropagation();
    this.previewItem.set(null);
    this.order.category.set(categoryKey);
    this.order.next();
  }

  handleDescriptionClick(category: Category, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (category.id === this.TACO_ID) this.selectedIngredientInfo.set([...SAUCE_INFO_LIST]);
  }

  public getSafeIdArray(identifiers: (string | number)[] | undefined): string[] {
    return identifiers ? identifiers.map(id => id.toString()) : [];
  }

  public getAsStringArray(rawItems: (string | OrderItem)[] | undefined): string[] {
    if (!rawItems) return [];
    return rawItems.filter((item): item is string => typeof item === 'string');
  }
}