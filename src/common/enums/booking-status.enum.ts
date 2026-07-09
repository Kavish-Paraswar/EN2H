/**
 * BookingStatus mirrors the Prisma enum.
 * Defined here to keep business logic decoupled from the ORM layer
 * — guards, validators, and DTOs reference this enum, not Prisma's generated type.
 */
export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

/** Status transitions that are considered "terminal" — no further updates allowed */
export const TERMINAL_STATUSES: ReadonlySet<BookingStatus> = new Set([
  BookingStatus.CANCELLED,
]);

/** Status transitions that are explicitly blocked */
export const BLOCKED_TRANSITIONS: ReadonlyMap<BookingStatus, BookingStatus[]> =
  new Map([[BookingStatus.CANCELLED, [BookingStatus.COMPLETED]]]);
