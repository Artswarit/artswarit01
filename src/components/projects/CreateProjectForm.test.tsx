import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CreateProjectForm } from './CreateProjectForm';

const mocks = vi.hoisted(() => ({ from: vi.fn(), error: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/contexts/CurrencyContext', () => ({
  useCurrency: () => ({ userCurrency: 'USD', userCurrencySymbol: '$', exchangeRates: { USD: 1 } }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('sonner', () => ({ toast: { error: mocks.error } }));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
vi.mock('@/lib/storage/signedUrl', () => ({ buildStorageRef: vi.fn() }));
vi.mock('@/lib/uploadWithProgress', () => ({ uploadFileWithProgress: vi.fn() }));

describe('project request authentication', () => {
  it('does not insert a project when a completed brief has no signed-in user', async () => {
    const user = userEvent.setup();
    render(<CreateProjectForm artistId="artist-id" initialTitle="Logo commission" initialBudget={100} />);
    await user.click(screen.getByRole('button', { name: 'Send request to artist' }));
    expect(mocks.error).toHaveBeenCalledWith('Please log in to send a project request');
    expect(mocks.from).not.toHaveBeenCalled();
  });
});