import {
  Injectable,
  ConflictException,
  NotFoundException,
  Inject,
} from '@nestjs/common';
import { count, eq, getTableColumns } from 'drizzle-orm';

import * as schema from '../db/schema';
import type { DrizzleDB } from 'src/db';
import { DRIZZLE } from 'src/db/drizzle.module';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';
import { UpdateMenuItemDto } from './dto/update-menu-item.dto';

@Injectable()
export class MenuService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async getCategories() {
    const categories = await this.db
      .select({
        ...getTableColumns(schema.categories),
        // itemCount: this.db.$count(schema.menuItems.id),
        itemCount: count(schema.menuItems.id),
        // itemCount: sql`count(${schema.menuItems.id})`,
      })
      .from(schema.categories)
      .leftJoin(
        schema.menuItems,
        eq(schema.categories.id, schema.menuItems.categoryId),
      )
      .groupBy(schema.categories.id);

    return categories;
  }

  async createCategory({ name }: CreateCategoryDto) {
    const [existingCategory] = await this.db
      .select()
      .from(schema.categories)
      .where(eq(schema.categories.name, name));

    if (existingCategory) {
      throw new ConflictException('Category with the same name already exists');
    }

    const [newCategory] = await this.db
      .insert(schema.categories)
      .values({ name })
      .returning();

    return { message: 'Category created successfully', category: newCategory };
  }

  async deleteCategory(id: string) {
    const [deletedCategory] = await this.db
      .delete(schema.categories)
      .where(eq(schema.categories.id, id))
      .returning();

    if (!deletedCategory) {
      throw new NotFoundException('Category not found');
    }

    return { message: 'Category deleted successfully' };
  }

  async getItems() {
    const items = await this.db
      .select({
        ...getTableColumns(schema.menuItems),
        category: {
          id: schema.categories.id,
          name: schema.categories.name,
        },
      })
      .from(schema.menuItems)
      .innerJoin(
        schema.categories,
        eq(schema.categories.id, schema.menuItems.categoryId),
      );

    return items;
  }

  async getItem(id: string) {
    const [item] = await this.db
      .select({
        ...getTableColumns(schema.menuItems),
        category: {
          id: schema.categories.id,
          name: schema.categories.name,
        },
      })
      .from(schema.menuItems)
      .innerJoin(
        schema.categories,
        eq(schema.categories.id, schema.menuItems.categoryId),
      )
      .where(eq(schema.menuItems.id, id));

    if (!item) {
      throw new NotFoundException('Menu item not found');
    }

    return item;
  }

  async createItem({
    name,
    price,
    categoryId,
    description,
    isAvailable,
  }: CreateMenuItemDto) {
    const [existingCategory] = await this.db
      .select()
      .from(schema.categories)
      .where(eq(schema.categories.id, categoryId));

    if (!existingCategory) {
      throw new NotFoundException('Category not found');
    }

    const [newItem] = await this.db
      .insert(schema.menuItems)
      .values({ categoryId, name, price, description, isAvailable })
      .returning();

    return { message: 'Menu item created successfully', item: newItem };
  }

  async updateItem(
    id: string,
    { isAvailable, name, price }: UpdateMenuItemDto,
  ) {
    const updateData: Partial<typeof schema.menuItems.$inferInsert> = {};

    if (name !== undefined) updateData.name = name;
    if (price !== undefined) updateData.price = price;
    if (isAvailable !== undefined) updateData.isAvailable = isAvailable;

    const [updatedItem] = await this.db
      .update(schema.menuItems)
      .set(updateData)
      .where(eq(schema.menuItems.id, id))
      .returning();

    if (!updatedItem) {
      throw new NotFoundException('Menu item not found');
    }

    return { message: 'Menu item updated successfully', item: updatedItem };
  }

  async deleteItem(id: string) {
    const [existingItem] = await this.db
      .select()
      .from(schema.menuItems)
      .where(eq(schema.menuItems.id, id));

    if (!existingItem) {
      throw new NotFoundException('Menu item not found');
    }

    await this.db
      .delete(schema.menuItems)
      .where(eq(schema.menuItems.id, id))
      .returning();

    return { message: 'Menu item deleted successfully' };
  }
}
