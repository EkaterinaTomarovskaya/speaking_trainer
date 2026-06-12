'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '../components/header';
import { Sidebar } from '../components/sidebar';
import { lightTheme } from '../theme/colors';
import { TOPICS } from '../theme/topics';
import { TopicsScreen } from './TopicScreen';
import { MicCheckScreen } from './MicCheckScreen';
import { InterviewProcess } from './InterviewProcess';
import { InterviewActive } from './InterviewActive';
import { InterviewPrepare } from './InterviewPrepare';
import { InterviewStartTest } from './InterviewStartTest';
import { InterviewRecording } from './InterviewRecording';
import { FinishScreen } from './FinishScreen';
import { UnderDevelopmentScreen } from './UnderDevelopmentScreen';
import { AuthScreen } from './LoginScreen';
import { RegisterScreen } from './RegisterScreen';
import { InterviewResultsScreen } from './InterviewResultsScreen';
import { InterviewQuestionResultScreen } from './InterviewQuestionResultScreen';
import { ApiService, UserProfile } from '../api/api';

type Screen =
  | 'topics'
  | 'mic-check'
  | 'auth'
  | 'register'
  | 'countdown'
  | 'interview'
  | 'prepare'
  | 'starttest'
  | 'recording'
  | 'finish'
  | 'results'
  | 'question-result';

const NO_SCROLL_SCREENS: Screen[] = [
  'mic-check',
  'countdown',
  'interview',
  'prepare',
  'auth',
  'register',
];

const INTERNAL_SCROLL_SCREENS: Screen[] = ['mic-check'];

function getColumnsCount(width: number): number {
  if (width < 900) return 1;
  if (width < 1300) return 2;
  return 3;
}

interface ScreenProps {
  selectedTopic: string;
  colors: typeof lightTheme;
  isMobile: boolean;
  columns: number;
  searchQuery: string;
  filteredTopics: typeof TOPICS;
  answerIds: string[];
  resultQuestionIndex: number;
  onSearchChange: (q: string) => void;
  navigateTo: (step: Screen, topic?: string) => void;
  setSelectedTopic: (t: string) => void;
  setAnswerIds: (ids: string[]) => void;
  setResultQuestionIndex: (index: number) => void;
  onAuthSuccess: () => void;
}

function renderScreen(screen: Screen, p: ScreenProps) {
  switch (screen) {
    case 'topics':
      return (
        <TopicsScreen
          filteredTopics={p.filteredTopics}
          searchQuery={p.searchQuery}
          onSearchChange={p.onSearchChange}
          onCardClick={(id) => p.navigateTo('mic-check', id)}
          colors={p.colors}
          isMobile={p.isMobile}
          columns={p.columns}
        />
      );

    case 'mic-check':
      return (
        <MicCheckScreen
          onBack={() => p.navigateTo('topics')}
          colors={p.colors}
          selectedTopicTitle={p.selectedTopic}
          onSelectTopic={p.setSelectedTopic}
          onSuccess={() => p.navigateTo('countdown')}
        />
      );

    case 'countdown':
      return (
        <InterviewProcess
          colors={p.colors}
          topicTitle={p.selectedTopic}
          onFinish={() => p.navigateTo('interview')}
        />
      );

    case 'interview':
      return (
        <InterviewActive
          colors={p.colors}
          onFinish={() => p.navigateTo('topics', '')}
          onPrepare={() => p.navigateTo('prepare')}
        />
      );

    case 'prepare':
      return (
        <InterviewPrepare
          colors={p.colors}
          topicTitle={p.selectedTopic}
          onFinish={() => p.navigateTo('starttest', '')}
        />
      );

    case 'starttest':
      return (
        <InterviewStartTest
          colors={p.colors}
          topicTitle={p.selectedTopic}
          onFinish={() => p.navigateTo('recording')}
        />
      );

    case 'recording':
      return (
        <InterviewRecording
          colors={p.colors}
          onFinish={() => p.navigateTo('finish')}
          onAnswersReady={(ids) => {
            p.setAnswerIds(ids);
            sessionStorage.setItem('answerIds', JSON.stringify(ids));
          }}
          questionNumber={1}
          topicTitle={p.selectedTopic}
        />
      );

    case 'finish':
      return (
        <FinishScreen
          colors={p.colors}
          topicTitle={p.selectedTopic}
          onShowResults={() => p.navigateTo('results')}
          onGoHome={() => p.navigateTo('topics', '')}
        />
      );

    case 'results':
      return (
        <InterviewResultsScreen
          colors={p.colors}
          topicTitle={p.selectedTopic}
          onNext={() => {
            p.setResultQuestionIndex(0);
            p.navigateTo('question-result');
          }}
        />
      );

    case 'question-result': {
      return (
        <InterviewQuestionResultScreen
          colors={p.colors}
          answerIds={p.answerIds}
          onBack={() => p.navigateTo('results')}
          onNext={() => p.navigateTo('topics')}
        />
      );
    }

    case 'auth':
      return (
        <AuthScreen
          colors={p.colors}
          onLoginSuccess={p.onAuthSuccess}
          onNavigateToRegister={() => p.navigateTo('register')}
        />
      );

    case 'register':
      return (
        <RegisterScreen
          colors={p.colors}
          onRegisterSuccess={p.onAuthSuccess}
          onNavigateToLogin={() => p.navigateTo('auth')}
        />
      );

    default:
      return null;
  }
}

