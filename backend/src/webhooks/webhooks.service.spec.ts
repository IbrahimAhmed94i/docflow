import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { resolveSafeTarget } from './webhook-security.js';
import type { WebhooksRepository } from './webhooks.repository.js';
import { WebhooksService } from './webhooks.service.js';

vi.mock('./webhook-security.js', () => ({ resolveSafeTarget: vi.fn() }));

const body = { url: 'https://example.com/hook', events: [] };

function setup() {
  vi.mocked(resolveSafeTarget)
    .mockReset()
    .mockResolvedValue({} as never);
  const repo = {
    create: vi.fn(),
    findOne: vi.fn(),
    remove: vi.fn(),
    listDeliveries: vi.fn(),
    requeue: vi.fn(),
  };
  const service = new WebhooksService(repo as unknown as WebhooksRepository);
  return { repo, service };
}

describe('WebhooksService.create', () => {
  it('returns the secret once and stores the same one', async () => {
    const { repo, service } = setup();
    repo.create.mockResolvedValue({ id: 'w1' });

    const result = await service.create('admin-1', body);

    expect(result.secret).toMatch(/^whsec_[0-9a-f]{64}$/);
    expect(repo.create).toHaveBeenCalledWith('admin-1', {
      ...body,
      secret: result.secret,
    });
  });

  it('gives every webhook its own secret', async () => {
    const { repo, service } = setup();
    repo.create.mockResolvedValue({ id: 'w1' });

    const first = await service.create('admin-1', body);
    const second = await service.create('admin-1', body);

    expect(first.secret).not.toBe(second.secret);
  });

  it('rejects an unsafe URL and saves nothing', async () => {
    const { repo, service } = setup();
    vi.mocked(resolveSafeTarget).mockRejectedValue(new Error('private'));

    await expect(service.create('admin-1', body)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(repo.create).not.toHaveBeenCalled();
  });
});

describe('WebhooksService reads and deletes', () => {
  it('reports a missing webhook', async () => {
    const { repo, service } = setup();
    repo.findOne.mockResolvedValue(null);
    repo.remove.mockResolvedValue(false);

    await expect(service.getOne('w1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.remove('admin-1', 'w1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.deliveries('w1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repo.listDeliveries).not.toHaveBeenCalled();
  });
});

describe('WebhooksService.resend', () => {
  it('queues a finished delivery again', async () => {
    const { repo, service } = setup();
    repo.findOne.mockResolvedValue({ id: 'w1', active: true });
    repo.requeue.mockResolvedValue(true);

    await service.resend('w1', 'd1');

    expect(repo.requeue).toHaveBeenCalledWith('w1', 'd1');
  });

  it('refuses a disabled webhook', async () => {
    const { repo, service } = setup();
    repo.findOne.mockResolvedValue({ id: 'w1', active: false });

    await expect(service.resend('w1', 'd1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(repo.requeue).not.toHaveBeenCalled();
  });

  it('refuses a delivery that is unknown or still pending', async () => {
    const { repo, service } = setup();
    repo.findOne.mockResolvedValue({ id: 'w1', active: true });
    repo.requeue.mockResolvedValue(false);

    await expect(service.resend('w1', 'd1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
