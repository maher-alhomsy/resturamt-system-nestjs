import {
  Get,
  Body,
  Post,
  Patch,
  Param,
  Delete,
  Request,
  UseGuards,
  Controller,
} from '@nestjs/common';

import { OrdersService } from './orders.service';
import { JwtAuthGuard } from 'src/auth/guards/jwt.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { CreateOrderDto, CreateOrderItemDto } from './dto/create-order.dto';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('customer')
  @Post()
  createOrder(
    @Body() body: CreateOrderDto,
    @Request() req: Record<string, any>,
  ) {
    const user = req.user as Record<string, any>;
    const userId = user?.id as string;

    return this.ordersService.createOrder(userId, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'waiter')
  @Get()
  getOrders() {
    return this.ordersService.getOrders();
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getOrderById(@Param('id') id: string, @Request() req: Record<string, any>) {
    const user = req.user as Record<string, any>;
    const userId = user?.id as string;
    const userRole = user?.role as string;

    return this.ordersService.getOrderById(id, userId, userRole);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'chef', 'waiter')
  @Patch(':id/status')
  updateOrderStatus(
    @Body() body: UpdateOrderStatusDto,
    @Param('id') id: string,
  ) {
    return this.ordersService.updateOrderStatus(id, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Delete(':id')
  deleteOrder(@Param('id') id: string) {
    return this.ordersService.deleteOrder(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'waiter')
  @Post(':id/items')
  addOrderItem(@Param('id') orderId: string, @Body() body: CreateOrderItemDto) {
    return this.ordersService.addOrderItem(orderId, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'waiter')
  @Delete(':orderId/items/:itemId')
  removeOrderItem(
    @Param('orderId') orderId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.ordersService.removeOrderItem(orderId, itemId);
  }
}
