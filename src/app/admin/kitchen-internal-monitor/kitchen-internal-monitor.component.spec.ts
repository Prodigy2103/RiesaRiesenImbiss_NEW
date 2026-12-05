import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { KitchenInternalMonitorComponent } from './kitchen-internal-monitor.component';
import { AdminService } from '../../shared/services/admin.service';
import { OrderService } from '../../shared/services/order.service';
import { DataService } from '../../shared/services/data.services';
import { AuthService } from '../../shared/services/auth.service';
import { provideRouter } from '@angular/router';
import { signal, WritableSignal } from '@angular/core';
import { Order } from '../../shared/modals/order.model';
import { Timestamp } from '@angular/fire/firestore';

describe('KitchenInternalMonitorComponent', () => {
  let component: KitchenInternalMonitorComponent;
  let fixture: ComponentFixture<KitchenInternalMonitorComponent>;
  let adminServiceSpy: jasmine.SpyObj<AdminService>;
  let isDeliveryEnabledSignal: WritableSignal<boolean>;

  beforeEach(async () => {
    adminServiceSpy = jasmine.createSpyObj<AdminService>('AdminService', [
      'startListening',
      'stopListening',
      'setDeliveryEnabled'
    ]);
    adminServiceSpy.setDeliveryEnabled.and.resolveTo();
    (adminServiceSpy as { orders: WritableSignal<Order[]> }).orders = signal<Order[]>([]);
    isDeliveryEnabledSignal = signal(true);

    const mockOrderService = {
      archiveOrder: jasmine.createSpy('archiveOrder').and.resolveTo()
    };

    const mockDataService = {
      isDeliveryEnabled: isDeliveryEnabledSignal
    };

    const mockAuthService = {
      signOutUser: jasmine.createSpy('signOutUser').and.resolveTo()
    };

    await TestBed.configureTestingModule({
      imports: [KitchenInternalMonitorComponent],
      providers: [
        provideRouter([]),
        { provide: AdminService, useValue: adminServiceSpy },
        { provide: OrderService, useValue: mockOrderService },
        { provide: DataService, useValue: mockDataService },
        { provide: AuthService, useValue: mockAuthService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(KitchenInternalMonitorComponent);
    component = fixture.componentInstance;
  });

  it('sollte window.print aufrufen und selectedOrder danach löschen', fakeAsync(() => {
    const mockOrder: Order = {
      id: 'order123',
      status: 'new',
      customer: { name: 'Max', address: 'Street', phone: '123' },
      items: [],
      total: 0,
      finalTotal: 0,
      deliveryType: 'pickup',
      createdAt: Timestamp.now()
    };
    spyOn(window, 'print');

    component.printOrder(mockOrder);
    expect(component.selectedOrder()).toEqual(mockOrder);

    tick(400);
    expect(window.print).toHaveBeenCalled();
    expect(component.selectedOrder()).toBeNull();
  }));

  it('sollte im Druckbereich zwischen Abholung (pickup) und Lieferung (delivery) unterscheiden', () => {
    const pickupOrder: Order = {
      id: 'order-pickup-99',
      status: 'new',
      customer: { name: 'Anna Abholer', address: 'Alte Adresse 1', phone: '01761111111', scheduledTime: '17:30' },
      items: [],
      total: 12,
      finalTotal: 12,
      deliveryType: 'pickup',
      createdAt: Timestamp.now()
    };

    component.selectedOrder.set(pickupOrder);
    fixture.detectChanges();

    const printSection = fixture.nativeElement.querySelector('#print-section') as HTMLElement;
    expect(printSection.textContent).toContain('*** ABHOLUNG ***');
    expect(printSection.textContent).toContain('ABHOLZEIT: 17:30 UHR');
    expect(printSection.querySelector('.customer-address-print')).toBeNull();

    const deliveryOrder: Order = {
      ...pickupOrder,
      id: 'order-delivery-99',
      customer: { name: 'Max Lieferkunde', address: 'Hauptstraße 12', phone: '01762222222', scheduledTime: '18:15' },
      deliveryType: 'delivery'
    };

    component.selectedOrder.set(deliveryOrder);
    fixture.detectChanges();

    expect(printSection.textContent).toContain('*** LIEFERUNG ***');
    expect(printSection.textContent).toContain('LIEFERZEIT: 18:15 UHR');
    expect(printSection.querySelector('.customer-address-print')?.textContent).toContain('Hauptstraße 12');
  });

  it('sollte Lieferservice erst beim zweiten Klick (Bestätigung) umschalten', async () => {
    await component.handleDeliveryToggle();
    expect(component.isConfirmingDeliveryToggle()).toBeTrue();
    expect(adminServiceSpy.setDeliveryEnabled).not.toHaveBeenCalled();

    await component.handleDeliveryToggle();
    expect(component.isConfirmingDeliveryToggle()).toBeFalse();
    expect(adminServiceSpy.setDeliveryEnabled).toHaveBeenCalledWith(false);
  });
});