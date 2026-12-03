/* ============================================================
   Чат-виджет: плавающая кнопка-пузырь + окно чата (Supabase)
   Встраивание на любой сайт одной строкой:
     <script src="https://sazon4ik-beer.github.io/publick-chat/widget.js"></script>
   Ключ Supabase публичный (защита — правилами RLS в базе).
   ============================================================ */
(function () {
  'use strict';

  if (window.__chatWidgetLoaded) return; // защита от повторного подключения
  window.__chatWidgetLoaded = true;

  // ==== НАСТРОЙКИ SUPABASE ====
  var SUPABASE_URL = 'https://giqaufspnbbqyznxmlcx.supabase.co';
  var SUPABASE_ANON_KEY = 'sb_publishable_4hN2xnbJyQBw-RGrnishfg_irkZCHW1';
  // ============================
  // Можно переопределить на странице: window.ChatWidget = { supabaseUrl, supabaseAnonKey }
  var cfg = window.ChatWidget || {};
  if (cfg.supabaseUrl) SUPABASE_URL = cfg.supabaseUrl;
  if (cfg.supabaseAnonKey) SUPABASE_ANON_KEY = cfg.supabaseAnonKey;

  var MAX_MESSAGES = 500;
  var NAME_KEY = 'rt_device_name';
  var COLOR_KEY = 'rt_color';
  var PALETTE = ['#e6194b', '#f58231', '#e6a700', '#3cb44b', '#008080', '#4363d8',
                 '#911eb4', '#f032e6', '#ff7ab8', '#4f8cff', '#38bdf8', '#ffffff'];

  var ICON = {
    chat: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
    clear: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>'
  };

  // 1) Подгружаем supabase-js (UMD), если он ещё не подключён на странице
  function loadSupabase(cb) {
    if (window.supabase && window.supabase.createClient) return cb();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = cb;
    s.onerror = function () { console.error('[чат-виджет] не удалось загрузить supabase-js'); };
    document.head.appendChild(s);
  }

  // 2) Стили (с префиксом cw- чтобы не конфликтовать со стилями сайта)
  var CSS = [
    '.cw-launcher{position:fixed;right:20px;bottom:20px;width:56px;height:56px;border-radius:50%;',
    'background:#4f8cff;color:#fff;border:none;cursor:pointer;display:flex;align-items:center;',
    'justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:2147483000;transition:transform .15s}',
    '.cw-launcher:hover{transform:scale(1.06)}',
    '.cw-panel{position:fixed;right:20px;bottom:88px;width:340px;height:480px;max-height:calc(100vh - 120px);',
    'max-width:calc(100vw - 40px);display:flex;flex-direction:column;overflow:hidden;background:#171a21;',
    'color:#e7e9ee;border:1px solid #2a2f3a;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.5);',
    'font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;z-index:2147483000}',
    '.cw-panel[hidden]{display:none}',
    '.cw-head{position:relative;display:flex;align-items:center;gap:8px;padding:9px 10px;',
    'background:#1e222b;border-bottom:1px solid #2a2f3a}',
    '.cw-dot{width:9px;height:9px;border-radius:50%;background:#666;flex:none}',
    '.cw-dot.on{background:#3cb44b;box-shadow:0 0 8px #3cb44b}',
    '.cw-title{font-weight:600;font-size:14px;white-space:nowrap}',
    '.cw-name{flex:1;min-width:0;background:#171a21;border:1px solid #2a2f3a;color:#e7e9ee;',
    'border-radius:8px;padding:5px 8px;font-size:12px;outline:none}',
    '.cw-name:focus{border-color:#4f8cff}',
    '.cw-icon-btn{flex:none;width:30px;height:30px;display:flex;align-items:center;justify-content:center;',
    'background:#171a21;border:1px solid #2a2f3a;color:#8b93a7;border-radius:8px;cursor:pointer;padding:0}',
    '.cw-icon-btn:hover{border-color:#4f8cff;color:#e7e9ee}',
    '.cw-swatch{width:14px;height:14px;border-radius:50%;background:#4f8cff;box-shadow:0 0 0 1px #2a2f3a;display:block}',
    '.cw-palette{position:absolute;top:calc(100% + 6px);right:8px;z-index:5;background:#1e222b;',
    'border:1px solid #2a2f3a;border-radius:12px;padding:10px;display:grid;grid-template-columns:repeat(4,1fr);',
    'gap:8px;box-shadow:0 12px 30px rgba(0,0,0,.45)}',
    '.cw-palette[hidden]{display:none}',
    '.cw-palette .cw-sw{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}',
    '.cw-palette .cw-sw.active{border-color:#e7e9ee}',
    '.cw-msgs{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:12px;',
    'scrollbar-width:thin;scrollbar-color:#2a2f3a #14171e}',
    '.cw-msgs::-webkit-scrollbar{width:8px}',
    '.cw-msgs::-webkit-scrollbar-track{background:#14171e}',
    '.cw-msgs::-webkit-scrollbar-thumb{background:#2a2f3a;border-radius:8px}',
    '.cw-msgs::-webkit-scrollbar-thumb:hover{background:#4f8cff}',
    '.cw-msg{display:flex;gap:8px;padding:8px 10px;background:#1e222b;border:1px solid #2a2f3a;border-radius:10px;',
    'animation:cwPop .15s ease}',
    '@keyframes cwPop{from{transform:translateY(4px);opacity:0}to{transform:none;opacity:1}}',
    '.cw-msg .cw-who{font-weight:600;white-space:nowrap}',
    '.cw-msg .cw-text{flex:1;min-width:0;word-break:break-word}',
    '.cw-msg .cw-time{color:#8b93a7;font-size:10px;white-space:nowrap}',
    '.cw-empty{color:#8b93a7;font-size:13px;padding:6px 2px}',
    '.cw-form{display:flex;gap:8px;padding:10px;border-top:1px solid #2a2f3a;background:#171a21}',
    '.cw-input{flex:1;min-width:0;background:#1e222b;border:1px solid #2a2f3a;color:#e7e9ee;border-radius:10px;',
    'padding:9px 12px;font:14px/1.3 ui-monospace,"Cascadia Code",Consolas,monospace;outline:none}',
    '.cw-input:focus{border-color:#4f8cff}',
    '.cw-send{flex:none;width:42px;background:#4f8cff;color:#fff;border:none;border-radius:10px;cursor:pointer;',
    'display:flex;align-items:center;justify-content:center;padding:0}',
    '.cw-send:hover{filter:brightness(1.1)}'
  ].join('');

  function injectCss() {
    var el = document.createElement('style');
    el.textContent = CSS;
    document.head.appendChild(el);
  }

  // 3) Разметка виджета
  var HTML =
    '<button class="cw-launcher" id="cwLauncher" type="button" title="Открыть чат" aria-label="Открыть чат">' + ICON.chat + '</button>' +
    '<div class="cw-panel" id="cwPanel" hidden>' +
      '<div class="cw-head">' +
        '<span class="cw-dot" id="cwDot" title="нет связи"></span>' +
        '<span class="cw-title">Чат</span>' +
        '<input class="cw-name" id="cwName" placeholder="Устройство" maxlength="32">' +
        '<button class="cw-icon-btn" id="cwColor" type="button" title="Цвет ника"><span class="cw-swatch" id="cwSwatch"></span></button>' +
        '<button class="cw-icon-btn" id="cwClear" type="button" title="Очистить историю" style="display:none">' + ICON.clear + '</button>' +
        '<button class="cw-icon-btn" id="cwClose" type="button" title="Свернуть">' + ICON.close + '</button>' +
        '<div class="cw-palette" id="cwPalette" hidden></div>' +
      '</div>' +
      '<div class="cw-msgs" id="cwMsgs"><div class="cw-empty">История пуста — напишите первое сообщение</div></div>' +
      '<div class="cw-form">' +
        '<input class="cw-input" id="cwInput" type="text" placeholder="Сообщение…" autocomplete="off">' +
        '<button class="cw-send" id="cwSend" type="button" title="Отправить">' + ICON.send + '</button>' +
      '</div>' +
    '</div>';

  // 4) Инициализация при загрузке (после подключения supabase-js)
  loadSupabase(function () {
    injectCss();

    var root = document.createElement('div');
    root.innerHTML = HTML;
    document.body.appendChild(root);

    var launcher = document.getElementById('cwLauncher');
    var panel = document.getElementById('cwPanel');
    var msgsEl = document.getElementById('cwMsgs');
    var dot = document.getElementById('cwDot');
    var nameInput = document.getElementById('cwName');
    var input = document.getElementById('cwInput');
    var clearBtn = document.getElementById('cwClear');
    var colorBtn = document.getElementById('cwColor');
    var swatchEl = document.getElementById('cwSwatch');
    var paletteEl = document.getElementById('cwPalette');

    var db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    var messages = [];
    var messageIds = new Set();
    var clearEnabled = false;

    // --- Имя устройства (сохраняем на устройстве) ---
    var name = localStorage.getItem(NAME_KEY);
    if (!name) {
      name = 'Устройство ' + Math.floor(100 + Math.random() * 900);
      localStorage.setItem(NAME_KEY, name);
    }
    nameInput.value = name;
    nameInput.addEventListener('input', function () {
      name = nameInput.value.trim().slice(0, 32) || 'Гость';
      localStorage.setItem(NAME_KEY, name);
    });
    nameInput.addEventListener('blur', function () { nameInput.value = name; });

    // --- Цвет ника (сохраняем на устройстве) ---
    var color = localStorage.getItem(COLOR_KEY) || '#4f8cff';
    PALETTE.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cw-sw';
      b.style.background = c;
      b.title = c;
      b.dataset.color = c;
      b.addEventListener('click', function () {
        color = c;
        localStorage.setItem(COLOR_KEY, c);
        applyColor();
        paletteEl.hidden = true;
      });
      paletteEl.appendChild(b);
    });
    function applyColor() {
      swatchEl.style.background = color;
      Array.prototype.forEach.call(paletteEl.children, function (b) {
        b.classList.toggle('active', b.dataset.color === color);
      });
    }
    applyColor();
    colorBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      paletteEl.hidden = !paletteEl.hidden;
    });
    document.addEventListener('click', function (e) {
      if (!paletteEl.hidden && !paletteEl.contains(e.target) && e.target !== colorBtn) paletteEl.hidden = true;
    });

    // --- Показать/скрыть окно чата ---
    function openPanel() {
      panel.hidden = false;
      input.focus();
      scrollToBottom(true);
    }
    function closePanel() { panel.hidden = true; }
    launcher.addEventListener('click', function () { panel.hidden ? openPanel() : closePanel(); });
    document.getElementById('cwClose').addEventListener('click', closePanel);

    function setStatus(on, text) {
      dot.classList.toggle('on', on);
      dot.title = text || '';
    }

    // --- История из базы ---
    function loadHistory() {
      db.from('messages').select('*').order('id', { ascending: false }).limit(MAX_MESSAGES)
        .then(function (res) {
          if (res.error) { setStatus(false, 'ошибка загрузки'); return; }
          messages = (res.data || []).reverse();
          messageIds = new Set(messages.map(function (m) { return m.id; }));
          renderAll();
          if (!panel.hidden) scrollToBottom(true);
        });
    }
    loadHistory();

    // --- Показывать ли кнопку очистки (задан ли пароль в базе) ---
    db.rpc('clear_enabled').then(function (res) {
      if (!res.error && res.data === true) {
        clearEnabled = true;
        clearBtn.style.display = '';
      }
    });

    // --- Реальное время: новые сообщения + сигнал очистки ---
    var firstSubscribe = true;
    var channel = db.channel('chat', { config: { broadcast: { self: false } } });
    channel
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, function (payload) {
        var m = payload.new;
        if (messageIds.has(m.id)) return;
        messageIds.add(m.id);
        messages.push(m);
        if (messages.length > MAX_MESSAGES) {
          var removed = messages.shift();
          messageIds.delete(removed.id);
          renderAll();
        } else {
          appendMessage(m);
        }
      })
      .on('broadcast', { event: 'clear' }, function () {
        messages = [];
        messageIds = new Set();
        renderAll();
      })
      .subscribe(function (status) {
        if (status === 'SUBSCRIBED') {
          setStatus(true, 'на связи');
          if (firstSubscribe) firstSubscribe = false;
          else loadHistory();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setStatus(false, 'нет связи, переподключение…');
        }
      });

    // --- Отправка ---
    function sendMessage() {
      var text = input.value.trim();
      if (text === '') return;
      input.value = '';
      db.from('messages').insert({ name: name || 'Гость', color: color, text: text.slice(0, 500) })
        .then(function (res) {
          if (res.error) { input.value = text; setStatus(false, 'ошибка отправки'); }
        });
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendMessage(); }
    });
    document.getElementById('cwSend').addEventListener('click', function () { sendMessage(); input.focus(); });

    // --- Очистка (только с верным паролем, проверяется на сервере) ---
    clearBtn.addEventListener('click', function () {
      var password = prompt('Пароль для очистки истории:');
      if (password === null) return;
      if (!confirm('Очистить всю историю у всех устройств?')) return;
      db.rpc('clear_messages', { password_input: password }).then(function (res) {
        if (res.error) { alert('Неверный пароль или ошибка очистки'); return; }
        messages = [];
        messageIds = new Set();
        renderAll();
        channel.send({ type: 'broadcast', event: 'clear', payload: {} });
      });
    });

    // --- Отрисовка ---
    function renderAll() {
      msgsEl.innerHTML = '';
      if (!messages.length) {
        msgsEl.innerHTML = '<div class="cw-empty">История пуста — напишите первое сообщение</div>';
        return;
      }
      var frag = document.createDocumentFragment();
      for (var i = 0; i < messages.length; i++) frag.appendChild(buildMessage(messages[i]));
      msgsEl.appendChild(frag);
    }

    function appendMessage(m) {
      var empty = msgsEl.querySelector('.cw-empty');
      if (empty) empty.remove();
      var nearBottom = msgsEl.scrollTop + msgsEl.clientHeight >= msgsEl.scrollHeight - 40;
      msgsEl.appendChild(buildMessage(m));
      if (nearBottom) scrollToBottom();
    }

    function buildMessage(m) {
      var row = document.createElement('div');
      row.className = 'cw-msg';

      var who = document.createElement('div');
      who.className = 'cw-who';
      who.style.color = m.color || color;
      who.textContent = m.name || 'Гость';

      var text = document.createElement('div');
      text.className = 'cw-text';
      text.textContent = m.text;

      var time = document.createElement('div');
      time.className = 'cw-time';
      time.textContent = new Date(m.created_at || m.time).toLocaleTimeString('ru-RU');

      row.appendChild(who);
      row.appendChild(text);
      row.appendChild(time);
      return row;
    }

    function scrollToBottom(instant) {
      if (instant) msgsEl.scrollTop = msgsEl.scrollHeight;
      else msgsEl.scrollTo({ top: msgsEl.scrollHeight, behavior: 'smooth' });
    }

    window.addEventListener('beforeunload', function () { db.removeChannel(channel); });
  });
})();
