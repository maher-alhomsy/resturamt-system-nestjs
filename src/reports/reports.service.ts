import { Inject, Injectable } from '@nestjs/common';

import { and, avg, count, desc, eq, isNotNull, sql } from 'drizzle-orm';

import type { DrizzleDB } from 'src/db';
import * as schema from 'src/db/schema';
import { DRIZZLE } from 'src/db/drizzle.module';

@Injectable()
export class ReportsService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async getDailyRevenue() {
    const dailyGrouping = this.db.$with('daily_grouping').as(
      this.db
        .select({
          date: sql<string>`DATE_TRUNC('day', ${schema.orders.createdAt})`.as(
            'date',
          ),
          dailyRevenue:
            sql<string>`COALESCE(SUM(${schema.orders.total}), 0)`.as(
              'daily_revenue',
            ),
        })
        .from(schema.orders)
        .where(eq(schema.orders.status, 'paid'))
        .groupBy(sql`DATE_TRUNC('day', ${schema.orders.createdAt})`),
    );

    const dailyRevenue = await this.db
      .with(dailyGrouping)
      .select({
        date: dailyGrouping.date,
        dailyRevenue: dailyGrouping.dailyRevenue,
        runningTotal:
          sql<string>`SUM(${dailyGrouping.dailyRevenue}) OVER (ORDER BY ${dailyGrouping.date})`.as(
            'running_total',
          ),
      })
      .from(dailyGrouping);

