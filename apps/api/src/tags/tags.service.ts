import { tagNameKey, type MovementType, type TagSystemKey } from '@corte/domain';
import { Injectable } from '@nestjs/common';
import type { Tag } from '../generated/prisma/client';
import { AppErrors } from '../common/errors';
import { isUniqueViolation } from '../common/prisma-errors';
import { isUuid } from '../common/uuid';
import type { Db } from '../ledger/ledger.service';
import { PrismaService } from '../prisma/prisma.service';
import { toPublicTag, type PublicTag } from './tag.mapper';
import type { CreateTagInput, RenameTagInput } from './tags.schemas';

interface DefaultTag {
  type: MovementType;
  name: string;
  systemKey: TagSystemKey | null;
}

/** Names of the system tags (data-model.md → "Etiquetas que crea ensureDefaults"). */
const SYSTEM_TAG_NAMES: Record<TagSystemKey, string> = {
  adjustment: 'Ajuste',
  cards: 'Tarjetas',
  recurring: 'Pagos recurrentes',
};

/** System tags first, then the initial own tags of each type. */
export const DEFAULT_TAGS: readonly DefaultTag[] = [
  { type: 'expense', name: SYSTEM_TAG_NAMES.adjustment, systemKey: 'adjustment' },
  { type: 'expense', name: SYSTEM_TAG_NAMES.cards, systemKey: 'cards' },
  { type: 'expense', name: SYSTEM_TAG_NAMES.recurring, systemKey: 'recurring' },
  { type: 'income', name: SYSTEM_TAG_NAMES.adjustment, systemKey: 'adjustment' },
  ...[
    'Mercado',
    'Transporte',
    'Servicios',
    'Restaurantes',
    'Salud',
    'Hogar',
    'Entretenimiento',
    'Otros',
  ].map((name) => ({ type: 'expense' as const, name, systemKey: null })),
  ...['Salario', 'Otros'].map((name) => ({ type: 'income' as const, name, systemKey: null })),
];

/**
 * Tags of the authenticated user (spec 007 FR-009 – FR-010b; research.md R3 – R5). Everything is
 * filtered by `user_id` from the token (principle III); a foreign, missing or malformed id answers
 * 404.
 */
@Injectable()
export class TagsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * R3: creates the system and initial tags the first time the user needs them. Idempotent and safe
   * under concurrency (`ON CONFLICT DO NOTHING`); `tags_seeded_at` keeps a deleted initial tag from
   * coming back.
   */
  async ensureDefaults(db: Db, userId: string): Promise<void> {
    const user = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { tagsSeededAt: true },
    });
    if (user.tagsSeededAt !== null) return;
    await db.tag.createMany({
      data: DEFAULT_TAGS.map((tag) => ({ ...tag, userId, nameKey: tagNameKey(tag.name) })),
      skipDuplicates: true,
    });
    await db.user.update({ where: { id: userId }, data: { tagsSeededAt: new Date() } });
  }

  /** A system tag, found by its key (never by name) and created if missing. */
  async ensureSystemTag(
    db: Db,
    userId: string,
    type: MovementType,
    systemKey: TagSystemKey,
  ): Promise<Tag> {
    await this.ensureDefaults(db, userId);
    const where = { userId_type_systemKey: { userId, type, systemKey } };
    const existing = await db.tag.findUnique({ where });
    if (existing) return existing;
    const name = SYSTEM_TAG_NAMES[systemKey];
    await db.tag.createMany({
      data: [{ userId, type, name, nameKey: tagNameKey(name), systemKey }],
      skipDuplicates: true,
    });
    return db.tag.findUniqueOrThrow({ where });
  }

  /** Both lists, ordered by type and name. */
  async list(userId: string): Promise<PublicTag[]> {
    await this.ensureDefaults(this.prisma, userId);
    const tags = await this.prisma.tag.findMany({
      where: { userId },
      include: { _count: { select: { movements: true } } },
      orderBy: [{ type: 'asc' }, { nameKey: 'asc' }],
    });
    return tags.map((tag) => toPublicTag(tag, tag._count.movements > 0));
  }

  /** FR-010: always allowed; an existing name of the same type returns that tag (`created: false`). */
  async create(
    userId: string,
    input: CreateTagInput,
  ): Promise<{ tag: PublicTag; created: boolean }> {
    await this.ensureDefaults(this.prisma, userId);
    const nameKey = tagNameKey(input.name);
    const existing = await this.findByKey(userId, input.type, nameKey);
    if (existing) return { tag: await this.publicTag(existing), created: false };
    try {
      const tag = await this.prisma.tag.create({
        data: { userId, type: input.type, name: input.name, nameKey },
      });
      return { tag: toPublicTag(tag, false), created: true };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Created meanwhile by a concurrent request.
      const raced = await this.findByKey(userId, input.type, nameKey);
      if (!raced) throw error;
      return { tag: await this.publicTag(raced), created: false };
    }
  }

  /** FR-010a: own tags without movements only (R5). */
  async rename(userId: string, id: string, input: RenameTagInput): Promise<PublicTag> {
    return this.prisma.$transaction(async (tx) => {
      const tag = await this.lockEditable(tx, userId, id);
      const nameKey = tagNameKey(input.name);
      const clash = await tx.tag.findUnique({
        where: { userId_type_nameKey: { userId, type: tag.type, nameKey } },
      });
      if (clash && clash.id !== tag.id) throw AppErrors.tagNameTaken();
      const saved = await tx.tag.update({
        where: { id: tag.id },
        data: { name: input.name, nameKey },
      });
      return toPublicTag(saved, false);
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const tag = await this.lockEditable(tx, userId, id);
      await tx.tag.delete({ where: { id: tag.id } });
    });
  }

  /** An own tag of the user that belongs to `type` (for movements). */
  async findOwned(db: Db, userId: string, id: string): Promise<Tag | null> {
    if (!isUuid(id)) return null;
    return db.tag.findFirst({ where: { id, userId } });
  }

  // --- internals -----------------------------------------------------------------------------

  /** Locks the tag (a movement cannot start using it meanwhile) and checks it can change. */
  private async lockEditable(tx: Db, userId: string, id: string): Promise<Tag> {
    if (!isUuid(id)) throw AppErrors.notFound('Tag not found');
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM tags WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
    if (rows.length === 0) throw AppErrors.notFound('Tag not found');
    const tag = await tx.tag.findUniqueOrThrow({ where: { id } });
    if (tag.systemKey !== null) throw AppErrors.tagSystem();
    const used = await tx.movement.findFirst({ where: { tagId: tag.id }, select: { id: true } });
    if (used) throw AppErrors.tagInUse();
    return tag;
  }

  private findByKey(userId: string, type: MovementType, nameKey: string): Promise<Tag | null> {
    return this.prisma.tag.findUnique({
      where: { userId_type_nameKey: { userId, type, nameKey } },
    });
  }

  private async publicTag(tag: Tag): Promise<PublicTag> {
    const used = await this.prisma.movement.findFirst({
      where: { tagId: tag.id },
      select: { id: true },
    });
    return toPublicTag(tag, used !== null);
  }
}
