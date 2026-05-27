'use client';

import React from 'react';
import { ThemeColors } from '../theme/colors';
import { UserProfile } from '../api/api';
import styles from './header.module.css';

interface HeaderProps {
  colors: ThemeColors;
  user?: UserProfile | null;
  onLoginClick: () => void;
  onRegisterClick: () => void;
  onLogoutClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  colors,
  user,
  onLoginClick,
  onRegisterClick,
  onLogoutClick,
}) => {
  const avatarLetter = user?.username?.[0]?.toUpperCase() || '?';

  return (
    <header
      className={styles.header}
      style={{ '--header-bg': colors.headerBg } as React.CSSProperties}
    >
      <div className={styles.logo}>Logo :)</div>
      <nav className={styles.nav}>
        {user ? (
          <div className={styles.userBox}>
            <div className={styles.avatar}>{avatarLetter}</div>

            <button className={styles.navLink} onClick={onLogoutClick}>
              Выйти
            </button>
          </div>
        ) : (
          <>
            <button className={styles.navLink} onClick={onLoginClick}>
              Войти
            </button>
            <button className={styles.navLink} onClick={onRegisterClick}>
              Регистрация
            </button>
          </>
        )}
      </nav>
    </header>
  );
};