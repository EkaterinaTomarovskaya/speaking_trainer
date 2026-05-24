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
import { AuthScreen } from './AuthScreen'; 
import { RegisterScreen } from './RegisterScreen';
import styles from './InterviewMainScreen.module.css';
import { ApiService } from '../app/api'; // Импортируем созданный вами сервис

type Screen = 'topics' | 'mic-check' | 'auth' | 'register' | 'countdown' | 'interview' | 'prepare' | 'starttest' | 'recording' | 'finish';

const NO_SCROLL_SCREENS: Screen[] = ['mic-check', 'countdown', 'interview', 'prepare', 'auth', 'register'];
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
  onSearchChange: (q: string) => void;
  navigateTo: (step: Screen, topic?: string) => void;
  setSelectedTopic: (t: string) => void;
}

function renderScreen(screen: Screen, p: ScreenProps) {
  switch (screen) {
    case 'topics':
      return (
        <TopicsScreen
          filteredTopics={p.filteredTopics}
          searchQuery={p.searchQuery}
          onSearchChange={p.onSearchChange}
          onCardClick={(title) => p.navigateTo('mic-check', title)}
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
        <InterviewProcess colors={p.colors} topicTitle={p.selectedTopic} onFinish={() => p.navigateTo('interview')} />
      );
    case 'interview':
      return (
        <InterviewActive colors={p.colors} onFinish={() => p.navigateTo('topics', '')} onPrepare={() => p.navigateTo('prepare')} />
      );
    case 'prepare':
      return (
        <InterviewPrepare colors={p.colors} onFinish={() => p.navigateTo('starttest', '')} />
      );
    case 'starttest':
      return (
        <InterviewStartTest colors={p.colors} topicTitle={p.selectedTopic} onFinish={() => p.navigateTo('recording')} />
      );
    case 'recording':
      return (
        <InterviewRecording colors={p.colors} onFinish={() => p.navigateTo('finish')} questionNumber={1} />
      );
    case 'finish':
      return (
        <FinishScreen
          colors={p.colors}
          topicTitle={p.selectedTopic}
          onShowResults={() => p.navigateTo('topics')}
          onGoHome={() => p.navigateTo('topics', '')}
        />
      );
    case 'auth':
      return (
        <AuthScreen
          colors={p.colors}
          onLoginSuccess={() => p.navigateTo('topics')}
          onNavigateToRegister={() => p.navigateTo('register')} // Теперь переключает на регистрацию
        />
      );
    case 'register':
      return (
        <RegisterScreen
          colors={p.colors}
          onRegisterSuccess={() => p.navigateTo('topics')}
          onNavigateToLogin={() => p.navigateTo('auth')} // Переключает обратно на логин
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

  // Основные состояния экрана
  const [currentScreen, setCurrentScreen] = useState<Screen>('topics');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [activeTask, setActiveTask] = useState(3);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const [backendTopics, setBackendTopics] = useState<typeof TOPICS>(TOPICS);

  const [columns, setColumns] = useState(3);
  const [isMobile, setIsMobile] = useState(false);
  const [isSmall, setIsSmall] = useState(false);

  useEffect(() => {
    async function loadTopics() {
      try {
        const data = await ApiService.getTopics();
        if (data && data.length > 0) {
          const mapped = data.map((t) => ({
            title: t.title,
            img: '/asserts/default_topic.png',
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

  // Управление блокировкой скролла страницы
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

  const navigateTo = (step: Screen, topic?: string) => {
    const targetTopic = topic !== undefined ? topic : selectedTopic;
    const params = new URLSearchParams({ step, task: activeTask as any }); 
    
    if (targetTopic) params.set('topic', targetTopic);
    router.push(`?${params.toString()}`);
  };

  // Клик по заданию
  const handleSidebarTaskSelect = useCallback((id: number) => {
    setActiveTask(id);
    if (id === 3) {
      router.push('?step=topics&task=3');
    } else {
      router.push(`?task=${id}`);
    }
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  }, [router]);

  // Фильтрация тем по поисковому запросу
  const filteredTopics = useMemo(() => {
    return backendTopics.filter((t) => t.title.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [searchQuery, backendTopics]);

  const noScroll = NO_SCROLL_SCREENS.includes(currentScreen);
  const internalScroll = INTERNAL_SCROLL_SCREENS.includes(currentScreen);

  return (
    <div className={styles.pageWrapper} data-no-scroll={noScroll}>
      <Header 
        colors={colors} 
        onLoginClick={() => navigateTo('auth')} 
        onRegisterClick={() => navigateTo('register')} 
      />

      <div className={styles.layout} data-no-scroll={noScroll}>
        <div
          className={styles.sidebarContainer}
          data-hidden={isSmall && !isSidebarOpen}
          data-mobile={isSmall}
        >
          <Sidebar
            colors={colors}
            activeTask={activeTask}
            onSelectTask={handleSidebarTaskSelect}
          />
        </div>

        {isSmall && isSidebarOpen && (
          <div className={styles.overlay} onClick={() => setIsSidebarOpen(false)} />
        )}

        {isSmall && (
          <button
            className={styles.burgerBtn}
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            aria-label={isSidebarOpen ? 'Закрыть меню' : 'Открыть меню'}
          >
            {isSidebarOpen ? '✕' : '☰ Меню'}
          </button>
        )}

        <main
          className={styles.main}
          data-mobile={isMobile}
          data-internal-scroll={internalScroll}
          data-no-scroll={!internalScroll && noScroll}
        >
          {/* Рендерим auth или register на любом экране */}
          {currentScreen === 'auth' || currentScreen === 'register' ? (
            renderScreen(currentScreen, {
              selectedTopic,
              colors,
              isMobile,
              columns,
              searchQuery,
              filteredTopics,
              onSearchChange: setSearchQuery,
              navigateTo,
              setSelectedTopic,
            })
          ) : activeTask !== 3 ? (
            <UnderDevelopmentScreen taskNumber={activeTask} />
          ) : (
            renderScreen(currentScreen, {
              selectedTopic,
              colors,
              isMobile,
              columns,
              searchQuery,
              filteredTopics,
              onSearchChange: setSearchQuery,
              navigateTo,
              setSelectedTopic,
            })
          )}
        </main>
      </div>
    </div>
  );
}