const SERVER_IP = '192.168.0.3';
const SERVER_PORT = '3000';
const FULL_API_URL = `http://${SERVER_IP}:${SERVER_PORT}/api/fill-protocol`;
const SILENT_API_URL = `http://${SERVER_IP}:${SERVER_PORT}/api/fill-protocol/silent`;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'FILL_PROTOCOL') {
    fetch(FULL_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request.payload)
    })
      .then(res => res.json())
      .then(data => sendResponse({ success: true, data }))
      .catch(err => sendResponse({ success: false, error: err.message }));

    return true;
  }

  if (request.type === 'RECORD_ONLY') {
    fetch(SILENT_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request.payload)
    })
      .then(res => res.json())
      .then(data => sendResponse({ success: true, data }))
      .catch(err => sendResponse({ success: false, error: err.message }));

    return true;
  }
});