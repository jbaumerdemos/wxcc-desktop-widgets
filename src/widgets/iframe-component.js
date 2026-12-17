class IframeComponent extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.startThemeWatch();
    this.render();
  }

  disconnectedCallback() {
    this.stopThemeWatch();
    this.detachKept();
  }

  // isdarkmode is observed so the frame reloads with the new isDarkMode
  // param when the Desktop theme is toggled ($STORE.app.darkMode).
  static get observedAttributes() {
    return ['frameurl', 'isdarkmode'];
  }

  // ── Live theme tracking (only when the layout passes isDarkMode) ─────────
  // WxCC does not push a $STORE.app.darkMode change to a page that is already
  // open, so the frame only changed theme after navigating away and back.
  // Follow the Desktop's theme directly instead: the ax-dark-theme event its
  // dark-mode switch fires, plus a once-a-second check of the Desktop's
  // global theme manager in case the event does not reach window.
  desktopDarkMode() {
    const m = window.MomentumUIThemeManager;
    return m && typeof m.isDarkMode === 'boolean' ? m.isDarkMode : undefined;
  }

  startThemeWatch() {
    if (this._stopThemeWatch || !this.hasAttribute('isdarkmode')) return;
    const apply = (dark) => {
      if (typeof dark !== 'boolean') return;
      const v = String(dark);
      if (v === this.currentDarkMode()) return;
      this._liveDark = v;
      this.render();
    };
    const onThemeEvent = (e) => apply(e && e.detail ? e.detail.darkTheme : undefined);
    window.addEventListener('ax-dark-theme', onThemeEvent);
    const timer = setInterval(() => apply(this.desktopDarkMode()), 1000);
    this._stopThemeWatch = () => {
      window.removeEventListener('ax-dark-theme', onThemeEvent);
      clearInterval(timer);
    };
  }

  stopThemeWatch() {
    if (this._stopThemeWatch) { this._stopThemeWatch(); this._stopThemeWatch = null; }
  }

  // The live value wins over the attribute until the layout sets the attribute again.
  currentDarkMode() {
    return this._liveDark !== undefined ? this._liveDark : this.getAttribute('isdarkmode');
  }

  // ── Keep-alive mode (opt-in with the attribute keepAlive="true") ─────────
  // Moving or re-creating an <iframe> reloads it, so a kept iframe lives
  // permanently in a fixed layer on <body>. While this component is on screen
  // the iframe is positioned over the component; when WxCC detaches the
  // component (user navigates to another page) the iframe is only hidden, so
  // its page state survives and nothing reloads on return.
  isKeepAlive() {
    const v = (this.getAttribute('keepAlive') || '').trim().toLowerCase();
    return v === 'true' || v === '1' || v === 'yes';
  }

  // Nearest ancestor (crossing shadow roots) that forms its own stacking
  // context. Everything inside it paints below the Desktop's popups, which sit
  // outside it, so the kept iframe never covers the wrap-up list or call alerts.
  findStackingParent() {
    let n = this;
    while (n) {
      n = n.assignedSlot || n.parentElement || (n.getRootNode() && n.getRootNode().host) || null;
      if (!n || n === document.body || n === document.documentElement) break;
      const c = getComputedStyle(n);
      const ctx = c.isolation === 'isolate'
        || (c.position !== 'static' && c.zIndex !== 'auto')
        || c.transform !== 'none' || c.filter !== 'none'
        || parseFloat(c.opacity) < 1
        || /paint|layout/.test(c.contain);
      if (ctx) return n.shadowRoot || n;
    }
    return document.body;
  }

  keepAliveStore() {
    const s = window.__iframeKeepAlive || (window.__iframeKeepAlive = { frames: new Map(), layer: null });
    if (!s.layer || !s.layer.isConnected) {
      const layer = document.createElement('div');
      layer.id = 'iframe-keepalive-layer';
      layer.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:0;';
      this.findStackingParent().appendChild(layer);
      s.layer = layer;
    }
    return s;
  }

  attachKept(finalURL, key) {
    const store = this.keepAliveStore();
    // Optional per-page override: keepAliveZ="5" (z-index inside the layer's context)
    const z = (this.getAttribute('keepAliveZ') || '').trim();
    if (/^-?\d+$/.test(z)) store.layer.style.zIndex = z;
    let iframe = store.frames.get(key);
    if (!iframe || !iframe.isConnected) {
      iframe = document.createElement('iframe');
      iframe.setAttribute('allow', 'camera;microphone');
      iframe.style.cssText = 'position:fixed;border:none;display:none;background:#fff;';
      store.layer.appendChild(iframe);
      store.frames.set(key, iframe);
    }
    // Only reload when the target actually changed (e.g. a different ANI)
    if (iframe.getAttribute('src') !== finalURL) {
      iframe.setAttribute('src', finalURL);
    }

    this.shadowRoot.innerHTML = '<div style="width:100%;height:100%;"></div>';
    const slot = this.shadowRoot.firstElementChild;
    this._keptFrame = iframe;
    iframe.style.display = 'block';

    this._stopTracking && this._stopTracking();
    let alive = true;
    let last = '';
    const track = () => {
      if (!alive) return;
      const r = slot.getBoundingClientRect();
      const sig = r.left + ',' + r.top + ',' + r.width + ',' + r.height;
      if (sig !== last) {
        last = sig;
        iframe.style.left = r.left + 'px';
        iframe.style.top = r.top + 'px';
        iframe.style.width = r.width + 'px';
        iframe.style.height = r.height + 'px';
      }
      requestAnimationFrame(track);
    };
    requestAnimationFrame(track);
    this._stopTracking = () => { alive = false; };
  }

  detachKept() {
    if (this._stopTracking) { this._stopTracking(); this._stopTracking = null; }
    if (this._keptFrame) { this._keptFrame.style.display = 'none'; this._keptFrame = null; }
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'isdarkmode') {
      this._liveDark = undefined;           // the layout's new value takes over
      if (this.isConnected) this.startThemeWatch();
    }
    if (oldValue !== newValue && this.isConnected) {
      this.scheduleRender();
    }
  }

  // Attributes set in the same tick (frameURL, then isDarkMode…) cause one
  // render, not one iframe load each. connectedCallback renders on its own.
  scheduleRender() {
    if (this._renderQueued) return;
    this._renderQueued = true;
    queueMicrotask(() => {
      this._renderQueued = false;
      if (this.isConnected) this.render();
    });
  }

  // Map of lowercased attribute name -> desired camelCase param name.
  // Add any camelCase params your pages expect here.
  static get camelCaseMap() {
    return {
      'screenpopurl': 'screenPopUrl',
      'screenpoptarget': 'screenPopTarget',
      'agentid': 'agentId',
      'agentname': 'agentName',
      'agentemailid': 'agentEmailId',
      'agentdn': 'agentDn',
      'customername': 'customerName',
      'customernumber': 'customerNumber',
      'isdarkmode': 'isDarkMode',
      'currenttaskid': 'currentTaskID',
      'bookid': 'bookId',
      'phonenumber': 'phoneNumber'
      // extend as needed
    };
  }

  isValidUrl(value) {
    if (!value) return false;
    const v = value.trim();
    if (v === '') return false;
    if (v === 'null' || v === 'undefined') return false;
    if (v.startsWith('$STORE')) return false;
    return /^https?:\/\//i.test(v);
  }

  normalizeParamValue(value) {
    if (value == null) return 'null';
    const v = String(value).trim();
    if (v === '') return 'null';
    if (v === 'undefined') return 'null';
    if (v.startsWith('$STORE')) return 'null';
    return v;
  }

  // Return the camelCase param name for a given (lowercased) attribute name.
  // Falls back to the original name if it's not in the map.
  toCamelCase(attrName) {
    const map = IframeComponent.camelCaseMap;
    const lower = attrName.toLowerCase();
    return map[lower] || attrName;
  }

  renderEmptyState(message) {
    this.shadowRoot.innerHTML = `
      <style>
        .empty {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          font-family: sans-serif;
          color: #6b7280;
          padding: 16px;
          text-align: center;
        }
      </style>
      <div class="empty">${message}</div>
    `;
  }

  render() {
    const frameURL = this.getAttribute('frameURL');

    if (!this.isValidUrl(frameURL)) {
      console.warn('[iframe-component] frameURL not ready or invalid:', frameURL);
      this.renderEmptyState('iframeURL is invalid');
      return;
    }

    const params = new URLSearchParams();
    for (let attr of this.attributes) {
      if (attr.name.toLowerCase() === 'frameurl') continue;
      if (attr.name.toLowerCase() === 'keepalive') continue;
      if (attr.name.toLowerCase() === 'keepalivez') continue;
      const paramName = this.toCamelCase(attr.name);              // restore camelCase
      const value = attr.name.toLowerCase() === 'isdarkmode' ? this.currentDarkMode() : attr.value;
      params.append(paramName, this.normalizeParamValue(value));
    }

    let finalURL = frameURL.trim();
    const queryString = params.toString();
    if (queryString) {
      const separator = finalURL.includes('?') ? '&' : '?';
      finalURL = `${finalURL}${separator}${queryString}`;
    }

    let safeURL;
    try {
      safeURL = new URL(finalURL).href;
    } catch (e) {
      console.error('[iframe-component] Malformed final URL:', finalURL, e);
      this.renderEmptyState('iframeURL is invalid');
      return;
    }

    console.log('[iframe-component] Loading:', safeURL);

    if (this.isKeepAlive()) {
      this.attachKept(encodeURI(safeURL), frameURL.trim());
      return;
    }
    this.detachKept();

    // Same URL already loaded: keep the frame instead of reloading it.
    const existing = this.shadowRoot.querySelector('iframe');
    if (existing && existing.getAttribute('src') === encodeURI(safeURL)) return;

    this.shadowRoot.innerHTML = `
      <style>
        iframe {
          width: 100%;
          height: 100%;
          border: none;
        }
      </style>
      <iframe src="${encodeURI(safeURL)}" allow="camera;microphone"></iframe>
    `;
  }
}

if (!customElements.get('iframe-component')) {
  customElements.define('iframe-component', IframeComponent);
}