import { IsEmail, IsString, IsOptional, MinLength } from 'class-validator';

export class RegisterCustomerDto {
  @IsString()
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
