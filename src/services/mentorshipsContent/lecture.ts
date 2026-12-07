import api from '../api';
import { handleRequest } from './utils';

export interface CreateLecturePayload {
    weekId: string;
    title: string;
    lectureUrl: string;
}

export interface LectureDto {
    id: string;
    title: string;
    lectureUrl: string;
}

function extractLecture(raw: unknown): LectureDto {
    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const apiRes = data.apiResponse as Record<string, unknown>;
        const lecture = (apiRes.lecture ?? apiRes) as Record<string, unknown>;
        return {
            id: String(lecture?.id ?? ''),
            title: typeof lecture?.title === 'string' ? lecture.title : '',
            lectureUrl: typeof lecture?.lectureUrl === 'string' ? lecture.lectureUrl : '',
        };
    }
    const lecture = (data ?? {}) as Record<string, unknown>;
    return {
        id: String(lecture?.id ?? ''),
        title: typeof lecture?.title === 'string' ? lecture.title : '',
        lectureUrl: typeof lecture?.lectureUrl === 'string' ? lecture.lectureUrl : '',
    };
}

export const createLecture = async (payload: CreateLecturePayload): Promise<LectureDto> => {
    const raw = await handleRequest(api.post<unknown>('/lectures', payload));
    return extractLecture(raw);
};

/** Delete a lecture by its ID */
export const deleteLecture = async (id: string): Promise<void> => {
    await handleRequest(api.delete<unknown>(`/lectures/${id}`));
};

/** Update a lecture by its ID */
export interface UpdateLecturePayload {
    title?: string;
    lectureUrl?: string;
}

export const updateLecture = async (id: string, payload: UpdateLecturePayload): Promise<LectureDto> => {
    const raw = await handleRequest(api.patch<unknown>(`/lectures/${id}`, payload));
    return extractLecture(raw);
};

export const getLectureById = async (id: string): Promise<LectureDto> => {
    const raw = await handleRequest(api.get<unknown>(`/lectures/${id}`));
    return extractLecture(raw);
};
