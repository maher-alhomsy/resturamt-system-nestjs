import { IsIn } from 'class-validator';

import type { ReservationStatus } from 'src/db';

export class UpdateReservationStatusDto {
  @IsIn(['confirmed', 'cancelled'])
  status: ReservationStatus;
}
