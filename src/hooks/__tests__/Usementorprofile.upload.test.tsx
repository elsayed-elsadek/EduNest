import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

const toastSuccess = vi.fn();
const toastError = vi.fn();
const getMentorProfile = vi.fn();
const updateMentorProfileImage = vi.fn();
const updateMentorProfile = vi.fn();
const setAuthState = vi.fn();
const getAuthState = vi.fn(() => ({ userName: 'Mentor', userAvatar: null as string | null }));

vi.mock('react-hot-toast', () => ({
  default: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

vi.mock('../../store/authStore', () => {
  const useAuthStore = (selector: (s: Record<string, unknown>) => unknown) =>
    selector({ token: 'token', isHydrated: true, userName: 'Mentor', userAvatar: null });
  Object.assign(useAuthStore, {
    setState: (...args: unknown[]) => setAuthState(...args),
    getState: () => getAuthState(),
  });
  return { useAuthStore };
});

vi.mock('../../services/Mentorprofileservice', () => ({
  getMentorProfile: (...args: unknown[]) => getMentorProfile(...args),
  extractMentorProfile: (res: unknown) =>
    (res as { apiResponse?: { 'Mentor-Profile-Information'?: unknown } })?.apiResponse?.['Mentor-Profile-Information'] ?? null,
  updateMentorProfile: (...args: unknown[]) => updateMentorProfile(...args),
  updateMentorProfileImage: (...args: unknown[]) => updateMentorProfileImage(...args),
}));

vi.mock('../../config/env', () => ({
  getAssetUrl: (url: string | null) => (url ? `https://cdn.test/${url}` : undefined),
}));

import { useMentorProfile } from '../Usementorprofile';

describe('useMentorProfile uploadImage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAuthState.mockReturnValue({ userName: 'Mentor', userAvatar: null });
    getMentorProfile.mockResolvedValue({
      apiResponse: {
        'Mentor-Profile-Information': {
          firstName: 'Mina',
          lastName: 'Adel',
          email: 'mina@example.com',
          jobTitle: 'Engineer',
          yearsOfExperience: 3,
          bio: 'bio',
          linkedInLink: null,
          githubLink: null,
          profileImageUrl: 'old.png',
        },
      },
    });
  });

  it('updates avatar and shows success message on successful upload', async () => {
    updateMentorProfileImage.mockResolvedValue('new-avatar.png');
    const { result } = renderHook(() => useMentorProfile());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.uploadImage(new File(['img'], 'avatar.png', { type: 'image/png' }));
    });

    expect(updateMentorProfileImage).toHaveBeenCalledTimes(1);
    expect(result.current.profile?.avatar).toBe('https://cdn.test/new-avatar.png');
    expect(toastSuccess).toHaveBeenCalledWith('Profile image updated!');
    expect(result.current.error).toBeNull();
  });

  it('shows friendly fallback for unexpected 500 errors and hides raw Axios message', async () => {
    updateMentorProfileImage.mockRejectedValue({
      isAxiosError: true,
      message: 'Request failed with status code 500',
      response: { status: 500, data: { message: 'Internal server error stack trace' } },
    });

    const { result } = renderHook(() => useMentorProfile());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.uploadImage(new File(['img'], 'avatar.png', { type: 'image/png' }));
    });

    const friendly = 'We could not update your picture. Try a smaller image.';
    expect(result.current.error).toBe(friendly);
    expect(toastError).toHaveBeenCalledWith(friendly);
    expect(toastError).not.toHaveBeenCalledWith('Request failed with status code 500');
    expect(result.current.error).not.toContain('status code 500');
  });

  it('preserves readable validation message for validation failures', async () => {
    updateMentorProfileImage.mockRejectedValue({
      isAxiosError: true,
      message: 'Request failed with status code 400',
      response: {
        status: 400,
        data: { errorCode: 'ERR_VALIDATION', message: 'Invalid request.', fields: { image: 'Image file is too large.' } },
      },
    });

    const { result } = renderHook(() => useMentorProfile());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.uploadImage(new File(['img'], 'avatar.png', { type: 'image/png' }));
    });

    expect(result.current.error).toBe('Image file is too large.');
    expect(toastError).toHaveBeenCalledWith('Image file is too large.');
  });
});
