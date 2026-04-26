import { useParams } from 'react-router-dom';
import styles from './PublisherPage.module.css';

export default function PublisherPage() {
  const { name } = useParams<{ name: string }>();

  return (
    <div className={styles.page}>
      <h2 className={styles.title}>{name}</h2>
      <p className={styles.subtitle}>Full publisher dashboard — built in Sprint 8.</p>
    </div>
  );
}
