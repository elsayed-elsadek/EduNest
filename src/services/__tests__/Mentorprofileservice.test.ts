import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiMock = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
}));

vi.mock('../api', () => ({ default: apiMock }));

import { getRequiredApiResponseKey } from '../apiResponseKeys';
import {
  extractMentorProfile,
  getMentorProfile,
  updateMentorProfile,
  updateMentorProfileImage,
} from '../Mentorprofileservice';

describe('Mentorprofileservice - BC-08 Batch 3', () => {
  beforeEach(() => {
    apiMock.get.mockReset();
    apiMock.patch.mockReset();
  });

  it('extracts mentor profile from apiResponse["Mentor-Profile-Information"]', async () => {
    apiMock.get.mockResolvedValue({
      data: {
        apiResponse: {
          'Mentor-Profile-Information': {
            firstName: 'Sara',
            lastName: 'Ahmed',
            fullName: 'Sara Ahmed',
            email: 'sara@example.com',
            jobTitle: 'Frontend Mentor',
            bio: 'Bio',
            yearsOfExperience: 5,
            linkedInLink: 'https://linkedin.com/in/sara',
            githubLink: 'https://github.com/sara',
            profileImageUrl: '/uploads/sara.png',
          },
        },
      },
    });

    const response = await getMentorProfile();
    const profile = extractMentorProfile(response);

    expect(apiMock.get).toHaveBeenCalledWith('mentor/profile');
    expect(profile).toEqual({
      firstName: 'Sara',
      lastName: 'Ahmed',
      fullName: 'Sara Ahmed',
      email: 'sara@example.com',
      jobTitle: 'Frontend Mentor',
      bio: 'Bio',
      yearsOfExperience: 5,
      linkedInLink: 'https://linkedin.com/in/sara',
      githubLink: 'https://github.com/sara',
      profileImageUrl: '/uploads/sara.png',
    });
  });

  it('returns null when Mentor-Profile-Information key is missing (existing tolerant behavior)', () => {
    const profile = extractMentorProfile({
      apiResponse: {
        SomethingElse: {},
      },
    });

    expect(profile).toBeNull();
  });

  it('verifies missing required key behavior for strict helper extraction', () => {
    expect(() =>
      getRequiredApiResponseKey(
        { SomethingElse: {} },
        'Mentor-Profile-Information',
        'mentor profile apiResponse',
      ),
    ).toThrowError(
      'Missing required key "Mentor-Profile-Information" in mentor profile apiResponse',
    );
  });

  it('returns null for malformed apiResponse shapes without throwing', () => {
    expect(extractMentorProfile(null)).toBeNull();
    expect(extractMentorProfile({ apiResponse: null })).toBeNull();
    expect(extractMentorProfile({ apiResponse: [] })).toBeNull();
    expect(extractMentorProfile({ apiResponse: { 'Mentor-Profile-Information': [] } })).toBeNull();
  });

  it('preserves optional profile image behavior when profileImageUrl is missing or null', () => {
    const missing = extractMentorProfile({
      apiResponse: {
        'Mentor-Profile-Information': {
          firstName: 'Sara',
          lastName: 'Ahmed',
          fullName: 'Sara Ahmed',
          email: 'sara@example.com',
          yearsOfExperience: 0,
        },
      },
    });

    const nullImage = extractMentorProfile({
      apiResponse: {
        'Mentor-Profile-Information': {
          firstName: 'Sara',
          lastName: 'Ahmed',
          fullName: 'Sara Ahmed',
          email: 'sara@example.com',
          yearsOfExperience: 0,
          profileImageUrl: null,
        },
      },
    });

    expect(missing?.profileImageUrl).toBeNull();
    expect(nullImage?.profileImageUrl).toBeNull();
  });

  it('parses mentor profile image patch response profileImageUrl key', async () => {
    apiMock.patch.mockResolvedValue({
      data: {
        apiResponse: {
          profileImageUrl: '/uploads/new-avatar.png',
        },
      },
    });

    const file = new File(['avatar'], 'avatar.png', { type: 'image/png' });
    const result = await updateMentorProfileImage(file);

    expect(apiMock.patch).toHaveBeenCalledWith(
      'mentor/profile/image',
      expect.any(FormData),
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
    expect(result).toBe('/uploads/new-avatar.png');
  });

  it('returns null when profile image patch response has no profileImageUrl key', async () => {
    apiMock.patch.mockResolvedValue({ data: { apiResponse: {} } });

    const file = new File(['avatar'], 'avatar.png', { type: 'image/png' });

    await expect(updateMentorProfileImage(file)).resolves.toBeNull();
  });

  it('preserves existing API error handling behavior', async () => {
    apiMock.get.mockRejectedValue({
      response: { data: { message: 'Profile failed' } },
      message: 'Request failed',
    });
    apiMock.patch.mockRejectedValue(new Error('Network down'));

    await expect(getMentorProfile()).rejects.toEqual({ message: 'Profile failed' });
    await expect(updateMentorProfile({ firstName: 'A' } as never)).rejects.toBe('Network down');
  });
});
