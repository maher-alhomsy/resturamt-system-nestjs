import {
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Request,
  UseGuards,
  Controller,
} from '@nestjs/common';

import { JwtAuthGuard } from 'src/auth/guards/jwt.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { ReservationsService } from './reservations.service';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { UpdateReservationStatusDto } from './dto/update-reservation-status.dto';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('customer')
  @Post()
  createReservation(
    @Request() request: Record<string, any>,
    @Body() body: CreateReservationDto,
  ) {
    const user = request.user as { id: string; role: string };
    const { id: customerId } = user;

    return this.reservationsService.createReservation({ customerId }, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'waiter')
  @Get()
  getReservations() {
    return this.reservationsService.getReservations();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('customer')
  @Get('my')
  getMyReservations(@Request() request: Record<string, any>) {
    const user = request.user as { id: string; role: string };
    const { id: customerId } = user;

    return this.reservationsService.getMyReservations({ customerId });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'waiter', 'chef', 'customer')
  @Get(':id')
  getReservationById(
    @Param('id') id: string,
    @Request() req: Record<string, any>,
  ) {
    const user = req.user as { id: string; role: string };
    const { id: userId, role } = user;

    return this.reservationsService.getReservationById({ id, userId, role });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Patch(':id/status')
  updateReservationStatus(
    @Param('id') id: string,
    @Body() body: UpdateReservationStatusDto,
  ) {
    return this.reservationsService.updateReservationStatus(id, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'customer')
  @Delete(':id')
  cancelReservation(
    @Param('id') id: string,
    @Request() req: Record<string, any>,
  ) {
    const user = req.user as { id: string; role: string };
    const { id: userId, role } = user;

    return this.reservationsService.deleteReservation({ userId, role, id });
  }
}
