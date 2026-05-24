// /frontend/app/api.ts

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://100.79.254.18:4000';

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

export const ApiService = {
  // 1. Получить темы для TopicsScreen
  async getTopics(): Promise<QuestionTopic[]> {
    const res = await fetch(`${BASE_URL}/api/questions/topics`);
    if (!res.ok) throw new Error('Ошибка при получении тем');
    return res.json();
  },

  // 2. Получить список всех аудио-сетов
  async getQuestionSets(): Promise<QuestionSetSummary[]> {
    const res = await fetch(`${BASE_URL}/api/questions/sets`);
    if (!res.ok) throw new Error('Ошибка при получении аудио-сетов');
    return res.json();
  },

  // 3. Получить прямую ссылку на MP3 стрим
  getAudioUrl(questionSetId: string): string {
    return `${BASE_URL}/api/questions/${questionSetId}/audio`;
  }
};