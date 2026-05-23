import {
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';

import {
  eq,
  gt,
  or,
  and,
  avg,
  sql,
  desc,
  count,
  isNull,
  isNotNull,
} from 'drizzle-orm';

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

  async getMonthlyRevenueComparison() {
    const monthlyRevenue = this.db.$with('monthly_revenue').as(
      this.db
        .select({
          month:
            sql<string>`DATE_TRUNC('month', ${schema.orders.createdAt})`.as(
              'month',
            ),
          revenue: sql<string>`COALESCE(SUM(${schema.orders.total}), '0')`.as(
            'revenue',
          ),
          totalOrders: count(schema.orders.id).as('total_orders'),
        })
        .from(schema.orders)
        .where(
          and(
            eq(schema.orders.status, 'paid'),
            sql`DATE_TRUNC('month', ${schema.orders.createdAt}) >= DATE_TRUNC('month', now() - INTERVAL '1 month')`,
          ),
        )
        .groupBy(sql`DATE_TRUNC('month', ${schema.orders.createdAt})`),
    );

    const [row] = await this.db
      .with(monthlyRevenue)
      .select({
        currentMonth:
          sql<string>`MAX(CASE WHEN month = DATE_TRUNC('month', now()) THEN month END)`.as(
            'current_month',
          ),
        currentRevenue:
          sql<string>`COALESCE(MAX(CASE WHEN month = DATE_TRUNC('month', now()) THEN revenue END), '0')`.as(
            'current_revenue',
          ),
        currentOrders:
          sql<number>`COALESCE(MAX(CASE WHEN month = DATE_TRUNC('month', now()) THEN total_orders END), 0)`.as(
            'current_orders',
          ),
        previousMonth:
          sql<string>`MAX(CASE WHEN month = DATE_TRUNC('month', now() - INTERVAL '1 month') THEN month END)`.as(
            'previous_month',
          ),
        previousRevenue:
          sql<string>`COALESCE(MAX(CASE WHEN month = DATE_TRUNC('month', now() - INTERVAL '1 month') THEN revenue END), '0')`.as(
            'previous_revenue',
          ),
        previousOrders:
          sql<number>`COALESCE(MAX(CASE WHEN month = DATE_TRUNC('month', now() - INTERVAL '1 month') THEN total_orders END), 0)`.as(
            'previous_orders',
          ),
        revenueGrowth: sql<string>`
        CASE
          WHEN COALESCE(MAX(CASE WHEN month = DATE_TRUNC('month', now() - INTERVAL '1 month') THEN revenue::numeric END), 0) = 0
          THEN '0'
          ELSE ROUND(
            (
              COALESCE(MAX(CASE WHEN month = DATE_TRUNC('month', now()) THEN revenue::numeric END), 0) -
              COALESCE(MAX(CASE WHEN month = DATE_TRUNC('month', now() - INTERVAL '1 month') THEN revenue::numeric END), 0)
            ) /
            MAX(CASE WHEN month = DATE_TRUNC('month', now() - INTERVAL '1 month') THEN revenue::numeric END)
            * 100, 2
          )::text
        END
      `.as('revenue_growth'),
      })
      .from(monthlyRevenue);

    if (!row)
      return {
        currentMonth: { month: null, revenue: '0', totalOrders: 0 },
        previousMonth: { month: null, revenue: '0', totalOrders: 0 },
        revenueGrowth: '0',
      };

    return {
      currentMonth: {
        month: row.currentMonth,
        revenue: row.currentRevenue,
        totalOrders: row.currentOrders,
      },
      previousMonth: {
        month: row.previousMonth,
        revenue: row.previousRevenue,
        totalOrders: row.previousOrders,
      },
      revenueGrowth: row.revenueGrowth,
    };
  }

  async getPeakHours() {
    const result = await this.db
      .select({
        hour: sql<string>`TO_CHAR(DATE_TRUNC('hour' ,${schema.orders.createdAt}), 'HH24:MI')`.as(
          'hour',
        ),
        totalOrders: count(schema.orders.id),
        totalRevenue:
          sql<string>`COALESCE(SUM(${schema.orders.total}), '0')`.as(
            'total_revenue',
          ),
        avgOrderValue:
          sql<string>`COALESCE(AVG(${schema.orders.total}), '0')`.as(
            'avg_order_value',
          ),
      })
      .from(schema.orders)
      .where(eq(schema.orders.status, 'paid'))
      .groupBy(sql<string>`EXTRACT(HOUR FROM ${schema.orders.createdAt})`)
      .orderBy(sql`COUNT(${schema.orders.id}) DESC`);

    return result;
  }

  async getInactiveCustomers() {
    try {
      const customersOrders = this.db.$with('get_customers_orders').as(
        this.db
          .select({
            id: schema.customers.id,
            name: schema.customers.name,
            email: schema.customers.email,
            createdAt: schema.orders.createdAt,
          })
          .from(schema.customers)
          .leftJoin(
            schema.orders,
            and(
              eq(schema.orders.customerId, schema.customers.id),
              eq(schema.orders.status, 'paid'),
            ),
          ),
      );

      const customersLastOrderData = this.db
        .$with('customers_last_order_data')
        .as(
          this.db
            .select({
              id: customersOrders.id,
              name: customersOrders.name,
              email: customersOrders.email,
              lastOrderDate: sql<string>`MAX(${customersOrders.createdAt})`.as(
                'last_order_date',
              ),
              daysSinceLastOrder:
                sql<number>`EXTRACT(DAY FROM (now() - MAX(${customersOrders.createdAt})))`.as(
                  'days_since_last_order',
                ),
            })
            .from(customersOrders)
            .groupBy(
              customersOrders.id,
              customersOrders.name,
              customersOrders.email,
            ),
        );

      const result = await this.db
        .with(customersOrders, customersLastOrderData)
        .select({
          id: customersLastOrderData.id,
          name: customersLastOrderData.name,
          email: customersLastOrderData.email,
          lastOrderDate: customersLastOrderData.lastOrderDate,
          daysSinceLastOrder: customersLastOrderData.daysSinceLastOrder,
        })
        .from(customersLastOrderData)
        .where(
          or(
            gt(customersLastOrderData.daysSinceLastOrder, 30),
            isNull(customersLastOrderData.daysSinceLastOrder),
          ),
        )
        .orderBy(
          sql`${customersLastOrderData.daysSinceLastOrder} DESC NULLS LAST`,
        );

      return result;
    } catch {
      throw new InternalServerErrorException(
        'Failed to fetch inactive customers',
      );
    }
  }

  async getNeverOrderedItems() {
    const result = await this.db
      .select({
        id: schema.menuItems.id,
        name: schema.menuItems.name,
        price: schema.menuItems.price,
        category: schema.categories.name,
        createdAt: schema.menuItems.createdAt,
        isAvailable: schema.menuItems.isAvailable,
      })
      .from(schema.menuItems)
      .innerJoin(
        schema.categories,
        eq(schema.categories.id, schema.menuItems.categoryId),
      )
      .where(
        sql`NOT EXISTS (SELECT 1 FROM ${schema.orders} INNER JOIN ${schema.orderItems} ON ${schema.orders.id} = ${schema.orderItems.orderId} WHERE ${schema.orders.status} = 'paid' AND ${schema.orderItems.menuItemId} = ${schema.menuItems.id})`,
      )
      .orderBy(schema.categories.name, schema.menuItems.name);

    return result;
  }

  async getRevenuePerSeat() {
    const result = await this.db
      .select({
        number: schema.tables.number,
        capacity: schema.tables.capacity,
        totalRevenue:
          sql<string>`COALESCE(SUM(${schema.orders.total}), '0')`.as(
            'total_revenue',
          ),
        totalOrders: count(schema.orders.id).as('total_orders'),
        revenuePerSeat:
          sql<string>`CASE WHEN ${schema.tables.capacity} = 0 THEN '0' ELSE ROUND(COALESCE(SUM(${schema.orders.total}), 0) / ${schema.tables.capacity}, 2) END`.as(
            'revenue_per_seat',
          ),
      })
      .from(schema.tables)
      .leftJoin(
        schema.orders,
        and(
          eq(schema.orders.tableId, schema.tables.id),
          eq(schema.orders.status, 'paid'),
        ),
      )
      .groupBy(schema.tables.id, schema.tables.number, schema.tables.capacity)
      .orderBy(
        sql`COALESCE(SUM(${schema.orders.total}), 0) / ${schema.tables.capacity} DESC`,
      );

    return result;
  }

  async getBestMonthlyStaff() {
    const revenuePerStaffPerMonth = this.db
      .$with('revenue_per_staff_per_month')
      .as(
        this.db
          .select({
            staffId: schema.orders.staffId,
            month:
              sql<string>`TO_CHAR(DATE_TRUNC('month', ${schema.orders.createdAt}), 'YYYY-MM')`.as(
                'month',
              ),
            totalRevenue: sql<string>`SUM(${schema.orders.total})`.as(
              'total_revenue',
            ),
            totalOrders: count(schema.orders.id).as('total_orders'),
          })
          .from(schema.orders)
          .where(
            and(
              eq(schema.orders.status, 'paid'),
              isNotNull(schema.orders.staffId),
            ),
          )
          .groupBy(
            schema.orders.staffId,
            sql`DATE_TRUNC('month', ${schema.orders.createdAt})`,
          ),
      );

    const rankedPerMonth = this.db.$with('ranked_per_month').as(
      this.db
        .select({
          staffId: revenuePerStaffPerMonth.staffId,
          month: revenuePerStaffPerMonth.month,
          totalRevenue: revenuePerStaffPerMonth.totalRevenue,
          totalOrders: revenuePerStaffPerMonth.totalOrders,
          rank: sql<number>`ROW_NUMBER() OVER (
          PARTITION BY ${revenuePerStaffPerMonth.month}
          ORDER BY ${revenuePerStaffPerMonth.totalRevenue} DESC
        )`.as('rank'),
        })
        .from(revenuePerStaffPerMonth),
    );

    const result = await this.db
      .with(revenuePerStaffPerMonth, rankedPerMonth)
      .select({
        month: rankedPerMonth.month,
        staffName: schema.staff.name,
        role: schema.staff.role,
        totalOrders: rankedPerMonth.totalOrders,
        totalRevenue: rankedPerMonth.totalRevenue,
      })
      .from(rankedPerMonth)
      .innerJoin(schema.staff, eq(rankedPerMonth.staffId, schema.staff.id))
      .where(eq(rankedPerMonth.rank, 1))
      .orderBy(sql`${rankedPerMonth.month} DESC`);

    return result;
  }
}
