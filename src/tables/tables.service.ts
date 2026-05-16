import {
  Inject,
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';

import type { DrizzleDB } from 'src/db';
import * as schema from 'src/db/schema';
import { DRIZZLE } from 'src/db/drizzle.module';
import { CreateTableDto } from './dto/create-table.dto';
import { UpdateTableStatusDto } from './dto/update-table-status.dto';

@Injectable()
export class TablesService {
  constructor(@Inject(DRIZZLE) private readonly drizzle: DrizzleDB) {}

  async getTables() {
    const tables = await this.drizzle.select().from(schema.tables);

    return tables;
  }

  async getTableById(id: string) {
    const [table] = await this.drizzle
      .select()
      .from(schema.tables)
      .where(eq(schema.tables.id, id));

    if (!table) {
      throw new NotFoundException(`Table with id ${id} not found`);
    }

    return table;
  }

  async createTable({ capacity, number }: CreateTableDto) {
    const [existingTable] = await this.drizzle
      .select()
      .from(schema.tables)
      .where(eq(schema.tables.number, number));

    if (existingTable) {
      throw new ConflictException('Table number already exists');
    }

    const [table] = await this.drizzle
      .insert(schema.tables)
      .values({ capacity, number })
      .returning();

    return { message: 'Table created successfully', table };
  }

  async updateTableStatus(id: string, { status }: UpdateTableStatusDto) {
    const [table] = await this.drizzle
      .update(schema.tables)
      .set({ status })
      .where(eq(schema.tables.id, id))
      .returning();

    if (!table) throw new NotFoundException(`Table with id ${id} not found`);

    return { message: 'Table status updated successfully', table };
  }

  async deleteTable(id: string) {
    const [table] = await this.drizzle
      .select()
      .from(schema.tables)
      .where(eq(schema.tables.id, id));

    if (!table) {
      throw new NotFoundException(`Table with id ${id} not found`);
    }

    if (table.status === 'occupied') {
      throw new BadRequestException('Cannot delete an occupied table');
    }

    await this.drizzle.delete(schema.tables).where(eq(schema.tables.id, id));

    return { message: 'Table deleted successfully' };
  }
}