export default function InterviewMainScreen() {
  const colors = lightTheme;
  const router = useRouter();
  const searchParams = useSearchParams();

  const [currentScreen, setCurrentScreen] = useState<Screen>('topics');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [activeTask, setActiveTask] = useState(3);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [answerIds, setAnswerIds] = useState<string[]>([]);
  const [resultQuestionIndex, setResultQuestionIndex] = useState(0);

  const [backendTopics, setBackendTopics] = useState<typeof TOPICS>(TOPICS);

  const [columns, setColumns] = useState(3);
  const [isMobile, setIsMobile] = useState(false);
  const [isSmall, setIsSmall] = useState(false);

  const navigateTo = useCallback(
    (step: Screen, topic?: string) => {
      const targetTopic = topic !== undefined ? topic : selectedTopic;
      const params = new URLSearchParams({
        step,
        task: String(activeTask),
      });

      if (targetTopic) params.set('topic', targetTopic);
      router.push(`?${params.toString()}`);
    },
    [activeTask, router, selectedTopic]
  );

  const handleAuthSuccess = useCallback(async () => {
    try {
      const profile = await ApiService.getMe();
      setUser(profile);
    } catch (error) {
      console.error('Не удалось получить профиль:', error);
    }

    navigateTo('topics');
  }, [navigateTo]);

  const handleLogout = useCallback(() => {
    ApiService.logout();
    setUser(null);
    navigateTo('topics', '');
  }, [navigateTo]);

  useEffect(() => {
    async function loadTopics() {
      try {
        const data = await ApiService.getTopics();

        if (data && data.length > 0) {
          const mapped = data.map((t) => ({
            title: t.title,
            img: `/asserts/${t.title}.jpg`,
            desc: 'EGE Speaking Practice Topic',
          }));

          setBackendTopics(mapped);
        }
      } catch (error) {
        console.error('Ошибка запроса тем, используем локальный запасной вариант:', error);
      }
    }

    loadTopics();
  }, []);

  useEffect(() => {
    async function loadUser() {
      if (!ApiService.getToken()) return;

      try {
        const profile = await ApiService.getMe();
        setUser(profile);
      } catch (error) {
        ApiService.logout();
        setUser(null);
      }
    }

    loadUser();
  }, []);

  useEffect(() => {
    const step = (searchParams.get('step') as Screen) || 'topics';
    const topic = searchParams.get('topic') || '';
    const task = Number(searchParams.get('task') || '3');

    setCurrentScreen(step);
    setSelectedTopic(topic);
    setActiveTask(task);
  }, [searchParams]);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;

      setColumns(getColumnsCount(width));
      setIsSmall(width < 1024);
      setIsMobile(width < 600);

      if (width >= 1024) {
        setIsSidebarOpen(false);
      }
    };

    handleResize();

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const shouldLock = NO_SCROLL_SCREENS.includes(currentScreen);
    const overflowValue = shouldLock ? 'hidden' : '';

    document.documentElement.style.overflowY = overflowValue;
    document.body.style.overflowY = overflowValue;

    return () => {
      document.documentElement.style.overflowY = '';
      document.body.style.overflowY = '';
    };
  }, [currentScreen]);

  const handleSidebarTaskSelect = useCallback(
    (id: number) => {
      setActiveTask(id);

      if (id === 3) {
        router.push('?step=topics&task=3');
      } else {
        router.push(`?task=${id}`);
      }

      if (window.innerWidth < 1024) {
        setIsSidebarOpen(false);
      }
    },
    [router]
  );

  const filteredTopics = useMemo(() => {
    return backendTopics.filter((t) =>
      t.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery, backendTopics]);

  const noScroll = NO_SCROLL_SCREENS.includes(currentScreen);
  const internalScroll = INTERNAL_SCROLL_SCREENS.includes(currentScreen);

  const screenProps: ScreenProps = {
    selectedTopic,
    colors,
    isMobile,
    columns,
    searchQuery,
    filteredTopics,
    answerIds,
    resultQuestionIndex,
    onSearchChange: setSearchQuery,
    navigateTo,
    setSelectedTopic,
    setAnswerIds,
    setResultQuestionIndex,
    onAuthSuccess: handleAuthSuccess,
  };

  return (
    <div 
      className={`flex flex-col min-h-screen bg-[#EAF5FF] font-sans ${
        noScroll ? 'h-screen overflow-hidden' : ''
      }`}
    >
      <Header
        colors={colors}
        user={user}
        onLoginClick={() => navigateTo('auth')}
        onRegisterClick={() => navigateTo('register')}
        onLogoutClick={handleLogout}
      />

      <div className={`flex flex-1 w-full relative ${noScroll ? 'overflow-hidden min-h-0' : ''}`}>
        <div
          className={`z-[1001] bg-[#F8FAFC] ${
            isSmall 
              ? 'fixed top-0 left-0 bottom-0 shadow-[10px_0_20px_rgba(0,0,0,0.1)]' 
              : 'relative'
          } ${isSmall && !isSidebarOpen ? 'hidden' : ''}`}
        >
          <Sidebar
            colors={colors}
            activeTask={activeTask}
            onSelectTask={handleSidebarTaskSelect}
          />
        </div>

        {isSmall && isSidebarOpen && (
          <div className="fixed inset-0 bg-black/30 z-[1000]" onClick={() => setIsSidebarOpen(false)} />
        )}

        {isSmall && (
          <button
            className="fixed bottom-5 left-5 z-[1002] padding px-5 py-3 bg-[#1D3551] text-white border-none rounded-[30px] cursor-pointer text-base font-semibold shadow-[0_4px_15px_rgba(0,0,0,0.2)]"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            aria-label={isSidebarOpen ? 'Закрыть меню' : 'Открыть меню'}
          >
            {isSidebarOpen ? '✕' : '☰ Меню'}
          </button>
        )}

        <main
          className={`flex-1 transition-opacity duration-200 min-w-0 ${
            isMobile ? 'px-[10px] py-[10px]' : 'px-[20px] py-[25px]'
          } ${internalScroll ? 'overflow-y-auto flex flex-col min-h-0' : ''} ${
            !internalScroll && noScroll ? 'overflow-hidden flex flex-col min-h-0' : ''
          }`}
        >
          {currentScreen === 'auth' || currentScreen === 'register' ? (
            renderScreen(currentScreen, screenProps)
          ) : activeTask !== 3 ? (
            <UnderDevelopmentScreen taskNumber={activeTask} />
          ) : (
            renderScreen(currentScreen, screenProps)
          )}
        </main>
      </div>
    </div>
  );
}