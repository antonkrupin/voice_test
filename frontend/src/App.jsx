import { useState, useRef } from 'react';

export default function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [statusLog, setStatusLog] = useState('Ожидание...');
  const [rawText, setRawText] = useState('');
  const [jsonResult, setJsonResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const recognitionRef = useRef(null);

  const sendToQwen = async (textToSend) => {
    if (!textToSend.trim()) {
      setError('Текст пустой — нечего отправлять в Qwen3.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('http://localhost:3000/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToSend }),
      });
      const data = await res.json();
      if (data.success) {
        setJsonResult(data.data);
      } else {
        setError(data.error || 'Ошибка сервера');
      }
    } catch (err) {
      setError('Нет связи с server.js: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const startRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Браузер не поддерживает Web Speech API.');
      return;
    }

    setError('');
    setJsonResult(null);
    setRawText('');
    setStatusLog('Запуск микрофона...');

    const recognition = new SpeechRecognition();
    recognition.lang = 'ru-RU';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onaudiostart = () => setStatusLog('🟢 Микрофон активен, звук идет...');
    recognition.onspeechstart = () => setStatusLog('🗣️ Речь обнаружена, распознаю...');
    
    recognition.onresult = (event) => {
      let fullText = '';
      for (let i = 0; i < event.results.length; ++i) {
        // Берем первый вариант распознавания из списка альтернатив
        const alternative = event.results[i].item(0);
        if (alternative) {
          fullText += alternative.transcript;
        }
      }
      setRawText(fullText);
    };

    recognition.onerror = (event) => {
      setStatusLog(`🔴 Ошибка движка речи: ${event.error}`);
      setError(`Ошибка Web Speech API: "${event.error}". (Если "network" — браузер не может достучаться до серверов распознавания Google).`);
      setIsRecording(false);
    };

    recognition.onend = () => {
      setIsRecording(false);
      setStatusLog('⏹ Запись остановлена.');
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
  };

  const stopAndParse = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);
    setTimeout(() => sendToQwen(rawText), 300);
  };

  return (
    <div style={{ fontFamily: 'sans-serif', maxWidth: '620px', margin: '30px auto', padding: '0 20px' }}>
      <h2>🎙 Тест голосового парсера → Qwen3</h2>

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
            fontWeight: 'bold'
          }}
        >
          {isRecording ? '⏹ Остановить и разобрать' : '🎙 Начать запись'}
        </button>
        <span style={{ fontSize: '14px', color: '#4b5563' }}>{statusLog}</span>
      </div>

      {error && (
        <div style={{ marginTop: '15px', color: '#991b1b', background: '#fee2e2', padding: '12px', borderRadius: '6px' }}>
          {error}
        </div>
      )}

      <div style={{ marginTop: '20px' }}>
        <h3>1. Текст (можно надиктовать или вписать вручную для теста Qwen3):</h3>
        <textarea
          rows={3}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="Здесь появится текст с микрофона. Или впишите сюда фразу вручную и нажмите кнопку ниже..."
          style={{ width: '100%', padding: '10px', fontSize: '15px', borderRadius: '8px', border: '1px solid #ccc', boxSizing: 'border-box' }}
        />
        <button
          onClick={() => sendToQwen(rawText)}
          disabled={loading || !rawText.trim()}
          style={{ marginTop: '8px', padding: '8px 16px', cursor: 'pointer', borderRadius: '6px', border: '1px solid #2563eb', background: 'white', color: '#2563eb' }}
        >
          ⚡ Отправить этот текст в Qwen3
        </button>
      </div>

      <div style={{ marginTop: '20px' }}>
        <h3>2. Результат от Qwen3 (JSON):</h3>
        <div style={{ background: '#1e293b', color: '#38bdf8', padding: '15px', borderRadius: '8px', minHeight: '60px' }}>
          {loading ? (
            <span>⏳ Qwen3 думает...</span>
          ) : (
            <pre style={{ margin: 0, fontSize: '15px', whiteSpace: 'pre-wrap' }}>
              {jsonResult ? JSON.stringify(jsonResult, null, 2) : '{}'}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
