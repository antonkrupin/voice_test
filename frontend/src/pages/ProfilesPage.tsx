import { type FC } from 'react';
import { useProfiles } from '../hooks/useProfiles';

const styles: Record<string, React.CSSProperties> = {
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '14px',
  },
  th: {
    textAlign: 'left',
    padding: '8px 10px',
    borderBottom: '2px solid #374151',
    background: '#1e293b',
    color: '#e2e8f0',
  },
  td: {
    padding: '8px 10px',
    borderBottom: '1px solid #334155',
    color: '#cbd5e1',
  },
  centered: { textAlign: 'center', padding: '40px', color: '#94a3b8' },
  error: {
    color: '#fca5a5',
    background: '#450a0a',
    padding: '12px',
    borderRadius: '6px',
  },
};

const ProfilesPage: FC = () => {
  const { profiles, loading, error } = useProfiles();

  if (loading) {
    return <div style={styles.centered}>⏳ Загрузка профилей...</div>;
  }

  if (error) {
    return <div style={styles.error}>{error}</div>;
  }

  return (
    <div>
      <h3 style={{ color: '#e2e8f0' }}>📋 Профили исследований ({profiles.length})</h3>

      {profiles.length === 0 ? (
        <p style={{ color: '#6b7280' }}>Нет профилей в базе.</p>
      ) : (
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>ID</th>
              <th style={styles.th}>Название</th>
              <th style={styles.th}>Ключевые слова</th>
              <th style={styles.th}>Активен</th>
              <th style={styles.th}>Создан</th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td style={styles.td}>{p.id}</td>
                <td style={styles.td}>{p.name}</td>
                <td style={styles.td}>{p.keywords.join(', ')}</td>
                <td style={styles.td}>{p.isActive ? '✅' : '❌'}</td>
                <td style={styles.td}>
                  {new Date(p.createdAt).toLocaleString('ru-RU')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default ProfilesPage;
