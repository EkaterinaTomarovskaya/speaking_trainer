'use client';

import React, { useState } from 'react';
import { ThemeColors } from '../theme/colors';
import { whiteSheetStyle } from './ScreenHeader';
import s from './AuthScreen.module.css';

interface AuthScreenProps {
  colors: ThemeColors;
  onLoginSuccess: () => void;
  onNavigateToRegister: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  colors,
  onLoginSuccess,
  onNavigateToRegister,
}) => {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!login || !password) return;
    
    try {
      setLoading(true);
      const response = await fetch('http://localhost:8000/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: login,
          password: password,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || 'Неверный логин или пароль');
      }

      const data = await response.json();
      
      // Сохраняем полученный access_token в localStorage
      if (data.access_token) {
        localStorage.setItem('token', data.access_token);
      }

      onLoginSuccess();
    } catch (err: any) {
      alert(err.message || 'Ошибка авторизации');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={whiteSheetStyle}>
      <div className={s.container}>
        <div className={s.authCard}>
          <div className={s.logoIcon}>:)</div>
          
          <h2 className={s.title}>Авторизация</h2>

          <form className={s.form} onSubmit={handleSubmit}>
            <div className={s.inputGroup}>
              <label className={s.label}>Логин *</label>
              <input
                type="text"
                placeholder="login"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                className={s.input}
                disabled={loading}
                required
              />
            </div>

            <div className={s.inputGroup}>
              <label className={s.label}>Пароль *</label>
              <input
                type="password"
                placeholder="******"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={s.input}
                disabled={loading}
                required
              />
            </div>

            <button
              type="submit"
              className={s.submitBtn}
              style={{ backgroundColor: colors.button || '#3b82f6' }}
              disabled={loading}
            >
              {loading ? 'Вход...' : 'Войти'}
            </button>
          </form>

          <button 
            type="button" 
            className={s.registerBtn}
            onClick={onNavigateToRegister}
            disabled={loading}
          >
            Зарегистрироваться
          </button>
        </div>
      </div>
    </div>
  );
};