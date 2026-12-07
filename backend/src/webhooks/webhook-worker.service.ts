import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DISABLE_AFTER_FAILURES, decideOutcome } from './webhook-outcome.js';
import { sendWebhook } from './webhook-sender.js';

const POLL_MS = 5_000;

@Injectable()
export class WebhookWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(WebhookWorker.name);
  private timer?: NodeJS.Timeout;
  private busy = false;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => void this.tick(), POLL_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const ids = await this.claim();
      await Promise.all(ids.map((id) => this.deliver(id)));
    } catch (error) {
      this.logger.error(`Webhook worker tick failed: ${String(error)}`);
    } finally {
      this.busy = false;
    }
  }

  // Takes up to 10 due deliveries and pushes their next attempt 2 minutes
  // ahead (a lease). SKIP LOCKED lets several instances run side by side, and
  // a crash only delays a delivery by the lease instead of losing it.
  private async claim(): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      UPDATE "WebhookDelivery"
      SET "nextAttemptAt" = (now() AT TIME ZONE 'UTC') + interval '2 minutes'
      WHERE id IN (
        SELECT id FROM "WebhookDelivery"
        WHERE status = 'PENDING'
          AND "nextAttemptAt" <= (now() AT TIME ZONE 'UTC')
        ORDER BY "nextAttemptAt"
        LIMIT 10
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id`;
    return rows.map((row) => row.id);
  }

  // Sends one delivery and records what happened.
  private async deliver(id: string): Promise<void> {
    const delivery = await this.prisma.webhookDelivery.findUnique({
      where: { id },
      include: { webhook: true },
    });
    if (!delivery || delivery.status !== 'PENDING') return;

    const { webhook } = delivery;
    if (!webhook.active) {
      await this.prisma.webhookDelivery.update({
        where: { id },
        data: { status: 'FAILED', lastError: 'Webhook is disabled' },
      });
      return;
    }

    let code: number | null = null;
    let error: string | null = null;
    try {
      code = await sendWebhook({
        url: webhook.url,
        secret: webhook.secret,
        event: delivery.event,
        deliveryId: delivery.id,
        body: JSON.stringify(delivery.payload),
      });
      if (code < 200 || code >= 300) error = `HTTP ${code}`;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : String(cause);
    }

    const attempts = delivery.attempts + 1;
    const outcome = decideOutcome(attempts, code);

    await this.prisma.$transaction(async (tx) => {
      await tx.webhookDelivery.update({
        where: { id },
        data: {
          status: outcome.status,
          attempts,
          responseCode: code,
          lastError: error,
          deliveredAt: outcome.status === 'SUCCESS' ? new Date() : null,
          nextAttemptAt:
            outcome.status === 'PENDING'
              ? new Date(Date.now() + outcome.retryInSeconds * 1000)
              : null,
        },
      });

      if (outcome.status === 'PENDING') return;
      if (outcome.status === 'SUCCESS') {
        await tx.webhook.update({
          where: { id: webhook.id },
          data: { consecutiveFailures: 0 },
        });
        return;
      }

      const { consecutiveFailures } = await tx.webhook.update({
        where: { id: webhook.id },
        data: { consecutiveFailures: { increment: 1 } },
        select: { consecutiveFailures: true },
      });
      if (consecutiveFailures >= DISABLE_AFTER_FAILURES) {
        await tx.webhook.update({
          where: { id: webhook.id },
          data: {
            active: false,
            disabledAt: new Date(),
            disabledReason: `${consecutiveFailures} failed deliveries in a row`,
          },
        });
      }
    });
  }
}
