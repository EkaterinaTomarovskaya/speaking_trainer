'use client';
import React from 'react';
import { ThemeColors } from '../theme/colors';
import styles from './sidebar.module.css';

const HomeIcon = "/asserts/Home.png";
const ExerciseIcon = "/asserts/Exercise.png";
const MockExamIcon = "/asserts/MockExam.png";

interface SidebarProps {
  colors: ThemeColors;
  activeTask?: number;
  onSelectTask?: (id: number) => void;
}

const TASKS = [1, 2, 3, 4];

export const Sidebar: React.FC<SidebarProps> = ({
  colors,
  activeTask = 3,
  onSelectTask,
}) => {
  const cssVars = {
    '--border-color': colors.border,
    '--sidebar-active-bg': colors.sidebarActiveBg,
    '--active-text': colors.activeText,
  } as React.CSSProperties;

  return (
    <aside className={styles.sidebar} style={cssVars}>
      <nav className={styles.nav}>

        <div className={styles.menuItem}>
          <img src={HomeIcon} alt="Главная" className={styles.icon} />
          <span className={styles.menuItemLabel}>Главная</span>
        </div>

        <div className={styles.divider} />

        <div className={styles.menuItem}>
          <img src={ExerciseIcon} alt="По заданиям" className={styles.icon} />
          <span className={styles.menuItemLabel} data-active="true">
            По заданиям
          </span>
        </div>

        <div className={styles.subList}>
          <div className={styles.verticalLine} />
          {TASKS.map((id) => {
            const isActive = id === activeTask;
            return (
              <div
                key={id}
                className={styles.subItem}
                onClick={() => onSelectTask?.(id)}
              >
                <div className={styles.dot} data-active={isActive} />
                <div className={styles.subItemLabel} data-active={isActive}>
                  Задание {id}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.menuItem}>
          <img src={MockExamIcon} alt="Пробный экзамен" className={styles.icon} />
          <span className={styles.menuItemLabel}>Пробный экзамен</span>
        </div>

        <div className={styles.divider} />
      </nav>
    </aside>
  );
};