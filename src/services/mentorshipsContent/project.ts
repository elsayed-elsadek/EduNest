import api from '../api';
import { handleRequest } from './utils';

export interface CreateProjectPayload {
    weekId: string;
    title: string;
    goal: string;
    brief: string;
    descriptionUrl?: string;
    startAt: string; // YYYY-MM-DD HH:mm:ss
    endAt: string;
    points: number;
    status?: 'DRAFT' | 'PUBLISHED';
}

export interface ProjectResponse {
    id: string;
    title: string;
    goal?: string;
    brief?: string;
    descriptionUrl?: string;
    uploadedAttachmentPath?: string;
    startAt?: string;
    endAt?: string;
    points?: number;
    status?: 'DRAFT' | 'PUBLISHED';
    weekId?: string;
    createdAt?: string;
}

function extractProject(raw: unknown): ProjectResponse {
    const data = raw as Record<string, unknown>;
    const apiResponse = data?.apiResponse && typeof data.apiResponse === 'object'
        ? (data.apiResponse as Record<string, unknown>)
        : undefined;
    const project = (apiResponse?.project ?? apiResponse ?? data) as Record<string, unknown> | undefined;
    const id = project?.id ?? project?.publicId;
    const normalizedId = id === undefined || id === null ? '' : String(id).trim();
    if (!normalizedId) {
        throw new Error('Project was created but the response did not include an ID.');
    }
    return {
        ...(project as object),
        id: normalizedId,
        title: typeof project?.title === 'string' ? project.title : '',
    } as ProjectResponse;
}

export const createProject = async (
    payload: CreateProjectPayload,
    attachmentFile?: File
): Promise<ProjectResponse> => {
    const formData = new FormData();

    const jsonBody = {
        weekId: payload.weekId,
        title: payload.title,
        goal: payload.goal,
        brief: payload.brief,
        ...(payload.descriptionUrl?.trim() ? { descriptionUrl: payload.descriptionUrl.trim() } : {}),
        startAt: payload.startAt,
        endAt: payload.endAt,
        points: Number(payload.points),
        status: payload.status ?? 'DRAFT'
    };

    const jsonBlob = new Blob([JSON.stringify(jsonBody)], {
        type: 'application/json'
    });

    formData.append("req", jsonBlob);

    if (attachmentFile) {
        formData.append("file", attachmentFile);
    }

    const raw = await handleRequest(
        api.post<unknown>('api/v1/project', formData)
    );

    return extractProject(raw);
};

/** Delete a project by its ID */
export const deleteProject = async (id: string): Promise<void> => {
    await handleRequest(api.delete<unknown>(`api/v1/project/${id}`));
};

/** Update a project by its ID */
export interface UpdateProjectPayload {
    title?: string;
    goal?: string;
    brief?: string;
    descriptionUrl?: string;
    startAt?: string;
    endAt?: string;
    points?: number;
    status?: 'DRAFT' | 'PUBLISHED';
}

export const updateProject = async (
    id: string,
    payload: UpdateProjectPayload,
    attachmentFile?: File
): Promise<unknown> => {
    const formData = new FormData();

    const jsonBody = {
        title: payload.title,
        goal: payload.goal,
        brief: payload.brief,
        descriptionUrl: payload.descriptionUrl,
        startAt: payload.startAt,
        endAt: payload.endAt,
        points: payload.points,
        status: payload.status
    };

    // Remove undefined fields
    Object.keys(jsonBody).forEach(key => {
        if (jsonBody[key as keyof typeof jsonBody] === undefined) {
            delete jsonBody[key as keyof typeof jsonBody];
        }
    });

    const jsonBlob = new Blob([JSON.stringify(jsonBody)], {
        type: 'application/json'
    });

    formData.append("req", jsonBlob);

    if (attachmentFile) formData.append('file', attachmentFile);

    const raw = await handleRequest(api.patch<unknown>(`api/v1/project/${id}`, formData));

    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const res = (data.apiResponse as Record<string, unknown>).project ?? data.apiResponse;
        return res;
    }
    return raw;
};