    return dailyRevenue;
  }

  async getTopSellingItems() {
    const itemRevenue = this.db.$with('item_revenue').as(
      this.db
        .select({
          menuItemId: schema.orderItems.menuItemId,
          totalRevenue:
            sql<string>`COALESCE(SUM(${schema.orderItems.subtotal}), '0')`.as(
              'total_revenue',
            ),
          totalQuantity:
            sql<number>`COALESCE(SUM(${schema.orderItems.quantity}), '0')`.as(
              'total_quantity',
            ),
        })
        .from(schema.orders)
        .where(eq(schema.orders.status, 'paid'))
        .innerJoin(
          schema.orderItems,
          eq(schema.orders.id, schema.orderItems.orderId),
        )
        .groupBy(schema.orderItems.menuItemId),
    );

    const itemRanking = this.db.$with('item_ranking').as(
      this.db
        .select({
          menuItemId: itemRevenue.menuItemId,
          rank: sql<number>`ROW_NUMBER() OVER(ORDER BY ${itemRevenue.totalQuantity} DESC)`.as(
            'rank',
          ),
        })
        .from(itemRevenue),
    );

    const topSellingItems = await this.db
      .with(itemRevenue, itemRanking)
      .select({
        rank: itemRanking.rank,
        name: schema.menuItems.name,
        category: schema.categories.name,
        totalRevenue: itemRevenue.totalRevenue,
        totalQuantity: itemRevenue.totalQuantity,
      })
      .from(itemRevenue)
      .innerJoin(
        schema.menuItems,
        eq(itemRevenue.menuItemId, schema.menuItems.id),
      )
      .innerJoin(
        schema.categories,
        eq(schema.menuItems.categoryId, schema.categories.id),
      )
      .innerJoin(
        itemRanking,
        eq(itemRevenue.menuItemId, itemRanking.menuItemId),
      )
      .orderBy(itemRanking.rank);

    return topSellingItems;
  }

  async getTopCustomers() {
    const customerSpent = this.db.$with('customer_spent').as(
      this.db
        .select({
          customerId: schema.orders.customerId,
          totalSpent:
            sql<string>`COALESCE(SUM(${schema.orders.total}), '0')`.as(
              'total_spent',
            ),
          totalOrders: count(schema.orders.id).as('total_orders'),
          avgOrderValue:
            sql<string>`COALESCE(AVG(${schema.orders.total}), '0')`.as(
              'avg_order_value',
            ),
        })
        .from(schema.orders)
        .where(eq(schema.orders.status, 'paid'))
        .groupBy(schema.orders.customerId),
    );

    const customerRanking = this.db.$with('customer_ranking').as(
      this.db
        .select({
          customerId: customerSpent.customerId,
          rank: sql<number>`ROW_NUMBER() OVER (ORDER BY ${customerSpent.totalSpent} DESC)`.as(
            'rank',
          ),
        })
        .from(customerSpent),
    );

    const topCustomers = await this.db
      .with(customerSpent, customerRanking)
      .select({
        rank: customerRanking.rank,
        name: schema.customers.name,
        totalSpent: customerSpent.totalSpent,
        totalOrders: customerSpent.totalOrders,
        avgOrderValue: customerSpent.avgOrderValue,
      })
      .from(customerSpent)
      .innerJoin(
        schema.customers,
        eq(customerSpent.customerId, schema.customers.id),
      )
      .innerJoin(
        customerRanking,
        eq(customerSpent.customerId, customerRanking.customerId),
      )
      .orderBy(customerRanking.rank);

    return topCustomers;
  }

  async getStaffPerformance() {
    const staffRevenue = this.db.$with('staff_revenue').as(
      this.db
        .select({
          staffId: schema.orders.staffId,
          totalOrdersHandled: count(schema.orders.id).as(
            'total_orders_handled',
          ),
          totalRevenueHandled:
            sql<string>`COALESCE(SUM(${schema.orders.total}), '0')`.as(
              'total_revenue_handled',
            ),
          avgOrderValue:
            sql<string>`COALESCE(AVG(${schema.orders.total}), '0')`.as(
              'avg_order_value',
            ),
        })
        .from(schema.orders)
        .where(
          and(
            eq(schema.orders.status, 'paid'),
            isNotNull(schema.orders.staffId),
          ),
        )
        .groupBy(schema.orders.staffId),
    );

    const staffPerformanceData = await this.db
      .with(staffRevenue)
      .select({
        name: schema.staff.name,
        role: schema.staff.role,
        avgOrderValue: staffRevenue.avgOrderValue,
        totalOrdersHandled: staffRevenue.totalOrdersHandled,
        totalRevenueHandled: staffRevenue.totalRevenueHandled,
      })
      .from(staffRevenue)
      .innerJoin(schema.staff, eq(staffRevenue.staffId, schema.staff.id));

    return staffPerformanceData;
  }

  async getTableUtilization() {
    const tableUtilization = await this.db
      .select({
        capacity: schema.tables.capacity,
        tableNumber: schema.tables.number,
        totalOrders: count(schema.orders.id).as('total_orders'),
        totalRevenue: sql<string>`COALESCE(SUM(${schema.orders.total}), 0)`.as(
          'total_revenue',
        ),
        avgOrderValue: avg(schema.orders.total).as('avg_order_value'),
      })
      .from(schema.tables)
      .leftJoin(
        schema.orders,
        and(
          eq(schema.tables.id, schema.orders.tableId),
          eq(schema.orders.status, 'paid'),
        ),
      )
      .groupBy(schema.tables.id, schema.tables.number, schema.tables.capacity);

    return tableUtilization;
  }

  async getRevenueByCategory() {
    const ordersTotalRevenue = this.db.$with('orders_total_revenue').as(
      this.db
        .select({
          totalRevenue:
            sql<string>`COALESCE(SUM(${schema.orders.total}), '0')`.as(
              'total_revenue',
            ),
        })
        .from(schema.orders)
        .where(eq(schema.orders.status, 'paid')),
    );

    const totalRevenueByCategory = this.db.$with('revenue_by_category').as(
      this.db
        .select({
          categoryId: schema.categories.id,
          totalOrders: sql<number>`COUNT(${schema.orderItems.id})`.as(
            'total_orders',
          ),

          totalRevenue:
            sql<string>`COALESCE(SUM(${schema.orderItems.subtotal}), '0')`.as(
              'total_revenue',
            ),

          avgOrderValue:
            sql<string>`COALESCE(AVG(${schema.orderItems.subtotal}), '0')`.as(
              'avg_order_value',
            ),
        })
        .from(schema.orders)
        .where(eq(schema.orders.status, 'paid'))
        .innerJoin(
          schema.orderItems,
          eq(schema.orderItems.orderId, schema.orders.id),
        )
        .innerJoin(
          schema.menuItems,
          eq(schema.menuItems.id, schema.orderItems.menuItemId),
        )
        .innerJoin(
          schema.categories,
          eq(schema.categories.id, schema.menuItems.categoryId),
        )
        .groupBy(schema.categories.id),
    );

    const result = await this.db
      .with(ordersTotalRevenue, totalRevenueByCategory)
      .select({
        category: schema.categories.name,
        totalOrders: totalRevenueByCategory.totalOrders,
        totalRevenue: totalRevenueByCategory.totalRevenue,
        avgOrderValue: totalRevenueByCategory.avgOrderValue,
        revenueShare:
          sql<string>`CASE WHEN ${ordersTotalRevenue.totalRevenue} = '0' THEN '0' ELSE ROUND((${totalRevenueByCategory.totalRevenue} / ${ordersTotalRevenue.totalRevenue}) * 100, 2) END`.as(
            'revenue_share',
          ),
      })
      .from(totalRevenueByCategory)
      .innerJoin(
        schema.categories,
        eq(schema.categories.id, totalRevenueByCategory.categoryId),
      )
      .crossJoin(ordersTotalRevenue)
      .orderBy(desc(totalRevenueByCategory.totalRevenue));

    return result;
  }
}
