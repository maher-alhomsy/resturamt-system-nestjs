import {
  Body,
  Get,
  Post,
  Param,
  Patch,
  Delete,
  Controller,
  UseGuards,
} from '@nestjs/common';

import { TablesService } from './tables.service';
import { CreateTableDto } from './dto/create-table.dto';
import { JwtAuthGuard } from 'src/auth/guards/jwt.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { UpdateTableStatusDto } from './dto/update-table-status.dto';

@Controller('tables')
export class TablesController {
  constructor(private readonly tablesService: TablesService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  getTables() {
    return this.tablesService.getTables();
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getTableById(@Param('id') id: string) {
    return this.tablesService.getTableById(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Post()
  createTable(@Body() body: CreateTableDto) {
    return this.tablesService.createTable(body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'waiter', 'chef')
  @Patch(':id/status')
  updateTableStatus(
    @Param('id') id: string,
    @Body() body: UpdateTableStatusDto,
  ) {
    return this.tablesService.updateTableStatus(id, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Delete(':id')
  deleteTable(@Param('id') id: string) {
    return this.tablesService.deleteTable(id);
  }
}
