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
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators';
import type { RequestUser } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { PublicTag } from './tag.mapper';
import {
  createTagSchema,
  renameTagSchema,
  type CreateTagInput,
  type RenameTagInput,
} from './tags.schemas';
import { TagsService } from './tags.service';

/** spec 007 contracts/movements.openapi.yaml → /tags. The user always comes from the token. */
@ApiTags('tags')
@ApiBearerAuth()
@Controller('tags')
export class TagsController {
  constructor(private readonly tags: TagsService) {}

  @Get()
  list(@CurrentUser() user: RequestUser): Promise<PublicTag[]> {
    return this.tags.list(user.id);
  }

  /** 201 when created; 200 with the existing tag when the name already exists in that type. */
  @Post()
  async create(
    @CurrentUser() user: RequestUser,
    @Body(new ZodValidationPipe(createTagSchema)) body: CreateTagInput,
    @Res({ passthrough: true }) res: { status(code: number): unknown },
  ): Promise<PublicTag> {
    const { tag, created } = await this.tags.create(user.id, body);
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return tag;
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(renameTagSchema)) body: RenameTagInput,
  ): Promise<PublicTag> {
    return this.tags.rename(user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string): Promise<void> {
    return this.tags.remove(user.id, id);
  }
}
