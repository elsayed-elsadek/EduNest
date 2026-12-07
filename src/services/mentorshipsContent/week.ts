import api from '../api';
import { handleRequest } from './utils';

export interface CreateWeekPayload {
    mentorshipId: string;
    title: string;
}

export interface WeekResponse {
    id: string;
    title?: string;
    [key: string]: unknown;
}

export interface WeekMutationResult {
    week: WeekResponse;
    message?: string;
}

export const createWeek = async (payload: CreateWeekPayload): Promise<WeekMutationResult> => {
    const raw = await handleRequest(api.post<unknown>('api/v1/week/create', payload));
    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const apiResponse = data.apiResponse as Record<string, unknown>;
        const res = (apiResponse.week ?? apiResponse) as WeekResponse;
        const message = typeof apiResponse.message === 'string' ? apiResponse.message : undefined;
        return { week: res, message };
    }
    if (data && typeof data.id === 'string') return { week: data as WeekResponse };
    return { week: raw as WeekResponse };
};

/** Delete a week (module) by its ID */
export const deleteWeek = async (id: string): Promise<void> => {
    await handleRequest(api.delete<unknown>(`api/v1/week/${id}`));
};

/** Update a week (module) title */
export const updateWeekTitle = async (id: string, title: string): Promise<WeekMutationResult> => {
    const raw = await handleRequest(api.patch<unknown>(`api/v1/week/${id}`, { title }));
    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const apiRes = data.apiResponse as Record<string, unknown>;
        const week = ((apiRes.week as Record<string, unknown> | undefined) ?? apiRes) as WeekResponse;
        const message = typeof apiRes.message === 'string' ? apiRes.message : undefined;
        return { week, message };
    }
    if (data && typeof data.id === 'string') return { week: data as WeekResponse };
    return { week: raw as WeekResponse };
};

/** Get all weeks for a specific mentorship */
export const getWeeksByMentorship = async (mentorshipId: string): Promise<WeekResponse[]> => {
    // Backend docs: GET /api/v1/week/{mentorshipId}/weeks
    const url = `api/v1/week/${mentorshipId}/weeks`;

    const raw = await handleRequest(api.get<unknown>(url));

    if (Array.isArray(raw)) {
        return (raw as unknown[]).filter((w) => w && typeof w === 'object') as WeekResponse[];
    }

    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const apiRes = data.apiResponse as Record<string, unknown>;

        if (Array.isArray(apiRes.weeks)) {
            const weeks = apiRes.weeks as unknown[];
            const filtered = weeks.filter((w) => w && typeof w === 'object');
            return filtered as WeekResponse[];
        }
        if (Array.isArray(apiRes.content)) {
            return (apiRes.content as unknown[]).filter((w) => w && typeof w === 'object') as WeekResponse[];
        }
    }

    const possibleKeys = ['weeks', 'content', 'items', 'results'];
    for (const key of possibleKeys) {
        if (Array.isArray(data?.[key])) {
            return (data[key] as unknown[]).filter((w) => w && typeof w === 'object') as WeekResponse[];
        }
    }

    return [];
};

// --- Week contents ---
export interface WeekContentItem {
    id?: string;
    title?: string;
    type?: string;
    createdAt?: string;
    [key: string]: unknown;
}

export const getWeekContents = async (weekId: string): Promise<WeekContentItem[]> => {
    // Backend docs: GET /api/v1/week/{weekId}/contents
    const raw = await handleRequest(api.get<unknown>(`api/v1/week/${weekId}/contents`));

    if (Array.isArray(raw)) {
        return (raw as unknown[]).filter((c) => c && typeof c === 'object') as WeekContentItem[];
    }

    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const apiRes = data.apiResponse as Record<string, unknown>;

        // Handle the specific structure from user's example: { apiResponse: { week: { items: [] } } }
        const week = apiRes.week as { items?: unknown[] };
        if (week?.items && Array.isArray(week.items)) {
            return week.items.filter((c) => c && typeof c === 'object') as WeekContentItem[];
        }

        const keys = ['contents', 'content', 'items', 'results'];
        for (const key of keys) {
            if (Array.isArray(apiRes[key])) {
                return (apiRes[key] as unknown[]).filter((c) => c && typeof c === 'object') as WeekContentItem[];
            }
        }
    }

    const keys = ['contents', 'content', 'items', 'results'];
    for (const key of keys) {
        if (Array.isArray(data?.[key])) {
            return (data[key] as unknown[]).filter((c) => c && typeof c === 'object') as WeekContentItem[];
        }
    }

    return [];
};
