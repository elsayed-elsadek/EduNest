export type ResolvedSessionState = 'UPCOMING' | 'LIVE' | 'ENDED' | 'CANCELLED' | 'UNKNOWN';

export const resolveSessionState = (
  sessionStatus: string | null | undefined,
): ResolvedSessionState => {
  switch (sessionStatus?.trim().toUpperCase()) {
    case 'SCHEDULED':
      return 'UPCOMING';
    case 'LIVE':
      return 'LIVE';
    case 'ENDED':
      return 'ENDED';
    case 'CANCELLED':
      return 'CANCELLED';
    default:
      return 'UNKNOWN';
  }
};
