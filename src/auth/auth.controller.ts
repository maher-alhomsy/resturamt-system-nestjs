import { Body, Controller, Post } from '@nestjs/common';

import { LoginDto } from './dto/login-dto';
import { AuthService } from './auth.service';
import { RegisterCustomerDto } from './dto/register-customer.dto';
import { RegisterStaffDto } from './dto/register-staff.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('customer/login')
  async customerLogin(
    @Body()
    body: LoginDto,
  ) {
    return await this.authService.customerLogin(body);
  }

  @Post('customer/register')
  async customerRegister(@Body() body: RegisterCustomerDto) {
    return await this.authService.customerRegister(body);
  }

  @Post('staff/login')
  async staffLogin(
    @Body()
    body: LoginDto,
  ) {
    return await this.authService.staffLogin(body);
  }

  @Post('staff/register')
  async staffRegister(@Body() body: RegisterStaffDto) {
    return await this.authService.staffRegister(body);
  }
}
