import {
  IsUUID,
  IsInt,
  IsString,
  IsPositive,
  IsDateString,
} from 'class-validator';

export class CreateReservationDto {
  @IsString()
  @IsUUID()
  tableId: string;

  @IsString()
  @IsDateString()
  reservedAt: Date;

  @IsInt()
  @IsPositive()
  guestsCount: number;
}
