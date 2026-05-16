import { IsInt, IsPositive } from 'class-validator';

export class CreateTableDto {
  @IsInt()
  number: number;

  @IsInt()
  @IsPositive()
  capacity: number;
}
