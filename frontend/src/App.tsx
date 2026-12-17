import { type FC } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import ProfilesPage from './pages/ProfilesPage';
import HistoryPage from './pages/HistoryPage';

interface Tab {
  to: string;
  label: string;
}

const TABS: Tab[] = [
  { to: '/profiles', label: '📋 Профили' },
  { to: '/history', label: '📜 История' },
];

const App: FC = () => {
  return (
    <div
      style={{
        fontFamily: 'sans-serif',
        maxWidth: '960px',
        margin: '20px auto',
        padding: '0 20px',
      }}
    >
      <h2 style={{ marginBottom: '16px', color: '#f1f5f9' }}>🏥 Медицинский голосовой ассистент</h2>

      {/* Таб-навигация */}
      <div
        style={{
          display: 'flex',
          gap: '4px',
          marginBottom: '24px',
          borderBottom: '2px solid #334155',
          paddingBottom: '4px',
        }}
      >
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            style={({ isActive }) => ({
              padding: '10px 20px',
              borderRadius: '8px 8px 0 0',
              border: 'none',
              cursor: 'pointer',
              fontWeight: isActive ? 'bold' : 'normal',
              background: isActive ? '#1e293b' : 'transparent',
              color: isActive ? '#e2e8f0' : '#94a3b8',
              fontSize: '15px',
              transition: 'all 0.2s',
              textDecoration: 'none',
            })}
          >
            {tab.label}
          </NavLink>
        ))}
      </div>

      {/* Контент вкладок */}
      <Routes>
        <Route path="/" element={<Navigate to="/profiles" replace />} />
        <Route path="/profiles" element={<ProfilesPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to="/profiles" replace />} />
      </Routes>
    </div>
  );
};

export default App;
