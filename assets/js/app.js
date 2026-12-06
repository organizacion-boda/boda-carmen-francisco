/* ============================================================
   Carmen & Francisco · 06.02.2027
   Interacciones, PWA, actualizaciones y utilidades
   ============================================================ */
(function () {
  'use strict';

  var APP_VERSION = '1.3.0';
  var BUILD_DATE = '06.12.2026';
  var LAT = '-40.7580833';
  var LNG = '-72.6981389';
  var MAP_LINKS = {
    apple: 'https://maps.apple.com/?daddr=-40.7580833%2C-72.6981389&dirflg=d&t=m',
    google: 'https://www.google.com/maps/dir/?api=1&destination=-40.7580833%2C-72.6981389&travelmode=driving',
    waze: 'https://waze.com/ul?ll=-40.7580833%2C-72.6981389&navigate=yes&zoom=17'
  };

  var $ = function (selector, context) {
    return (context || document).querySelector(selector);
  };
  var $$ = function (selector, context) {
    return Array.prototype.slice.call((context || document).querySelectorAll(selector));
  };

  var root = document.documentElement;
  var body = document.body;
  var page = document.getElementById('page');
  var edge = document.getElementById('edge');
  var appBtn = document.getElementById('appBtn');
  var edgeIcon = document.getElementById('edgeIcon');
  var edgeLabel = document.getElementById('edgeLabel');
  var edgeSub = document.getElementById('edgeSub');
  var toast = document.getElementById('toast');
  var toastMsg = document.getElementById('toastMsg');
  var toastAction = document.getElementById('toastAction');
  var toastClose = document.getElementById('toastClose');

  var state = {
    deferredPrompt: null,
    registration: null,
    pendingWorker: null,
    reloading: false,
    closing: false,
    openModalId: null,
    modalReturnFocus: null,
    baseHash: '',
    toastTimer: null,
    toastOnAction: null,
    lastUpdateCheck: 0,
    updateCheckTimer: null,
    updateNoticeVersion: null
  };

  var MODAL_IDS = ['info', 'mapa', 'regalo', 'instalar'];
  var standaloneQuery = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;

  function safeStorageGet(store, key) {
    try {
      return window[store].getItem(key);
    } catch (error) {
      return null;
    }
  }

  function safeStorageSet(store, key, value) {
    try {
      window[store].setItem(key, value);
    } catch (error) {
      /* Sin almacenamiento disponible: no es crítico. */
    }
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function isAndroid() {
    return /Android/i.test(navigator.userAgent);
  }

  function isStandalone() {
    return (standaloneQuery && standaloneQuery.matches) || navigator.standalone === true;
  }

  function isModalHash(hash) {
    return MODAL_IDS.indexOf((hash || '').replace('#', '')) !== -1;
  }

  function isSaveData() {
    var connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return !!(connection && (connection.saveData || /(^|-)2g$/.test(connection.effectiveType || '')));
  }

  function setPlatformClasses() {
    if (isIOS()) root.classList.add('is-ios');
    if (isAndroid()) root.classList.add('is-android');
    if (isStandalone()) root.classList.add('is-standalone');
  }

  function updateVersionLabels() {
    var version = document.getElementById('appVersion');
    var updated = document.getElementById('lastUpdate');
    if (version) version.textContent = 'v' + APP_VERSION;
    if (updated) updated.textContent = 'Actualizado ' + BUILD_DATE;
  }

  /* ---------- Copiar al portapapeles (con respaldo para iOS/HTTP) ---------- */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      /* Probar el respaldo. */
    }

    try {
      var helper = document.createElement('textarea');
      helper.className = 'copy-helper';
      helper.value = text;
      helper.setAttribute('readonly', '');
      document.body.appendChild(helper);
      helper.select();
      helper.setSelectionRange(0, helper.value.length);
      var ok = document.execCommand('copy');
      helper.remove();
      return ok;
    } catch (error) {
      return false;
    }
  }

  /* ---------- Avisos flotantes ---------- */
  function hideToast() {
    if (toast) toast.classList.remove('show');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = null;
    state.toastOnAction = null;
    if (toastAction) toastAction.hidden = true;
  }

  function showToast(message, options) {
    if (!toast) return;
    var opts = options || {};
    var duration = typeof opts.duration === 'number' ? opts.duration : 4500;

    window.clearTimeout(state.toastTimer);
    toastMsg.textContent = message;

    if (opts.actionLabel && typeof opts.onAction === 'function') {
      toastAction.hidden = false;
      toastAction.textContent = opts.actionLabel;
      state.toastOnAction = opts.onAction;
    } else {
      toastAction.hidden = true;
      state.toastOnAction = null;
    }

    toast.classList.add('show');
    if (duration > 0) {
      state.toastTimer = window.setTimeout(hideToast, duration);
    }
  }

  if (toastClose) {
    toastClose.addEventListener('click', hideToast);
  }

  if (toastAction) {
    toastAction.addEventListener('click', function () {
      var action = state.toastOnAction;
      hideToast();
      if (action) action();
    });
  }

  /* ---------- Imágenes con carga progresiva ---------- */
  function markImages() {
    $$('.photo-grid img').forEach(function (img) {
      var load = function () {
        img.classList.add('is-loaded');
      };
      if (img.complete && img.naturalWidth > 0) {
        load();
      } else {
        img.addEventListener('load', load, { once: true });
        img.addEventListener('error', load, { once: true });
      }
    });
  }

  /* ---------- Presentación inicial ---------- */
  function initLoader() {
    var loader = document.getElementById('loader');
    var skip = document.getElementById('skipLoader');
    if (!loader) return;

    var started = performance.now();
    var cssMin = parseFloat(getComputedStyle(root).getPropertyValue('--presentation-duration'));
    var cssMax = parseFloat(getComputedStyle(root).getPropertyValue('--presentation-max'));
    var minWait = reduceMotion ? 0 : (isNaN(cssMin) ? 7000 : cssMin);
    var maxWait = reduceMotion ? 0 : (isNaN(cssMax) ? 12000 : Math.max(cssMax, minWait));
    var finished = false;
    var hideTimer = null;
    var revealed = false;

    function reveal() {
      if (revealed) return;
      revealed = true;
      loader.classList.add('out');
      body.classList.remove('is-loading');
      safeStorageSet('sessionStorage', 'cf-visited', '1');
      window.setTimeout(function () {
        loader.setAttribute('hidden', '');
      }, 750);
    }

    function finish(force) {
      /* La carga puede terminar antes de los 7 s y dejar el cierre
         programado. "Entrar" debe poder adelantar ese cierre. */
      if (finished && !force) return;
      if (revealed) return;

      finished = true;
      var elapsed = performance.now() - started;
      var wait = force ? 0 : Math.max(0, minWait - elapsed);

      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(reveal, wait);
    }

    if (skip) {
      skip.addEventListener('click', function () {
        finish(true);
      });
    }

    if (reduceMotion) {
      finish(true);
      return;
    }

    var heroImage = $('.hero-art img');
    var heroReady = Promise.resolve();
    if (heroImage && !(heroImage.complete && heroImage.naturalWidth > 0)) {
      heroReady = new Promise(function (resolve) {
        heroImage.addEventListener('load', resolve, { once: true });
        heroImage.addEventListener('error', resolve, { once: true });
      });
    }

    var fontsReady = document.fonts && document.fonts.ready
      ? document.fonts.ready.catch(function () { })
      : Promise.resolve();

    var pageReady = new Promise(function (resolve) {
      if (document.readyState === 'complete') resolve();
      else window.addEventListener('load', resolve, { once: true });
    });

    /* La presentación no se va antes de que el fondo y las fuentes
       estén listos; si la red es muy lenta, sale a los 12 s. */
    Promise.race([
      Promise.all([pageReady, heroReady, fontsReady]),
      new Promise(function (resolve) { window.setTimeout(resolve, maxWait); })
    ]).then(function () {
      finish(false);
    });

    /* Respaldo absoluto: ninguna presentación debe retener la página. */
    window.setTimeout(function () {
      finish(true);
    }, maxWait + 2600);
  }


  /* ---------- Sistema de ventanas modales ---------- */
  function showModal(id) {
    var modal = document.getElementById(id);
    if (!modal) return;

    $$('.modal-backdrop.open').forEach(function (open) {
      open.classList.remove('open');
      open.setAttribute('inert', '');
    });

    state.openModalId = id;
    state.closing = false;
    modal.classList.add('open');
    modal.removeAttribute('inert');
    body.classList.add('modal-open');
    if (page) page.inert = true;

    window.setTimeout(function () {
      var target = modal.querySelector('.close') ||
        modal.querySelector('button, a[href], [tabindex]:not([tabindex="-1"])');
      if (target) {
        try {
          target.focus({ preventScroll: true });
        } catch (error) {
          target.focus();
        }
      }
    }, 70);
  }

  function hideModal() {
    var modal = document.querySelector('.modal-backdrop.open');
    if (modal) {
      modal.classList.remove('open');
      modal.setAttribute('inert', '');
    }
    state.openModalId = null;
    state.closing = false;
    body.classList.remove('modal-open');
    if (page) page.inert = false;

    var returnFocus = state.modalReturnFocus;
    state.modalReturnFocus = null;
    if (returnFocus && returnFocus.isConnected) {
      window.setTimeout(function () {
        try {
          returnFocus.focus({ preventScroll: true });
        } catch (error) {
          /* Sin foco disponible. */
        }
      }, 40);
    }
  }

  function restoreHash() {
    var target = state.baseHash && !isModalHash(state.baseHash)
      ? state.baseHash
      : window.location.pathname + window.location.search;
    try {
      history.replaceState(null, '', target);
    } catch (error) {
      /* En algunos entornos file:// no se puede reescribir el historial. */
    }
    state.baseHash = '';
  }

  function openModal(id, trigger) {
    if (!document.getElementById(id) || state.openModalId === id) return;

    var first = !state.openModalId;
    if (first) {
      state.modalReturnFocus = trigger || document.activeElement;
      state.baseHash = isModalHash(window.location.hash) ? '' : window.location.hash;
      try {
        history.pushState({ modal: id }, '', '#' + id);
      } catch (error) {
        window.location.hash = '#' + id;
      }
    } else {
      try {
        history.replaceState({ modal: id }, '', '#' + id);
      } catch (error) {
        /* El modal se abre igualmente. */
      }
    }

    showModal(id);
  }

  function closeModal() {
    if (!state.openModalId || state.closing) return;

    /* Cerrar siempre reescribe la entrada actual. Así el hash no queda
       atrapado en el historial y el botón Atrás sigue funcionando. */
    state.closing = true;
    hideModal();
    restoreHash();
    state.closing = false;
  }

  function onPopState() {
    state.closing = false;
    if (state.openModalId) hideModal();
    if (history.state && history.state.modal) {
      state.modalReturnFocus = null;
      showModal(history.state.modal);
    }
  }

  function initHashModal() {
    var initial = window.location.hash.replace('#', '');
    if (MODAL_IDS.indexOf(initial) !== -1) {
      state.baseHash = '';
      showModal(initial);
    }

    /* Los modales cerrados no deben recibir foco ni ser leídos por
       lectores de pantalla. Sin JavaScript esta regla no se aplica,
       así que los enlaces con hash siguen funcionando. */
    $$('.modal-backdrop').forEach(function (modal) {
      if (!modal.classList.contains('open')) modal.setAttribute('inert', '');
    });
  }

  /* ---------- Delegación de clics ---------- */
  document.addEventListener('click', function (event) {
    var target = event.target.closest('a, button');
    if (!target) return;

    if (target.hasAttribute('data-close')) {
      event.preventDefault();
      closeModal();
      return;
    }

    if (target.hasAttribute('data-copy')) {
      event.preventDefault();
      copyButton(target);
      return;
    }

    if (target.hasAttribute('data-open-info')) {
      event.preventDefault();
      openModal('info', target);
      return;
    }

    if (target.hasAttribute('data-open-map')) {
      event.preventDefault();
      openModal('mapa', target);
      return;
    }

    if (target.hasAttribute('data-gift')) {
      event.preventDefault();
      setGift(target);
      openModal('regalo', target);
    }
  });

  $$('.modal-backdrop').forEach(function (backdrop) {
    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) closeModal();
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (state.openModalId) {
        event.preventDefault();
        closeModal();
      } else {
        hideToast();
      }
      return;
    }

    if (event.key !== 'Tab' || !state.openModalId) return;
    var modal = document.querySelector('.modal-backdrop.open .modal');
    if (!modal) return;

    var focusables = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
      .filter(function (element) {
        return element.getClientRects().length > 0;
      });

    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  window.addEventListener('popstate', onPopState);
  window.addEventListener('hashchange', function () {
    var id = window.location.hash.replace('#', '');
    if (MODAL_IDS.indexOf(id) !== -1) {
      if (!state.openModalId) {
        state.baseHash = '';
        state.modalReturnFocus = null;
        showModal(id);
      } else if (state.openModalId !== id) {
        showModal(id);
      }
    } else if (state.openModalId) {
      hideModal();
    }
  });

  /* ---------- Regalos ---------- */
  function setGift(trigger) {
    var name = trigger.getAttribute('data-gift') || 'Un detalle';
    var amount = trigger.getAttribute('data-amount') || '';
    var eyebrow = document.getElementById('giftEyebrow');
    var lede = document.getElementById('giftLede');

    if (eyebrow) eyebrow.textContent = amount ? name + ' · ' + amount : name;
    if (lede) {
      lede.textContent = 'Has elegido ' + name + (amount ? ' (' + amount + ')' : '') +
        '. Puedes usar estos datos para una transferencia directa.';
    }
  }

  async function copyButton(button) {
    var ok = await copyText(button.getAttribute('data-copy') || '');
    if (!ok) {
      showToast('No pudimos copiar automáticamente. Mantén presionado el dato para copiarlo.', { duration: 4500 });
      return;
    }
    var original = button.textContent;
    button.textContent = 'Copiado';
    button.disabled = true;
    window.setTimeout(function () {
      button.textContent = original;
      button.disabled = false;
    }, 1600);
  }

  async function copyAllBankData() {
    var rows = $$('#regalo .transfer-row');
    var text = rows.map(function (row) {
      var label = row.querySelector('.transfer-label');
      var value = row.querySelector('.transfer-value');
      return (label ? label.textContent : '') + ': ' + (value ? value.textContent : '');
    }).join('\n');

    var button = document.getElementById('copyAll');
    var ok = await copyText(text);
    if (!ok) {
      showToast('No pudimos copiar automáticamente.', { duration: 4000 });
      return;
    }
    if (!button) return;
    var original = button.textContent;
    button.textContent = 'Datos copiados';
    window.setTimeout(function () {
      button.textContent = original;
    }, 1800);
  }

  /* ---------- Mapas y ubicación ---------- */
  async function shareLocation() {
    var text = 'Boda de Carmen & Francisco · Desagüe Rupanco, Km 40, Osorno · 6 de febrero de 2027';
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Boda de Carmen & Francisco',
          text: text,
          url: MAP_LINKS.google
        });
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
      }
    }

    var ok = await copyText(text + '\n' + LAT + ', ' + LNG + '\n' + MAP_LINKS.google);
    showToast(ok
      ? 'Ubicación copiada. Pégala en tu app de mapas.'
      : 'Coordenadas: ' + LAT + ', ' + LNG, { duration: 4500 });
  }

  async function copyCoordinates() {
    var ok = await copyText(LAT + ', ' + LNG);
    showToast(ok ? 'Coordenadas copiadas.' : 'No pudimos copiar las coordenadas.', { duration: 3000 });
  }

  async function copyPageLink() {
    var url = window.location.href.split('#')[0];
    var ok = await copyText(url);
    showToast(ok ? 'Enlace copiado.' : 'No pudimos copiar el enlace.', { duration: 3000 });
  }


  /* ---------- Instalación como app / acceso directo ---------- */
  var ICONS = {
    install: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"></path><path d="m7.5 10.5 4.5 4.5 4.5-4.5"></path><path d="M5 20h14"></path></svg>',
    update: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7v5h-5"></path><path d="M4 17v-5h5"></path><path d="M6.1 8.2A7 7 0 0 1 19.5 12"></path><path d="M17.9 15.8A7 7 0 0 1 4.5 12"></path></svg>',
    current: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.2 4.2L19 7"></path></svg>',
    offline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"></path><path d="M8.5 8.5A11 11 0 0 1 21 9.7"></path><path d="M5 12.5a10 10 0 0 1 3.3-2.1"></path><path d="M8.5 16a5 5 0 0 1 7 0"></path><path d="M12 20h.01"></path></svg>'
  };

  function setEdgeState(name) {
    if (!edge || !appBtn) return;
    var labels = {
      install: ['Instalar app', 'Acceso directo'],
      update: ['Actualizar', 'Nueva versión'],
      current: ['Al día', 'v' + APP_VERSION],
      offline: ['Sin conexión', 'Modo offline']
    };
    var label = labels[name] || labels.install;

    edge.setAttribute('data-state', name);
    edgeLabel.textContent = label[0];
    edgeSub.textContent = label[1];
    edgeIcon.innerHTML = ICONS[name] || ICONS.install;
  }

  function updateInstallUI() {
    if (!navigator.onLine) {
      setEdgeState('offline');
      return;
    }
    if (state.pendingWorker) {
      setEdgeState('update');
      return;
    }
    if (isStandalone()) {
      setEdgeState('current');
      return;
    }
    setEdgeState('install');
    if (state.openModalId === 'instalar') renderInstallSheet();
  }

  function renderInstallSheet() {
    var action = document.getElementById('installAction');
    var lede = document.getElementById('installLede');
    var note = document.getElementById('installNote');
    var guide = document.getElementById('installGuide');
    if (!action || !lede || !note || !guide) return;

    if (state.deferredPrompt && !isStandalone()) {
      action.hidden = false;
      action.textContent = 'Agregar acceso';
      lede.textContent = 'Al continuar, tu navegador mostrará una confirmación para agregar el acceso.';
      guide.hidden = true;
      note.hidden = true;
      return;
    }

    action.hidden = true;
    guide.hidden = false;
    if (isIOS()) {
      lede.textContent = 'Sigue estos tres pasos para agregar el acceso desde Safari.';
      selectInstallGuide('ios');
    } else if (isAndroid()) {
      lede.textContent = 'Sigue estos tres pasos para agregar el acceso desde tu navegador.';
      selectInstallGuide('android');
    } else {
      lede.textContent = 'Sigue estos tres pasos para agregar el acceso desde tu computador.';
      selectInstallGuide('desktop');
    }
    note.hidden = false;
  }

  function selectInstallGuide(platform) {
    $$('[data-install-guide]').forEach(function (tab) {
      var selected = tab.getAttribute('data-install-guide') === platform;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    $$('.install-guide-panel').forEach(function (panel) {
      panel.hidden = panel.id !== 'guide-' + platform;
    });
  }

  function openInstallSheet(trigger) {
    if (state.deferredPrompt) {
      promptInstall();
      return;
    }
    renderInstallSheet();
    openModal('instalar', trigger);
  }

  async function promptInstall() {
    if (!state.deferredPrompt) return false;
    var prompt = state.deferredPrompt;
    state.deferredPrompt = null;

    try {
      prompt.prompt();
    } catch (error) {
      updateInstallUI();
      return false;
    }

    var choice = await prompt.userChoice.catch(function () {
      return null;
    });

    if (choice && choice.outcome === 'accepted') {
      showToast('Instalando la app…', { duration: 3000 });
      if (state.openModalId) closeModal();
      updateInstallUI();
      return true;
    }

    showToast('Puedes instalarla cuando quieras desde el botón Instalar.', { duration: 3500 });
    updateInstallUI();
    return false;
  }

  async function onEdgeClick() {
    var mode = edge ? edge.getAttribute('data-state') : 'install';
    if (mode === 'update') {
      applyUpdate();
      return;
    }
    if (mode === 'offline') {
      showToast('Sin conexión. La página sigue funcionando con lo ya descargado.', { duration: 4500 });
      return;
    }
    if (mode === 'current') {
      checkForUpdates({ silent: false });
      return;
    }
    if (state.deferredPrompt) {
      await promptInstall();
      return;
    }
    openInstallSheet(appBtn);
  }

  /* ---------- Actualizaciones ---------- */
  function setUpdateAvailable(worker, version) {
    if (worker) state.pendingWorker = worker;
    if (!navigator.onLine) {
      updateInstallUI();
      return;
    }

    setEdgeState('update');
    var message = version
      ? 'Nueva versión v' + version + ' disponible.'
      : 'Hay una nueva versión disponible.';
    var noticeVersion = version || 'service-worker';
    if (state.updateNoticeVersion !== noticeVersion) {
      state.updateNoticeVersion = noticeVersion;
      showToast(message, {
        actionLabel: 'Actualizar',
        onAction: applyUpdate,
        duration: 0
      });
    }

    if (state.openModalId === 'instalar') renderInstallSheet();
  }

  function applyUpdate() {
    if (!navigator.onLine) {
      showToast('Necesitas conexión para actualizar.', { duration: 4000 });
      return;
    }

    hideToast();

    if (state.pendingWorker) {
      state.reloading = true;
      try {
        state.pendingWorker.postMessage({ type: 'SKIP_WAITING' });
      } catch (error) {
        window.location.reload();
        return;
      }
      /* Respaldo por si el navegador no emite controllerchange. */
      window.setTimeout(function () {
        if (state.reloading) window.location.reload();
      }, 2600);
      return;
    }

    window.location.reload();
  }

  async function checkForUpdates(options) {
    var opts = options || {};
    var silent = !!opts.silent;

    if (!navigator.onLine) {
      if (!silent) showToast('Sin conexión. No se pueden buscar actualizaciones ahora.', { duration: 4000 });
      return;
    }

    state.lastUpdateCheck = Date.now();
    var serverVersion = null;

    try {
      var response = await fetch('version.json?ts=' + Date.now(), { cache: 'no-store' });
      if (response.ok) serverVersion = await response.json();
    } catch (error) {
      /* Si no existe version.json, seguimos con la comprobación del service worker. */
    }

    if (serverVersion && serverVersion.version && serverVersion.version !== APP_VERSION) {
      /* Forzar también la descarga del nuevo service worker antes de ofrecer recargar. */
      if (state.registration) {
        try {
          await state.registration.update();
        } catch (error) {
          /* La recarga sigue siendo un respaldo válido si el worker aún no llega. */
        }
      }
      setUpdateAvailable(null, serverVersion.version);
      return;
    }

    if (state.registration) {
      try {
        await state.registration.update();
      } catch (error) {
        /* Sin conexión o sin permisos: no es crítico. */
      }
    }

    if (state.pendingWorker) return;
    if (!silent) showToast('Estás al día · v' + APP_VERSION, { duration: 3000 });
  }

  function scheduleOfflineCache() {
    if (!navigator.onLine || isSaveData()) return;

    var send = function () {
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CACHE_IMAGES' });
      }
    };

    if (!navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        window.setTimeout(send, 2500);
      }, { once: true });
      return;
    }

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(function () {
        window.setTimeout(send, 3200);
      }, { timeout: 9000 });
    } else {
      window.setTimeout(send, 4500);
    }
  }

  /* ---------- Service worker ---------- */
  async function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1') {
      return;
    }

    try {
      var registration = await navigator.serviceWorker.register('sw.js?version=' + encodeURIComponent(APP_VERSION), {
        scope: './',
        updateViaCache: 'none'
      });
      state.registration = registration;

      if (registration.waiting && navigator.serviceWorker.controller) {
        setUpdateAvailable(registration.waiting);
      }

      registration.addEventListener('updatefound', function () {
        var worker = registration.installing;
        if (!worker) return;
        worker.addEventListener('statechange', function () {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            setUpdateAvailable(worker);
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (state.reloading) window.location.reload();
      });

      navigator.serviceWorker.addEventListener('message', function (event) {
        if (!event.data || event.data.type !== 'OFFLINE_READY') return;
        if (safeStorageGet('localStorage', 'cf-offline-notified') === APP_VERSION) return;
        safeStorageSet('localStorage', 'cf-offline-notified', APP_VERSION);
        showToast('Listo: la página también funciona sin conexión.', { duration: 4200 });
      });

      await navigator.serviceWorker.ready;

      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(function () { });
      }

      scheduleOfflineCache();
    } catch (error) {
      /* La página funciona igual sin service worker. */
    }
  }

  /* ---------- Eventos de instalación y conectividad ---------- */
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    state.deferredPrompt = event;
    updateInstallUI();
    if (state.openModalId === 'instalar') renderInstallSheet();
  });

  window.addEventListener('appinstalled', function () {
    state.deferredPrompt = null;
    root.classList.add('is-standalone');
    updateInstallUI();
    if (state.openModalId === 'instalar') renderInstallSheet();
    showToast('Listo: la página quedó como app en tu dispositivo.', { duration: 4500 });
  });

  if (standaloneQuery) {
    var onStandaloneChange = function () {
      root.classList.toggle('is-standalone', isStandalone());
      updateInstallUI();
    };
    if (standaloneQuery.addEventListener) standaloneQuery.addEventListener('change', onStandaloneChange);
    else if (standaloneQuery.addListener) standaloneQuery.addListener(onStandaloneChange);
  }

  window.addEventListener('online', function () {
    updateInstallUI();
    showToast('Conexión restablecida.', { duration: 2600 });
    checkForUpdates({ silent: true });
  });

  window.addEventListener('offline', function () {
    updateInstallUI();
    showToast('Sin conexión. La página sigue disponible con lo descargado.', { duration: 4500 });
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    updateInstallUI();
    if (navigator.onLine && Date.now() - state.lastUpdateCheck > 60000) {
      checkForUpdates({ silent: true });
    }
  });

  function scheduleUpdateChecks() {
    if (state.updateCheckTimer) window.clearInterval(state.updateCheckTimer);
    state.updateCheckTimer = window.setInterval(function () {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        checkForUpdates({ silent: true });
      }
    }, 5 * 60 * 1000);
  }

  /* ---------- Arranque ---------- */
  function init() {
    setPlatformClasses();
    updateVersionLabels();
    markImages();
    initLoader();
    initHashModal();
    updateInstallUI();
    renderInstallSheet();

    var copyAll = document.getElementById('copyAll');
    if (copyAll) copyAll.addEventListener('click', copyAllBankData);

    var shareButtons = [document.getElementById('shareLocation'), document.getElementById('shareLocation2')];
    shareButtons.forEach(function (button) {
      if (button) button.addEventListener('click', shareLocation);
    });

    var copyCoords = document.getElementById('copyCoords');
    if (copyCoords) copyCoords.addEventListener('click', copyCoordinates);

    var installAction = document.getElementById('installAction');
    if (installAction) {
      installAction.addEventListener('click', function () {
        if (state.deferredPrompt) promptInstall();
        else renderInstallSheet();
      });
    }

    $$('[data-install-guide]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        selectInstallGuide(tab.getAttribute('data-install-guide'));
      });
    });

    if (appBtn) appBtn.addEventListener('click', onEdgeClick);

    registerServiceWorker();
    scheduleUpdateChecks();

    window.setTimeout(function () {
      checkForUpdates({ silent: true });
    }, 6000);

    window.setInterval(function () {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        checkForUpdates({ silent: true });
      }
    }, 30 * 60 * 1000);
  }

  init();
})();
