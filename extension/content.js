// Адрес сервера
const SERVER_URL = 'http://192.168.0.3:3000'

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

function getFieldText(prefixes, fallbackSelectors) {
  const iframe = findTinyMceIframe(prefixes);
  if (iframe) {
    return (iframe.contentDocument.body.innerText || '').replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }
  for (const selector of fallbackSelectors) {
    const el = document.querySelector(selector);
    if (el) {
      const inner = el.querySelector?.('textarea, [contenteditable="true"]');
      const raw = inner
        ? (inner.value !== undefined ? inner.value : (inner.innerText || ''))
        : (el.value !== undefined ? el.value : (el.innerText || ''));
      return raw.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
    }
  }
  return '';
}

function setFieldText(prefixes, textareaSelectors, newText, fontSize) {
  if (!newText) return;
  const clean = newText.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
  const iframe = findTinyMceIframe(prefixes);
  const html = clean.split('\n').map(l =>
    `<p style="margin:0;"><span style="font-size:${fontSize||'12pt'};font-family:'times new roman',times,serif;">${l}</span></p>`
  ).join('');
  if (iframe && iframe.contentDocument) iframe.contentDocument.body.innerHTML = html;
  for (const sel of textareaSelectors) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const t = el.querySelector?.('textarea') || (el.tagName === 'TEXTAREA' ? el : null);
    if (t) { t.value = iframe ? html : clean; t.dispatchEvent(new Event('input',{bubbles:true})); t.dispatchEvent(new Event('change',{bubbles:true})); break; }
    else if (!iframe) { const e = el.querySelector?.('[contenteditable="true"]') || el; e.innerHTML = html; e.dispatchEvent(new Event('input',{bubbles:true})); break; }
  }
  const s = document.createElement('script');
  s.textContent = 'if(window.tinymce)window.tinymce.triggerSave();';
  document.body.appendChild(s); s.remove();
}

function readTemplatesFromMIS() {
  const p1 = ['field_researchResults_','block_researchResults_'];
  const s1 = ['textarea[id^="field_researchResults_"]','[id^="block_researchResults_"]'];
  const p2 = ['field_resolution_','block_resolution_'];
  const s2 = ['textarea[name="resolution"]','textarea[id^="field_resolution_"]','[id^="block_resolution_"]'];
  return { researchTemplate: getFieldText(p1,s1), resolutionTemplate: getFieldText(p2,s2) };
}

