import { Controller, Get, UseGuards } from '@nestjs/common';

import { ReportsService } from './reports.service';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { JwtAuthGuard } from 'src/auth/guards/jwt.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('manager')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('revenue/daily')
  getDailyRevenue() {
    return this.reportsService.getDailyRevenue();
  }

  @Get('revenue/by-category')
  getByCategory() {
    return this.reportsService.getRevenueByCategory();
  }

  @Get('items/top-selling')
  getTopSellingItems() {
    return this.reportsService.getTopSellingItems();
  }

  @Get('customers/top')
  getTopCustomers() {
    return this.reportsService.getTopCustomers();
  }

  @Get('staff/performance')
  getStaffPerformance() {
    return this.reportsService.getStaffPerformance();
  }

  @Get('tables/utilization')
  getTableUtilization() {
    return this.reportsService.getTableUtilization();
  }

  @Get('revenue/monthly-comparison')
  getMonthlyRevenueComparison() {
    return this.reportsService.getMonthlyRevenueComparison();
  }

  @Get('orders/peak-hours')
  getPeakHours() {
    return this.reportsService.getPeakHours();
  }

  @Get('customers/inactive')
  getInactiveCustomers() {
    return this.reportsService.getInactiveCustomers();
  }

  @Get('items/never-ordered')
  getNeverOrderedItems() {
    return this.reportsService.getNeverOrderedItems();
  }

  @Get('tables/revenue-per-seat')
  getRevenuePerSeat() {
    return this.reportsService.getRevenuePerSeat();
  }

  @Get('staff/best-monthly')
  getBestMonthlyStaff() {
    return this.reportsService.getBestMonthlyStaff();
  }
}
