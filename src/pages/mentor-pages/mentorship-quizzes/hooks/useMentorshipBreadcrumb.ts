import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../../../../lib/queryClient';
import { getMentorshipDetail } from '../../../../services/mentorDashboardService';

export const useMentorshipBreadcrumb = (mentorshipId?: string) => {
    const query = useQuery({
        queryKey: queryKeys.mentorship(mentorshipId ?? ''),
        queryFn: () => {
            if (!mentorshipId) {
                throw new Error('Mentorship ID is required');
            }

            return getMentorshipDetail(mentorshipId);
        },
        enabled: Boolean(mentorshipId),
    });

    const title = typeof query.data?.title === 'string' ? query.data.title.trim() : '';

    return {
        ...query,
        mentorshipTitle: title || undefined,
    };
};