function createFloatingWidget() {
  if (document.getElementById('ai-voice-widget')) return;
  const w = document.createElement('div');
  w.id = 'ai-voice-widget';
  w.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:999999;background:#1e293b;color:white;padding:8px 12px;border-radius:10px;box-shadow:0 3px 12px rgba(0,0,0,0.3);font-family:sans-serif;font-size:13px;max-width:280px;user-select:none;';
  w.innerHTML = '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
    '<button id="ai-record-btn" style="background:#059669;color:white;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;font-weight:bold;font-size:12px;white-space:nowrap;">🔴 Запись</button>' +
    '<button id="ai-rec-btn" style="background:#4f46e5;color:white;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;font-weight:bold;font-size:12px;white-space:nowrap;" title="Отправить речь и обновить поля">🎙 Приём</button>' +
    '<span id="ai-status" style="font-size:11px;color:#94a3b8;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Готов</span>' +
    '</div><div id="ai-live-text" style="margin-top:4px;font-size:11px;color:#e2e8f0;max-height:48px;overflow-y:auto;display:none;background:#0f172a;padding:4px 6px;border-radius:5px;line-height:1.3;"></div>';
  document.body.appendChild(w);

  const btnRecord = document.getElementById('ai-record-btn');
  const statusEl = document.getElementById('ai-status');
  const liveTextEl = document.getElementById('ai-live-text');
  let isRecording = false, recognition = null, fullTranscript = '';

  btnRecord.onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { statusEl.textContent = '❌ Нет поддержки'; return; }
    if (!isRecording) {
      fullTranscript = ''; liveTextEl.textContent = ''; liveTextEl.style.display = 'block';
      recognition = new SR();
      recognition.lang = 'ru-RU'; recognition.continuous = true; recognition.interimResults = true;
      recognition.onresult = (e) => {
        let c = '';
        for (let i = 0; i < e.results.length; ++i) { const a = e.results[i].item(0); if (a) c += a.transcript; }
        fullTranscript = c; liveTextEl.textContent = c;
      };
      recognition.onerror = (e) => {
        statusEl.textContent = '⚠️ ' + e.error;
        isRecording = false; btnRecord.textContent = '🔴 Запись'; btnRecord.style.background = '#059669';
      };
      recognition.start();
      isRecording = true; btnRecord.textContent = '⏹ Стоп'; btnRecord.style.background = '#dc2626';
      statusEl.textContent = '🔴 Запись...';
    } else {
      recognition.stop();
      isRecording = false;
      btnRecord.textContent = '🔴 Запись'; btnRecord.style.background = '#059669';
      statusEl.textContent = '⏳ ИИ обрабатывает...';
      setTimeout(() => {
        const t = readTemplatesFromMIS();
        if (!t.researchTemplate.trim()) { statusEl.textContent = '⚠️ Нет шаблона'; return; }
        chrome.runtime.sendMessage(
          { type: 'RECORD_ONLY', payload: { researchTemplate: t.researchTemplate, resolutionTemplate: t.resolutionTemplate, speechText: fullTranscript } },
          (r) => {
            if (chrome.runtime.lastError) { statusEl.textContent = '❌ ' + chrome.runtime.lastError.message; return; }
            if (r && r.success && r.data && r.data.success) {
              const name = r.data.data?.patientName ? ' (' + r.data.data.patientName + ')' : '';
              statusEl.textContent = '✅ Записано' + name;
            } else {
              statusEl.textContent = '❌ ' + (r?.error || r?.data?.error || 'нет связи');
            }
          }
        );
      }, 400);
    }
  };

  // 🎙 Кнопка «Приём» — распознаёт речь и сразу обновляет поля на странице
  let isReceiving = false;
  const btnRec = document.getElementById('ai-rec-btn');
  btnRec.onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { statusEl.textContent = '❌ Нет поддержки'; return; }
    if (!isReceiving) {
      fullTranscript = ''; liveTextEl.textContent = ''; liveTextEl.style.display = 'block';
      const rec = new SR();
      rec.lang = 'ru-RU'; rec.continuous = true; rec.interimResults = true;
      rec.onresult = (e) => {
        let c = '';
        for (let i = 0; i < e.results.length; ++i) { const a = e.results[i].item(0); if (a) c += a.transcript; }
        fullTranscript = c; liveTextEl.textContent = c;
      };
      rec.onerror = (e) => {
        statusEl.textContent = '⚠️ ' + e.error;
        isReceiving = false; btnRec.textContent = '🎙 Приём'; btnRec.style.background = '#4f46e5';
      };
      rec.start();
      isReceiving = true; btnRec.textContent = '⏹ Стоп'; btnRec.style.background = '#dc2626';
      statusEl.textContent = '🎙 Слушаю...';
      // Сохраняем recognition, чтобы можно было остановить позже
      window.__recognition = rec;
    } else {
      // Остановка и отправка
      if (window.__recognition) { window.__recognition.stop(); window.__recognition = null; }
      isReceiving = false;
      btnRec.textContent = '🎙 Приём'; btnRec.style.background = '#4f46e5';
      statusEl.textContent = '⏳ Отправка...';
      setTimeout(() => {
        const t = readTemplatesFromMIS();
        if (!t.researchTemplate.trim()) { statusEl.textContent = '⚠️ Нет шаблона'; return; }
        const text = fullTranscript || liveTextEl.textContent || '';
        if (!text.trim()) { statusEl.textContent = '⚠️ Нет речи'; return; }
        chrome.runtime.sendMessage(
          { type: 'FILL_PROTOCOL', payload: { researchTemplate: t.researchTemplate, resolutionTemplate: t.resolutionTemplate, speechText: text } },
          (r) => {
            if (chrome.runtime.lastError) { statusEl.textContent = '❌ ' + chrome.runtime.lastError.message; return; }
            if (r && r.success && r.data && r.data.success) {
              const d = r.data.data;
              if (d.researchResults) setFieldText(FIELD_CONFIG.research.iframePrefixes, FIELD_CONFIG.research.textareaSelectors, d.researchResults, '12pt');
              if (d.resolution) setFieldText(FIELD_CONFIG.resolution.iframePrefixes, FIELD_CONFIG.resolution.textareaSelectors, d.resolution, '12pt');
              statusEl.textContent = '✅ Готово';
            } else {
              statusEl.textContent = '❌ ' + (r?.error || r?.data?.error || 'ошибка');
            }
          }
        );
      }, 400);
    }
  };
}

setTimeout(createFloatingWidget, 1000);
