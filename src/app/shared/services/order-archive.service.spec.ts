import { TestBed } from '@angular/core/testing';
import { Firestore, Timestamp } from '@angular/fire/firestore';
import { OrderArchiveService, buildArchiveDocumentId, slugifyCustomerName } from './order-archive.service';
import { Order } from '../modals/order.model';

describe('OrderArchiveService', () => {
    let service: OrderArchiveService;
    const firestoreMock: Partial<Firestore> = {};

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                OrderArchiveService,
                { provide: Firestore, useValue: firestoreMock }
            ]
        });
        service = TestBed.inject(OrderArchiveService);
    });

    it('should throw error when archiving order without id', async () => {
        const orderWithoutId: Partial<Order> = { status: 'new' };
        await expectAsync(service.archiveOrder(orderWithoutId as Order))
            .toBeRejectedWithError('Keine Order-ID zum Archivieren gefunden');
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('should build readable chronological archive document ids with customer slug', () => {
        const sampleOrder: Order = {
            id: 't8kq7FKcKHRByG2eUYDj',
            status: 'ready',
            deliveryType: 'pickup',
            createdAt: Timestamp.fromDate(new Date(2026, 10, 22, 18, 28, 17)),
            customer: { name: 'Farhad Wasiri', address: 'Poppitzer Platz 1', phone: '017640106841' },
            items: [],
            total: 48.5,
            finalTotal: 48.5
        };

        expect(buildArchiveDocumentId(sampleOrder)).toBe('2026-11-22_18-28_pickup_farhad-wasiri_uydj');
        expect(slugifyCustomerName('Jürgen Müller-Weiß')).toBe('juergen-mueller-weiss');
        expect(slugifyCustomerName('')).toBe('gast');
    });
});
