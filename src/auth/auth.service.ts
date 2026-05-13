import { eq } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import {
  Inject,
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';

import * as schema from '../db/schema';
import { type DrizzleDB } from 'src/db';
import { LoginDto } from './dto/login-dto';
import { DRIZZLE } from 'src/db/drizzle.module';
import { RegisterStaffDto } from './dto/register-staff.dto';
import { RegisterCustomerDto } from './dto/register-customer.dto';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly jwtService: JwtService,
  ) {}

  async customerLogin({ email, password }: LoginDto) {
    const [existingCustomer] = await this.db
      .select()
      .from(schema.customers)
      .where(eq(schema.customers.email, email));

    if (!existingCustomer)
      throw new UnauthorizedException({ message: 'Invalid credentials' });

    const isPasswordValid = await bcrypt.compare(
      password,
      existingCustomer.password,
    );

    if (!isPasswordValid)
      throw new UnauthorizedException({ message: 'Invalid credentials' });

    const accessToken = this.jwtService.sign({
      role: 'customer',
      id: existingCustomer.id,
      email: existingCustomer.email,
    });

    return { access_token: accessToken };
  }

  async customerRegister({
    email,
    name,
    phone,
    password,
  }: RegisterCustomerDto) {
    const [existingCustomer] = await this.db
      .select()
      .from(schema.customers)
      .where(eq(schema.customers.email, email));

    if (existingCustomer) throw new ConflictException();

    const hashedPassword = await bcrypt.hash(password, 10);

    const [newCustomer] = await this.db
      .insert(schema.customers)
      .values({ email, name, password: hashedPassword, phone })
      .returning();

    return {
      customer: {
        id: newCustomer.id,
        name: newCustomer.name,
        email: newCustomer.email,
      },
      message: 'Customer registered successfully',
    };
  }

  async staffLogin({ email, password }: LoginDto) {
    const [existingStaff] = await this.db
      .select()
      .from(schema.staff)
      .where(eq(schema.staff.email, email));

    if (!existingStaff)
      throw new UnauthorizedException({ message: 'Invalid credentials' });

    const isPasswordValid = await bcrypt.compare(
      password,
      existingStaff.password,
    );

    if (!isPasswordValid)
      throw new UnauthorizedException({ message: 'Invalid credentials' });

    const accessToken = this.jwtService.sign({
      id: existingStaff.id,
      role: existingStaff.role,
      email: existingStaff.email,
    });

    return { access_token: accessToken };
  }

  async staffRegister({ email, name, password, role }: RegisterStaffDto) {
    const [existingStaff] = await this.db
      .select()
      .from(schema.staff)
      .where(eq(schema.staff.email, email));

    if (existingStaff) throw new ConflictException();

    const hashedPassword = await bcrypt.hash(password, 10);

    const [newStaff] = await this.db
      .insert(schema.staff)
      .values({ email, name, role, password: hashedPassword })
      .returning();

    return {
      staff: {
        id: newStaff.id,
        name: newStaff.name,
        role: newStaff.role,
        email: newStaff.email,
      },
      message: 'Staff registered successfully',
    };
  }
}
