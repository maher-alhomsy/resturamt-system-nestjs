import {
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Controller,
} from '@nestjs/common';

import { MenuService } from './menu.service';
import { JwtAuthGuard } from 'src/auth/guards/jwt.guard';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { CreateCategoryDto } from './dto/create-category.dto';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';
import { UpdateMenuItemDto } from './dto/update-menu-item.dto';

@Controller('menu')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get('categories')
  async getCategories() {
    return await this.menuService.getCategories();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Post('categories')
  async createCategory(@Body() body: CreateCategoryDto) {
    return await this.menuService.createCategory(body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Delete('categories/:id')
  async deleteCategory(@Param('id') id: string) {
    return await this.menuService.deleteCategory(id);
  }

  @Get('items')
  async getItems() {
    return await this.menuService.getItems();
  }

  @Get('items/:id')
  async getItem(@Param('id') id: string) {
    return await this.menuService.getItem(id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Post('items')
  async createItem(@Body() body: CreateMenuItemDto) {
    return await this.menuService.createItem(body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Patch('items/:id')
  async updateItem(@Param('id') id: string, @Body() body: UpdateMenuItemDto) {
    return await this.menuService.updateItem(id, body);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager')
  @Delete('items/:id')
  async deleteItem(@Param('id') id: string) {
    return await this.menuService.deleteItem(id);
  }
}
