import { IsIn } from 'class-validator';

import type { TableStatus } from 'src/db';

export class UpdateTableStatusDto {
  @IsIn(['available', 'occupied', 'reserved'])
  status: TableStatus;
}
