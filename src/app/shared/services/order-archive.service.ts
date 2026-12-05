import { Injectable, inject } from '@angular/core';
import { Firestore, collection, doc, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch, FieldValue, QuerySnapshot, DocumentData } from '@angular/fire/firestore';
import { Order, OrderStatus } from '../modals/order.model';
import { formatLocalDateIso } from '../utils/date.util';
import { calculateDayTimestampRange, DayTimestampRange } from './data.services';

export interface ArchivedOrderDocument extends Omit<Order, 'status'> {
    archivedAt: FieldValue;
    status: OrderStatus;
}

interface FirestoreTimestampLike {
    toDate: () => Date;
}

function isFirestoreTimestampLike(candidate: unknown): candidate is FirestoreTimestampLike {
    return typeof candidate === 'object'
        && candidate !== null
        && 'toDate' in candidate
        && typeof (candidate as { toDate: unknown }).toDate === 'function';
}

function resolveOrderDate(rawTimestamp: unknown): Date {
    if (rawTimestamp instanceof Date) return rawTimestamp;
    if (isFirestoreTimestampLike(rawTimestamp)) {
        return rawTimestamp.toDate();
    }
    if (typeof rawTimestamp === 'string' || typeof rawTimestamp === 'number') {
        const parsedDate = new Date(rawTimestamp);
        if (!isNaN(parsedDate.getTime())) return parsedDate;
    }
    return new Date();
}

function formatTimeSegment(targetDate: Date): string {
    const hoursSegment = String(targetDate.getHours()).padStart(2, '0');
    const minutesSegment = String(targetDate.getMinutes()).padStart(2, '0');
    return `${hoursSegment}-${minutesSegment}`;
}

export function slugifyCustomerName(rawCustomerName: string | undefined): string {
    const normalizedText = (rawCustomerName || '').trim().toLowerCase()
        .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return normalizedText.slice(0, 30) || 'gast';
}

export function buildArchiveDocumentId(orderToArchive: Order): string {
    const orderDate = resolveOrderDate(orderToArchive.createdAt);
    const datePrefix = formatLocalDateIso(orderDate);
    const timeSegment = formatTimeSegment(orderDate);
    const deliveryMode = orderToArchive.deliveryType || 'pickup';
    const customerSlug = slugifyCustomerName(orderToArchive.customer?.name);
    const shortIdentifier = (orderToArchive.id || '').slice(-4).toLowerCase();
    return `${datePrefix}_${timeSegment}_${deliveryMode}_${customerSlug}_${shortIdentifier}`;
}

@Injectable({ providedIn: 'root' })
export class OrderArchiveService {
    private readonly firestore: Firestore = inject(Firestore);

    async archiveOrder(orderToArchive: Order): Promise<void> {
        this.validateOrderIdentifier(orderToArchive.id);
        const batchOperation = writeBatch(this.firestore);
        const archiveDocumentId = buildArchiveDocumentId(orderToArchive);
        const archiveReference = doc(this.firestore, 'archivedOrders', archiveDocumentId);
        const activeReference = doc(this.firestore, `orders/${orderToArchive.id}`);
        batchOperation.set(archiveReference, this.createArchivedOrderPayload(orderToArchive));
        batchOperation.delete(activeReference);
        await batchOperation.commit();
    }

    async getArchivedOrders(dateString: string): Promise<Order[]> {
        const boundary = calculateDayTimestampRange(new Date(`${dateString}T00:00:00`));
        return this.queryArchivedOrdersByDateRange(boundary);
    }

    async getArchiveRange(endDateString: string): Promise<Order[]> {
        const boundary = this.createWeekRangeBoundary(endDateString);
        return this.queryArchivedOrdersByDateRange(boundary);
    }

    private validateOrderIdentifier(orderIdentifier?: string): void {
        if (!orderIdentifier) {
            throw new Error('Keine Order-ID zum Archivieren gefunden');
        }
    }

    private createArchivedOrderPayload(orderToArchive: Order): ArchivedOrderDocument {
        return {
            ...orderToArchive,
            archivedAt: serverTimestamp(),
            status: 'archived'
        };
    }

    private createWeekRangeBoundary(endDateString: string): DayTimestampRange {
        const startDate = new Date(`${endDateString}T00:00:00`);
        startDate.setDate(startDate.getDate() - 7);
        const startRange = calculateDayTimestampRange(startDate);
        const endRange = calculateDayTimestampRange(new Date(`${endDateString}T00:00:00`));
        return { start: startRange.start, end: endRange.end };
    }

    private async queryArchivedOrdersByDateRange(boundary: DayTimestampRange): Promise<Order[]> {
        const archiveCollection = collection(this.firestore, 'archivedOrders');
        const rangeQuery = query(
            archiveCollection,
            where('createdAt', '>=', boundary.start),
            where('createdAt', '<=', boundary.end),
            orderBy('createdAt', 'desc'),
            limit(500)
        );
        const querySnapshot = await getDocs(rangeQuery);
        return this.mapSnapshotToOrders(querySnapshot);
    }

    private mapSnapshotToOrders(querySnapshot: QuerySnapshot<DocumentData>): Order[] {
        return querySnapshot.docs.map(documentSnapshot => ({
            id: documentSnapshot.id,
            ...documentSnapshot.data()
        } as Order));
    }
}
