import { useState, useRef, type FC, type FormEvent } from 'react';
import ProfilesPage from './pages/ProfilesPage';
import HistoryPage from './pages/HistoryPage';

interface Tab {
  key: 'voice' | 'profiles' | 'history';
  label: string;
}

const TABS: Tab[] = [
  { key: 'voice', label: '🎙 Голосовой парсер' },
  { key: 'profiles', label: '📋 Профили' },
  { key: 'history', label: '📜 История' },
];

interface FillProtocolResponse {
  success: boolean;
  data?: {
    researchResults: string;
    resolution: string;
  };
  error?: string;
}

const App: FC = () => {
  const [activeTab, setActiveTab] = useState<Tab['key']>('voice');

  const [isRecording, setIsRecording] = useState(false);
  const [statusLog, setStatusLog] = useState('Ожидание...');
  const [rawText, setRawText] = useState('');
  const [jsonResult, setJsonResult] = useState<FillProtocolResponse['data'] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const recognitionRef = useRef<InstanceType<typeof SpeechRecognition> | null>(null);

  const sendToQwen = async (textToSend: string): Promise<void> => {
    if (!textToSend.trim()) {
      setError('Текст пустой — нечего отправлять в Qwen3.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/fill-protocol', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          speechText: textToSend,
          researchTemplate: '',
          resolutionTemplate: '',
        }),
      });

      const data: FillProtocolResponse = await res.json();

      if (data.success) {
        setJsonResult(data.data ?? null);
      } else {
        setError(data.error || 'Ошибка сервера');
      }
    } catch (err: unknown) {
      setError(`Нет связи с сервером: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  const startRecording = (): void => {
    const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionApi) {
      setError('Браузер не поддерживает Web Speech API.');
      return;
    }

    setError('');
    setJsonResult(null);
    setRawText('');
    setStatusLog('Запуск микрофона...');

    const recognition = new SpeechRecognitionApi();
    recognition.lang = 'ru-RU';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onaudiostart = (): void => {
      setStatusLog('🟢 Микрофон активен, звук идет...');
    };

    recognition.onspeechstart = (): void => {
      setStatusLog('🗣️ Речь обнаружена, распознаю...');
    };

    recognition.onresult = (event: SpeechRecognitionEvent): void => {
      let fullText = '';

      for (let i = 0; i < event.results.length; ++i) {
        const alternative = event.results[i].item(0);

        if (alternative) {
          fullText += alternative.transcript;
        }
      }

      setRawText(fullText);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent): void => {
      setStatusLog(`🔴 Ошибка движка речи: ${event.error}`);
      setError(`Ошибка Web Speech API: "${event.error}".`);
      setIsRecording(false);
    };

    recognition.onend = (): void => {
      setIsRecording(false);
      setStatusLog('⏹ Запись остановлена.');
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  const stopAndParse = (): void => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    setIsRecording(false);
    setTimeout(() => sendToQwen(rawText), 300);
  };

  const handleTabClick = (key: Tab['key']): void => {
    setActiveTab(key);
  };

  return (
    <div style={{ fontFamily: 'sans-serif', maxWidth: '960px', margin: '20px auto', padding: '0 20px' }}>
      <h2 style={{ marginBottom: '16px', color: '#f1f5f9' }}>
        🏥 Медицинский голосовой ассистент
      </h2>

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
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              onClick={() => handleTabClick(tab.key)}
              style={{
                padding: '10px 20px',
                borderRadius: '8px 8px 0 0',
                border: 'none',
                cursor: 'pointer',
                fontWeight: isActive ? 'bold' : 'normal',
                background: isActive ? '#1e293b' : 'transparent',
                color: isActive ? '#e2e8f0' : '#94a3b8',
                fontSize: '15px',
                transition: 'all 0.2s',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Контент вкладок */}
      {activeTab === 'voice' && (
        <div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <button
              onClick={isRecording ? stopAndParse : startRecording}
              disabled={loading}
              style={{
                fontSize: '16px',
                padding: '12px 24px',
                cursor: 'pointer',
                borderRadius: '8px',
                border: 'none',
                background: isRecording ? '#dc2626' : '#2563eb',
                color: 'white',
                fontWeight: 'bold',
              }}
            >
              {isRecording ? '⏹ Остановить и разобрать' : '🎙 Начать запись'}
            </button>
            <span style={{ fontSize: '14px', color: '#94a3b8' }}>{statusLog}</span>
          </div>

          {error && (
            <div
              style={{
                marginTop: '15px',
                color: '#fca5a5',
                background: '#450a0a',
                padding: '12px',
                borderRadius: '6px',
              }}
            >
              {error}
            </div>
          )}

          <div style={{ marginTop: '20px' }}>
            <h3 style={{ color: '#e2e8f0' }}>1. Текст (надиктуйте или впишите вручную):</h3>
            <textarea
              rows={3}
              value={rawText}
              onChange={(e: FormEvent<HTMLTextAreaElement>) => setRawText(e.currentTarget.value)}
              placeholder="Здесь появится текст с микрофона. Или впишите фразу вручную..."
              style={{
                width: '100%',
                padding: '10px',
                fontSize: '15px',
                borderRadius: '8px',
                border: '1px solid #4b5563',
                background: '#1f2937',
                color: '#e2e8f0',
                boxSizing: 'border-box',
                resize: 'vertical',
              }}
            />
            <button
              onClick={() => sendToQwen(rawText)}
              disabled={loading || !rawText.trim()}
              style={{
                marginTop: '8px',
                padding: '8px 16px',
                cursor: 'pointer',
                borderRadius: '6px',
                border: '1px solid #3b82f6',
                background: 'transparent',
                color: '#60a5fa',
                fontSize: '14px',
              }}
            >
              ⚡ Отправить в Qwen3
            </button>
          </div>

          <div style={{ marginTop: '20px' }}>
            <h3 style={{ color: '#e2e8f0' }}>2. Результат от Qwen3 (JSON):</h3>
            <div
              style={{
                background: '#0f172a',
                color: '#38bdf8',
                padding: '15px',
                borderRadius: '8px',
                minHeight: '60px',
                border: '1px solid #1e293b',
              }}
            >
              {loading ? (
                <span>⏳ Qwen3 думает...</span>
              ) : (
                <pre style={{ margin: 0, fontSize: '14px', whiteSpace: 'pre-wrap' }}>
                  {jsonResult ? JSON.stringify(jsonResult, null, 2) : '{}'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'profiles' && <ProfilesPage />}
      {activeTab === 'history' && <HistoryPage />}
    </div>
  );
};

export default App;
