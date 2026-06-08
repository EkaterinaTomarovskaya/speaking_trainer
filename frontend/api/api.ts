export const BASE_URL = 'http://100.79.254.18:4000';

export const API_ENDPOINTS = {
  AUTH: {
    REGISTER: '/api/auth/register',
    LOGIN: '/api/auth/login',
    ME: '/api/auth/me',
  },
  QUESTIONS: {
    TOPICS: '/api/questions/topics',
    SETS: '/api/questions/sets',
    DETAIL: (id: string) => `/api/questions/${id}`,
    AUDIO: (id: string) => `/api/questions/${id}/audio`,
  },
  ANSWERS: {
    UPLOAD: '/api/answers',
    DETAIL: (id: string) => `/api/answers/${id}`,
  },
  FEEDBACK: {
    BY_ANSWER: (answerId: string) => `/api/feedback/answers/${answerId}`,
  },
  SYSTEM: {
    STATUS: '/api/status',
    HEALTH: '/health',
    LIVE: '/health/live',
  },
} as const;

const TOKEN_KEY = 'token';

export interface RegisterRequest {
  username: string;
  password: string;
  confirm_password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface UserProfile {
  username: string;
}

export interface QuestionTopic {
  id: string;
  title: string;
}

export interface QuestionSetSummary {
  id: string;
  task_type: string;
  topic_id: string;
  topic: string;
  intro: string;
  audio_url: string;
}

export interface QuestionTiming {
  id: string;
  starts_at_seconds: number;
  answer_starts_at_seconds: number;
}

export interface QuestionSetDetail extends QuestionSetSummary {
  question_timings: QuestionTiming[];
}

export interface AnswerResponse {
  id: string;
  user_id: string;
  question_set_id: string;
  question_id?: string | null;
  audio_object_key: string;
  audio_content_type: string;
  audio_size_bytes: number;
  transcription?: string | null;
  status: string;
  created_at: string;
}

export interface FeedbackCriterion {
  title: string;
  score: number;
  max_score: number;
  comment: string;
}

export interface FeedbackResponse {
  answer_id: string;
  question_id: string;
  question_number: number;
  question_text: string;
  transcription: string;
  total_score: number;
  max_score: number;
  criteria: {
    communication: FeedbackCriterion;
    organization: FeedbackCriterion;
    language: FeedbackCriterion;
  };
  recommendations: string[];
}

export interface UploadAnswerParams {
  audio: Blob | File;
  question_set_id: string;
  question_id?: string;
  transcription?: string;
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

function saveToken(token: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TOKEN_KEY, token);
}

function removeToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEY);
}

function buildUrl(path: string): string {
  if (path.startsWith('http')) return path;
  return `${BASE_URL}${path}`;
}

function getErrorMessage(errorData: any, fallback: string): string {
  const detail = errorData?.detail;

  if (typeof detail === 'string') return detail;

  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg || item?.message)
      .filter(Boolean)
      .join(', ') || fallback;
  }

  return detail?.msg || detail?.message || fallback;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    const response = await fetch(buildUrl(endpoint), {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(getErrorMessage(errorData, `Ошибка сервера: ${response.status}`));
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  } catch (networkError) {
    // Перехватываем, когда бэк выключен
    console.warn(`Сеть недоступна при запросе к ${endpoint}. Используется offline-режим.`);
    
    // Возвращаем пустые структуры в зависимости от того что ожидает фронтенд
    if (endpoint.endsWith('topics') || endpoint.endsWith('sets')) {
      return [] as unknown as T;
    }
    return null as unknown as T;
  }
}

export const ApiService = {
  getToken,
  saveToken,
  removeToken,

  async register(data: RegisterRequest): Promise<TokenResponse> {
    const response = await request<TokenResponse>(API_ENDPOINTS.AUTH.REGISTER, {
      method: 'POST',
      body: JSON.stringify(data),
    });

    saveToken(response.access_token);
    return response;
  },

  async login(data: LoginRequest): Promise<TokenResponse> {
    const response = await request<TokenResponse>(API_ENDPOINTS.AUTH.LOGIN, {
      method: 'POST',
      body: JSON.stringify(data),
    });

    saveToken(response.access_token);
    return response;
  },

  async getMe(): Promise<UserProfile> {
    return request<UserProfile>(API_ENDPOINTS.AUTH.ME);
  },

  logout(): void {
    removeToken();
  },

  async getTopics(): Promise<QuestionTopic[]> {
    try {
      return await request<QuestionTopic[]>(API_ENDPOINTS.QUESTIONS.TOPICS);
    } catch (error) {
      console.error('Ошибка getTopics:', error);
      return [];
    }
  },

  async getQuestionSets(): Promise<QuestionSetSummary[]> {
    try {
      return await request<QuestionSetSummary[]>(API_ENDPOINTS.QUESTIONS.SETS);
    } catch (error) {
      console.error('Ошибка getQuestionSets:', error);
      return [];
    }
  },

  async getQuestionSetDetail(id: string): Promise<QuestionSetDetail | null> {
    try {
      return await request<QuestionSetDetail>(API_ENDPOINTS.QUESTIONS.DETAIL(id));
    } catch (error) {
      console.error('Ошибка getQuestionSetDetail:', error);
      return null;
    }
  },

  getAudioUrl(questionSetId: string): string {
    return buildUrl(API_ENDPOINTS.QUESTIONS.AUDIO(questionSetId));
  },

  getAudioUrlFromPath(audioUrl: string): string {
    return buildUrl(audioUrl);
  },

  async uploadAnswer(params: UploadAnswerParams): Promise<AnswerResponse> {
    const formData = new FormData();

    formData.append('audio', params.audio);
    formData.append('question_set_id', params.question_set_id);

    if (params.question_id) {
      formData.append('question_id', params.question_id);
    }

    if (params.transcription) {
      formData.append('transcription', params.transcription);
    }

    return request<AnswerResponse>(API_ENDPOINTS.ANSWERS.UPLOAD, {
      method: 'POST',
      body: formData,
    });
  },

  async getAnswer(answerId: string): Promise<AnswerResponse> {
    return request<AnswerResponse>(API_ENDPOINTS.ANSWERS.DETAIL(answerId));
  },

  async getFeedbackByAnswer(answerId: string): Promise<FeedbackResponse> {
    return request<FeedbackResponse>(API_ENDPOINTS.FEEDBACK.BY_ANSWER(answerId));
  },

  async getStatus(): Promise<string> {
    return request<string>(API_ENDPOINTS.SYSTEM.STATUS);
  },

  async getHealth(): Promise<string> {
    return request<string>(API_ENDPOINTS.SYSTEM.HEALTH);
  },

  async getLiveHealth(): Promise<string> {
    return request<string>(API_ENDPOINTS.SYSTEM.LIVE);
  },

  async getQuestionSetByTopicId(topicId: string): Promise<QuestionSetDetail | null> {
  try {
    const sets = await ApiService.getQuestionSets();
    const found = sets.find((s) => s.topic_id === topicId);
    if (!found) return null;
    return await ApiService.getQuestionSetDetail(found.id);
  } catch (error) {
    console.error('Ошибка getQuestionSetByTopicId:', error);
    return null;
  }
},
};