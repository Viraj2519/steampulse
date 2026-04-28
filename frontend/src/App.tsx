import { Outlet } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from './hooks/useTheme';
import styles from './App.module.css';

export default function App() {
  const { theme, toggle } = useTheme();

  return (
    <>
      <div className={styles.bg} aria-hidden="true">
        <motion.div
          className={styles.blob1}
          animate={{ x: [0, 80, 140, 60, 0], y: [0, 60, 20, 100, 0], opacity: [0.75, 1, 0.85, 1, 0.75] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className={styles.blob2}
          animate={{ x: [0, -70, -130, -50, 0], y: [0, 80, 20, -60, 0], opacity: [0.70, 1, 0.80, 1, 0.70] }}
          transition={{ duration: 28, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className={styles.blob3}
          animate={{ x: [0, 60, -50, 30, 0], y: [0, -90, -50, 40, 0], opacity: [0.65, 1, 0.75, 1, 0.65] }}
          transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className={styles.blob4}
          animate={{ x: [0, -90, -40, 20, 0], y: [0, 70, 30, -50, 0], opacity: [0.60, 0.95, 0.70, 0.95, 0.60] }}
          transition={{ duration: 32, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className={styles.grid} />
        <div className={styles.vignette} />
      </div>

      <motion.button
        className={styles.themeToggle}
        onClick={toggle}
        whileHover={{ scale: 1.12 }}
        whileTap={{ scale: 0.90 }}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={theme}
            initial={{ rotate: -60, opacity: 0, scale: 0.6 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 60, opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            style={{ display: 'inline-flex', lineHeight: 1 }}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </motion.span>
        </AnimatePresence>
      </motion.button>

      <div className={styles.root}>
        <Outlet />
      </div>
    </>
  );
}
