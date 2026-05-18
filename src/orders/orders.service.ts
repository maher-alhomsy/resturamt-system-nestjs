import {
  Inject,
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { and, eq, getTableColumns, inArray, sql } from 'drizzle-orm';

import type { DrizzleDB } from 'src/db';
import * as schema from 'src/db/schema';
import { DRIZZLE } from 'src/db/drizzle.module';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { CreateOrderDto, CreateOrderItemDto } from './dto/create-order.dto';

@Injectable()
export class OrdersService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async createOrder(customerId: string, body: CreateOrderDto) {
    const { items, tableId } = body;

    const results = await this.db.transaction(async (tx) => {
      // 0. check if table exists and it's not occupied
      const [table] = await tx
        .select()
        .from(schema.tables)
        .where(eq(schema.tables.id, tableId));

      if (!table) {
        throw new NotFoundException('Table not found');
      }

      if (table.status === 'occupied') {
        throw new ConflictException('Table is currently occupied');
      }

      // 1. Fetch menu items
      const menuItems = await tx
        .select({
          id: schema.menuItems.id,
          price: schema.menuItems.price,
          name: schema.menuItems.name,
          isAvailable: schema.menuItems.isAvailable,
        })
        .from(schema.menuItems)
        .where(
          inArray(
            schema.menuItems.id,
            items.map((i) => i.menuItemId),
          ),
        );

      const unavailableItem = menuItems.find((m) => !m.isAvailable);

      if (unavailableItem) {
        throw new BadRequestException(
          `Menu item ${unavailableItem.name} is not available`,
        );
      }

      if (menuItems.length !== items.length) {
        throw new NotFoundException('One or more menu items not found');
      }

      const priceMap = new Map(menuItems.map((m) => [m.id, m.price]));

      // 2. Build order items + calculate total
      let total = 0;

      const orderItemsValue = items.map(({ menuItemId, quantity }) => {
        const price = priceMap.get(menuItemId);

        if (price == null) {
          throw new NotFoundException(
            `Menu item with ID ${menuItemId} not found`,
          );
        }

        const unitPrice = Number(price);
        const subtotal = unitPrice * quantity;
        total += subtotal;

        return {
          menuItemId,
          quantity,
          unitPrice: price,
          subtotal: subtotal.toString(),
        };
      });

      // 3. Create order
      const [order] = await tx
        .insert(schema.orders)
        .values({ customerId, tableId, total: total.toString() })
        .returning();

      // 4. Attach orderId and insert items
      const finalOrderItems = orderItemsValue.map((item) => ({
        ...item,
        orderId: order.id,
      }));

      await tx.insert(schema.orderItems).values(finalOrderItems);

      // 5. Update table status to occupied
      await tx
        .update(schema.tables)
        .set({ status: 'occupied' })
        .where(eq(schema.tables.id, tableId));

      return {
        order,
        orderItems: orderItemsValue.map((i) => ({
          ...i,
          name: menuItems.find((m) => m.id === i.menuItemId)!.name,
        })),
      };
    });

    return {
      message: 'Order created successfully',
      order: { ...results.order, items: results.orderItems },
    };
  }

  async getOrders() {
    const orders = await this.db
      .select({
        ...getTableColumns(schema.orders),
        customer: {
          id: schema.customers.id,
          name: schema.customers.name,
        },
        table: {
          id: schema.tables.id,
          number: schema.tables.number,
        },
      })
      .from(schema.orders)
      .innerJoin(
        schema.customers,
        eq(schema.orders.customerId, schema.customers.id),
      )
      .innerJoin(schema.tables, eq(schema.orders.tableId, schema.tables.id));

    return orders;
  }

  async getOrderById(id: string, userId: string, userRole: string) {
    const [order] = await this.db
      .select({
        id: schema.orders.id,
        total: schema.orders.total,
        status: schema.orders.status,
        createdAt: schema.orders.createdAt,
        customer: {
          id: schema.customers.id,
          name: schema.customers.name,
        },
        table: {
          id: schema.tables.id,
          number: schema.tables.number,
        },
      })
      .from(schema.orders)
      .innerJoin(
        schema.customers,
        eq(schema.orders.customerId, schema.customers.id),
      )
      .innerJoin(schema.tables, eq(schema.orders.tableId, schema.tables.id))
      .where(eq(schema.orders.id, id));

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const isStaff = ['manager', 'waiter', 'chef'].includes(userRole);
    const isOwner = order.customer.id === userId;

    if (!isStaff && !isOwner) {
      throw new NotFoundException('Order not found');
    }

    const orderItems = await this.db
      .select({
        id: schema.orderItems.id,
        name: schema.menuItems.name,
        quantity: schema.orderItems.quantity,
        unitPrice: schema.orderItems.unitPrice,
        subtotal: sql<number>`(${schema.orderItems.quantity} * ${schema.orderItems.unitPrice})`,
      })
      .from(schema.orderItems)
      .innerJoin(
        schema.menuItems,
        eq(schema.orderItems.menuItemId, schema.menuItems.id),
      )
      .where(eq(schema.orderItems.orderId, id));

    return { ...order, items: orderItems };
  }

  async deleteOrder(id: string) {
    const [existingOrder] = await this.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, id));

    if (!existingOrder) {
      throw new NotFoundException('Order not found');
    }

    if (existingOrder.status === 'paid') {
      throw new BadRequestException('Cannot delete a paid order');
    }

    await this.db.delete(schema.orders).where(eq(schema.orders.id, id));

    return { message: 'Order deleted successfully' };
  }

  async updateOrderStatus(id: string, { status }: UpdateOrderStatusDto) {
    const statusOrder = ['pending', 'preparing', 'served', 'paid'];

    const [existingOrder] = await this.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, id));

    if (!existingOrder) {
      throw new NotFoundException('Order not found');
    }

    // handle cancellation logic
    if (status === 'cancelled') {
      if (existingOrder.status === 'paid') {
        throw new BadRequestException('Cannot cancel a paid order');
      }

      const [updated] = await this.db
        .update(schema.orders)
        .set({ status })
        .where(eq(schema.orders.id, id))
        .returning();

      return { message: 'Order status updated successfully', order: updated };
    }

    const currentIndex = statusOrder.indexOf(existingOrder.status!);
    const newIndex = statusOrder.indexOf(status);

    // must move exactly one step forward
    if (newIndex !== currentIndex + 1) {
      throw new BadRequestException(
        `Invalid status transition from ${existingOrder.status} to ${status}`,
      );
    }

    const [updatedOrder] = await this.db
      .update(schema.orders)
      .set({ status })
      .where(eq(schema.orders.id, id))
      .returning();

    return {
      order: updatedOrder,
      message: 'Order status updated successfully',
    };
  }

  async addOrderItem(
    orderId: string,
    { menuItemId, quantity }: CreateOrderItemDto,
  ) {
    // 1. check if menu item exists, and it's available
    const [menuItem] = await this.db
      .select()
      .from(schema.menuItems)
      .where(eq(schema.menuItems.id, menuItemId));

    if (!menuItem) {
      throw new NotFoundException('Menu item not found');
    }

    if (!menuItem.isAvailable) {
      throw new BadRequestException('Menu item is not available');
    }

    // 2. check if order exists, and it's not completed

    const [order] = await this.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId));

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (
      order.status === 'paid' ||
      order.status === 'served' ||
      order.status === 'cancelled'
    ) {
      throw new BadRequestException('Cannot add items to a completed order');
    }

    // 3. calculate unit price, and subtotal

    const unitPrice = menuItem.price;
    const subtotal = Number(unitPrice) * quantity;

    await this.db.transaction(async (tx) => {
      // 4. insert new order item
      await tx.insert(schema.orderItems).values({
        orderId,
        menuItemId,
        quantity,
        unitPrice,
        subtotal: subtotal.toString(),
      });

      // 5. update order total
      const [totalResult] = await tx
        .select({ total: sql<string>`SUM(${schema.orderItems.subtotal})` })
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, orderId));

      await tx
        .update(schema.orders)
        .set({ total: totalResult.total })
        .where(eq(schema.orders.id, orderId));
    });

    // 6. fetch updated order and items to return

    const [updatedOrder] = await this.db
      .select({
        id: schema.orders.id,
        status: schema.orders.status,
        total: schema.orders.total,
        createdAt: schema.orders.createdAt,
        table: { id: schema.tables.id, number: schema.tables.number },
        customer: { id: schema.customers.id, name: schema.customers.name },
      })
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .innerJoin(
        schema.customers,
        eq(schema.orders.customerId, schema.customers.id),
      )
      .innerJoin(schema.tables, eq(schema.orders.tableId, schema.tables.id));

    const orderItems = await this.db
      .select({
        id: schema.orderItems.id,
        name: schema.menuItems.name,
        quantity: schema.orderItems.quantity,
        unitPrice: schema.orderItems.unitPrice,
        subtotal: sql<number>`(${schema.orderItems.quantity} * ${schema.orderItems.unitPrice})`,
      })
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, orderId))
      .innerJoin(
        schema.menuItems,
        eq(schema.orderItems.menuItemId, schema.menuItems.id),
      );

    return {
      message: 'Item added to order successfully',
      order: { ...updatedOrder, items: orderItems },
    };
  }

  async removeOrderItem(orderId: string, itemId: string) {
    // 1. check if order exists, and it's not completed

    const [existingOrder] = await this.db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId));

    if (!existingOrder) {
      throw new NotFoundException('Order not found');
    }

    if (
      existingOrder.status === 'paid' ||
      existingOrder.status === 'served' ||
      existingOrder.status === 'cancelled'
    ) {
      throw new BadRequestException(
        'Cannot remove items from a completed order',
      );
    }

    // 2. check if order item exists and belong to the order, then delete it

    const [deletedOrder] = await this.db
      .delete(schema.orderItems)
      .where(
        and(
          eq(schema.orderItems.id, itemId),
          eq(schema.orderItems.orderId, orderId),
        ),
      )
      .returning();

    if (!deletedOrder) {
      throw new NotFoundException(
        `Order item not found or it's not belong to the specified order`,
      );
    }

    // 3. check if order has other items, if not delete order
    const [totals] = await this.db
      .select({
        itemCount: sql<number>`COUNT(${schema.orderItems.id})`,
        orderTotal: sql<string>`SUM(${schema.orderItems.subtotal})`,
      })
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, orderId));

    if (Number(totals.itemCount) === 0) {
      await this.db.delete(schema.orders).where(eq(schema.orders.id, orderId));
      return {
        message:
          'Order item removed successfully, order has been deleted as it has no more items',
      };
    }

    await this.db
      .update(schema.orders)
      .set({ total: totals.orderTotal })
      .where(eq(schema.orders.id, orderId));

    const remainingItems = await this.db
      .select({
        id: schema.orderItems.id,
        name: schema.menuItems.name,
        quantity: schema.orderItems.quantity,
        unitPrice: schema.orderItems.unitPrice,
        subTotal: sql<number>`(${schema.orderItems.quantity} * ${schema.orderItems.unitPrice})`,
      })
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, orderId))
      .innerJoin(
        schema.menuItems,
        eq(schema.orderItems.menuItemId, schema.menuItems.id),
      );

    // 5. fetch updated order and items to return
    const [order] = await this.db
      .select({
        id: schema.orders.id,
        status: schema.orders.status,
        total: schema.orders.total,
        createdAt: schema.orders.createdAt,
        table: { id: schema.tables.id, number: schema.tables.number },
        customer: { id: schema.customers.id, name: schema.customers.name },
      })
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .innerJoin(
        schema.customers,
        eq(schema.orders.customerId, schema.customers.id),
      )
      .innerJoin(schema.tables, eq(schema.orders.tableId, schema.tables.id));

    return {
      message: 'Order item removed successfully',
      order: { ...order, items: remainingItems },
    };
  }
}
