import { IsIn } from 'class-validator';

import type { OrderStatus } from 'src/db';

export class UpdateOrderStatusDto {
  @IsIn(['pending', 'preparing', 'served', 'paid', 'cancelled'])
  status: OrderStatus;
}
