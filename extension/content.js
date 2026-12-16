// Адрес сервера (на основном ПК — localhost, на других ПК в сети — IP сервера, например http://192.168.1.50:3000)
const SERVER_URL = 'http://localhost:3000/api/fill-protocol';

// Создаем плавающую панель управления в правом нижнем углу экрана
function createFloatingWidget() {
  if (document.getElementById('ai-voice-widget')) return;

  const widget = document.createElement('div');
  widget.id = 'ai-voice-widget';
  widget.style.cssText = `
    position: fixed; bottom: 20px; right: 20px; z-index: 999999;
    background: #1e293b; color: white; padding: 12px 16px;
    border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.3);
    font-family: sans-serif; font-size: 14px; max-width: 340px;
  `;

  widget.innerHTML = `
    <div style="display: flex; align-items: center; gap: 10px;">
      <button id="ai-rec-btn" style="
        background: #2563eb; color: white; border: none; padding: 8px 14px;
        border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 14px;
      ">🎙 Начать приём</button>
      <span id="ai-status" style="font-size: 12px; color: #94a3b8;">Готов к работе</span>
    </div>
    <div id="ai-live-text" style="
      margin-top: 8px; font-size: 12px; color: #e2e8f0;
      max-height: 60px; overflow-y: auto; display: none;
      background: #0f172a; padding: 6px; border-radius: 6px;
    "></div>
  `;

  document.body.appendChild(widget);

  const btn = document.getElementById('ai-rec-btn');
  const statusEl = document.getElementById('ai-status');
  const liveTextEl = document.getElementById('ai-live-text');

  let isRecording = false;
  let recognition = null;
  let fullTranscript = '';

  // Чтение текста из iframe TinyMCE по префиксу ID
  function getTinyMceText(prefix) {
    const iframe = document.querySelector(`iframe[id^="${prefix}"]`);
    if (!iframe || !iframe.contentDocument) return '';
    return iframe.contentDocument.body.innerText || '';
  }

  // Запись текста обратно в iframe TinyMCE и синхронизация со скрытым textarea
  function setTinyMceText(prefix, textareaSelector, newText, fontSize = '12pt') {
    if (!newText) return;

    const iframe = document.querySelector(`iframe[id^="${prefix}"]`);
    const htmlContent = `<p><span style="font-size: ${fontSize}; font-family: 'times new roman', times, serif;">${newText.replace(/\n/g, '<br>')}</span></p>`;

    if (iframe && iframe.contentDocument) {
      iframe.contentDocument.body.innerHTML = htmlContent;
    }

    // Обновляем скрытый textarea для сохранения в МИС
    const textarea = document.querySelector(textareaSelector);
    if (textarea) {
      textarea.value = htmlContent;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Принудительно вызываем сохранение внутри самого редактора TinyMCE на странице
    const script = document.createElement('script');
    script.textContent = `if (window.tinymce) { window.tinymce.triggerSave(); }`;
    document.body.appendChild(script);
    script.remove();
  }

  btn.onclick = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      statusEl.textContent = '❌ Браузер не поддерживает голос';
      return;
    }

    if (!isRecording) {
      // СТАРТ ЗАПИСИ
      fullTranscript = '';
      liveTextEl.textContent = '';
      liveTextEl.style.display = 'block';

      recognition = new SpeechRecognition();
      recognition.lang = 'ru-RU';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let current = '';
        for (let i = 0; i < event.results.length; ++i) {
          const alt = event.results[i].item(0);
          if (alt) current += alt.transcript;
        }
        fullTranscript = current;
        liveTextEl.textContent = fullTranscript;
        liveTextEl.scrollTop = liveTextEl.scrollHeight;
      };

      recognition.onerror = (e) => {
        statusEl.textContent = '⚠️ Ошибка: ' + e.error;
        isRecording = false;
        btn.textContent = '🎙 Начать приём';
        btn.style.background = '#2563eb';
      };

      recognition.start();
      isRecording = true;
      btn.textContent = '⏹ Закончить и заполнить';
      btn.style.background = '#dc2626';
      statusEl.textContent = '🔴 Идет запись...';

    } else {
      // СТОП И ОТПРАВКА НА СЕРВЕР
      recognition.stop();
      isRecording = false;
      btn.textContent = '🎙 Начать приём';
      btn.style.background = '#2563eb';
      statusEl.textContent = '⏳ ИИ заполняет...';

      setTimeout(async () => {
        const templateText = getTinyMceText('field_researchResults_');
        if (!templateText) {
          statusEl.textContent = '⚠️ Поле шаблона не найдено на странице';
          return;
        }

        try {
          const res = await fetch(SERVER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              templateText: templateText,
              speechText: fullTranscript
            })
          });

          const result = await res.json();
          if (result.success) {
            setTinyMceText('field_researchResults_', 'textarea[id^="field_researchResults_"]', result.data.researchResults, '12pt');
            setTinyMceText('field_resolution_', 'textarea[name="resolution"]', result.data.resolution, '14pt');
            statusEl.textContent = '✅ Готово! Проверьте цифры';
          } else {
            statusEl.textContent = '❌ Ошибка сервера';
          }
        } catch (err) {
          statusEl.textContent = '❌ Нет связи с сервером';
        }
      }, 400);
    }
  };
}

// Запускаем виджет через секунду после загрузки страницы (когда подгрузятся iframe)
setTimeout(createFloatingWidget, 1000);