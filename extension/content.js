// Адрес сервера (используем 127.0.0.1, чтобы избежать задержек IPv6 в Windows)
const SERVER_URL = 'http://192.168.0.3:3000'

// Конфигурация полей МИС (поддерживает и старые field_*, и новые block_*)
const FIELD_CONFIG = {
  research: {
    iframePrefixes: ['field_researchResults_', 'block_researchResults_'],
    blockPrefixes: ['block_researchResults_'],
    textareaSelectors: [
      'textarea[id^="field_researchResults_"]',
      'textarea[id^="block_researchResults_"]',
      '[id^="block_researchResults_"] textarea'
    ]
  },
  resolution: {
    iframePrefixes: ['field_resolution_', 'block_resolution_'],
    blockPrefixes: ['block_resolution_'],
    textareaSelectors: [
      'textarea[name="resolution"]',
      'textarea[id^="field_resolution_"]',
      'textarea[id^="block_resolution_"]',
      '[id^="block_resolution_"] textarea'
    ]
  }
};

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

  // Поиск iframe TinyMCE напрямую по префиксу или внутри контейнера block_*
  function findTinyMceIframe(prefixes) {
    for (const prefix of prefixes) {
      const iframe = document.querySelector(`iframe[id^="${prefix}"]`);
      if (iframe && iframe.contentDocument) return iframe;

      const block = document.querySelector(`[id^="${prefix}"]`);
      const innerIframe = block?.querySelector('iframe');
      if (innerIframe && innerIframe.contentDocument) return innerIframe;
    }
    return null;
  }

  // Чтение текста из iframe TinyMCE или обычного поля/блока МИС
  function getFieldText(prefixes, fallbackSelectors) {
    const iframe = findTinyMceIframe(prefixes);
    if (iframe) {
      // innerText в TinyMCE превращает каждый <p> в \n\n — схлопываем лишние пустые строки
      return (iframe.contentDocument.body.innerText || '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{2,}/g, '\n')
        .trim();
    }

    for (const selector of fallbackSelectors) {
      const el = document.querySelector(selector);
      if (el) {
        const innerInput = el.querySelector?.('textarea, [contenteditable="true"]');
        const raw = innerInput
          ? (innerInput.value !== undefined ? innerInput.value : (innerInput.innerText || ''))
          : (el.value !== undefined ? el.value : (el.innerText || ''));
        return raw.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
      }
    }
    return '';
  }


// Запись текста обратно в iframe TinyMCE и синхронизация со скрытым textarea
  function setFieldText(prefixes, textareaSelectors, newText, fontSize = '12pt') {
    if (!newText) return;

    const cleanText = newText.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
    const iframe = findTinyMceIframe(prefixes);

    // Каждую строку оформляем отдельным абзацем <p> с margin: 0, как в родных шаблонах МИС
    const htmlContent = cleanText
      .split('\n')
      .map(line => `<p style="margin: 0;"><span style="font-size: ${fontSize}; font-family: 'times new roman', times, serif;">${line}</span></p>`)
      .join('');

    if (iframe && iframe.contentDocument) {
      iframe.contentDocument.body.innerHTML = htmlContent;
    }

    for (const selector of textareaSelectors) {
      const el = document.querySelector(selector);
      if (!el) continue;

      const innerTextarea = el.querySelector?.('textarea');
      const targetTextarea = innerTextarea || (el.tagName === 'TEXTAREA' ? el : null);

      if (targetTextarea) {
        targetTextarea.value = iframe ? htmlContent : cleanText;
        targetTextarea.dispatchEvent(new Event('input', { bubbles: true }));
        targetTextarea.dispatchEvent(new Event('change', { bubbles: true }));
        break;
      } else if (!iframe) {
        const editable = el.querySelector?.('[contenteditable="true"]') || el;
        editable.innerHTML = htmlContent;
        editable.dispatchEvent(new Event('input', { bubbles: true }));
        break;
      }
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
      // СТОП И ОТПРАВКА НА СЕРВЕР ЧЕРЕЗ BACKGROUND.JS
      recognition.stop();
      isRecording = false;
      btn.textContent = '🎙 Начать приём';
      btn.style.background = '#2563eb';
      statusEl.textContent = '⏳ ИИ заполняет...';

      setTimeout(() => {
        const researchPrefixes = ['field_researchResults_', 'block_researchResults_'];
        const researchSelectors = ['textarea[id^="field_researchResults_"]', '[id^="block_researchResults_"]'];

        const resolutionPrefixes = ['field_resolution_', 'block_resolution_'];
        const resolutionSelectors = ['textarea[name="resolution"]', 'textarea[id^="field_resolution_"]', '[id^="block_resolution_"]'];

        const researchTemplate = getFieldText(researchPrefixes, researchSelectors);
        const resolutionTemplate = getFieldText(resolutionPrefixes, resolutionSelectors);

        if (!researchTemplate.trim()) {
          statusEl.textContent = '⚠️ Поле шаблона не найдено на странице';
          return;
        }

        chrome.runtime.sendMessage(
          {
            type: 'FILL_PROTOCOL',
            payload: {
              researchTemplate: researchTemplate,
              resolutionTemplate: resolutionTemplate,
              speechText: fullTranscript
            }
          },
          (response) => {
            if (chrome.runtime.lastError) {
              statusEl.textContent = '❌ Ошибка расширения: ' + chrome.runtime.lastError.message;
              return;
            }
            if (response && response.success && response.data.success) {
              const resData = response.data.data;
              setFieldText(researchPrefixes, researchSelectors, resData.researchResults, '12pt');
              setFieldText(resolutionPrefixes, resolutionSelectors, resData.resolution, '14pt');
              statusEl.textContent = '✅ Готово! Проверьте цифры';
            } else {
              statusEl.textContent = '❌ Нет связи: ' + (response?.error || response?.data?.error || 'сервер недоступен');
            }
          }
        );
      }, 400);
    }
  };
}

// Запускаем виджет через секунду после загрузки страницы (когда подгрузятся iframe)
setTimeout(createFloatingWidget, 1000);
