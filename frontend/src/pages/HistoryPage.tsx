import { type FC } from 'react';
import { useHistory } from '../hooks/useHistory';

const styles: Record<string, React.CSSProperties> = {
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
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
  pageBtn: {
    padding: '6px 14px',
    borderRadius: '6px',
    border: '1px solid #4b5563',
    background: '#1f2937',
    color: '#e2e8f0',
    cursor: 'pointer',
    fontSize: '13px',
  },
};

const HistoryPage: FC = () => {
  const { items, pagination, page, loading, error, setPage } = useHistory();

  if (loading) {
    return <div style={styles.centered}>⏳ Загрузка истории...</div>;
  }

  if (error) {
    return <div style={styles.error}>{error}</div>;
  }

  return (
    <div>
      <h3 style={{ color: '#e2e8f0' }}>📜 История распознаваний</h3>

      {items.length === 0 ? (
        <p style={{ color: '#6b7280' }}>История пуста.</p>
      ) : (
        <>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>ID</th>
                <th style={styles.th}>Профиль</th>
                <th style={styles.th}>ФИО пациента</th>
                <th style={styles.th}>Статус</th>
                <th style={styles.th}>Текст речи</th>
                <th style={styles.th}>Патология</th>
                <th style={styles.th}>Время ответа</th>
                <th style={styles.th}>Дата</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={styles.td}>{item.id}</td>
                  <td style={styles.td}>{item.profileName || '—'}</td>
                  <td style={styles.td}>{item.patientName || '—'}</td>
                  <td style={styles.td}>
                    <span
                      style={{
                        color: item.status === 'success' ? '#4ade80' : '#f87171',
                        fontWeight: 'bold',
                      }}
                    >
                      {item.status === 'success' ? '✅ Успех' : '❌ Ошибка'}
                    </span>
                  </td>
                  <td
                    style={{
                      ...styles.td,
                      maxWidth: '200px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap' as const,
                    }}
                  >
                    {item.speechText}
                  </td>
                  <td style={styles.td}>{item.pathology || '—'}</td>
                  <td style={styles.td}>{item.responseTimeMs} мс</td>
                  <td style={styles.td}>
                    {new Date(item.createdAt).toLocaleString('ru-RU')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Пагинация */}
          {pagination && pagination.totalPages > 1 && (
            <div
              style={{
                display: 'flex',
                gap: '6px',
                justifyContent: 'center',
                marginTop: '16px',
                flexWrap: 'wrap',
              }}
            >
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page <= 1}
                style={styles.pageBtn}
              >
                ← Назад
              </button>
              <span style={{ color: '#94a3b8', padding: '6px 10px' }}>
                {pagination.page} / {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
                disabled={page >= pagination.totalPages}
                style={styles.pageBtn}
              >
                Вперед →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default HistoryPage;
