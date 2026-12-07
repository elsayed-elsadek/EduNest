import api from '../api';
import { getOptionalApiResponseKey, getRequiredApiResponseKey } from '../apiResponseKeys';
import { handleRequest } from './utils';

export type QuizStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';

export interface QuizResponseDTO {
    id: string;
    title: string;
    description: string;
    durationMinutes: number;
    status: QuizStatus;
    closeAt?: string | null;
    submissions?: number;
    averageScore?: number;
    totalPoints?: number;
}

export interface CreateQuizPayload {
    weekId: string;
    title: string;
    description?: string;
    durationMinutes: number;
    closeAt?: string;
    status?: 'DRAFT' | 'PUBLISHED';
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function extractQuizDetails(raw: unknown, context: string): QuizResponseDTO {
    const data = raw as Record<string, unknown>;
    const apiResponse = data?.apiResponse;
    if (!isRecord(apiResponse)) {
        throw new Error(`Expected ${context} apiResponse to be an object.`);
    }
    const quiz = getRequiredApiResponseKey<QuizResponseDTO>(apiResponse, 'Quiz Details', context);
    if (!isRecord(quiz)) {
        throw new Error(`Expected "Quiz Details" in ${context} to be an object.`);
    }
    const id = quiz.id;
    if (typeof id !== 'string' || !id.trim()) {
        throw new Error(`Missing or invalid quiz ID in ${context}.`);
    }
    return { ...quiz, id: id.trim() };
}

export const createQuiz = async (payload: CreateQuizPayload): Promise<QuizResponseDTO> => {
    const body: CreateQuizPayload = {
        weekId: payload.weekId,
        title: payload.title,
        description: payload.description,
        durationMinutes: payload.durationMinutes,
        ...(payload.closeAt ? { closeAt: payload.closeAt } : {}),
        status: payload.status ?? 'DRAFT',
    };
    const raw = await handleRequest(api.post<unknown>('api/v1/quiz', body));
    return extractQuizDetails(raw, 'create quiz apiResponse');
};

/** Delete a quiz by its ID */
export const deleteQuiz = async (id: string): Promise<void> => {
    await handleRequest(api.delete<unknown>(`api/v1/quiz/${id}`));
};

/** Update a quiz by its ID */
export interface UpdateQuizPayload {
    title?: string;
    description?: string;
    durationMinutes?: number;
    closeAt?: string;
    status?: 'DRAFT' | 'PUBLISHED';
}

export const updateQuiz = async (id: string, payload: UpdateQuizPayload): Promise<QuizResponseDTO> => {
    const raw = await handleRequest(api.patch<unknown>(`api/v1/quiz/${id}`, payload));
    return extractQuizDetails(raw, 'update quiz apiResponse');
};

export interface QuizDetails {
    id: string;
    title: string;
    durationMinutes: number;
    description: string;
    status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
    submissions: number;
    averageScore: number;
    closeAt?: string | null;
    totalPoints?: number;
}

export const getQuizDetails = async (id: string): Promise<QuizDetails> => {
    const raw = await handleRequest(api.get<unknown>(`api/v1/quiz/${id}`));
    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const res = getOptionalApiResponseKey<QuizDetails>(
            data.apiResponse,
            'Quiz Details',
        );
        if (res) return res;

        // Fallback for some APIs that might return it differently
        return data.apiResponse as unknown as QuizDetails;
    }
    throw new Error('Invalid response structure');
};
// --- New Endpoints ---

