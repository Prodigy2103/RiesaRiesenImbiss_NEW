import { Component, inject, signal, OnInit, computed, effect, NgZone, DestroyRef } from '@angular/core';
import { OrderService } from '../../../shared/services/order.service';
import { Router } from '@angular/router';
import { NeonButtonComponent } from '../../../shared/ui/neon-button/neon-button.component';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { DataService, isValidDeliveryAddress } from '../../../shared/services/data.services';
import { CustomerData } from '../../../shared/modals/order.model';
import { safeJsonParse } from '../../../shared/utils/storage.util';

export function isWithinDeliveryHours(targetDate: Date): boolean {
  if (targetDate.getDay() === 0) {
    return false;
  }
  const currentMinutes = targetDate.getHours() * 60 + targetDate.getMinutes();
  const startMinutes = 11 * 60;
  const endMinutes = 21 * 60;
  return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
}

export function isWithinPickupHours(targetDate: Date): boolean {
  if (targetDate.getDay() === 0) {
    return false;
  }
  const currentMinutes = targetDate.getHours() * 60 + targetDate.getMinutes();
  const startMinutes = 11 * 60;
  const endMinutes = 21 * 60 + 30;
  return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
}

@Component({
  selector: 'app-order-summary',
  standalone: true,
  imports: [NeonButtonComponent, FormsModule, DecimalPipe],
  templateUrl: './order-summary.component.html',
  styleUrl: './order-summary.component.scss',
  host: { 'id': 'orderflow-summary' }
})
export class OrderSummaryComponent implements OnInit {
  public order = inject(OrderService);
  private router = inject(Router);
  public dataService = inject(DataService);
  private ngZone = inject(NgZone);
  private destroyRef = inject(DestroyRef);

  public isLoading = signal(false);
  public submissionError = signal<string | null>(null);
  public minTime = signal('');
  public isCustomTimeSelected = signal(false);
  public isWithinDeliveryWindow = signal(isWithinDeliveryHours(new Date()));
  public isDeliveryAvailable = computed(() => this.isWithinDeliveryWindow() && this.dataService.isDeliveryEnabled());
  public isPickupAvailable = signal(isWithinPickupHours(new Date()));
  public isSunday = signal(new Date().getDay() === 0);
  public customer = signal<CustomerData>({ name: '', address: '', phone: '', scheduledTime: '' });

  constructor() {
    effect(() => {
      if (!this.isDeliveryAvailable() && this.order.deliveryType() === 'delivery') {
        this.order.deliveryType.set('pickup');
      }
    });
  }

  public isAddressInvalid = computed(() => {
    const rawAddress = this.customer().address.trim();
    return this.order.deliveryType() === 'delivery' && rawAddress.length > 0 && !isValidDeliveryAddress(rawAddress);
  });

  public isOrderInvalid = computed(() => {
    const currentCustomer = this.customer();
    if (this.order.items().length === 0 || !this.hasValidBasicInfo(currentCustomer)) {
      return true;
    }
    if (this.order.deliveryType() === 'pickup') {
      return !this.isPickupAvailable();
    }
    return !(isValidDeliveryAddress(currentCustomer.address) && this.order.isMovReached());
  });

  private hasValidBasicInfo(customerData: CustomerData): boolean {
    const hasValidName = customerData.name.trim().length >= 6;
    const hasValidPhone = customerData.phone.trim().length >= 11;
    const hasScheduledTime = !!customerData.scheduledTime;
    return hasValidName && hasValidPhone && hasScheduledTime;
  }

  ngOnInit(): void {
    this.order.deliveryType.set('pickup');
    this.loadPersistedCustomer();
    this.calculateMinTime();
    this.startLiveTimeSync();
  }

  private loadPersistedCustomer(): void {
    const rawCustomerJson = localStorage.getItem('imbiss_customer');
    const fallbackCustomer: CustomerData = { name: '', address: '', phone: '', scheduledTime: '' };
    const persistedCustomer = safeJsonParse<CustomerData>(rawCustomerJson, fallbackCustomer);
    this.customer.set({ ...persistedCustomer, scheduledTime: '' });
  }

