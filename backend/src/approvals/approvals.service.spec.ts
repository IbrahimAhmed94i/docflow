import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../auth/auth.types.js';
import type { ApprovalsRepository } from './approvals.repository.js';
import { ApprovalsService } from './approvals.service.js';

const user = (id: string, role: AuthUser['role']): AuthUser => ({
  id,
  email: `${id}@example.com`,
  name: id,
  role,
});
const owner = user('owner', 'EMPLOYEE');
const reviewer = user('rev', 'REVIEWER');
const manager = user('mgr', 'MANAGER');
const admin = user('adm', 'ADMIN');

// A two-step template: step 1 needs a REVIEWER, step 2 needs a MANAGER.
const steps = [
  { id: 's1', order: 1, name: 'Review', requiredRole: 'REVIEWER' },
  { id: 's2', order: 2, name: 'Manager approval', requiredRole: 'MANAGER' },
];
const inReview = {
  id: 'd1',
  ownerId: 'owner',
  status: 'IN_REVIEW',
  template: { id: 't1', steps },
};

function setup(doc: unknown = inReview, decidedSteps: string[] = []) {
  const repo = {
    findPendingDocuments: vi.fn().mockResolvedValue([]),
    findDocument: vi.fn().mockResolvedValue(doc),
    findTemplate: vi.fn().mockResolvedValue({ id: 't1' }),
    latestVersion: vi.fn().mockResolvedValue({ id: 'v1' }),
    decidedStepIds: vi.fn().mockResolvedValue(decidedSteps),
    submit: vi.fn(),
    decide: vi.fn(),
  };
  const service = new ApprovalsService(repo as unknown as ApprovalsRepository);
  return { repo, service };
}

describe('ApprovalsService.decide: the happy path', () => {
  it('keeps the document in review after the first approval', async () => {
    const { repo, service } = setup();
    await service.decide(reviewer, 'd1', { decision: 'APPROVED' });
    expect(repo.decide).toHaveBeenCalledWith(
      expect.objectContaining({ stepId: 's1', newStatus: 'IN_REVIEW' }),
    );
  });

  it('approves the document on the last step', async () => {
    const { repo, service } = setup(inReview, ['s1']);
    await service.decide(manager, 'd1', { decision: 'APPROVED' });
    expect(repo.decide).toHaveBeenCalledWith(
      expect.objectContaining({ stepId: 's2', newStatus: 'APPROVED' }),
    );
  });

  it('rejects the document at any step, with a reason', async () => {
    const { repo, service } = setup();
    await service.decide(reviewer, 'd1', {
      decision: 'REJECTED',
      comment: 'Wrong amount',
    });
    expect(repo.decide).toHaveBeenCalledWith(
      expect.objectContaining({
        newStatus: 'REJECTED',
        comment: 'Wrong amount',
      }),
    );
  });
});

describe('ApprovalsService.decide: forbidden cases', () => {
  it('refuses the owner deciding on their own document', async () => {
    const { repo, service } = setup();
    await expect(
      service.decide(owner, 'd1', { decision: 'APPROVED' }),
    ).rejects.toThrow('own document');
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('refuses the wrong role for the current step', async () => {
    const { repo, service } = setup();
    await expect(
      service.decide(manager, 'd1', { decision: 'APPROVED' }),
    ).rejects.toThrow('REVIEWER');
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('does not let an admin approve a step as an admin', async () => {
    const { repo, service } = setup();
    await expect(
      service.decide(admin, 'd1', { decision: 'APPROVED' }),
    ).rejects.toThrow('REVIEWER');
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('refuses a document that is not in review', async () => {
    const { repo, service } = setup({ ...inReview, status: 'DRAFT' });
    await expect(
      service.decide(reviewer, 'd1', { decision: 'APPROVED' }),
    ).rejects.toThrow('not in review');
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it('refuses when every step is already decided', async () => {
    const { repo, service } = setup(inReview, ['s1', 's2']);
    await expect(
      service.decide(manager, 'd1', { decision: 'APPROVED' }),
    ).rejects.toThrow('already decided');
    expect(repo.decide).not.toHaveBeenCalled();
  });
});

describe('ApprovalsService.submit', () => {
  const draft = { ...inReview, status: 'DRAFT' };

  it('moves a draft into review', async () => {
    const { repo, service } = setup(draft);
    await service.submit(owner, 'd1', 't1');
    expect(repo.submit).toHaveBeenCalledWith('d1', 't1', owner.id);
  });

  describe('ApprovalsService.pending', () => {
    it('returns documents whose first undecided step matches the user role', async () => {
      const pendingDocument = {
        id: 'd2',
        title: 'Pending contract',
        description: null,
        ownerId: owner.id,
        owner: { id: owner.id, name: owner.name },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
        template: { id: 't1', name: 'Two step', steps },
        versions: [
          {
            versionNumber: 2,
            approvals: [{ stepId: 's1' }],
          },
        ],
      };
      const { repo, service } = setup();
      repo.findPendingDocuments.mockResolvedValue([
        pendingDocument,
        {
          ...pendingDocument,
          id: 'd3',
          versions: [
            {
              versionNumber: 1,
              approvals: [{ stepId: 's1' }, { stepId: 's2' }],
            },
          ],
        },
      ]);

      const result = await service.pending(manager);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'd2',
        versionNumber: 2,
        currentStep: { id: 's2', requiredRole: 'MANAGER' },
      });
    });

    it('uses the latest version and excludes documents without a matching pending step', async () => {
      const pendingDocument = {
        id: 'd2',
        title: 'Pending contract',
        description: null,
        ownerId: owner.id,
        owner: { id: owner.id, name: owner.name },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-02T00:00:00.000Z'),
        template: { id: 't1', name: 'Two step', steps },
        versions: [
          {
            versionNumber: 2,
            approvals: [{ stepId: 's1' }],
          },
          {
            versionNumber: 1,
            approvals: [],
          },
        ],
      };
      const { repo, service } = setup();
      repo.findPendingDocuments.mockResolvedValue([pendingDocument]);

      await expect(service.pending(reviewer)).resolves.toEqual([]);
      await expect(service.pending(manager)).resolves.toHaveLength(1);
    });
  });

  it('refuses anyone but the owner', async () => {
    const { repo, service } = setup(draft);
    await expect(service.submit(reviewer, 'd1', 't1')).rejects.toThrow('owner');
    expect(repo.submit).not.toHaveBeenCalled();
  });

  it('refuses a document that is not a draft', async () => {
    const { repo, service } = setup(inReview);
    await expect(service.submit(owner, 'd1', 't1')).rejects.toThrow(
      'not a draft',
    );
    expect(repo.submit).not.toHaveBeenCalled();
  });

  it('refuses a document with no file', async () => {
    const { repo, service } = setup(draft);
    repo.latestVersion.mockResolvedValue(null);
    await expect(service.submit(owner, 'd1', 't1')).rejects.toThrow(
      'Upload a file',
    );
    expect(repo.submit).not.toHaveBeenCalled();
  });

  it('refuses a template that does not exist', async () => {
    const { repo, service } = setup(draft);
    repo.findTemplate.mockResolvedValue(null);
    await expect(service.submit(owner, 'd1', 't1')).rejects.toThrow('Template');
    expect(repo.submit).not.toHaveBeenCalled();
  });
});
