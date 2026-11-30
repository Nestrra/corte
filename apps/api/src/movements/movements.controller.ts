import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { MovementMonth, PublicMovement } from './movement.mapper';
import {
  createMovementSchema,
  movementMonthQuerySchema,
  updateMovementSchema,
  type CreateMovementInput,
  type MovementMonthQuery,
  type UpdateMovementInput,
} from './movements.schemas';
import { MovementsService } from './movements.service';

/** spec 007 contracts/movements.openapi.yaml → /movements. The user always comes from the token. */
@ApiTags('movements')
@ApiBearerAuth()
@Controller('movements')
export class MovementsController {
  constructor(private readonly movements: MovementsService) {}

  @Get()
  month(
    @CurrentUser() user: RequestUser,
    @Query(new ZodValidationPipe(movementMonthQuerySchema)) query: MovementMonthQuery,
  ): Promise<MovementMonth> {
    return this.movements.month(user.id, query);
  }

  /** 201 when created; 200 with the existing movement when its `id` was already used (R8). */
  @Post()
  async create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(createMovementSchema)) body: CreateMovementInput,
    @Res({ passthrough: true }) res: { status(code: number): unknown },
  ): Promise<PublicMovement> {
    const { movement, created } = await this.movements.create(user.id, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return movement;
  }

  @Get(':id')
  get(@CurrentUser() user: RequestUser, @Param('id') id: string): Promise<PublicMovement> {
    return this.movements.get(user.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateMovementSchema)) body: UpdateMovementInput,
  ): Promise<PublicMovement> {
    return this.movements.update(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string): Promise<void> {
    return this.movements.remove(user.id, id);
  }
}
