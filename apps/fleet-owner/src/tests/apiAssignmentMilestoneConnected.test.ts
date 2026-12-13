import { describe, expect, it, vi } from 'vitest';
import { apiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';
import { httpClient } from '@/api/client/httpClient';

describe('connected trip milestones', () => {
  it('cannot report local milestone success when the API has no mutation route', async () => {
    const post = vi.spyOn(httpClient, 'post');
    await expect(
      apiAssignmentRepository.advanceMilestone('trip-1', 'COMPLETED'),
    ).rejects.toThrow('available only in local demo mode');
    expect(post).not.toHaveBeenCalled();
    post.mockRestore();
  });
});
