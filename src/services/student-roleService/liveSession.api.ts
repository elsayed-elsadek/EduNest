import api from '../api';
import { getRequiredApiResponseKey } from '../apiResponseKeys';
import type { LiveSessionInfo } from '../mentorshipsContent/liveSession';

export const joinLiveSession = async (sessionId: number): Promise<LiveSessionInfo> => {
  const response = await api.get(`/api/v1/liveSession/join/${sessionId}`);
  return getRequiredApiResponseKey<LiveSessionInfo>(
    response.data?.apiResponse,
    'Joined session successfully',
    'student live session join apiResponse',
  );
};
