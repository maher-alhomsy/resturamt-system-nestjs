import {
  Min,
  IsUUID,
  IsString,
  IsBoolean,
  IsNotEmpty,
  IsNumberString,
} from 'class-validator';

export class CreateMenuItemDto {
  @IsUUID()
  @IsNotEmpty()
  categoryId: string;

  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsNumberString()
  @IsNotEmpty()
  price: string;

  @IsBoolean()
  @IsNotEmpty()
  isAvailable: boolean;
}
