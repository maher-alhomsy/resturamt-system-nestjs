import {
  IsIn,
  IsEmail,
  IsString,
  IsNotEmpty,
  MinLength,
} from 'class-validator';

import type { StaffRole } from 'src/db';

export class RegisterStaffDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsIn(['waiter', 'chef', 'manager'])
  role: StaffRole;
}
