import {
  Inject,
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { and, eq, ne, sql } from 'drizzle-orm';

import * as schema from 'src/db/schema';
import type { DrizzleDB } from 'src/db';
import { DRIZZLE } from 'src/db/drizzle.module';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationStatusDto } from './dto/update-reservation-status.dto';

@Injectable()
export class ReservationsService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async createReservation(
    { customerId }: { customerId: string },
    { tableId, reservedAt, guestsCount }: CreateReservationDto,
  ) {
    const now = new Date();
    const reservedDate = new Date(reservedAt);

    if (reservedDate <= now) {
      throw new BadRequestException('Reservation must be in the future');
    }

    const [existingTable] = await this.db
      .select()
      .from(schema.tables)
      .where(eq(schema.tables.id, tableId));

    if (!existingTable) {
      throw new NotFoundException(`Table with ID ${tableId} not found`);
    }

    if (existingTable.capacity < guestsCount) {
      throw new BadRequestException(
        `Table capacity is ${existingTable.capacity}, cannot seat ${guestsCount} guests`,
      );
    }

    // Check for existing confirmed reservation within 2 hour window
    const [conflict] = await this.db
      .select()
      .from(schema.reservations)
      .where(
        and(
          eq(schema.reservations.tableId, tableId),
          eq(schema.reservations.status, 'confirmed'),
          sql`ABS(EXTRACT(EPOCH FROM (reserved_at - ${reservedDate}))) < 7200`, // 2 hours in seconds
        ),
      );

    if (conflict) {
      throw new ConflictException('Table already reserved for this time slot');
    }

    const [newReservation] = await this.db
      .insert(schema.reservations)
      .values({ customerId, guestsCount, reservedAt, tableId })
      .returning();

    if (!newReservation) {
      throw new NotFoundException('Failed to create reservation');
    }

    return {
      reservation: newReservation,
      message: 'Reservation created successfully',
    };
  }

  async getReservations() {
    const reservations = await this.db
      .select({
        id: schema.reservations.id,
        status: schema.reservations.status,
        reservedAt: schema.reservations.reservedAt,
        guestsCount: schema.reservations.guestsCount,
        table: { id: schema.tables.id, number: schema.tables.number },
        customer: { id: schema.customers.id, name: schema.customers.name },
      })
      .from(schema.reservations)
      .innerJoin(
        schema.customers,
        eq(schema.reservations.customerId, schema.customers.id),
      )
      .innerJoin(
        schema.tables,
        eq(schema.reservations.tableId, schema.tables.id),
      );

    return reservations;
  }

  async getMyReservations({ customerId }: { customerId: string }) {
    const myreservations = await this.db
      .select({
        id: schema.reservations.id,
        status: schema.reservations.status,
        reservedAt: schema.reservations.reservedAt,
        guestsCount: schema.reservations.guestsCount,
        table: { id: schema.tables.id, number: schema.tables.number },
        customer: { id: schema.customers.id, name: schema.customers.name },
      })
      .from(schema.reservations)
      .innerJoin(
        schema.tables,
        eq(schema.reservations.tableId, schema.tables.id),
      )
      .innerJoin(
        schema.customers,
        eq(schema.reservations.customerId, schema.customers.id),
      )
      .where(eq(schema.reservations.customerId, customerId));

    return myreservations;
  }

  async getReservationById({
    id,
    role,
    userId,
  }: {
    id: string;
    role: string;
    userId: string;
  }) {
    const [reservation] = await this.db
      .select({
        id: schema.reservations.id,
        status: schema.reservations.status,
        reservedAt: schema.reservations.reservedAt,
        guestsCount: schema.reservations.guestsCount,
        table: { id: schema.tables.id, number: schema.tables.number },
        customer: { id: schema.customers.id, name: schema.customers.name },
      })
      .from(schema.reservations)
      .innerJoin(
        schema.tables,
        eq(schema.reservations.tableId, schema.tables.id),
      )
      .innerJoin(
        schema.customers,
        eq(schema.reservations.customerId, schema.customers.id),
      )
      .where(eq(schema.reservations.id, id));

    if (!reservation) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    if (role === 'customer' && reservation.customer.id !== userId) {
      throw new BadRequestException('You can only view your own reservations');
    }

    return reservation;
  }

  async updateReservationStatus(
    id: string,
    { status }: UpdateReservationStatusDto,
  ) {
    const [existingReservation] = await this.db
      .select()
      .from(schema.reservations)
      .where(eq(schema.reservations.id, id));

    if (!existingReservation) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    if (existingReservation.status === 'cancelled') {
      throw new BadRequestException('Cannot update a cancelled reservation');
    }

    if (status === 'confirmed') {
      // update table status to reserved

      const updatedReservation = await this.db.transaction(async (tx) => {
        await tx
          .update(schema.tables)
          .set({ status: 'reserved' })
          .where(eq(schema.tables.id, existingReservation.tableId));

        const [updatedReservation] = await tx
          .update(schema.reservations)
          .set({ status: 'confirmed' })
          .where(eq(schema.reservations.id, id))
          .returning();

        return updatedReservation;
      });

      // update reservation status to confirmed

      return {
        reservation: updatedReservation,
        message: 'Reservation confirmed successfully',
      };
    }

    if (status === 'cancelled') {
      // check if there is no confirmed reservation for the same table
      const updatedReservation = await this.db.transaction(async (tx) => {
        const remainingReservation = await tx
          .select()
          .from(schema.reservations)
          .where(
            and(
              eq(schema.reservations.status, 'confirmed'),
              eq(schema.reservations.tableId, existingReservation.tableId),
              ne(schema.reservations.id, id),
            ),
          );

        if (remainingReservation.length === 0) {
          // update table status to available
          await tx
            .update(schema.tables)
            .set({ status: 'available' })
            .where(eq(schema.tables.id, existingReservation.tableId));
        }

        // update reservation status to cancelled
        const [updatedReservation] = await tx
          .update(schema.reservations)
          .set({ status: 'cancelled' })
          .where(eq(schema.reservations.id, id))
          .returning();

        return updatedReservation;
      });

      return {
        reservation: updatedReservation,
        message: 'Reservation cancelled successfully',
      };
    }

    throw new BadRequestException(`Invalid status: ${status}`);
  }

  async deleteReservation({
    id,
    role,
    userId,
  }: {
    id: string;
    role: string;
    userId: string;
  }) {
    const [existingReservation] = await this.db
      .select()
      .from(schema.reservations)
      .where(eq(schema.reservations.id, id));

    if (!existingReservation) {
      throw new NotFoundException(`Reservation with ID ${id} not found`);
    }

    if (role === 'customer' && userId !== existingReservation.customerId) {
      throw new NotFoundException('Reservation not found');
    }

    if (existingReservation.status === 'cancelled') {
      throw new BadRequestException('Reservation is already cancelled');
    }

    await this.db
      .update(schema.reservations)
      .set({ status: 'cancelled' })
      .where(eq(schema.reservations.id, id));

    return { message: 'Reservation cancelled successfully' };
  }
}
