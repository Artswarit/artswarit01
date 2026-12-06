import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FollowersList } from './FollowersList';

const mocks = vi.hoisted(() => ({ from: vi.fn(), removeChannel: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'artist-id' } }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: mocks.from,
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: mocks.removeChannel,
  },
}));

describe('follower discovery', () => {
  beforeEach(() => {
    mocks.from.mockReset();
    mocks.from.mockImplementation((table: string) => {
      if (table === 'follows') return {
        select: () => ({ eq: () => ({ order: async () => ({ data: [{ follower_id: 'client-id' }], error: null }) }) }),
      };
      if (table === 'public_profiles') return {
        select: (columns: string) => ({ in: async (key: string, ids: string[]) => {
          expect(columns).toBe('id, full_name, avatar_url, role');
          expect(key).toBe('id');
          expect(ids).toEqual(['client-id']);
          return { data: [{ id: 'client-id', full_name: 'Follower One', avatar_url: null, role: 'client' }], error: null };
        } }),
      };
      throw new Error(`Unexpected private or inaccessible table: ${table}`);
    });
  });

  it('reads another member through the discoverable safe profile view', async () => {
    render(<MemoryRouter><FollowersList /></MemoryRouter>);
    expect(await screen.findByText('Follower One')).toBeInTheDocument();
    expect(mocks.from).toHaveBeenCalledWith('public_profiles');
    expect(mocks.from).not.toHaveBeenCalledWith('public_users');
    expect(mocks.from).not.toHaveBeenCalledWith('profiles');
  });
});