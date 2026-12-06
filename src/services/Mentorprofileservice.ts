import api from './api';
import { getOptionalApiResponseKey } from './apiResponseKeys';
import type { MentorProfileApiData, UpdateMentorProfileRequest } from '../types/mentor-profile.types';

// Helpers

const handleRequest = async <T>(req: Promise<{ data: T }>): Promise<T> => {
  try {
    return (await req).data;
  } catch (error: unknown) {
    const err = error as { response?: { data?: unknown }; message?: string; normalized?: unknown };
    const payload = err?.response?.data ?? err?.message ?? error;
    // Preserve interceptor-attached normalized error for callers using parseApiError.
    if (payload && typeof payload === 'object' && err?.normalized && !('normalized' in (payload as object))) {
      (payload as Record<string, unknown>).normalized = err.normalized;
    }
    throw payload;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]';

//  GET /mentor/profile
export const getMentorProfile = () =>
  handleRequest(api.get('mentor/profile'));

export const extractMentorProfile = (response: unknown): MentorProfileApiData | null => {
  if (!isRecord(response)) return null;

  const info = getOptionalApiResponseKey<Record<string, unknown>>(
    response.apiResponse,
    'Mentor-Profile-Information',
  );

  if (!isRecord(info)) return null;

  return {
    firstName: String(info.firstName ?? ''),
    lastName: String(info.lastName ?? ''),
    fullName: String(info.fullName ?? ''),
    email: String(info.email ?? ''),
    jobTitle: info.jobTitle ? String(info.jobTitle) : null,
    bio: info.bio ? String(info.bio) : null,
    yearsOfExperience: Number(info.yearsOfExperience ?? 0),
    linkedInLink: info.linkedInLink ? String(info.linkedInLink) : null,
    githubLink: info.githubLink ? String(info.githubLink) : null,
    profileImageUrl: info.profileImageUrl ? String(info.profileImageUrl) : null,
  };
};

//  PATCH /mentor/profile
export const updateMentorProfile = (data: UpdateMentorProfileRequest) =>
  handleRequest(api.patch('mentor/profile', data));

//  PATCH /mentor/profile/image
export const updateMentorProfileImage = async (file: File): Promise<string | null> => {
  const formData = new FormData();
  formData.append('image', file);

  const res = await handleRequest(
    api.patch('mentor/profile/image', formData),
  );

  const profileImageUrl = getOptionalApiResponseKey<unknown>(
    isRecord(res) ? res.apiResponse : undefined,
    'profileImageUrl',
  );

  return profileImageUrl ? String(profileImageUrl) : null;
};