import {
  IsString,
  IsBoolean,
  IsOptional,
  IsNumberString,
} from 'class-validator';

export class UpdateMenuItemDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumberString()
  price?: string;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;
}
