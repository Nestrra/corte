import { Module } from '@nestjs/common';
import { LedgerModule } from '../ledger/ledger.module';
import { TagsModule } from '../tags/tags.module';
import { MovementsController } from './movements.controller';
import { MovementsService } from './movements.service';

/**
 * Spec 007: income and expenses, balance and month totals. Statements and recurring payments
 * import it to create and delete the expense of a payment inside their transaction (R6).
 */
@Module({
  imports: [LedgerModule, TagsModule],
  controllers: [MovementsController],
  providers: [MovementsService],
  exports: [MovementsService],
})
export class MovementsModule {}
