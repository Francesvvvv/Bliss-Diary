/**
 * Bliss Diary — 主应用逻辑
 * 负责：onboarding、录音/语音识别、存储、历史/周月复盘、CRUD、小怪兽
 */

(function () {
  const STORAGE_KEY = 'bliss_diary_data';
  const STORAGE_PROFILE = 'bliss_diary_profile';
  const MAX_RECORD_MS = 5 * 60 * 1000;

  const MONSTER_COLORS = [
    '#f4b4c4', '#b4d4f4', '#c4f4b4', '#f4e4b4', '#e4b4f4', '#b4f4e4', '#f4c4a0', '#a0c4f4'
  ];

  let state = {
    profile: null,
    entries: [],
    panelMode: null,
    detailEntryId: null,
    deleteTargetId: null
  };

  function loadProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.userName) return p;
      }
    } catch (_) {}
    return null;
  }

  function saveProfile(profile) {
    state.profile = profile;
    localStorage.setItem(STORAGE_PROFILE, JSON.stringify(profile));
  }

  function loadEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch (_) {}
    return [];
  }

  function saveEntries() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
  }

  function getTodayDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function ensureId(entry) {
    if (!entry.id) entry.id = 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
    return entry;
  }

  // ---------- 小怪兽 SVG（毛茸茸版本）----------
  function getMonsterSvg(color, mood) {
    const c = color || state.profile?.monsterColor || '#f4b4c4';
    const cLight = adjustColor(c, 35);
    const eyes = mood === 'happy' ? 'big' : mood === 'tired' ? 'half' : mood === 'sad' ? 'sad' : 'normal';
    const blush = mood === 'happy' ? 1 : mood === 'sad' ? 0.3 : 0.6;
    const uid = 'm' + Math.random().toString(36).slice(2, 9);
    return `
<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bodyGrad-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${cLight};stop-opacity:1" />
      <stop offset="50%" style="stop-color:${c};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${adjustColor(c, -15)};stop-opacity:1" />
    </linearGradient>
    <!-- 毛茸茸：外层柔边模拟绒毛 -->
    <filter id="furShadow-${uid}" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur"/>
      <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.5 0" result="soft"/>
      <feMerge><feMergeNode in="soft"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <!-- 毛茸茸：表面轻微起伏 -->
    <filter id="fluffy-${uid}" x="-25%" y="-25%" width="150%" height="150%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="4" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
  </defs>
  <!-- 外层绒毛感（大一圈+模糊） -->
  <ellipse cx="60" cy="62" rx="54" ry="56" fill="url(#bodyGrad-${uid})" opacity="0.5" filter="url(#furShadow-${uid})"/>
  <!-- 主体毛茸茸身体 -->
  <ellipse cx="60" cy="62" rx="48" ry="50" class="body" fill="url(#bodyGrad-${uid})" filter="url(#fluffy-${uid})"/>
  ${eyes === 'big' ? `
  <ellipse cx="42" cy="48" rx="8" ry="10" fill="#333"/>
  <ellipse cx="78" cy="48" rx="8" ry="10" fill="#333"/>
  <ellipse cx="44" cy="46" rx="3" ry="4" fill="#fff"/>
  <ellipse cx="80" cy="46" rx="3" ry="4" fill="#fff"/>
  ` : eyes === 'half' ? `
  <path d="M34 50 Q42 54 50 50" stroke="#333" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M70 50 Q78 54 86 50" stroke="#333" stroke-width="3" fill="none" stroke-linecap="round"/>
  ` : eyes === 'sad' ? `
  <path d="M34 52 Q42 48 50 52" stroke="#333" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <path d="M70 52 Q78 48 86 52" stroke="#333" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  ` : `
  <ellipse cx="42" cy="48" rx="6" ry="8" fill="#333"/>
  <ellipse cx="78" cy="48" rx="6" ry="8" fill="#333"/>
  <ellipse cx="43" cy="46" rx="2" ry="2.5" fill="#fff"/>
  <ellipse cx="79" cy="46" rx="2" ry="2.5" fill="#fff"/>
  `}
  <ellipse cx="38" cy="68" rx="6" ry="4" class="blush" fill="${c}" opacity="${blush}"/>
  <ellipse cx="82" cy="68" rx="6" ry="4" class="blush" fill="${c}" opacity="${blush}"/>
  <path d="M52 82 Q60 92 68 82" stroke="#333" stroke-width="2" fill="none" stroke-linecap="round"/>
</svg>`;
  }

  function adjustColor(hex, amount) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (num >> 16) + amount));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
    const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  function renderMonster(containerId, color, mood) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = getMonsterSvg(color, mood);
  }

  function emotionToMood(labels) {
    if (!labels || !labels.length) return 'normal';
    const l = labels[0];
    if (['快乐', '自我肯定', '平静'].includes(l)) return 'happy';
    if (['疲劳'].includes(l)) return 'tired';
    if (['失落', '焦虑'].includes(l)) return 'sad';
    return 'normal';
  }

  // ---------- Onboarding ----------
  function renderColorPicker(containerId, currentColor, onSelect) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    MONSTER_COLORS.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-option' + (c === currentColor ? ' active' : '');
      btn.style.background = c;
      btn.setAttribute('data-color', c);
      btn.addEventListener('click', () => {
        container.querySelectorAll('.color-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        onSelect(c);
      });
      container.appendChild(btn);
    });
  }

  function showOnboarding() {
    document.getElementById('onboarding').classList.remove('hidden');
    document.getElementById('main').classList.add('hidden');
    const nameInput = document.getElementById('userName');
    let selectedColor = state.profile?.monsterColor || MONSTER_COLORS[0];
    nameInput.value = state.profile?.userName || '';
    renderColorPicker('colorPicker', selectedColor, c => { selectedColor = c; renderMonster('monsterPreview', c); });
    renderMonster('monsterPreview', selectedColor);
    document.getElementById('btnStart').onclick = () => {
      const name = (nameInput.value || '').trim() || '小伙伴';
      saveProfile({ userName: name, monsterColor: selectedColor });
      showMain();
    };
  }

  function showMain() {
    state.profile = loadProfile();
    state.entries = loadEntries();
    document.getElementById('onboarding').classList.add('hidden');
    document.getElementById('main').classList.remove('hidden');

    const color = state.profile?.monsterColor || MONSTER_COLORS[0];
    renderMonster('mainMonster', color, 'happy');

    refreshTodayRecap();
    bindMainHandlers();
  }

  // ---------- 今日复盘区域 ----------
  function getTodayEntry() {
    const today = getTodayDate();
    return state.entries.find(e => e.date === today);
  }

  function renderRecapContent(entry) {
    const name = (state.profile?.userName || '我');
    const html = `
      <h3>🌟 【今日复盘】</h3>
      <ul>
        ${(entry.keyEvents || []).map(e => `<li>${escapeHtml(e)}</li>`).join('')}
      </ul>
      <div class="emotion-block">
        <h3>❤️ 【情绪能量站】</h3>
        <p>${escapeHtml(entry.emotionReframe || '')}</p>
      </div>
      <h3>📝 【${escapeHtml(name)} 的日记本】</h3>
      <p><strong>🎯 今日高光：</strong></p>
      <ul>${(entry.highlights || []).map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>
      <p><strong>🙏 值得感恩的三件事：</strong></p>
      <ul>${(entry.gratitude || []).map(g => `<li>${escapeHtml(g)}</li>`).join('')}</ul>
      <p><strong>🧠 认知升级：</strong> ${escapeHtml(entry.learning || '')}</p>
      <h3>🚀 【明日 1% 改进】</h3>
      <p>${escapeHtml(entry.tomorrowAction || '')}</p>
    `;
    return html;
  }

  function escapeHtml(s) {
    if (s == null) return '';
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function refreshTodayRecap() {
    const entry = getTodayEntry();
    const placeholder = document.getElementById('recapPlaceholder');
    const content = document.getElementById('recapContent');
    if (entry) {
      placeholder.classList.add('hidden');
      content.classList.remove('hidden');
      content.innerHTML = renderRecapContent(entry);
      const mood = emotionToMood(entry.emotionLabels);
      renderMonster('mainMonster', state.profile?.monsterColor, mood);
    } else {
      placeholder.classList.remove('hidden');
      content.classList.add('hidden');
      content.innerHTML = '';
      renderMonster('mainMonster', state.profile?.monsterColor, 'happy');
    }
  }

  // ---------- 录音与语音识别 ----------
  function getSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return null;
    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'zh-CN';
    rec.maxAlternatives = 1;
    return rec;
  }

  function isSecureContextForSpeech() {
    return window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  }

  function openTextInputModal() {
    window.__bliss_lastTranscript = '';
    document.getElementById('textInputContent').value = '';
    document.getElementById('textInputModal').classList.remove('hidden');
    document.getElementById('textInputOverlay').classList.remove('hidden');
    document.getElementById('textInputOverlay').classList.add('show');
    document.getElementById('textInputContent').focus();
  }

  function closeTextInputModal() {
    document.getElementById('textInputModal').classList.add('hidden');
    document.getElementById('textInputOverlay').classList.add('hidden');
    document.getElementById('textInputOverlay').classList.remove('show');
  }

  function startRecording() {
    const btn = document.getElementById('btnVoice');
    const status = document.getElementById('recordingStatus');
    window.__bliss_lastTranscript = '';
    const rec = getSpeechRecognition();
    let chunks = [];
    let mediaRecorder = null;
    let stream = null;

    if (rec && isSecureContextForSpeech()) {
      let fullTranscript = '';
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal && e.results[i][0]) {
            fullTranscript += e.results[i][0].transcript;
          }
        }
        window.__bliss_lastTranscript = fullTranscript;
      };
      rec.onerror = (e) => {
        var msg = '语音识别出错，可点击下方「改用文字输入」。';
        if (e.error === 'not-allowed') msg = '未允许麦克风或语音权限，请检查浏览器设置后重试，或改用文字输入。';
        else if (e.error === 'no-speech') msg = '未检测到语音，可点击结束后再用「改用文字输入」写下今日经历。';
        else if (e.error === 'network') msg = '网络问题导致识别失败，请检查网络或改用文字输入。';
        status.textContent = msg;
      };
      rec.onend = () => { /* 部分浏览器会在一段静音后自动结束，忽略即可，用户点击结束时会取已有内容 */ };
      try {
        rec.start();
        status.textContent = '正在聆听… 请对着麦克风说，说完后点击 ⏹ 结束（最多 5 分钟）';
      } catch (err) {
        status.textContent = '无法启动语音识别（可能需用 https 或 localhost 打开），请点击「改用文字输入」。';
      }
    } else {
      if (!isSecureContextForSpeech()) {
        status.textContent = '语音识别需在 https 或 localhost 下使用。请用「改用文字输入」或本地服务器打开本页。';
      } else {
        status.textContent = '当前浏览器不支持语音识别，请点击「改用文字输入」写下今日经历。';
      }
    }

    navigator.mediaDevices.getUserMedia({ audio: true }).then(s => {
      stream = s;
      mediaRecorder = new MediaRecorder(s);
      mediaRecorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      mediaRecorder.start();
    }).catch(() => {
      if (!status.textContent) status.textContent = '无法使用麦克风，请允许权限后重试，或改用文字输入。';
    });

    const stopRecording = () => {
      btn.classList.remove('recording');
      btn.querySelector('.btn-voice-icon').textContent = '🎤';
      if (rec) try { rec.stop(); } catch (_) {}
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
        mediaRecorder.onstop = () => {
          if (stream) stream.getTracks().forEach(t => t.stop());
          var text = (window.__bliss_lastTranscript || '').trim();
          if (!text) openTextInputModal();
          else finishRecording(text);
        };
      } else if (stream) {
        stream.getTracks().forEach(t => t.stop());
        var text = (window.__bliss_lastTranscript || '').trim();
        if (!text) openTextInputModal();
        else finishRecording(text);
      } else {
        openTextInputModal();
      }
    };

    const maxTimer = setTimeout(stopRecording, MAX_RECORD_MS);
    btn.classList.add('recording');
    btn.querySelector('.btn-voice-icon').textContent = '⏹';
    btn.onclick = () => {
      clearTimeout(maxTimer);
      stopRecording();
      btn.onclick = function() { if (!btn.classList.contains('recording')) startRecording(); };
    };
  }

  function submitTextInput() {
    var text = (document.getElementById('textInputContent').value || '').trim();
    closeTextInputModal();
    if (text) finishRecording(text);
    else {
      var status = document.getElementById('recordingStatus');
      if (status) status.textContent = '没有输入内容哦，下次再记吧～';
    }
  }

  function getApiConfig() {
    var apiKey = (state.profile?.apiKey || '').trim();
    var apiBaseUrl = (state.profile?.apiBaseUrl || '').trim();
    var keyEl = document.getElementById('settingsApiKey');
    var urlEl = document.getElementById('settingsApiBaseUrl');
    if (keyEl && (keyEl.value || '').trim()) {
      apiKey = (keyEl.value || '').trim();
      apiBaseUrl = (urlEl && urlEl.value) ? (urlEl.value || '').trim() : apiBaseUrl;
      if (apiKey && state.profile && !state.profile.apiKey) {
        saveProfile(Object.assign({}, state.profile, { apiKey: apiKey, apiBaseUrl: apiBaseUrl || undefined }));
      }
    }
    return { apiKey: apiKey, apiBaseUrl: apiBaseUrl };
  }

  function finishRecording(rawText) {
    const status = document.getElementById('recordingStatus');
    if (!rawText) {
      status.textContent = '没有收到内容，下次再试吧～';
      return;
    }
    var config = getApiConfig();
    var apiKey = config.apiKey;
    var apiBaseUrl = config.apiBaseUrl;
    if (apiKey) {
      status.textContent = '正在调用 AI 分析…';
    } else {
      status.textContent = '未配置 API Key，正在用本地规则整理…';
    }
    BlissDiaryAI.processVoiceToRecap(rawText, state.profile?.userName, apiKey, apiBaseUrl)
      .then(function(recap) {
        var entry = {
          id: 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9),
          date: getTodayDate(),
          ...recap
        };
        var existingIndex = state.entries.findIndex(function(e) { return e.date === entry.date; });
        if (existingIndex >= 0) state.entries[existingIndex] = entry;
        else state.entries.unshift(entry);
        state.entries.sort(function(a, b) { return b.date.localeCompare(a.date); });
        saveEntries();
        refreshTodayRecap();
        status.textContent = apiKey ? '已保存到今日复盘～（AI 分析）' : '已保存到今日复盘～';
        setTimeout(function() { status.textContent = ''; }, 3000);
      })
      .catch(function(err) {
        status.textContent = 'AI 分析失败：' + (err && err.message ? err.message : '请检查 API 地址与 Key');
        return BlissDiaryAI.processVoiceToRecap(rawText, state.profile?.userName, null, null);
      })
      .then(function(recap) {
        if (!recap) return;
        var entry = {
          id: 'e_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9),
          date: getTodayDate(),
          ...recap
        };
        var existingIndex = state.entries.findIndex(function(e) { return e.date === entry.date; });
        if (existingIndex >= 0) state.entries[existingIndex] = entry;
        else state.entries.unshift(entry);
        state.entries.sort(function(a, b) { return b.date.localeCompare(a.date); });
        saveEntries();
        refreshTodayRecap();
        status.textContent = '已用本地规则保存（AI 未生效）。';
        setTimeout(function() { status.textContent = ''; }, 4000);
      });
  }

  // ---------- 主界面按钮 ----------
  function bindMainHandlers() {
    document.getElementById('btnVoice').onclick = () => {
      const status = document.getElementById('recordingStatus');
      if (document.getElementById('btnVoice').classList.contains('recording')) return;
      if (status) status.textContent = '';
      startRecording();
    };

    document.getElementById('btnTextInput').onclick = openTextInputModal;
    document.getElementById('btnCloseTextInput').onclick = closeTextInputModal;
    document.getElementById('textInputOverlay').onclick = closeTextInputModal;
    document.getElementById('btnSubmitTextInput').onclick = submitTextInput;

    document.getElementById('btnHistory').onclick = () => openPanel('history');
    document.getElementById('btnWeekRecap').onclick = () => openPanel('week');
    document.getElementById('btnMonthRecap').onclick = () => openPanel('month');
    document.getElementById('btnSettings').onclick = openSettings;
    document.getElementById('btnClosePanel').onclick = closePanel;
    document.getElementById('panelOverlay').onclick = closePanel;
    document.getElementById('btnCloseDetail').onclick = closeDetail;
    document.getElementById('detailOverlay').onclick = closeDetail;
    document.getElementById('btnConfirmCancel').onclick = closeConfirm;
    document.getElementById('btnConfirmDelete').onclick = confirmDelete;
    document.getElementById('confirmOverlay').onclick = closeConfirm;
    document.getElementById('btnCloseSettings').onclick = closeSettings;
    document.getElementById('settingsOverlay').onclick = closeSettings;
    document.getElementById('btnSaveSettings').onclick = saveSettings;
  }

  // ---------- 历史 / 周 / 月 面板 ----------
  function openPanel(mode) {
    state.panelMode = mode;
    const panel = document.getElementById('panel');
    const overlay = document.getElementById('panelOverlay');
    const title = document.getElementById('panelTitle');
    const filters = document.getElementById('panelFilters');
    const body = document.getElementById('panelBody');

    if (mode === 'history') {
      title.textContent = '历史日记';
      filters.classList.remove('hidden');
      renderHistoryList(body);
      document.getElementById('filterKeyword').oninput = () => renderHistoryList(body);
      document.getElementById('filterEmotion').onchange = () => renderHistoryList(body);
      document.getElementById('filterDateFrom').onchange = () => renderHistoryList(body);
      document.getElementById('filterDateTo').onchange = () => renderHistoryList(body);
    } else {
      filters.classList.add('hidden');
      if (mode === 'week') {
        title.textContent = '周复盘';
        renderWeekRecap(body);
      } else {
        title.textContent = '月复盘';
        renderMonthRecap(body);
      }
    }
    panel.classList.remove('hidden');
    overlay.classList.remove('hidden');
    overlay.classList.add('show');
  }

  function closePanel() {
    document.getElementById('panel').classList.add('hidden');
    document.getElementById('panelOverlay').classList.add('hidden');
    document.getElementById('panelOverlay').classList.remove('show');
  }

  function filterEntries() {
    const keyword = (document.getElementById('filterKeyword').value || '').trim().toLowerCase();
    const emotion = (document.getElementById('filterEmotion').value || '').trim();
    const from = (document.getElementById('filterDateFrom').value || '').trim();
    const to = (document.getElementById('filterDateTo').value || '').trim();
    return state.entries.filter(e => {
      if (keyword) {
        const text = [].concat(e.keyEvents || [], e.emotionReframe || [], e.learning || '').join(' ').toLowerCase();
        if (!text.includes(keyword)) return false;
      }
      if (emotion && (!e.emotionLabels || !e.emotionLabels.includes(emotion))) return false;
      if (from && e.date < from) return false;
      if (to && e.date > to) return false;
      return true;
    });
  }

  function renderHistoryList(bodyEl) {
    const list = filterEntries();
    if (!list.length) {
      bodyEl.innerHTML = '<div class="empty-panel">暂无符合条件的日记</div>';
      return;
    }
    bodyEl.innerHTML = list.map(entry => {
      const preview = (entry.keyEvents && entry.keyEvents[0]) ? entry.keyEvents[0].slice(0, 60) : (entry.emotionReframe || '').slice(0, 60);
      const tags = (entry.emotionLabels || []).map(l => `<span class="tag">${escapeHtml(l)}</span>`).join('');
      return `<div class="entry-item" data-id="${escapeHtml(entry.id)}">
        <div class="date">${escapeHtml(entry.date)}</div>
        <div class="preview">${escapeHtml(preview)}</div>
        <div class="tags">${tags}</div>
      </div>`;
    }).join('');
    bodyEl.querySelectorAll('.entry-item').forEach(el => {
      el.addEventListener('click', () => openDetail(el.getAttribute('data-id')));
    });
  }

  function renderWeekRecap(bodyEl) {
    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - 7);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = now.toISOString().slice(0, 10);
    const list = state.entries.filter(e => e.date >= startStr && e.date <= endStr);
    renderRangeRecap(bodyEl, list, '本周');
  }

  function renderMonthRecap(bodyEl) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = now.toISOString().slice(0, 10);
    const list = state.entries.filter(e => e.date >= startStr && e.date <= endStr);
    renderRangeRecap(bodyEl, list, '本月');
  }

  function renderRangeRecap(bodyEl, list, title) {
    if (!list.length) {
      bodyEl.innerHTML = `<div class="empty-panel">${title}暂无日记记录</div>`;
      return;
    }
    const allHighlights = list.flatMap(e => e.highlights || []);
    const allGratitude = list.flatMap(e => e.gratitude || []);
    const emotions = {};
    list.forEach(e => (e.emotionLabels || []).forEach(l => { emotions[l] = (emotions[l] || 0) + 1; }));
    const topEmotions = Object.entries(emotions).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k);
    bodyEl.innerHTML = `
      <h3>📅 ${title}共 ${list.length} 天有记录</h3>
      <h4>🎯 高光汇总</h4>
      <ul>${allHighlights.slice(0, 10).map(h => `<li>${escapeHtml(h)}</li>`).join('')}</ul>
      <h4>🙏 感恩瞬间</h4>
      <ul>${[...new Set(allGratitude)].slice(0, 8).map(g => `<li>${escapeHtml(g)}</li>`).join('')}</ul>
      <h4>❤️ 情绪分布</h4>
      <p>${topEmotions.map(e => escapeHtml(e)).join('、')}</p>
      <h4>📋 按日列表</h4>
      <ul>${list.map(e => `<li><button type="button" class="link-btn" data-id="${e.id}">${e.date}</button></li>`).join('')}</ul>
    `;
    bodyEl.querySelectorAll('[data-id]').forEach(btn => {
      btn.addEventListener('click', () => { closePanel(); openDetail(btn.getAttribute('data-id')); });
    });
  }

  // ---------- 详情与编辑、删除 ----------
  function openDetail(entryId) {
    const entry = state.entries.find(e => e.id === entryId);
    if (!entry) return;
    state.detailEntryId = entryId;
    document.getElementById('detailTitle').textContent = '日记 · ' + entry.date;
    document.getElementById('detailBody').innerHTML = renderRecapContent(entry);
    document.getElementById('detailBody').classList.remove('hidden');
    document.getElementById('detailEdit').classList.add('hidden');
    document.getElementById('detailModal').classList.remove('hidden');
    document.getElementById('detailOverlay').classList.remove('hidden');
    document.getElementById('detailOverlay').classList.add('show');

    document.getElementById('btnEditEntry').onclick = () => {
      document.getElementById('detailBody').classList.add('hidden');
      document.getElementById('detailEdit').classList.remove('hidden');
      document.getElementById('editEvents').value = (entry.keyEvents || []).join('\n');
      document.getElementById('editEmotion').value = entry.emotionReframe || '';
      document.getElementById('editHighlights').value = (entry.highlights || []).join('\n');
      document.getElementById('editGratitude').value = (entry.gratitude || []).join('\n');
      document.getElementById('editLearning').value = entry.learning || '';
      document.getElementById('editTomorrow').value = entry.tomorrowAction || '';
    };
    document.getElementById('btnDeleteEntry').onclick = () => {
      state.deleteTargetId = entryId;
      document.getElementById('confirmModal').classList.remove('hidden');
      document.getElementById('confirmOverlay').classList.remove('hidden');
      document.getElementById('confirmOverlay').classList.add('show');
    };
    document.getElementById('btnSaveEdit').onclick = () => saveEdit(entry);
  }

  function saveEdit(entry) {
    entry.keyEvents = document.getElementById('editEvents').value.split('\n').map(s => s.trim()).filter(Boolean);
    entry.emotionReframe = document.getElementById('editEmotion').value.trim();
    entry.highlights = document.getElementById('editHighlights').value.split('\n').map(s => s.trim()).filter(Boolean);
    entry.gratitude = document.getElementById('editGratitude').value.split('\n').map(s => s.trim()).filter(Boolean);
    entry.learning = document.getElementById('editLearning').value.trim();
    entry.tomorrowAction = document.getElementById('editTomorrow').value.trim();
    saveEntries();
    document.getElementById('detailEdit').classList.add('hidden');
    document.getElementById('detailBody').classList.remove('hidden');
    document.getElementById('detailBody').innerHTML = renderRecapContent(entry);
    if (entry.date === getTodayDate()) refreshTodayRecap();
  }

  function closeDetail() {
    document.getElementById('detailModal').classList.add('hidden');
    document.getElementById('detailOverlay').classList.add('hidden');
    document.getElementById('detailOverlay').classList.remove('show');
    state.detailEntryId = null;
  }

  function confirmDelete() {
    if (!state.deleteTargetId) return;
    state.entries = state.entries.filter(e => e.id !== state.deleteTargetId);
    saveEntries();
    if (state.detailEntryId === state.deleteTargetId) closeDetail();
    refreshTodayRecap();
    closeConfirm();
    state.deleteTargetId = null;
  }

  function closeConfirm() {
    document.getElementById('confirmModal').classList.add('hidden');
    document.getElementById('confirmOverlay').classList.add('hidden');
    document.getElementById('confirmOverlay').classList.remove('show');
    state.deleteTargetId = null;
  }

  // ---------- 设置 ----------
  function openSettings() {
    document.getElementById('settingsUserName').value = state.profile?.userName || '';
    document.getElementById('settingsApiBaseUrl').value = state.profile?.apiBaseUrl || '';
    document.getElementById('settingsApiKey').value = state.profile?.apiKey || '';
    const color = state.profile?.monsterColor || MONSTER_COLORS[0];
    renderColorPicker('settingsColorPicker', color, c => { state._settingsColor = c; });
    state._settingsColor = color;
    document.getElementById('settingsModal').classList.remove('hidden');
    document.getElementById('settingsOverlay').classList.remove('hidden');
    document.getElementById('settingsOverlay').classList.add('show');
  }

  function saveSettings() {
    const name = (document.getElementById('settingsUserName').value || '').trim() || '小伙伴';
    const color = state._settingsColor || state.profile?.monsterColor || MONSTER_COLORS[0];
    const apiBaseUrl = (document.getElementById('settingsApiBaseUrl').value || '').trim();
    const apiKey = (document.getElementById('settingsApiKey').value || '').trim();
    saveProfile({
      userName: name,
      monsterColor: color,
      apiBaseUrl: apiBaseUrl || undefined,
      apiKey: apiKey || undefined
    });
    renderMonster('mainMonster', color, emotionToMood(getTodayEntry()?.emotionLabels));
    closeSettings();
  }

  function closeSettings() {
    document.getElementById('settingsModal').classList.add('hidden');
    document.getElementById('settingsOverlay').classList.add('hidden');
    document.getElementById('settingsOverlay').classList.remove('show');
  }

  // ---------- 启动 ----------
  function init() {
    state.profile = loadProfile();
    state.entries = loadEntries();
    if (state.profile && state.profile.userName) {
      showMain();
    } else {
      showOnboarding();
    }
  }

  init();
})();