  private startLiveTimeSync(): void {
    const intervalHandle = setInterval(() => this.calculateMinTime(), 15_000);
    this.destroyRef.onDestroy(() => clearInterval(intervalHandle));
  }

  public calculateMinTime(referenceDate: Date = new Date()): void {
    this.syncDeliveryWindow(referenceDate);
    const calculatedDate = new Date(referenceDate.getTime() + 45 * 60_000);
    const formattedTimeString = calculatedDate.toTimeString().slice(0, 5);
    this.minTime.set(formattedTimeString);
    const currentScheduled = this.customer().scheduledTime || '';
    if (!this.isCustomTimeSelected() || currentScheduled < formattedTimeString) {
      this.customer.update(existingCustomer => ({ ...existingCustomer, scheduledTime: formattedTimeString }));
    }
  }

  private syncDeliveryWindow(referenceDate: Date): void {
    const canDeliverInWindow = isWithinDeliveryHours(referenceDate);
    const canPickupNow = isWithinPickupHours(referenceDate);
    this.isSunday.set(referenceDate.getDay() === 0);
    this.isWithinDeliveryWindow.set(canDeliverInWindow);
    this.isPickupAvailable.set(canPickupNow);
    if (!this.isDeliveryAvailable() && this.order.deliveryType() === 'delivery') {
      this.order.deliveryType.set('pickup');
    }
  }

  public setMode(deliveryMode: 'pickup' | 'delivery'): void {
    if (deliveryMode === 'delivery' && !this.isDeliveryAvailable()) return;
    if (deliveryMode === 'pickup' && !this.isPickupAvailable()) return;
    this.order.deliveryType.set(deliveryMode);
  }

  async submitOrder(): Promise<void> {
    if (this.isOrderInvalid() || this.isLoading() || this.order.items().length === 0) {
      return;
    }
    this.submissionError.set(null);
    this.isLoading.set(true);
    await this.executeOrderSubmission();
  }

  private async executeOrderSubmission(): Promise<void> {
    const orderSnapshot = this.createOrderSnapshot();
    try {
      const orderId = await this.dataService.sendOrder(orderSnapshot);
      await this.processSuccess(orderId, orderSnapshot.customer);
      localStorage.removeItem('imbiss_customer');
    } catch (orderError) {
      this.ngZone.run(() => {
        this.isLoading.set(false);
        this.submissionError.set('Bestellung konnte nicht gesendet werden. Bitte erneut versuchen.');
      });
      console.error('Bestellfehler:', orderError);
    }
  }

  private createOrderSnapshot() {
    return {
      customer: this.customer(),
      items: this.order.items(),
      total: this.order.total(),
      finalTotal: this.order.total(),
      deliveryType: this.order.deliveryType()
    };
  }

  private async processSuccess(orderId: string, customerPayload: CustomerData): Promise<void> {
    this.order.complete(customerPayload);
    this.order.updateId(orderId);
    this.isLoading.set(false);
    await this.ngZone.run(() => this.router.navigate(['/checkout']));
  }

  public onZipInput(inputEvent: Event): void {
    if (!(inputEvent.target instanceof HTMLInputElement)) return;
    const sanitizedZipCode = inputEvent.target.value.replace(/\D/g, '').slice(0, 5);
    this.order.zipCode.set(sanitizedZipCode);
    inputEvent.target.value = sanitizedZipCode;
  }

  public persistCustomerData(): void {
    localStorage.setItem('imbiss_customer', JSON.stringify(this.customer()));
  }

  public updateCustomerField(fieldName: keyof CustomerData, fieldValue: string): void {
    if (fieldName === 'scheduledTime') {
      this.isCustomTimeSelected.set(true);
    }
    const resolvedValue = fieldName === 'scheduledTime' && fieldValue < this.minTime() ? this.minTime() : fieldValue;
    this.customer.update(existingCustomer => ({ ...existingCustomer, [fieldName]: resolvedValue }));
    this.persistCustomerData();
  }
}