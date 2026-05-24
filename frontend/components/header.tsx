'use client';
import React from 'react';
import { ThemeColors } from '../theme/colors';
import styles from './header.module.css';

interface HeaderProps {
  colors: ThemeColors;
  onLoginClick: () => void;
  onRegisterClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ colors, onLoginClick, onRegisterClick }) => {
  return (
    <header
      className={styles.header}
      style={{ '--header-bg': colors.headerBg } as React.CSSProperties}
    >
      <div className={styles.logo}>Logo :)</div>
      <nav className={styles.nav}>
        <button className={styles.navLink} onClick={onLoginClick}>Войти</button>
        <button className={styles.navLink} onClick={onRegisterClick}>Регистрация</button>
      </nav>
    </header>
  );
};