export interface QuizOverviewDtoPageResponse {
    content: QuizOverviewContent[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
}

export interface QuizOverviewContent {
    id: string;
    title: string;
    status: 'DRAFT' | 'PUBLISHED';
    submissions: number;
    averageScore: number;
}

export interface QuizDashboardDTO {
    totalQuizzes: number;
    publishedCount: number;
    draftCount: number;
    averageScore: number;
}

export interface MentorshipQuizzesOverviewResponse {
    quizOverviewDtoPageResponse: QuizOverviewDtoPageResponse;
    quizDashboardDTO: QuizDashboardDTO;
}

export const getMentorshipQuizzesOverview = async (mentorshipId: string, page: number = 0, size: number = 6): Promise<MentorshipQuizzesOverviewResponse> => {
    const raw = await handleRequest(api.get<unknown>(`api/v1/quiz/mentorshipQuizzesOverview/${mentorshipId}?page=${page}&size=${size}`));
    const data = raw as Record<string, unknown>;
    return getRequiredApiResponseKey<MentorshipQuizzesOverviewResponse>(
        data?.apiResponse,
        'Mentorship Details',
        'mentorship quizzes overview apiResponse',
    );
};


export interface QuizStatistics {
    quizTitle: string;
    status: 'DRAFT' | 'PUBLISHED';
    totalStudents: number;
    totalSubmissions: number;
    averageScore: number;
    totalQuestions: number;
    totalPoints: number;
}

export interface Submission {
    id: string;
    studentId?: string;
    studentName: string;
    score: number | null;
    status: 'Passed' | 'Failed' | 'Not Submitted';
    // add other necessary fields if in API response
}

export interface QuizOverviewResponse {
    quizStatistics: QuizStatistics;
    submissions: Submission[];
}

export const getQuizOverview = async (quizId: string, page: number = 0, size: number = 6): Promise<QuizOverviewResponse> => {
    const raw = await handleRequest(api.get<unknown>(`api/v1/quiz/QuizOverview/${quizId}?page=${page}&size=${size}`));
    const data = raw as Record<string, unknown>;
    return getRequiredApiResponseKey<QuizOverviewResponse>(
        data?.apiResponse,
        'Quiz Details',
        'quiz overview apiResponse',
    );
};

export const filterQuizzes = async (mentorshipId: string, quizName: string = '', status: string = '', page: number = 0, size: number = 6): Promise<QuizOverviewDtoPageResponse> => {
    const params = new URLSearchParams();
    if (quizName) params.append('quizName', quizName);
    if (status) params.append('status', status);
    params.append('page', page.toString());
    params.append('size', size.toString());

    const raw = await handleRequest(api.get<unknown>(`api/v1/quiz/filter/${mentorshipId}?${params.toString()}`));
    const data = raw as Record<string, unknown>;
    return getRequiredApiResponseKey<QuizOverviewDtoPageResponse>(
        data?.apiResponse,
        'Quizzes',
        'filter quizzes apiResponse',
    );
};

// --- Question APIs ---

export interface Question {
    id: string;
    text: string;
    points: number;
    correctAnswer: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
}

export interface CreateQuestionPayload {
    quizId: string;
    text: string;
    points: number;
    correctAnswer: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
}

export interface UpdateQuestionPayload {
    quizId?: string;
    text?: string;
    points?: number;
    correctAnswer?: string;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
}

export interface QuizQuestionsResponse {
    questions: Question[];
    message: string;
}

export const getQuestionsByQuizId = async (quizId: string): Promise<QuizQuestionsResponse> => {
    const raw = await handleRequest(api.get<unknown>(`api/v1/question/fetch/${quizId}`));
    const data = raw as Record<string, unknown>;
    if (data?.apiResponse && typeof data.apiResponse === 'object') {
        const res = data.apiResponse as Record<string, unknown>;
        const questions = getOptionalApiResponseKey<Question[]>(res, 'Quiz Questions');
        return {
            questions: questions ?? [],
            message: (res['message'] as string) || 'Questions retrieved successfully',
        };
    }
    throw new Error('Invalid response structure');
};

export const createQuestion = async (payload: CreateQuestionPayload): Promise<Question> => {
    const raw = await handleRequest(api.post<unknown>('api/v1/question', payload));
    const data = raw as Record<string, unknown>;
    return getRequiredApiResponseKey<Question>(
        data?.apiResponse,
        'Question Details',
        'create question apiResponse',
    );
};

export const getQuestionById = async (questionId: string): Promise<Question> => {
    const raw = await handleRequest(api.get<unknown>(`api/v1/question/${questionId}`));
    const data = raw as Record<string, unknown>;
    return getRequiredApiResponseKey<Question>(
        data?.apiResponse,
        'Question Details',
        'question details apiResponse',
    );
};

export const updateQuestion = async (questionId: string, payload: UpdateQuestionPayload): Promise<Question> => {
    const raw = await handleRequest(api.patch<unknown>(`api/v1/question/${questionId}`, payload));
    const data = raw as Record<string, unknown>;
    return getRequiredApiResponseKey<Question>(
        data?.apiResponse,
        'Question Details',
        'update question apiResponse',
    );
};

export const deleteQuestion = async (quizId: string, questionId: string): Promise<void> => {
    await handleRequest(api.delete<unknown>(`api/v1/question/${quizId}/${questionId}`));
};

