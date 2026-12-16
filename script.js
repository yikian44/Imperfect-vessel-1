    // Touch device detection and layout dimension caching
    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    let cachedPanelHeight = 0;
    let cachedPanelTop = window.innerHeight;

    function updateCachedPanelDimensions() {
      const uiPanelEl = document.getElementById('ui-panel');
      if (uiPanelEl) {
        cachedPanelHeight = uiPanelEl.offsetHeight || 0;
        if (uiPanelEl.classList.contains('visible')) {
          cachedPanelTop = window.innerHeight - cachedPanelHeight;
        } else {
          cachedPanelTop = window.innerHeight;
        }
      }
    }

    // Dynamic Visual Viewport Height tracking to prevent iOS Safari layout shift bugs
    function refreshViewport() {
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
      updateCachedPanelDimensions();
    }
    refreshViewport();
    window.visualViewport?.addEventListener('resize', refreshViewport);
    window.visualViewport?.addEventListener('scroll', refreshViewport);
    window.addEventListener('pageshow', refreshViewport);
    window.addEventListener('resize', refreshViewport);

    // Global tactile feedback for button clicks on touch devices
    document.addEventListener('click', (e) => {
      const button = e.target.closest('button, .color-option, .texture-btn, .tab-btn');
      if (button && window.navigator && window.navigator.vibrate) {
        try { window.navigator.vibrate(10); } catch(err) {}
      }
    });

    let editCount = 0;
    let lastNotifiedEditCount = 0;
    let currentFinalText = "You knew when to stop.";
    let currentFinalQuote = "\"Less is more.\" — Ludwig Mies van der Rohe";
    let activeToastTimeout = null;

    const relaxPhrases = [
      {
        minEdit: 3,
        text: "Take a deep breath. Imperfection is natural."
      },
      {
        minEdit: 7,
        text: "It doesn't need to be flawless to be beautiful."
      },
      {
        minEdit: 12,
        text: "Let your hands rest for a moment. Feel the calm."
      },
      {
        minEdit: 18,
        text: "Shattered pieces hold their own quiet grace."
      },
      {
        minEdit: 22,
        text: "You don't have to fix every detail. Allow cracks to exist."
      },
      {
        minEdit: 28,
        text: "Not everything needs perfection. Release whenever ready."
      }
    ];

    function checkRelaxNotification() {
      if (isSettling || isPrologue) return;
      if (editCount >= 3 && (lastNotifiedEditCount === 0 || editCount - lastNotifiedEditCount >= 4)) {
        lastNotifiedEditCount = editCount;
        showRelaxNotification(editCount);
      }
    }

    function showRelaxNotification(count) {
      const container = document.getElementById('relax-toast-container');
      if (!container) return;

      if (activeToastTimeout) {
        clearTimeout(activeToastTimeout);
        activeToastTimeout = null;
      }

      const oldToasts = container.querySelectorAll('.relax-toast');
      oldToasts.forEach(t => {
        t.classList.add('snap-out');
        setTimeout(() => { if (t.parentNode) t.remove(); }, 100);
      });

      let item = relaxPhrases[0];
      for (let i = relaxPhrases.length - 1; i >= 0; i--) {
        if (count >= relaxPhrases[i].minEdit) {
          item = relaxPhrases[i];
          break;
        }
      }

      const toast = document.createElement('div');
      toast.className = 'relax-toast';
      toast.innerHTML = `<div class="relax-toast-text">${item.text}</div>`;

      container.appendChild(toast);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          toast.classList.add('visible');
        });
      });

      // Display for 3.2 seconds, then snap out ("一下子消失")
      activeToastTimeout = setTimeout(() => {
        toast.classList.add('snap-out');
        setTimeout(() => {
          if (toast.parentNode) toast.remove();
        }, 100);
      }, 3200);
    }

    let isSettling = false;
    let isFreeArrange = false;
    let isCustomArranged = false;
    let moveHistory = [];
    let redoHistory = [];
    let selectedFragment = null;
    let returningFragment = null;
    let time = 0;
    let isPrologue = true;
    let isIntroComplete = false;
    let topZIndex = 100;


    // Prologue Sequence — run immediately once DOM is ready (do NOT wait for window.load / external fonts)
    function initIntroSequence() {
      // Pre-bake complex SVG filters into static image patterns to prevent lag on mobile while keeping the organic look
      const bake = (svgString, imgId) => {
        const encoded = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgString);
        const imgElem = document.getElementById(imgId);
        if (imgElem) imgElem.setAttribute("href", encoded);
      };

      bake(
        `<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' result='noise'/><feColorMatrix type='matrix' values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.45 0' in='noise'/></filter><rect width='100%' height='100%' filter='url(#f)'/></svg>`,
        'img-matte'
      );

      bake(
        `<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='1.8' numOctaves='2' result='noise'/><feColorMatrix type='matrix' values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.7 0' in='noise'/></filter><rect width='100%' height='100%' filter='url(#f)'/></svg>`,
        'img-grainy'
      );

      bake(
        `<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='2' result='n'/><feComponentTransfer in='n' result='s'><feFuncA type='discrete' tableValues='0 0 0 0 0 0 0.5 0.8 1 1'/></feComponentTransfer><feColorMatrix type='matrix' values='0 0 0 0 0.15  0 0 0 0 0.12  0 0 0 0 0.08  0 0 0 1.5 0' in='s'/></filter><rect width='100%' height='100%' filter='url(#f)'/></svg>`,
        'img-speckled'
      );

      bake(
        `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><filter id='glaze-lighting' x='0%' y='0%' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.015' numOctaves='2' result='noise' /><feColorMatrix type='matrix' values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.2126 0.7152 0.0722 0 0' in='noise' result='bumpMap' /><feSpecularLighting in='bumpMap' surfaceScale='15' specularConstant='1.8' specularExponent='45' lighting-color='#ffffff' result='spec'><fePointLight x='100' y='-50' z='150' /></feSpecularLighting></filter><rect width='400' height='400' fill='transparent' filter='url(#glaze-lighting)'/><path d='M-100 -100 L500 500' stroke='rgba(255,255,255,0.5)' stroke-width='80' filter='url(#b20)' /><path d='M0 -100 L600 500' stroke='rgba(255,255,255,0.3)' stroke-width='30' filter='url(#b8)' /><filter id='b20'><feGaussianBlur stdDeviation='20'/></filter><filter id='b8'><feGaussianBlur stdDeviation='8'/></filter></svg>`,
        'img-glaze'
      );

      const loader = document.getElementById('ll-loader');
      const video = document.getElementById('loader-video');
      const siteLogo = document.getElementById('site-logo');
      const prologue = document.getElementById('prologue');
      const skipHint = document.getElementById('loader-skip-hint');
      const firstPlayHint = document.getElementById('first-play-hint');
      const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

      let firstHintDismissed = false;
      let firstHintTimer = null;
      function dismissFirstPlayHint() {
        if (firstHintDismissed) return;
        firstHintDismissed = true;
        if (firstHintTimer) clearTimeout(firstHintTimer);
        if (firstPlayHint) firstPlayHint.classList.remove('visible');
      }
      function scheduleFirstPlayHint() {
        if (!firstPlayHint || firstHintDismissed) return;
        const glazeAction = isCoarsePointer ? 'Tap to glaze' : 'Click to glaze';
        firstPlayHint.innerHTML = `
          <span class="hint-step">
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/>
              <polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/>
              <line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/>
            </svg>
            <span>Drag shards</span>
          </span>
          <span class="hint-sep" aria-hidden="true"></span>
          <span class="hint-step">
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
            </svg>
            <span>${glazeAction}</span>
          </span>
          <span class="hint-sep" aria-hidden="true"></span>
          <span class="hint-step">
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>
            </svg>
            <span>Release</span>
          </span>
        `;
        firstHintTimer = setTimeout(() => {
          if (!firstHintDismissed && !isSettling && !isPrologue) {
            firstPlayHint.classList.add('visible');
          }
        }, 650);
        // Auto-fade out quietly after 11s even without interaction
        setTimeout(dismissFirstPlayHint, 11650);
      }

      // Dismiss whisper hint on the user's very first canvas, panel, or RELEASE interaction
      ['canvas-container', 'ui-panel', 'let-go-btn'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const onInteract = () => { if (!isPrologue) dismissFirstPlayHint(); };
        el.addEventListener('pointerdown', onInteract, { passive: true });
        el.addEventListener('click', onInteract, { passive: true });
      });

      if (video) {
        const INTRO_PLAYBACK_RATE = 2.0;
        let introDone = false;
        let hasStartedPlaying = false;
        let autoplayBlocked = false;
        let playStartTs = 0;
        let skipHintTimer = null;
        let fallbackTimer = null;
        let autoplayCheckTimer = null;
        const introStartTs = Date.now();

        const applyPlaybackRate = () => {
          try {
            video.defaultPlaybackRate = INTRO_PLAYBACK_RATE;
            if (video.playbackRate !== INTRO_PLAYBACK_RATE) {
              video.playbackRate = INTRO_PLAYBACK_RATE;
            }
          } catch (_) {}
        };

        const scheduleFallback = (delayMs) => {
          if (introDone) return;
          clearTimeout(fallbackTimer);
          fallbackTimer = setTimeout(() => {
            if (
              !introDone &&
              hasStartedPlaying &&
              !video.paused &&
              !video.ended &&
              Number.isFinite(video.duration) &&
              video.duration > 0 &&
              video.currentTime < video.duration - 0.25
            ) {
              const rate = video.playbackRate > 0 ? video.playbackRate : INTRO_PLAYBACK_RATE;
              const remainingMs = Math.max(2000, ((video.duration - video.currentTime) / rate) * 1000 + 4000);
              scheduleFallback(remainingMs);
              return;
            }
            triggerFallback(false);
          }, delayMs);
        };

        const markPlaying = () => {
          if (introDone) return;
          applyPlaybackRate();
          if (!hasStartedPlaying) {
            hasStartedPlaying = true;
            autoplayBlocked = false;
            playStartTs = Date.now();
            clearTimeout(autoplayCheckTimer);
            if (loader) loader.classList.add('video-playing');
          }
          const duration = (Number.isFinite(video.duration) && video.duration > 0) ? video.duration : 10.5;
          const rate = video.playbackRate > 0 ? video.playbackRate : INTRO_PLAYBACK_RATE;
          const remainingMs = Math.max(2000, ((duration - video.currentTime) / rate) * 1000 + 4500);
          scheduleFallback(remainingMs);
        };

        const attemptPlay = () => {
          if (introDone) return;
          applyPlaybackRate();
          // Do not mutate attributes or re-call play() if the video is already actively playing
          if (!video.paused && !video.ended) {
            if (video.readyState >= 2) markPlaying();
            return;
          }
          video.muted = true;
          video.defaultMuted = true;
          video.playsInline = true;
          try {
            const playPromise = video.play();
            if (playPromise !== undefined && typeof playPromise.then === 'function') {
              playPromise.then(() => {
                autoplayBlocked = false;
                applyPlaybackRate();
                if (!video.paused && video.readyState >= 2) markPlaying();
              }).catch((err) => {
                if (err && err.name === 'NotAllowedError') {
                  autoplayBlocked = true;
                }
              });
            }
          } catch (_) {}
        };

        const handleSkipKey = (e) => {
          if (introDone) return;
          if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
            e.preventDefault();
            triggerFallback(true);
          }
        };

        const handleSkipHintTap = (e) => {
          if (introDone) return;
          e.stopPropagation();
          triggerFallback(true);
        };

        const handleSkipTap = (e) => {
          if (introDone) return;
          if (skipHint && (e.target === skipHint || skipHint.contains(e.target))) {
            e.stopPropagation();
            triggerFallback(true);
            return;
          }
          // If playback hasn't started yet (e.g. iOS Low Power Mode paused autoplay),
          // let tapping the stage start the animation instead of dismissing it.
          if (!hasStartedPlaying || Date.now() - playStartTs < 800 || Date.now() - introStartTs < 500) {
            attemptPlay();
            return;
          }
          e.stopPropagation();
          triggerFallback(true);
        };

        function triggerFallback(fast = false) {
          if (introDone) return;
          introDone = true;
          clearTimeout(fallbackTimer);
          clearTimeout(skipHintTimer);
          clearTimeout(autoplayCheckTimer);

          try { video.pause(); } catch (_) {}

          window.removeEventListener('touchstart', attemptPlay);
          window.removeEventListener('pointerdown', attemptPlay);
          window.removeEventListener('keydown', handleSkipKey);
          if (loader) loader.removeEventListener('click', handleSkipTap);
          if (skipHint) {
            skipHint.removeEventListener('click', handleSkipHintTap);
            skipHint.classList.remove('visible');
          }

          if (loader && loader.style.display !== 'none') {
            if (fast) loader.style.transitionDuration = '0.45s';
            loader.classList.add('slide-up');
            isPrologue = false;
            if (prologue) prologue.style.display = 'none';
            if (siteLogo) siteLogo.classList.add('visible');
            setTimeout(() => {
              loader.style.display = 'none';
              isIntroComplete = true;
              scheduleFirstPlayHint();
            }, fast ? 480 : 1100);
          } else {
            isPrologue = false;
            isIntroComplete = true;
            if (prologue) prologue.style.display = 'none';
            if (siteLogo) siteLogo.classList.add('visible');
            scheduleFirstPlayHint();
          }
        }

        video.muted = true;
        video.defaultMuted = true;
        video.playsInline = true;
        applyPlaybackRate();

        // Generous initial load ceiling so slow mobile networks never cut off buffering;
        // once playback starts, markPlaying() reschedules to match the full video duration.
        scheduleFallback(20000);

        if (!video.paused && video.readyState >= 2) {
          markPlaying();
        } else {
          attemptPlay();
        }

        video.addEventListener('loadedmetadata', attemptPlay);
        video.addEventListener('canplay', attemptPlay);
        video.addEventListener('loadeddata', attemptPlay);
        video.addEventListener('play', applyPlaybackRate);
        video.addEventListener('playing', markPlaying);
        video.addEventListener('waiting', () => {
          if (hasStartedPlaying && !introDone) {
            const duration = (Number.isFinite(video.duration) && video.duration > 0) ? video.duration : 10.5;
            const rate = video.playbackRate > 0 ? video.playbackRate : INTRO_PLAYBACK_RATE;
            const remainingMs = Math.max(3000, ((duration - video.currentTime) / rate) * 1000 + 6000);
            scheduleFallback(remainingMs);
          }
        });
        window.addEventListener('touchstart', attemptPlay, { passive: true });
        window.addEventListener('pointerdown', attemptPlay, { passive: true });
        window.addEventListener('keydown', handleSkipKey);
        if (loader) loader.addEventListener('click', handleSkipTap);
        if (skipHint) skipHint.addEventListener('click', handleSkipHintTap);

        if (skipHint) {
          skipHint.textContent = isCoarsePointer ? 'TAP TO SKIP' : 'CLICK TO SKIP';
          skipHintTimer = setTimeout(() => {
            if (!introDone) skipHint.classList.add('visible');
          }, 1100);
        }

        video.addEventListener('error', () => triggerFallback(true));

        // Only fall back early if the OS explicitly blocked autoplay (e.g. iOS Low Power Mode)
        // or no video source is available; never cut off normal mobile buffering.
        autoplayCheckTimer = setTimeout(() => {
          if (introDone || hasStartedPlaying || !video.paused || video.currentTime > 0) return;
          if (autoplayBlocked || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
            triggerFallback(false);
          } else {
            attemptPlay();
          }
        }, 7000);

        video.addEventListener('ended', () => triggerFallback(false));

        // Sync crystalline chime clink sound to play at 5.0 seconds
        let chimePlayed = false;
        video.addEventListener('timeupdate', () => {
          if (!introDone && video.currentTime > 0.05 && !hasStartedPlaying) {
            markPlaying();
          }
          if (!introDone && video.currentTime >= 5.0 && !chimePlayed) {
            chimePlayed = true;
            try { if (typeof playClink === 'function') playClink(); } catch (_) {}
          }
        });
      } else {
        isPrologue = false;
        isIntroComplete = true;
        if (prologue) prologue.style.display = 'none';
        if (siteLogo) siteLogo.classList.add('visible');
        if (loader) loader.style.display = 'none';
        scheduleFirstPlayHint();
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initIntroSequence, { once: true });
    } else {
      initIntroSequence();
    }

    // Custom Cursor Logic
    const customCursor = document.getElementById('custom-cursor');
    let cursorX = window.innerWidth / 2;
    let cursorY = window.innerHeight / 2;
    let cursorTargetX = cursorX;
    let cursorTargetY = cursorY;
    let hardwareX = cursorX;
    let hardwareY = cursorY;

    const crackCanvas = document.getElementById('crack-canvas');
    let lastCrackX = null;
    let lastCrackY = null;
    const CRACK_THRESHOLD = 30; // pixels

    function generateCrackPath(x1, y1, x2, y2) {
      // Add jitter for fracture look
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) return "";
      
      const angle = Math.atan2(dy, dx);
      // Random midpoints
      const numMidpoints = Math.floor(Math.random() * 2) + 1; // 1 to 2 midpoints
      
      let d = `M ${x1} ${y1} `;
      for (let i = 1; i <= numMidpoints; i++) {
        const t = i / (numMidpoints + 1);
        const basePathX = x1 + dx * t;
        const basePathY = y1 + dy * t;
        
        // Perpendicular jitter
        const jitterAmt = (Math.random() - 0.5) * dist * 0.4;
        const jitterX = Math.cos(angle + Math.PI / 2) * jitterAmt;
        const jitterY = Math.sin(angle + Math.PI / 2) * jitterAmt;
        
        d += `L ${basePathX + jitterX} ${basePathY + jitterY} `;
      }
      d += `L ${x2} ${y2}`;
      return d;
    }

    window.addEventListener('pointermove', (e) => {
      if (returningFragment) {
        const dx = e.clientX - hardwareX;
        const dy = e.clientY - hardwareY;
        if (Math.hypot(dx, dy) > 3) {
          returningFragment = null;
        }
      }

      hardwareX = e.clientX;
      hardwareY = e.clientY;

      if (!isTouchDevice) {
        cursorTargetX = e.clientX;
        cursorTargetY = e.clientY;
        
        // Immediate update during drag for tight responsiveness
        if (fragments && fragments.some(f => f.isDragging)) {
          cursorX = cursorTargetX;
          cursorY = cursorTargetY;
        }
      }

      // Crack trail logic
      if (crackCanvas && isPrologue === false) { // Only draw trail after prologue
        if (lastCrackX === null) {
          lastCrackX = e.clientX;
          lastCrackY = e.clientY;
        } else {
          const dx = e.clientX - lastCrackX;
          const dy = e.clientY - lastCrackY;
          if (Math.hypot(dx, dy) > CRACK_THRESHOLD) {
            const pathData = generateCrackPath(lastCrackX, lastCrackY, e.clientX, e.clientY);
            const pathNode = document.createElementNS("http://www.w3.org/2000/svg", "path");
            pathNode.setAttribute("d", pathData);
            pathNode.setAttribute("class", "crack-line");
            crackCanvas.appendChild(pathNode);
            
            // Fade out and remove
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                pathNode.style.opacity = '0';
              });
            });
            setTimeout(() => {
              if (pathNode.parentNode === crackCanvas) {
                crackCanvas.removeChild(pathNode);
              }
            }, 3000);
            
            lastCrackX = e.clientX;
            lastCrackY = e.clientY;
          }
        }
      }
    });

    // DOM Elements
    const container = document.getElementById('canvas-container');
    const uiPanel = document.getElementById('ui-panel');
    uiPanel.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    const colorOptions = document.getElementById('color-options');
    const letGoBtn = document.getElementById('let-go-btn');
    const finalMessage = document.getElementById('final-message');

    // Prevent uiPanel clicks from deselecting the active fragment
    uiPanel.addEventListener('pointerdown', (e) => e.stopPropagation());

    // Palette Categorization
    const colorCategories = {
      "Wabi-Sabi": [
        '#8c7c61', '#5e604f', '#d1c7b7', '#4a4542', '#9e8c78'
      ],
      "Terracotta Sand": [
        '#b85d43', '#a36b54', '#d9a07b', '#b58e2a', '#703d2b'
      ],
      "Indigo & Moss": [
        '#2b3e50', '#1c3a27', '#5c6b55', '#d5cbb8', '#426375'
      ],
      "Picasso Pastel": [
        '#d9c8c0', '#b8c5b9', '#f2cc8f', '#c5bedb', '#3c3c3e'
      ],
      "Cubist Vibrant": [
        '#2a75d3', '#4ca93c', '#eac124', '#d13535', '#e462a3'
      ],
      "Monochrome": [
        '#ffffff', '#888888', '#222222'
      ]
    };

    colorOptions.className = 'options-row';
    colorOptions.style.gap = '24px';

    // Populate buttons by category
    Object.entries(colorCategories).forEach(([category, colors]) => {
      const group = document.createElement('div');
      group.className = 'color-group';
      
      const label = document.createElement('div');
      label.innerText = category;
      label.style.fontSize = '9px';
      label.style.color = 'var(--text-color)';
      label.style.opacity = '0.6';
      label.style.letterSpacing = '1px';
      label.style.textTransform = 'uppercase';
      label.style.whiteSpace = 'nowrap';
      
      const row = document.createElement('div');
      row.className = 'color-swatches-row';
      
      colors.forEach(color => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'color-btn';
        btn.dataset.color = color.toLowerCase();
        btn.style.backgroundColor = color;
        btn.setAttribute('aria-label', `${category} ${color}`);
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          applyColor(color);
        });
        row.appendChild(btn);
      });
      
      group.appendChild(label);
      group.appendChild(row);
      colorOptions.appendChild(group);
    });

    document.querySelectorAll('.texture-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyTexture(btn.dataset.texture);
      });
    });

    function syncActiveStyleIndicators() {
      const activeColor = selectedFragment && selectedFragment.color ? selectedFragment.color.toLowerCase() : '';
      const activeTex = selectedFragment && selectedFragment.texture ? selectedFragment.texture : 'none';
      document.querySelectorAll('.color-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.color === activeColor);
      });
      document.querySelectorAll('.texture-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.texture === activeTex);
      });
    }

    // Mouse-only Drag-to-Scroll Helper (touch devices use native smooth pan-x scrolling without click interference)
    function makeDraggableScroll(el) {
      if (!el) return;
      let isDown = false;
      let startX = 0;
      let scrollLeft = 0;
      let isDragged = false;
      let velX = 0;
      let lastX = 0;
      let lastTime = 0;
      let animId = null;

      el.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        isDown = true;
        isDragged = false;
        startX = e.clientX;
        scrollLeft = el.scrollLeft;
        lastX = e.clientX;
        lastTime = Date.now();
        velX = 0;
        if (animId) cancelAnimationFrame(animId);
      });

      window.addEventListener('pointermove', (e) => {
        if (!isDown || e.pointerType !== 'mouse') return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 6) {
          isDragged = true;
        }
        if (isDragged) {
          el.scrollLeft = scrollLeft - dx;
          const now = Date.now();
          const dt = Math.max(1, now - lastTime);
          velX = (e.clientX - lastX) / dt;
          lastX = e.clientX;
          lastTime = now;
        }
      });

      const handleRelease = (e) => {
        if (!isDown || (e && e.pointerType !== 'mouse')) return;
        isDown = false;
        if (isDragged) {
          const captureClick = (clickEvt) => {
            clickEvt.stopPropagation();
            clickEvt.preventDefault();
            window.removeEventListener('click', captureClick, true);
          };
          window.addEventListener('click', captureClick, true);
          // Auto-expire safeguard so a missed click never swallows a future tap/click
          setTimeout(() => window.removeEventListener('click', captureClick, true), 60);

          let currentVel = velX * 14;
          const momentumLoop = () => {
            if (Math.abs(currentVel) < 0.5) return;
            el.scrollLeft -= currentVel;
            currentVel *= 0.92;
            animId = requestAnimationFrame(momentumLoop);
          };
          animId = requestAnimationFrame(momentumLoop);
        }
      };

      window.addEventListener('pointerup', handleRelease);
      window.addEventListener('pointercancel', handleRelease);
    }

    makeDraggableScroll(document.getElementById('color-options'));
    makeDraggableScroll(document.getElementById('texture-options'));

    // Swipe Hint Logic
    function setupSwipeHint(containerId, hintId) {
      const container = document.getElementById(containerId);
      const hint = document.getElementById(hintId);
      if (!container || !hint) return;

      const checkScroll = () => {
        if (container.scrollWidth <= container.clientWidth + 5) {
          hint.style.opacity = '0'; // Not scrollable
        } else if (container.scrollLeft + container.clientWidth >= container.scrollWidth - 5) {
          hint.style.opacity = '0'; // Scrolled to end
        } else {
          hint.style.opacity = '0.5'; // Scrollable
        }
      };

      container.addEventListener('scroll', checkScroll);
      window.addEventListener('resize', checkScroll);
      
      // Delay initial check to ensure DOM is fully rendered
      setTimeout(checkScroll, 100);
      setTimeout(checkScroll, 1000); 
    }

    setupSwipeHint('color-options', 'color-swipe-hint');
    setupSwipeHint('texture-options', 'texture-swipe-hint');

    // Audio Context Setup
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    let audioCtx;
    let centerYOffset = 0;
    let droneOsc1, droneOsc2, droneGain;

    function initAudio() {
      if (!audioCtx) {
        audioCtx = new AudioContext();
      }
    }

    function initDrone() {
      if (droneOsc1) return;
      initAudio();

      const t = audioCtx.currentTime;

      droneOsc1 = audioCtx.createOscillator();
      droneOsc1.type = 'sine';
      droneOsc1.frequency.setValueAtTime(100, t);

      droneOsc2 = audioCtx.createOscillator();
      droneOsc2.type = 'triangle';
      droneOsc2.frequency.setValueAtTime(102, t);

      droneGain = audioCtx.createGain();
      droneGain.gain.setValueAtTime(0, t);
      droneGain.gain.linearRampToValueAtTime(0.01, t + 2);

      droneOsc1.connect(droneGain);
      droneOsc2.connect(droneGain);
      droneGain.connect(audioCtx.destination);

      droneOsc1.start();
      droneOsc2.start();
    }

    document.body.addEventListener('pointerdown', () => {
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      initDrone();
    }, { once: true });

    // Browser lifecycle: suspend WebAudio & animation ticking when tab is hidden / phone locked
    let isTabHidden = document.hidden;
    let mainRafId = null;
    document.addEventListener('visibilitychange', () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        if (audioCtx && audioCtx.state === 'running') {
          audioCtx.suspend().catch(() => {});
        }
        if (mainRafId !== null) {
          cancelAnimationFrame(mainRafId);
          mainRafId = null;
        }
      } else {
        if (audioCtx && audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        if (mainRafId === null && typeof animate === 'function') {
          mainRafId = requestAnimationFrame(animate);
        }
      }
    });

    // Prevent native long-press browser menu on the interactive canvas only
    if (container) {
      container.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    function playClink() {
      initAudio();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      try {
        initDrone();
      } catch(e) {}
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      const baseFreq = 600 + Math.random() * 200;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.8, t + 0.1);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.3, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }

    // Generative Artwork Generation (Procedural Picasso/Cubist Face Mesh)
    function generatePieces() {
      // 1. Define Base Vertices for a Cubist Anatomy (Profile + Front Face combined)
      const v = {
        TL: {x: -80, y: -120},  TM: {x: 0, y: -130},    TR: {x: 80, y: -120},
        FL: {x: -90, y: -50},   FM: {x: 0, y: -40},     FR: {x: 90, y: -50},
        EL: {x: -80, y: 10},    EM: {x: 0, y: 0},       ER: {x: 80, y: 10},
        NL: {x: -30, y: 40},    NR: {x: 30, y: 50},     
        ML: {x: -60, y: 80},    MM: {x: 0, y: 85},      MR: {x: 60, y: 80},
        BL: {x: -50, y: 130},   BM: {x: 0, y: 140},     BR: {x: 50, y: 130},
        // Outer Ear/Hair Points
        EarL: {x: -130, y: -20}, EarR: {x: 130, y: -20}
      };

      // 2. Generate randomized Picasso face archetypes
      const styleType = Math.floor(Math.random() * 7);
      let scaleX = 1.0;
      let scaleY = 1.0;
      
      if (styleType === 1) { 
        // Type 1: Wide & Blocky
        scaleX = 1.6; scaleY = 0.8;
      } else if (styleType === 2) { 
        // Type 2: Elongated & Narrow
        scaleX = 0.7; scaleY = 1.15;
      } else if (styleType === 4) {
        // Type 4: Heart / Wide top, narrow chin
        v.TL.x -= 30; v.TR.x += 30;
        v.BL.x += 20; v.BR.x -= 20;
      } else if (styleType === 5) {
        // Type 5: Diamond / Wide cheeks, narrow forehead and chin
        v.FL.x -= 40; v.FR.x += 40;
        v.EL.x -= 50; v.ER.x += 50;
        v.TL.x += 20; v.TR.x -= 20;
        v.BL.x += 15; v.BR.x -= 15;
      } else if (styleType === 6) {
        // Type 6: Heavy Jaw / Narrow forehead, wide bottom jaw
        v.TL.x += 30; v.TR.x -= 30;
        v.BL.x -= 40; v.BR.x += 40;
        v.ML.x -= 30; v.MR.x += 30;
      }

      // Apply modifiers and dramatic random jitter
      for (let key in v) {
        v[key].x *= scaleX;
        v[key].y *= scaleY;
        
        if (styleType === 3) {
          // Type 3: Extreme Vertical Asymmetry (Shift left side up, right side down)
          if (key.includes('L')) v[key].y -= 30;
          if (key.includes('R')) v[key].y += 30;
        }

        v[key].x += (Math.random() - 0.5) * 55;
        v[key].y += (Math.random() - 0.5) * 55;
      }

      // 3. Define the polygons that make up the face blocks
      const polys = [
        { type: 'skin', points: [v.TL, v.TM, v.FM, v.FL] }, // Forehead L
        { type: 'skin', points: [v.TM, v.TR, v.FR, v.FM] }, // Forehead R
        { type: 'eye',  points: [v.FL, v.FM, v.EM, v.EL] }, // Eye L
        { type: 'eye',  points: [v.FM, v.FR, v.ER, v.EM] }, // Eye R
        { type: 'nose', points: [v.EM, v.NR, v.NL] },       // Central Nose Block
        { type: 'skin', points: [v.EL, v.EM, v.NL, v.ML] }, // Cheek L
        { type: 'skin', points: [v.EM, v.ER, v.MR, v.NR] }, // Cheek R
        { type: 'mouth',points: [v.NL, v.NR, v.MR, v.MM, v.ML] }, // Mouth Block
        { type: 'skin', points: [v.ML, v.MM, v.BM, v.BL] }, // Chin L
        { type: 'skin', points: [v.MM, v.MR, v.BR, v.BM] }, // Chin R
        { type: 'skin', points: [v.FL, v.EL, v.EarL] },     // Ear/Hair L
        { type: 'skin', points: [v.FR, v.EarR, v.ER] }      // Ear/Hair R
      ];

      // 4. Generate SVG paths and calculate centroid
      const generated = polys.map(poly => {
        let pathStr = `M ${Math.round(poly.points[0].x * 10) / 10} ${Math.round(poly.points[0].y * 10) / 10}`;
        let twicearea = 0, cx = 0, cy = 0;
        let nPts = poly.points.length;
        
        for (let k = 1; k < nPts; k++) {
          pathStr += ` L ${Math.round(poly.points[k].x * 10) / 10} ${Math.round(poly.points[k].y * 10) / 10}`;
        }
        pathStr += " Z";

        // Calculate Polygon Centroid (used for gaps and drawing features)
        const pts = [...poly.points, poly.points[0]];
        for (let k = 0; k < nPts; k++) {
          const p1 = pts[k];
          const p2 = pts[k+1];
          const f = p1.x * p2.y - p2.x * p1.y;
          twicearea += f;
          cx += (p1.x + p2.x) * f;
          cy += (p1.y + p2.y) * f;
        }
        if (twicearea !== 0) {
          cx /= (twicearea * 3);
          cy /= (twicearea * 3);
        } else {
          cx = poly.points[0].x;
          cy = poly.points[0].y;
        }

        return { path: pathStr, type: poly.type, cx, cy, area: Math.abs(twicearea) / 2 };
      });

      return generated;
    }

    function updateGoldUnderlay(currentPieces) {
      let goldSvg = document.getElementById('gold-underlay-svg');
      if (!goldSvg) {
        goldSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        goldSvg.id = "gold-underlay-svg";
        goldSvg.setAttribute("width", "400");
        goldSvg.setAttribute("height", "400");
        goldSvg.setAttribute("viewBox", "-200 -200 400 400");
        goldSvg.style.position = "absolute";
        goldSvg.style.top = "-200px";
        goldSvg.style.left = "-200px";
        goldSvg.style.overflow = "visible";
        goldSvg.style.zIndex = "0"; // Behind fragments
        goldSvg.style.opacity = "0";
        goldSvg.style.transition = "opacity 3s ease";
        goldSvg.style.pointerEvents = "none";
        document.getElementById('canvas-container').insertBefore(goldSvg, document.getElementById('canvas-container').firstChild);
      }
      
      goldSvg.innerHTML = "";
      
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("fill", "#eeb422"); 
      
      currentPieces.forEach(p => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", p.path);
        path.setAttribute("filter", "url(#gold-leaf)");
        g.appendChild(path);
      });
      goldSvg.appendChild(g);
    }

    let pieces = generatePieces();
    updateGoldUnderlay(pieces);
    
    // Initial Semantic Colors - Curated Multi-palette
    const skinPalette = [
      '#8c7c61', '#5e604f', '#d1c7b7', '#4a4542', '#9e8c78',
      '#b85d43', '#a36b54', '#d9a07b', '#b58e2a', '#703d2b',
      '#2b3e50', '#1c3a27', '#5c6b55', '#d5cbb8', '#426375',
      '#d9c8c0', '#b8c5b9', '#f2cc8f', '#c5bedb', '#3c3c3e',
      '#2a75d3', '#4ca93c', '#eac124', '#d13535', '#e462a3',
      '#ffffff', '#888888', '#222222'
    ];
    const initSkinColor = skinPalette[Math.floor(Math.random() * skinPalette.length)];
    let initSkinColor2 = skinPalette[Math.floor(Math.random() * skinPalette.length)];
    if (initSkinColor === initSkinColor2) initSkinColor2 = skinPalette[Math.floor(Math.random() * skinPalette.length)];
    
    // Eyes must be extremely distinct (light colored to show pupils)
    const eyeColors = ['#ffffff', '#f0f0f0', '#e8e8e8'];
    const initEyeColor = eyeColors[Math.floor(Math.random() * eyeColors.length)];
    
    // Mouth distinctly different (dark red/blue/black)
    const mouthColors = ['#c92a2a', '#1d70b8', '#111111', '#8c1616', '#4b1c73'];
    const initMouthColor = mouthColors[Math.floor(Math.random() * mouthColors.length)];

    // Initialize Fragment Data Objects (Anti-Gravity Spawn)
    const fragments = pieces.map((piece, index) => {
      // Spiral placement based on index for an elegant sweeping constellation
      const angle = index * ((Math.PI * 2) / pieces.length) * 1.8 + Math.random() * 0.5;
      
      const isMobile = window.innerWidth < 768;
      const baseDist = isMobile ? 40 : 120;
      const distStep = isMobile ? 8 : 20;
      const distRand = isMobile ? 20 : 50;
      const dist = baseDist + index * distStep + Math.random() * distRand;

      let startX = Math.cos(angle) * dist;
      let startY = Math.sin(angle) * dist;
      const startRot = (Math.random() - 0.5) * 360;

      // Simulated depth of field (scale & blur)
      const targetFloatingScale = 0.6 + Math.random() * 1.0;

      // Direction for tension pulling
      let tdX = startX;
      let tdY = startY;
      const tMag = Math.hypot(tdX, tdY) || 1;
      tdX /= tMag;
      tdY /= tMag;

      // Intro Animation: start closer on mobile so they are mostly visible, or fly in quickly
      const initialDist = isMobile ? 300 : 2500;
      const initialX = tdX * initialDist;
      const initialY = tdY * initialDist;
      const initialScale = 1.5;

      // Pick initial colors semantically based on type
      let initialColor;
      if (piece.type === 'eye') {
        initialColor = initEyeColor;
      } else if (piece.type === 'mouth') {
        initialColor = initMouthColor;
      } else if (piece.type === 'nose') {
        initialColor = initSkinColor2;
      } else {
        initialColor = Math.random() > 0.4 ? initSkinColor : initSkinColor2;
      }
      
      const texturesList = ['none', 'texture-matte', 'texture-glaze', 'texture-grainy', 'texture-speckled', 'texture-cracked', 'texture-gold-dust', 'texture-linen', 'texture-scales', 'texture-ripple'];
      const initialTexture = texturesList[Math.floor(Math.random() * texturesList.length)];

      return {
        id: index,
        path: piece.path,
        cx: piece.cx,
        cy: piece.cy,
        area: piece.area,
        type: piece.type,
        
        basex: 0,
        basey: 0,
        baseRot: 0,

        startX: startX,
        startY: startY,
        startRot: startRot,

        x: initialX,
        y: initialY,
        rot: startRot,
        scale: initialScale,
        targetScale: targetFloatingScale,

        noiseOffsetX: Math.random() * 1000,
        noiseOffsetY: Math.random() * 1000,
        noiseOffsetRot: Math.random() * 1000,

        isDragging: false,
        dragOffsetX: 0,
        dragOffsetY: 0,

        color: initialColor,
        texture: initialTexture,

        tensionDirX: tdX,
        tensionDirY: tdY,
        tensionDirRot: (Math.random() - 0.5) * 2,

        // No random final offsets. The final form will be perfectly structured by centroid gaps
        impX: 0,
        impY: 0,
        impRot: 0,

        element: null,
        pathElement: null
      };
    });

    // Helper to draw geometric facial features inside Voronoi polygons
    function drawFeatures(frag, parentGroup, svgNS) {
      if (frag.featureGroup) {
        parentGroup.removeChild(frag.featureGroup);
      }
      
      const featureGroup = document.createElementNS(svgNS, "g");
      frag.featureGroup = featureGroup;
      frag.featureSvgString = ""; 

      if (frag.type === 'eye') {
        const eyeStyle = Math.floor(Math.random() * 6);
        if (eyeStyle === 0) {
          // Style 0: Original slanted line with off-center pupil
          const pupil = document.createElementNS(svgNS, "circle");
          pupil.setAttribute("cx", frag.cx);
          pupil.setAttribute("cy", frag.cx > 0 ? frag.cy + 12 : frag.cy - 12);
          pupil.setAttribute("r", "12");
          pupil.setAttribute("fill", "#111111");

          const line = document.createElementNS(svgNS, "path");
          const lx = frag.cx - 25;
          const rx = frag.cx + 25;
          const ly = frag.cy - (Math.random() * 20);
          const ry = frag.cy + (Math.random() * 20);
          line.setAttribute("d", `M ${lx} ${ly} L ${rx} ${ry}`);
          line.setAttribute("stroke", "#111111");
          line.setAttribute("stroke-width", "6");
          line.setAttribute("stroke-linecap", "round");

          featureGroup.appendChild(line);
          featureGroup.appendChild(pupil);
          
          frag.featureSvgString = `<path d="M ${lx} ${ly} L ${rx} ${ry}" stroke="#111111" stroke-width="6" stroke-linecap="round" />
                                   <circle cx="${frag.cx}" cy="${frag.cx > 0 ? frag.cy + 12 : frag.cy - 12}" r="12" fill="#111111" />`;
        } else if (eyeStyle === 1) {
          // Style 1: Concentric circles (target eye)
          const outer = document.createElementNS(svgNS, "circle");
          outer.setAttribute("cx", frag.cx);
          outer.setAttribute("cy", frag.cy);
          outer.setAttribute("r", "20");
          outer.setAttribute("stroke", "#111111");
          outer.setAttribute("stroke-width", "5");
          outer.setAttribute("fill", "none");

          const inner = document.createElementNS(svgNS, "circle");
          inner.setAttribute("cx", frag.cx);
          inner.setAttribute("cy", frag.cy);
          inner.setAttribute("r", "8");
          inner.setAttribute("fill", "#111111");

          featureGroup.appendChild(outer);
          featureGroup.appendChild(inner);
          
          frag.featureSvgString = `<circle cx="${frag.cx}" cy="${frag.cy}" r="20" stroke="#111111" stroke-width="5" fill="none" />
                                   <circle cx="${frag.cx}" cy="${frag.cy}" r="8" fill="#111111" />`;
        } else if (eyeStyle === 2) {
          // Style 2: Almond shape
          const almond = document.createElementNS(svgNS, "path");
          almond.setAttribute("d", `M ${frag.cx - 30} ${frag.cy} Q ${frag.cx} ${frag.cy - 25} ${frag.cx + 30} ${frag.cy} Q ${frag.cx} ${frag.cy + 25} ${frag.cx - 30} ${frag.cy}`);
          almond.setAttribute("stroke", "#111111");
          almond.setAttribute("stroke-width", "5");
          almond.setAttribute("fill", "none");

          const pupil = document.createElementNS(svgNS, "circle");
          pupil.setAttribute("cx", frag.cx);
          pupil.setAttribute("cy", frag.cy);
          pupil.setAttribute("r", "10");
          pupil.setAttribute("fill", "#111111");

          featureGroup.appendChild(almond);
          featureGroup.appendChild(pupil);

          frag.featureSvgString = `<path d="M ${frag.cx - 30} ${frag.cy} Q ${frag.cx} ${frag.cy - 25} ${frag.cx + 30} ${frag.cy} Q ${frag.cx} ${frag.cy + 25} ${frag.cx - 30} ${frag.cy}" stroke="#111111" stroke-width="5" fill="none" />
                                   <circle cx="${frag.cx}" cy="${frag.cy}" r="10" fill="#111111" />`;
        } else if (eyeStyle === 3) {
          // Style 3: Closed eye arc with lashes
          const arc = document.createElementNS(svgNS, "path");
          arc.setAttribute("d", `M ${frag.cx - 25} ${frag.cy - 5} Q ${frag.cx} ${frag.cy + 15} ${frag.cx + 25} ${frag.cy - 5}`);
          arc.setAttribute("stroke", "#111111");
          arc.setAttribute("stroke-width", "6");
          arc.setAttribute("fill", "none");
          arc.setAttribute("stroke-linecap", "round");
          
          featureGroup.appendChild(arc);
          frag.featureSvgString = `<path d="M ${frag.cx - 25} ${frag.cy - 5} Q ${frag.cx} ${frag.cy + 15} ${frag.cx + 25} ${frag.cy - 5}" stroke="#111111" stroke-width="6" fill="none" stroke-linecap="round" />`;
          
          // Add 3 lashes
          for (let i = -1; i <= 1; i++) {
            const lash = document.createElementNS(svgNS, "line");
            const lx = frag.cx + i * 12;
            const ly = frag.cy + 5;
            lash.setAttribute("x1", lx);
            lash.setAttribute("y1", ly);
            lash.setAttribute("x2", lx + i * 5);
            lash.setAttribute("y2", ly + 12);
            lash.setAttribute("stroke", "#111111");
            lash.setAttribute("stroke-width", "4");
            lash.setAttribute("stroke-linecap", "round");
            featureGroup.appendChild(lash);
            frag.featureSvgString += `<line x1="${lx}" y1="${ly}" x2="${lx + i * 5}" y2="${ly + 12}" stroke="#111111" stroke-width="4" stroke-linecap="round" />`;
          }
        } else if (eyeStyle === 4) {
          // Style 4: Rectangular cubist block eye
          const outer = document.createElementNS(svgNS, "rect");
          outer.setAttribute("x", frag.cx - 20);
          outer.setAttribute("y", frag.cy - 12);
          outer.setAttribute("width", "40");
          outer.setAttribute("height", "24");
          outer.setAttribute("stroke", "#111111");
          outer.setAttribute("stroke-width", "5");
          outer.setAttribute("fill", "none");
          outer.setAttribute("transform", `rotate(15, ${frag.cx}, ${frag.cy})`);

          const inner = document.createElementNS(svgNS, "rect");
          inner.setAttribute("x", frag.cx - 8);
          inner.setAttribute("y", frag.cy - 8);
          inner.setAttribute("width", "16");
          inner.setAttribute("height", "16");
          inner.setAttribute("fill", "#111111");
          inner.setAttribute("transform", `rotate(15, ${frag.cx}, ${frag.cy})`);

          featureGroup.appendChild(outer);
          featureGroup.appendChild(inner);
          
          frag.featureSvgString = `<rect x="${frag.cx - 20}" y="${frag.cy - 12}" width="40" height="24" stroke="#111111" stroke-width="5" fill="none" transform="rotate(15, ${frag.cx}, ${frag.cy})" />
                                   <rect x="${frag.cx - 8}" y="${frag.cy - 8}" width="16" height="16" fill="#111111" transform="rotate(15, ${frag.cx}, ${frag.cy})" />`;
        } else {
          // Style 5: Hypnotic Zen spiral
          const spiral = document.createElementNS(svgNS, "path");
          spiral.setAttribute("d", `M ${frag.cx} ${frag.cy} A 6 6 0 0 1 ${frag.cx + 6} ${frag.cy} A 12 12 0 0 1 ${frag.cx - 6} ${frag.cy} A 18 18 0 0 1 ${frag.cx + 12} ${frag.cy} A 24 24 0 0 1 ${frag.cx - 18} ${frag.cy}`);
          spiral.setAttribute("stroke", "#111111");
          spiral.setAttribute("stroke-width", "5");
          spiral.setAttribute("fill", "none");
          spiral.setAttribute("stroke-linecap", "round");

          featureGroup.appendChild(spiral);
          
          frag.featureSvgString = `<path d="M ${frag.cx} ${frag.cy} A 6 6 0 0 1 ${frag.cx + 6} ${frag.cy} A 12 12 0 0 1 ${frag.cx - 6} ${frag.cy} A 18 18 0 0 1 ${frag.cx + 12} ${frag.cy} A 24 24 0 0 1 ${frag.cx - 18} ${frag.cy}" stroke="#111111" stroke-width="5" fill="none" stroke-linecap="round" />`;
        }
      } else if (frag.type === 'nose') {
        const noseStyle = Math.floor(Math.random() * 5);
        if (noseStyle === 0) {
          // Style 0: Original hooked line
          const line = document.createElementNS(svgNS, "path");
          const nx = frag.cx;
          const ny = frag.cy - 25;
          const mx = frag.cx + (Math.random() > 0.5 ? 20 : -20);
          const my = frag.cy + 20;
          const bx = frag.cx;
          const by = frag.cy + 30;
          line.setAttribute("d", `M ${nx} ${ny} L ${mx} ${my} L ${bx} ${by}`);
          line.setAttribute("stroke", "#111111");
          line.setAttribute("stroke-width", "6");
          line.setAttribute("fill", "none");
          line.setAttribute("stroke-linejoin", "round");
          line.setAttribute("stroke-linecap", "round");

          featureGroup.appendChild(line);
          frag.featureSvgString = `<path d="M ${nx} ${ny} L ${mx} ${my} L ${bx} ${by}" stroke="#111111" stroke-width="6" fill="none" stroke-linejoin="round" stroke-linecap="round" />`;
        } else if (noseStyle === 1) {
          // Style 1: Nostrils only
          const n1 = document.createElementNS(svgNS, "circle");
          n1.setAttribute("cx", frag.cx - 12);
          n1.setAttribute("cy", frag.cy + 15);
          n1.setAttribute("r", "6");
          n1.setAttribute("fill", "#111111");

          const n2 = document.createElementNS(svgNS, "circle");
          n2.setAttribute("cx", frag.cx + 12);
          n2.setAttribute("cy", frag.cy + 15);
          n2.setAttribute("r", "6");
          n2.setAttribute("fill", "#111111");
          
          featureGroup.appendChild(n1);
          featureGroup.appendChild(n2);
          frag.featureSvgString = `<circle cx="${frag.cx - 12}" cy="${frag.cy + 15}" r="6" fill="#111111" /><circle cx="${frag.cx + 12}" cy="${frag.cy + 15}" r="6" fill="#111111" />`;
        } else if (noseStyle === 2) {
          // Style 2: Sharp triangle outline
          const tri = document.createElementNS(svgNS, "polygon");
          tri.setAttribute("points", `${frag.cx},${frag.cy - 25} ${frag.cx - 20},${frag.cy + 25} ${frag.cx + 20},${frag.cy + 25}`);
          tri.setAttribute("stroke", "#111111");
          tri.setAttribute("stroke-width", "5");
          tri.setAttribute("fill", "none");
          tri.setAttribute("stroke-linejoin", "round");
          
          featureGroup.appendChild(tri);
          frag.featureSvgString = `<polygon points="${frag.cx},${frag.cy - 25} ${frag.cx - 20},${frag.cy + 25} ${frag.cx + 20},${frag.cy + 25}" stroke="#111111" stroke-width="5" fill="none" stroke-linejoin="round" />`;
        } else if (noseStyle === 3) {
          // Style 3: Abstract L-shape nose
          const line = document.createElementNS(svgNS, "path");
          line.setAttribute("d", `M ${frag.cx - 8} ${frag.cy - 25} L ${frag.cx - 8} ${frag.cy + 15} L ${frag.cx + 16} ${frag.cy + 15}`);
          line.setAttribute("stroke", "#111111");
          line.setAttribute("stroke-width", "6");
          line.setAttribute("fill", "none");
          line.setAttribute("stroke-linejoin", "round");
          line.setAttribute("stroke-linecap", "round");

          featureGroup.appendChild(line);
          frag.featureSvgString = `<path d="M ${frag.cx - 8} ${frag.cy - 25} L ${frag.cx - 8} ${frag.cy + 15} L ${frag.cx + 16} ${frag.cy + 15}" stroke="#111111" stroke-width="6" fill="none" stroke-linejoin="round" stroke-linecap="round" />`;
        } else {
          // Style 4: Minimal parallel lines
          const l1 = document.createElementNS(svgNS, "line");
          l1.setAttribute("x1", frag.cx - 7);
          l1.setAttribute("y1", frag.cy - 20);
          l1.setAttribute("x2", frag.cx - 7);
          l1.setAttribute("y2", frag.cy + 20);
          l1.setAttribute("stroke", "#111111");
          l1.setAttribute("stroke-width", "5");
          l1.setAttribute("stroke-linecap", "round");

          const l2 = document.createElementNS(svgNS, "line");
          l2.setAttribute("x1", frag.cx + 7);
          l2.setAttribute("y1", frag.cy - 20);
          l2.setAttribute("x2", frag.cx + 7);
          l2.setAttribute("y2", frag.cy + 20);
          l2.setAttribute("stroke", "#111111");
          l2.setAttribute("stroke-width", "5");
          l2.setAttribute("stroke-linecap", "round");

          featureGroup.appendChild(l1);
          featureGroup.appendChild(l2);
          frag.featureSvgString = `<line x1="${frag.cx - 7}" y1="${frag.cy - 20}" x2="${frag.cx - 7}" y2="${frag.cy + 20}" stroke="#111111" stroke-width="5" stroke-linecap="round" />
                                   <line x1="${frag.cx + 7}" y1="${frag.cy - 20}" x2="${frag.cx + 7}" y2="${frag.cy + 20}" stroke="#111111" stroke-width="5" stroke-linecap="round" />`;
        }
      } else if (frag.type === 'mouth') {
        const mouthStyle = Math.floor(Math.random() * 6);
        if (mouthStyle === 0) {
          // Style 0: Original wavy with lip
          const line = document.createElementNS(svgNS, "path");
          const lx = frag.cx - 35;
          const rx = frag.cx + 35;
          const yOffset = (Math.random() - 0.5) * 30;
          line.setAttribute("d", `M ${lx} ${frag.cy - yOffset} Q ${frag.cx} ${frag.cy + 20} ${rx} ${frag.cy + yOffset}`);
          line.setAttribute("stroke", "#111111");
          line.setAttribute("stroke-width", "6");
          line.setAttribute("fill", "none");
          line.setAttribute("stroke-linecap", "round");

          const lip = document.createElementNS(svgNS, "path");
          lip.setAttribute("d", `M ${lx + 15} ${frag.cy} L ${rx - 15} ${frag.cy}`);
          lip.setAttribute("stroke", "#111111");
          lip.setAttribute("stroke-width", "4");
          lip.setAttribute("stroke-linecap", "round");

          featureGroup.appendChild(line);
          featureGroup.appendChild(lip);
          
          frag.featureSvgString = `<path d="M ${lx} ${frag.cy - yOffset} Q ${frag.cx} ${frag.cy + 20} ${rx} ${frag.cy + yOffset}" stroke="#111111" stroke-width="6" fill="none" stroke-linecap="round" />
                                   <path d="M ${lx + 15} ${frag.cy} L ${rx - 15} ${frag.cy}" stroke="#111111" stroke-width="4" stroke-linecap="round" />`;
        } else if (mouthStyle === 1) {
          // Style 1: Stitched mouth
          const line = document.createElementNS(svgNS, "line");
          line.setAttribute("x1", frag.cx - 30);
          line.setAttribute("y1", frag.cy);
          line.setAttribute("x2", frag.cx + 30);
          line.setAttribute("y2", frag.cy);
          line.setAttribute("stroke", "#111111");
          line.setAttribute("stroke-width", "6");
          line.setAttribute("stroke-linecap", "round");
          featureGroup.appendChild(line);
          frag.featureSvgString = `<line x1="${frag.cx - 30}" y1="${frag.cy}" x2="${frag.cx + 30}" y2="${frag.cy}" stroke="#111111" stroke-width="6" stroke-linecap="round" />`;
          
          for (let i = -2; i <= 2; i++) {
            const stitch = document.createElementNS(svgNS, "line");
            const sx = frag.cx + i * 12;
            stitch.setAttribute("x1", sx);
            stitch.setAttribute("y1", frag.cy - 8);
            stitch.setAttribute("x2", sx);
            stitch.setAttribute("y2", frag.cy + 8);
            stitch.setAttribute("stroke", "#111111");
            stitch.setAttribute("stroke-width", "4");
            stitch.setAttribute("stroke-linecap", "round");
            featureGroup.appendChild(stitch);
            frag.featureSvgString += `<line x1="${sx}" y1="${frag.cy - 8}" x2="${sx}" y2="${frag.cy + 8}" stroke="#111111" stroke-width="4" stroke-linecap="round" />`;
          }
        } else if (mouthStyle === 2) {
          // Style 2: Open D-shape mouth
          const mouth = document.createElementNS(svgNS, "path");
          mouth.setAttribute("d", `M ${frag.cx - 25} ${frag.cy - 5} L ${frag.cx + 25} ${frag.cy - 5} Q ${frag.cx} ${frag.cy + 30} ${frag.cx - 25} ${frag.cy - 5}`);
          mouth.setAttribute("stroke", "#111111");
          mouth.setAttribute("stroke-width", "5");
          mouth.setAttribute("fill", "none");
          mouth.setAttribute("stroke-linejoin", "round");
          featureGroup.appendChild(mouth);
          frag.featureSvgString = `<path d="M ${frag.cx - 25} ${frag.cy - 5} L ${frag.cx + 25} ${frag.cy - 5} Q ${frag.cx} ${frag.cy + 30} ${frag.cx - 25} ${frag.cy - 5}" stroke="#111111" stroke-width="5" fill="none" stroke-linejoin="round" />`;
        } else if (mouthStyle === 3) {
          // Style 3: Squiggly line
          const squiggle = document.createElementNS(svgNS, "path");
          squiggle.setAttribute("d", `M ${frag.cx - 30} ${frag.cy} Q ${frag.cx - 15} ${frag.cy - 15} ${frag.cx} ${frag.cy} T ${frag.cx + 30} ${frag.cy}`);
          squiggle.setAttribute("stroke", "#111111");
          squiggle.setAttribute("stroke-width", "6");
          squiggle.setAttribute("fill", "none");
          squiggle.setAttribute("stroke-linecap", "round");
          featureGroup.appendChild(squiggle);
          frag.featureSvgString = `<path d="M ${frag.cx - 30} ${frag.cy} Q ${frag.cx - 15} ${frag.cy - 15} ${frag.cx} ${frag.cy} T ${frag.cx + 30} ${frag.cy}" stroke="#111111" stroke-width="6" fill="none" stroke-linecap="round" />`;
        } else if (mouthStyle === 4) {
          // Style 4: Puckered O-mouth
          const oMouth = document.createElementNS(svgNS, "circle");
          oMouth.setAttribute("cx", frag.cx);
          oMouth.setAttribute("cy", frag.cy);
          oMouth.setAttribute("r", "12");
          oMouth.setAttribute("stroke", "#111111");
          oMouth.setAttribute("stroke-width", "6");
          oMouth.setAttribute("fill", "none");
          featureGroup.appendChild(oMouth);
          frag.featureSvgString = `<circle cx="${frag.cx}" cy="${frag.cy}" r="12" stroke="#111111" stroke-width="6" fill="none" />`;
        } else {
          // Style 5: Drama Frown
          const frown = document.createElementNS(svgNS, "path");
          frown.setAttribute("d", `M ${frag.cx - 30} ${frag.cy + 15} Q ${frag.cx} ${frag.cy - 10} ${frag.cx + 30} ${frag.cy + 15}`);
          frown.setAttribute("stroke", "#111111");
          frown.setAttribute("stroke-width", "6");
          frown.setAttribute("fill", "none");
          frown.setAttribute("stroke-linecap", "round");
          featureGroup.appendChild(frown);
          frag.featureSvgString = `<path d="M ${frag.cx - 30} ${frag.cy + 15} Q ${frag.cx} ${frag.cy - 10} ${frag.cx + 30} ${frag.cy + 15}" stroke="#111111" stroke-width="6" fill="none" stroke-linecap="round" />`;
        }
      }

      parentGroup.appendChild(featureGroup);
    }

    // Create DOM Elements
    fragments.forEach(frag => {
      const div = document.createElement('div');
      div.className = 'fragment';
      div.style.transformOrigin = `${frag.cx}px ${frag.cy}px`;
      div.style.opacity = '0'; // Hidden before prologue ends

      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("width", "400");
      svg.setAttribute("height", "400");
      svg.setAttribute("viewBox", "-200 -200 400 400");
      svg.style.position = "absolute";
      svg.style.top = "-200px";
      svg.style.left = "-200px";
      svg.style.overflow = "visible";

      const clipId = `clip-frag-${frag.id}`;
      const clipPathDef = document.createElementNS(svgNS, "clipPath");
      clipPathDef.setAttribute("id", clipId);
      const clipPathElem = document.createElementNS(svgNS, "path");
      clipPathElem.setAttribute("d", frag.path);
      clipPathDef.appendChild(clipPathElem);
      
      const defs = document.createElementNS(svgNS, "defs");
      defs.appendChild(clipPathDef);
      svg.appendChild(defs);

      const g = document.createElementNS(svgNS, "g");
      // Removed brush-stroke filter

      const clippedGroup = document.createElementNS(svgNS, "g");
      clippedGroup.setAttribute("clip-path", `url(#${clipId})`);

      const pathBg = document.createElementNS(svgNS, "path");
      pathBg.setAttribute("d", frag.path);
      pathBg.setAttribute("fill", frag.color);
      
      const textureOverlay = document.createElementNS(svgNS, "path");
      textureOverlay.setAttribute("d", frag.path);
      textureOverlay.setAttribute("pointer-events", "none");
      if (frag.texture !== 'none') {
        textureOverlay.setAttribute("fill", `url(#${frag.texture})`);
      } else {
        textureOverlay.setAttribute("fill", "none");
      }

      const glazeOverlay = document.createElementNS(svgNS, "path");
      glazeOverlay.setAttribute("d", frag.path);
      glazeOverlay.setAttribute("pointer-events", "none");
      glazeOverlay.setAttribute("fill", "url(#glaze-gradient)");

      clippedGroup.appendChild(pathBg);
      clippedGroup.appendChild(textureOverlay);
      clippedGroup.appendChild(glazeOverlay);
      
      drawFeatures(frag, clippedGroup, svgNS);
      
      const hitArea = document.createElementNS(svgNS, "path");
      hitArea.setAttribute("d", frag.path);
      hitArea.setAttribute("fill", "transparent");
      hitArea.setAttribute("stroke", "transparent");
      hitArea.setAttribute("stroke-width", "25");
      hitArea.setAttribute("stroke-linejoin", "round");
      hitArea.style.pointerEvents = "all";
      frag.hitArea = hitArea;

      g.appendChild(hitArea);
      g.appendChild(clippedGroup);
      svg.appendChild(g);
      div.appendChild(svg);
      
      const tracingSvg = document.createElementNS(svgNS, "svg");
      tracingSvg.setAttribute("viewBox", "-200 -200 400 400");
      tracingSvg.setAttribute("width", "400");
      tracingSvg.setAttribute("height", "400");
      tracingSvg.style.position = "absolute";
      tracingSvg.style.top = "-200px";
      tracingSvg.style.left = "-200px";
      tracingSvg.style.pointerEvents = "none";
      tracingSvg.style.overflow = "visible";

      const tracingG = document.createElementNS(svgNS, "g");

      const glowPath = document.createElementNS(svgNS, "path");
      glowPath.setAttribute("d", frag.path);
      glowPath.setAttribute("fill", "none");
      glowPath.setAttribute("stroke", "rgba(255, 250, 230, 0.4)"); // Soft sunlight
      glowPath.setAttribute("stroke-width", "16");
      glowPath.setAttribute("stroke-linecap", "round");
      glowPath.style.filter = "blur(8px)"; // Broad soft diffusion
      glowPath.style.opacity = "0"; // Hide initially

      const corePath = document.createElementNS(svgNS, "path");
      corePath.setAttribute("d", frag.path);
      corePath.setAttribute("fill", "none");
      corePath.setAttribute("stroke", "rgba(255, 255, 255, 0.8)"); // Glint core
      corePath.setAttribute("stroke-width", "3");
      corePath.setAttribute("stroke-linecap", "round");
      corePath.style.filter = "blur(2px)"; // Slight softening
      corePath.style.opacity = "0"; // Hide initially
      
      tracingG.appendChild(glowPath);
      tracingG.appendChild(corePath);
      tracingSvg.appendChild(tracingG);
      div.appendChild(tracingSvg);

      // Custom cursor hover logic
      div.addEventListener('pointerenter', () => {
        if ((!isSettling || isFreeArrange) && !isPrologue && !fragments.some(f => f.isDragging)) {
          customCursor.classList.add('hover');
        }
      });
      div.addEventListener('pointerleave', () => {
        customCursor.classList.remove('hover');
      });

      // Interaction (delegated to canvas-container)

      div.addEventListener('pointermove', (e) => {
        if (!frag.isDragging) return;
        e.stopPropagation();
        const centerX = window.innerWidth / 2;
        const centerY = window.innerHeight / 2 + (centerYOffset || 0);
        const scaleVal = window.innerWidth < 768 ? 0.9 : 1.15;
        const newX = (e.clientX - centerX - frag.dragOffsetX) / scaleVal;
        const newY = (e.clientY - centerY - frag.dragOffsetY) / scaleVal;
        
        if (!frag.hasMoved) {
          if (Math.abs(newX - frag.dragStartX) > 3 || Math.abs(newY - frag.dragStartY) > 3) {
            frag.hasMoved = true;
            document.body.classList.add('is-dragging');
          }
        }

        frag.targetDragX = newX;
        frag.targetDragY = newY;
      });

      div.addEventListener('pointerup', (e) => {
        if (frag.isDragging) {
          frag.isDragging = false;
          frag.hasMoved = false;
          document.body.classList.remove('is-dragging');
          returningFragment = frag;
          
          if (frag.x !== frag.dragStartX || frag.y !== frag.dragStartY || frag.rot !== frag.dragStartRot || frag.scale !== frag.dragStartScale) {
            moveHistory.push({
              frag: frag,
              oldX: frag.dragStartX,
              oldY: frag.dragStartY,
              oldRot: frag.dragStartRot,
              oldScale: frag.dragStartScale
            });
            redoHistory = [];
            updateHistoryButtons();
            editCount++;
            checkRelaxNotification();
            
            // Allow fragments to be placed anywhere and stay there
            if (!isSettling && !isFreeArrange) {
              frag.startX = frag.x;
              frag.startY = frag.y;
              frag.startRot = frag.rot;
              frag.tensionDirX = 0;
              frag.tensionDirY = 0;
            }
          }

          div.releasePointerCapture(e.pointerId);
          e.stopPropagation();
        }
      });

      div.addEventListener('pointercancel', (e) => {
        if (frag.isDragging) {
          frag.isDragging = false;
          frag.hasMoved = false;
          document.body.classList.remove('is-dragging');
          returningFragment = frag;
          div.releasePointerCapture(e.pointerId);
          e.stopPropagation();
        }
      });

      container.appendChild(div);

      // Give smaller fragments a higher initial z-index so they aren't swallowed by larger neighbors' invisible hit areas
      div.style.zIndex = Math.floor(1000 - frag.area / 100);

      // Initialize Tracing Path length for natural sweep
      const length = corePath.getTotalLength();
      const sweepLength = length * 0.5; // Light covers 50% of the seam at a time
      
      // We set the dash to be [sweepLength] [length] so there's only one soft beam
      glowPath.style.strokeDasharray = `${sweepLength} ${length}`;
      glowPath.style.strokeDashoffset = length;
      corePath.style.strokeDasharray = `${sweepLength} ${length}`;
      corePath.style.strokeDashoffset = length;
      
      frag.element = div;
      frag.pathElement = pathBg;
      frag.textureOverlay = textureOverlay;
      frag.clipPathElem = clipPathElem;
      frag.clippedGroup = clippedGroup;
      frag.glowPath = glowPath;
      frag.corePath = corePath;
      frag.tracingG = tracingG;
    });

    // Delegated pointerdown handler to bypass iOS Safari's direct event listener hit-test quirk
    container.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return; // Prevent second finger from dragging another fragment
      const fragEl = e.target.closest('.fragment');
      if (!fragEl) return;

      // Find corresponding fragment data object
      const frag = fragments.find(f => f.element === fragEl);
      if (!frag) return;

      if (isPrologue) return;
      if (isSettling && !isFreeArrange) return;

      // Instantly fade out gesture hint on interaction
      if (typeof hideGestureHint === 'function') hideGestureHint();

      selectFragment(frag);

      // Touch screen grab haptic
      if (isTouchDevice && window.navigator && window.navigator.vibrate) {
        try { window.navigator.vibrate(15); } catch(err) {}
      }

      // Bring to front safely
      topZIndex++;
      frag.element.style.zIndex = topZIndex;

      frag.isDragging = true;
      frag.hasMoved = false;
      frag.dragStartX = frag.x;
      frag.dragStartY = frag.y;
      frag.dragStartRot = frag.rot;
      frag.dragStartScale = frag.scale;
      frag.targetDragX = frag.x;
      frag.targetDragY = frag.y;
      returningFragment = null;
      cursorTargetX = e.clientX;
      cursorTargetY = e.clientY;
      cursorX = e.clientX;
      cursorY = e.clientY;
      customCursor.classList.remove('hover'); // hide hover ring while dragging

      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2 + (centerYOffset || 0);
      const scaleVal = window.innerWidth < 768 ? 0.9 : 1.15;
      frag.dragOffsetX = e.clientX - (centerX + frag.x * scaleVal);
      frag.dragOffsetY = e.clientY - (centerY + frag.y * scaleVal);

      frag.element.setPointerCapture(e.pointerId);
      e.stopPropagation();
    });

    // Prevent uiPanel / done / info clicks from deselecting prematurely
    document.body.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return; // allow second finger touches for rotation
      if ((isSettling && !isFreeArrange) || isPrologue) return;
      if (uiPanel && uiPanel.contains(e.target)) return;
      if (e.target && e.target.closest && e.target.closest('#done-arrange-btn, #info-btn, #gesture-hint')) return;
      deselectFragment();
    });

    function selectFragment(frag) {
      if (selectedFragment) {
        deselectFragment();
      }
      selectedFragment = frag;
      frag.element.classList.add('selected');

      if (typeof playClink === 'function') {
        playClink();
      }

      uiPanel.classList.add('visible');
      updateCachedPanelDimensions();
      
      if (!isFreeArrange) {
        letGoBtn.classList.add('hidden');
      }
      
      document.getElementById('style-menu-container').style.display = '';
      if (isFreeArrange && window.innerWidth < 768) {
        document.getElementById('style-menu-content').style.display = 'none';
        document.getElementById('style-arrow-icon').classList.remove('expanded');
      } else {
        document.getElementById('style-menu-content').style.display = 'flex';
        document.getElementById('style-arrow-icon').classList.add('expanded');
      }
      
      if (!isFreeArrange) {
        document.getElementById('arrange-tools').style.display = 'none';
      } else {
        document.getElementById('arrange-tools').style.display = 'block';
      }

      document.body.classList.add('has-selected');
      syncActiveStyleIndicators();
      editCount += 0.5;
      checkRelaxNotification();

      // Force swipe hints to recalculate after layout becomes visible
      setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
    }

    function deselectFragment() {
      if (selectedFragment) {
        selectedFragment.element.classList.remove('selected');
        selectedFragment = null;
      }
      uiPanel.classList.remove('visible');
      updateCachedPanelDimensions();
      document.body.classList.remove('has-selected');

      if (!isFreeArrange && !isSettling) {
        letGoBtn.classList.remove('hidden');
      }
    }

    function applyColor(color) {
      if (!selectedFragment) return;
      moveHistory.push({
        frag: selectedFragment,
        oldColor: selectedFragment.color,
        type: 'color'
      });
      redoHistory = [];
      updateHistoryButtons();
      selectedFragment.color = color;
      selectedFragment.pathElement.setAttribute("fill", color);
      syncActiveStyleIndicators();
      editCount++;
      checkRelaxNotification();
    }

    function applyTexture(textureId) {
      if (!selectedFragment) return;
      moveHistory.push({
        frag: selectedFragment,
        oldTexture: selectedFragment.texture,
        type: 'texture'
      });
      redoHistory = [];
      updateHistoryButtons();
      selectedFragment.texture = textureId;
      if (textureId === 'none') {
        selectedFragment.textureOverlay.setAttribute("fill", "none");
      } else {
        selectedFragment.textureOverlay.setAttribute("fill", `url(#${textureId})`);
      }
      syncActiveStyleIndicators();
      editCount++;
      checkRelaxNotification();
    }

    // Keyboard Rotation and Undo/Redo
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyZ' || e.key.toLowerCase() === 'z')) {
        if (e.shiftKey) {
          e.preventDefault();
          const redoBtn = document.getElementById('redo-btn');
          if (redoBtn) redoBtn.click();
        } else {
          e.preventDefault();
          document.getElementById('return-btn').click();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyY' || e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        const redoBtn = document.getElementById('redo-btn');
        if (redoBtn) redoBtn.click();
        return;
      }
      
      if (!isFreeArrange || !selectedFragment) return;

      if (e.code === 'KeyZ' || e.key.toLowerCase() === 'z') {
        if (selectedFragment.targetRot === undefined) selectedFragment.targetRot = selectedFragment.rot;
        
        moveHistory.push({
          frag: selectedFragment,
          oldX: selectedFragment.x,
          oldY: selectedFragment.y,
          oldRot: selectedFragment.targetRot,
          type: 'spatial'
        });
        redoHistory = [];
        updateHistoryButtons();

        selectedFragment.targetRot -= 15;
        editCount++;
        checkRelaxNotification();
      } else if (e.code === 'KeyX' || e.key.toLowerCase() === 'x') {
        if (selectedFragment.targetRot === undefined) selectedFragment.targetRot = selectedFragment.rot;
        
        moveHistory.push({
          frag: selectedFragment,
          oldX: selectedFragment.x,
          oldY: selectedFragment.y,
          oldRot: selectedFragment.targetRot,
          type: 'spatial'
        });
        redoHistory = [];
        updateHistoryButtons();

        selectedFragment.targetRot += 15;
        editCount++;
        checkRelaxNotification();
      } else if (e.code === 'KeyA' || e.key.toLowerCase() === 'a') {
        if (selectedFragment.targetScale === undefined) selectedFragment.targetScale = selectedFragment.scale;
        
        moveHistory.push({
          frag: selectedFragment,
          oldX: selectedFragment.x,
          oldY: selectedFragment.y,
          oldRot: selectedFragment.targetRot || selectedFragment.rot,
          oldScale: selectedFragment.targetScale,
          type: 'spatial'
        });
        redoHistory = [];
        updateHistoryButtons();

        selectedFragment.targetScale = Math.min(4.0, selectedFragment.targetScale + 0.1);
        editCount++;
        checkRelaxNotification();
      } else if (e.code === 'KeyS' || e.key.toLowerCase() === 's') {
        if (selectedFragment.targetScale === undefined) selectedFragment.targetScale = selectedFragment.scale;
        
        moveHistory.push({
          frag: selectedFragment,
          oldX: selectedFragment.x,
          oldY: selectedFragment.y,
          oldRot: selectedFragment.targetRot || selectedFragment.rot,
          oldScale: selectedFragment.targetScale,
          type: 'spatial'
        });
        redoHistory = [];
        updateHistoryButtons();

        selectedFragment.targetScale = Math.max(0.3, selectedFragment.targetScale - 0.1);
        editCount++;
        checkRelaxNotification();
      }
    });

    // Mobile Two-Finger Rotation & Zoom
    let initialTouchAngle = null;
    let initialFragRot = null;
    let initialTouchDist = null;
    let initialFragScale = null;

    document.addEventListener('touchstart', (e) => {
      if (!isFreeArrange || !selectedFragment) return;
      if (e.touches.length === 2) {
        const dx = e.touches[1].clientX - e.touches[0].clientX;
        const dy = e.touches[1].clientY - e.touches[0].clientY;
        initialTouchAngle = Math.atan2(dy, dx) * 180 / Math.PI;
        initialFragRot = selectedFragment.rot;
        initialTouchDist = Math.hypot(dx, dy);
        initialFragScale = selectedFragment.scale;
      }
    }, {passive: false});

    document.addEventListener('touchmove', (e) => {
      if (!isFreeArrange || !selectedFragment) return;
      if (e.touches.length === 2 && initialTouchAngle !== null && initialTouchDist !== null) {
        e.preventDefault(); // prevent zoom/scroll
        const dx = e.touches[1].clientX - e.touches[0].clientX;
        const dy = e.touches[1].clientY - e.touches[0].clientY;
        
        // Rotation
        const currentAngle = Math.atan2(dy, dx) * 180 / Math.PI;
        let deltaAngle = currentAngle - initialTouchAngle;
        if (deltaAngle > 180) deltaAngle -= 360;
        if (deltaAngle < -180) deltaAngle += 360;
        selectedFragment.rot = initialFragRot + deltaAngle;
        selectedFragment.targetRot = selectedFragment.rot;

        // Scaling
        const currentDist = Math.hypot(dx, dy);
        if (initialTouchDist > 0) {
          const scaleFactor = currentDist / initialTouchDist;
          let newScale = initialFragScale * scaleFactor;
          newScale = Math.max(0.3, Math.min(newScale, 4.0)); // Limit scale size
          selectedFragment.scale = newScale;
          selectedFragment.targetScale = newScale;
        }
      }
    }, {passive: false});

    document.addEventListener('touchend', (e) => {
      if (e.touches.length < 2) {
        initialTouchAngle = null;
        initialTouchDist = null;
      }
    });

    function pseudoNoise(t) {
      return Math.sin(t) * 0.5 + Math.sin(t * 0.8) * 0.3 + Math.sin(t * 1.2) * 0.2;
    }

    function updateCursor() {
      if (isTouchDevice) return;
      if (fragments && fragments.some(f => f.isDragging)) {
        cursorX = cursorTargetX;
        cursorY = cursorTargetY;
      } else {
        cursorX += (cursorTargetX - cursorX) * 0.85;
        cursorY += (cursorTargetY - cursorY) * 0.85;
      }
      customCursor.style.transform = `translate(calc(${cursorX}px - 50%), calc(${cursorY}px - 50%))`;
    }

    function updateDrone(tensionFactor) {
      if (!droneOsc1 || !droneGain || isSettling) return;
      const targetFreq1 = 100 + (tensionFactor / 25) * 20;
      const targetFreq2 = 102 + (tensionFactor / 25) * 22;
      const targetVol = 0.01 + Math.min(tensionFactor / 25, 1) * 0.14;

      const t = audioCtx.currentTime;
      droneOsc1.frequency.setTargetAtTime(targetFreq1, t, 0.5);
      droneOsc2.frequency.setTargetAtTime(targetFreq2, t, 0.5);
      droneGain.gain.setTargetAtTime(targetVol, t, 0.5);
    }

    let isMorphingShape = false;

    // Main Animation Loop
    function animate() {
      time += 0.01;

      // Smooth lerp to target rotation and scale
      fragments.forEach(f => {
        if (f.targetRot !== undefined) {
          f.rot += (f.targetRot - f.rot) * 0.15;
        }
        if (f.targetScale !== undefined) {
          f.scale += (f.targetScale - f.scale) * 0.15;
        }
      });

      let targetCenterYOffset = window.innerWidth < 768 ? 0 : -80;
      if (uiPanel.classList.contains('visible') && window.innerWidth < 768) {
        targetCenterYOffset = -140;
      }
      
      centerYOffset += (targetCenterYOffset - centerYOffset) * 0.1;

      window.parallaxX = 0;
      window.parallaxY = 0;

      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2 + centerYOffset;
      const scaleVal = window.innerWidth < 768 ? 0.9 : 1.15;
      const tensionFactor = Math.min(editCount * 0.8, 25);

      let allSettled = true;

      const panelTop = cachedPanelTop;

      fragments.forEach(f => {
        if (!isSettling) {
          if (!isIntroComplete) {
            if (f.element.style.opacity !== '0') {
              f.element.style.opacity = '0';
            }
            return; // Wait off-screen during prologue
          } else {
            if (f.element.style.opacity !== '1') {
              f.element.style.opacity = '1';
            }
          }

          // Smooth shrink-in effect
          f.scale += (f.targetScale - f.scale) * 0.03;

          // Floating Anti-Gravity + Tension
          const floatX = pseudoNoise(time * 0.5 + f.noiseOffsetX) * 40;
          const floatY = pseudoNoise(time * 0.5 + f.noiseOffsetY) * 40;

          const jitterX = pseudoNoise(time * 15 + f.noiseOffsetX) * tensionFactor * 0.6;
          const jitterY = pseudoNoise(time * 15 + f.noiseOffsetY) * tensionFactor * 0.6;
          const jitterRot = pseudoNoise(time * 15 + f.noiseOffsetRot) * tensionFactor * 0.3;

          const pullX = f.tensionDirX * tensionFactor * 3;
          const pullY = f.tensionDirY * tensionFactor * 3;
          const pullRot = f.tensionDirRot * tensionFactor * 2;

          let targetX = f.startX + floatX + pullX + jitterX;
          let targetY = f.startY + floatY + pullY + jitterY;
          const targetRot = f.startRot + pullRot + jitterRot;

          // Constrain target within window bounds
          const marginW = window.innerWidth / 2 - 120;
          const marginH = window.innerHeight / 2 - 120;
          targetX = Math.max(-marginW, Math.min(marginW, targetX));
          targetY = Math.max(-marginH, Math.min(marginH, targetY));

          if (f.isDragging) {
            if (typeof f.targetDragX !== 'undefined') {
              f.x += (f.targetDragX - f.x) * 0.15;
              f.y += (f.targetDragY - f.y) * 0.15;
            }
          } else {
            f.x += (targetX - f.x) * 0.05;
            f.y += (targetY - f.y) * 0.05;
            f.rot += (targetRot - f.rot) * 0.05;
          }

          if (tensionFactor > 0 || Math.abs(f.x - f.startX) > 1) {
            allSettled = false;
          }

        } else {
          if (isMorphingShape) {
            f.element.style.transform = `translate(${centerX + f.x * scaleVal + window.parallaxX}px, ${centerY + f.y * scaleVal + window.parallaxY}px) translate(${f.cx * scaleVal}px, ${f.cy * scaleVal}px) rotate(${f.rot}deg) scale(${f.scale * scaleVal}) translate(${-f.cx}px, ${-f.cy}px)`;
            allSettled = false;
            return;
          }

          if (isFreeArrange || isCustomArranged) {
            if (f.isDragging && typeof f.targetDragX !== 'undefined') {
              f.x += (f.targetDragX - f.x) * 0.15;
              f.y += (f.targetDragY - f.y) * 0.15;
            }
            f.element.style.transform = `translate(${centerX + f.x * scaleVal + window.parallaxX}px, ${centerY + f.y * scaleVal + window.parallaxY}px) translate(${f.cx * scaleVal}px, ${f.cy * scaleVal}px) rotate(${f.rot}deg) scale(${f.scale * scaleVal}) translate(${-f.cx}px, ${-f.cy}px)`;
            return;
          }

          // True anti-overlapping gap based on polygon centroid relative to face center
          // This ensures pieces are pulled apart proportionally, scaling the entire face uniformly outward
          const gapScale = 0.03; // 3% gap outward scaling
          const gapX = f.cx * gapScale;
          const gapY = f.cy * gapScale;
          
          const finalChaosX = gapX;
          const finalChaosY = gapY;
          const finalChaosRot = 0; // No random rotation to guarantee NO overlaps

          const targetX = f.basex + finalChaosX;
          const targetY = f.basey + finalChaosY;
          const targetRot = f.baseRot + finalChaosRot;

          if (f.isDragging) {
            if (typeof f.targetDragX !== 'undefined') {
              f.x += (f.targetDragX - f.x) * 0.15;
              f.y += (f.targetDragY - f.y) * 0.15;
            }
          } else {
            f.x += (targetX - f.x) * 0.025;
            f.y += (targetY - f.y) * 0.025;
            f.rot += (targetRot - f.rot) * 0.025;
          }

          // Animate depth/scale to uniform 1.0
          f.scale += (1 - f.scale) * 0.025;

          const dist = Math.abs(targetX - f.x) + Math.abs(targetY - f.y) + Math.abs(targetRot - f.rot) + Math.abs(1 - f.scale);
          if (dist > 0.5) {
            allSettled = false;
          } else {
            f.x = targetX;
            f.y = targetY;
            f.rot = targetRot;
            f.scale = 1;
          }
        }

        f.element.style.transform = `translate(${centerX + f.x * scaleVal + window.parallaxX}px, ${centerY + f.y * scaleVal + window.parallaxY}px) translate(${f.cx * scaleVal}px, ${f.cy * scaleVal}px) rotate(${f.rot}deg) scale(${f.scale * scaleVal}) translate(${-f.cx}px, ${-f.cy}px)`;

        // Dynamic pointer-events control to protect bottom panel click-throughs on mobile
        if (selectedFragment && f !== selectedFragment && uiPanel && uiPanel.classList.contains('visible')) {
          const visualY = centerY + f.y * scaleVal + window.parallaxY;
          if (window.innerWidth < 768 && visualY + 60 > panelTop) {
            f.element.style.pointerEvents = 'none';
          } else {
            f.element.style.pointerEvents = 'auto';
          }
        } else {
          f.element.style.pointerEvents = 'auto';
        }
      });

      if (isSettling && allSettled && !document.body.classList.contains('kintsugi')) {
        document.body.classList.add('kintsugi');
        showFinalMessage();
        
        // Tactile complete feedback
        if (window.navigator && window.navigator.vibrate) {
          try { window.navigator.vibrate([40, 60, 40]); } catch(err) {}
        }
        
        // Trigger natural sunlight sweep via JS
        fragments.forEach(f => {
          const length = f.corePath.getTotalLength();
          const sweepLength = length * 0.5;
          
          const animProps = [
            { strokeDashoffset: length, opacity: 0, offset: 0 },
            { opacity: 1, offset: 0.2 },
            { opacity: 1, offset: 0.8 },
            { strokeDashoffset: -sweepLength, opacity: 0, offset: 1 }
          ];
          const animConfig = {
            duration: 3000,
            delay: 1000 + Math.random() * 2000,
            easing: 'ease-in-out',
            fill: 'forwards'
          };
          
          f.corePath.animate(animProps, animConfig);
          f.glowPath.animate(animProps, animConfig);
        });
      }

      if (document.getElementById('gold-underlay-svg')) {
        const goldSvg = document.getElementById('gold-underlay-svg');
        const targetTransform = `translate(${centerX + window.parallaxX}px, ${centerY + window.parallaxY}px) scale(${scaleVal})`;
        if (goldSvg.style.transform !== targetTransform) {
          goldSvg.style.transform = targetTransform;
        }
        if (isSettling && allSettled && document.body.classList.contains('kintsugi')) {
          goldSvg.style.transition = "opacity 3s ease";
          goldSvg.style.opacity = "1";
        } else if (!isSettling) {
          goldSvg.style.opacity = "0";
        }
      }

      updateDrone(tensionFactor);
      updateCursor();

      if (!isTabHidden) {
        mainRafId = requestAnimationFrame(animate);
      } else {
        mainRafId = null;
      }
    }

    // Let Go Interaction
    letGoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isPrologue) return;

      if (typeof playClink === 'function') playClink();

      deselectFragment();
      isSettling = true;
      returningFragment = null;
      letGoBtn.classList.add('hidden');

      // Dismiss any active relaxation toast
      const toastContainer = document.getElementById('relax-toast-container');
      if (toastContainer) {
        const toasts = toastContainer.querySelectorAll('.relax-toast');
        toasts.forEach(t => t.classList.add('snap-out'));
        setTimeout(() => { if (toastContainer) toastContainer.innerHTML = ''; }, 100);
      }

      // Hide gallery and about buttons
      const headerNavGroup = document.querySelector('.header-nav-group');
      if (headerNavGroup) {
        headerNavGroup.style.transitionDelay = '0s'; // immediate hide
        headerNavGroup.style.opacity = '0';
        headerNavGroup.style.pointerEvents = 'none';
      }

      // "Sigh" effect: outward push before settling
      fragments.forEach(f => {
        // Clear manual target tracking to allow smooth assembling
        f.targetRot = undefined;
        f.targetScale = undefined;

        // Force reset dragging state to prevent stuck pieces
        f.isDragging = false;
        f.hasMoved = false;

        // Imperfections disabled to prevent overlapping
        f.impX = 0;
        f.impY = 0;
        f.impRot = 0;

        f.x += f.tensionDirX * 30;
        f.y += f.tensionDirY * 30;
        f.rot += f.tensionDirRot * 20;
      });

      if (droneGain) {
        const t = audioCtx.currentTime;
        droneGain.gain.cancelScheduledValues(t);
        droneGain.gain.setValueAtTime(droneGain.gain.value, t);
        droneGain.gain.linearRampToValueAtTime(0, t + 4);
      }
    });

    function showFinalMessage() {
      let text = "";
      let quote = "";
      
      const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

      if (editCount > 25) {
        text = "Not everything needs to be fixed.";
        quote = pickRandom([
          "\"Have no fear of perfection — you'll never reach it.\" — Salvador Dalí",
          "\"The object isn't to make art, it's to be in that wonderful state which makes art inevitable.\" — Robert Henri",
          "\"Art is never finished, only abandoned.\" — Leonardo da Vinci"
        ]);
      } else if (editCount > 15) {
        text = "You tried to hold everything together.";
        quote = pickRandom([
          "\"Creativity is allowing yourself to make mistakes. Design is knowing which ones to keep.\" — Scott Adams",
          "\"Design is not just what it looks like and feels like. Design is how it works.\" — Steve Jobs",
          "\"Good design is as little design as possible.\" — Dieter Rams"
        ]);
      } else if (editCount >= 5) {
        text = "You tried, and that is enough.";
        quote = pickRandom([
          "\"An essential aspect of creativity is not being afraid to fail.\" — Edwin Land",
          "\"Ever tried. Ever failed. No matter. Try again. Fail again. Fail better.\" — Samuel Beckett",
          "\"The artist is nothing without the gift, but the gift is nothing without work.\" — Émile Zola"
        ]);
      } else if (editCount > 0) {
        text = "You knew when to stop.";
        quote = pickRandom([
          "\"Simplicity is the ultimate sophistication.\" — Leonardo da Vinci",
          "\"Less is more.\" — Ludwig Mies van der Rohe",
          "\"The details are not the details. They make the design.\" — Charles Eames"
        ]);
      } else {
        text = "Sometimes, it's best to just watch.";
        quote = pickRandom([
          "\"To see we must forget the name of the thing we are looking at.\" — Claude Monet",
          "\"The real voyage of discovery consists not in seeking new landscapes, but in having new eyes.\" — Marcel Proust",
          "\"Drawing is the honesty of the art. There is no possibility of cheating.\" — Salvador Dalí"
        ]);
      }

      currentFinalText = text;
      currentFinalQuote = quote;
      finalMessage.innerHTML = `${text}<br><span style="font-size: 0.6em; opacity: 0.7; display: block; margin-top: 10px; font-weight: normal; font-style: italic;">${quote}</span>`;
      finalMessage.style.opacity = '';
      finalMessage.style.pointerEvents = '';
      finalMessage.classList.add('visible');
      const pac = document.getElementById('post-action-container');
      if (pac) {
        pac.style.transitionDelay = '0s'; // immediate show
        pac.style.display = 'flex';
        pac.classList.add('visible');
      }

      // Re-show gallery and about buttons immediately with quotes (0s delay)
      const headerNavGroup = document.querySelector('.header-nav-group');
      if (headerNavGroup) {
        headerNavGroup.style.transitionDelay = '0s'; // immediate show
        headerNavGroup.style.opacity = '1';
        headerNavGroup.style.pointerEvents = 'auto';
      }
    }

    document.getElementById('try-again-btn').addEventListener('click', () => {
      // Soft reset
      document.getElementById('arrange-tools').style.display = 'none';
      document.getElementById('style-menu-container').style.display = '';
      document.getElementById('style-menu-content').style.display = 'flex';
      document.getElementById('style-arrow-icon').classList.add('expanded');
      editCount = 0;
      lastNotifiedEditCount = 0;
      if (activeToastTimeout) {
        clearTimeout(activeToastTimeout);
        activeToastTimeout = null;
      }
      const resetToastContainer = document.getElementById('relax-toast-container');
      if (resetToastContainer) resetToastContainer.innerHTML = '';
      isSettling = false;
      isFreeArrange = false;
      isCustomArranged = false;
      moveHistory = [];
      redoHistory = [];
      updateHistoryButtons();
      returningFragment = null;
      time = 0;

      document.body.classList.remove('kintsugi');
      const goldSvg = document.getElementById('gold-underlay-svg');
      if (goldSvg) {
        goldSvg.style.display = '';
        goldSvg.style.transition = 'none';
        goldSvg.style.opacity = '0';
      }
      finalMessage.style.opacity = '';
      finalMessage.style.pointerEvents = '';
      finalMessage.classList.remove('visible');
      document.getElementById('post-action-container').classList.remove('visible');
      const pac = document.getElementById('post-action-container');
      pac.style.display = '';
      pac.style.transitionDelay = '';
      pac.style.transitionDuration = '';
      document.getElementById('free-arrange-btn').style.display = '';
      const doneBtn = document.getElementById('done-arrange-btn');
      if (doneBtn) doneBtn.classList.add('hidden');
      letGoBtn.classList.remove('hidden');

      // Hide gallery and about buttons
      const headerNavGroup = document.querySelector('.header-nav-group');
      if (headerNavGroup) {
        headerNavGroup.style.transitionDelay = '0s';
        headerNavGroup.style.opacity = '0';
        headerNavGroup.style.pointerEvents = 'none';
      }

      if (droneGain && audioCtx) {
        droneGain.gain.setTargetAtTime(0, audioCtx.currentTime, 1);
      }


      
      const skinPalette = [
        '#8c7c61', '#5e604f', '#d1c7b7', '#4a4542', '#9e8c78',
        '#b85d43', '#a36b54', '#d9a07b', '#b58e2a', '#703d2b',
        '#2b3e50', '#1c3a27', '#5c6b55', '#d5cbb8', '#426375',
        '#d9c8c0', '#b8c5b9', '#f2cc8f', '#c5bedb', '#3c3c3e',
        '#2a75d3', '#4ca93c', '#eac124', '#d13535', '#e462a3',
        '#ffffff', '#888888', '#222222'
      ];
      const skinColor = skinPalette[Math.floor(Math.random() * skinPalette.length)];
      let skinColor2 = skinPalette[Math.floor(Math.random() * skinPalette.length)];
      if (skinColor === skinColor2) skinColor2 = skinPalette[Math.floor(Math.random() * skinPalette.length)];
      
      const eyeColors = ['#ffffff', '#f0f0f0', '#e8e8e8'];
      const eyeColor = eyeColors[Math.floor(Math.random() * eyeColors.length)];
      const mouthColors = ['#c92a2a', '#1d70b8', '#111111', '#8c1616', '#4b1c73'];
      const mouthColor = mouthColors[Math.floor(Math.random() * mouthColors.length)];

      fragments.forEach((f, index) => {
        const angle = index * ((Math.PI * 2) / pieces.length) * 1.8 + Math.random() * 0.5;
        
        const isMobile = window.innerWidth < 768;
        const baseDist = isMobile ? 60 : 120;
        const distStep = isMobile ? 12 : 20;
        const distRand = isMobile ? 30 : 50;
        const dist = baseDist + index * distStep + Math.random() * distRand;

        f.startX = Math.cos(angle) * dist;
        f.startY = Math.sin(angle) * dist;
        f.startRot = (Math.random() - 0.5) * 360;

        let tdX = f.startX;
        let tdY = f.startY;
        const tMag = Math.hypot(tdX, tdY) || 1;
        tdX /= tMag;
        tdY /= tMag;
        f.tensionDirX = tdX;
        f.tensionDirY = tdY;
        f.tensionDirRot = (Math.random() - 0.5) * 2;

        f.targetScale = 0.6 + Math.random() * 1.0;
        f.scale = 1.5; // reset scale on "Try Again", keep it moderate to prevent lag
        const initialDist = isMobile ? 300 : 2500;
        f.x = f.tensionDirX * initialDist; 
        f.y = f.tensionDirY * initialDist;

        // Generate new random presentation for this try
        const piece = pieces[index];
        f.path = piece.path;
        f.cx = piece.cx;
        f.cy = piece.cy;
        f.type = piece.type;
        f.element.style.transformOrigin = `${f.cx}px ${f.cy}px`;
        
        f.pathElement.setAttribute("d", f.path);
        f.textureOverlay.setAttribute("d", f.path);
        f.clipPathElem.setAttribute("d", f.path);
        f.glowPath.setAttribute("d", f.path);
        f.corePath.setAttribute("d", f.path);
        if (f.hitArea) {
          f.hitArea.setAttribute("d", f.path);
        }
        
        const length = f.corePath.getTotalLength();
        f.glowPath.style.strokeDasharray = `${length} ${length}`;
        f.glowPath.style.strokeDashoffset = length;
        f.corePath.style.strokeDasharray = `${length} ${length}`;
        f.corePath.style.strokeDashoffset = length;
        
        if (f.corePath.getAnimations) {
          f.glowPath.getAnimations().forEach(a => a.cancel());
          f.corePath.getAnimations().forEach(a => a.cancel());
        }
        
        f.impX = 0;
        f.impY = 0;
        f.impRot = 0;
        f.targetRot = undefined;
        f.isDragging = false;
        document.body.classList.remove('is-dragging');

        // Semantic Coloring based on type
        if (piece.type === 'eye') {
          f.color = eyeColor;
        } else if (piece.type === 'mouth') {
          f.color = mouthColor;
        } else if (piece.type === 'nose') {
          f.color = skinColor2;
        } else { // Temples, Jaw, Forehead
          f.color = Math.random() > 0.4 ? skinColor : skinColor2;
        }

        const texturesList = ['none', 'texture-matte', 'texture-glaze', 'texture-grainy', 'texture-speckled', 'texture-cracked', 'texture-gold-dust', 'texture-linen', 'texture-scales', 'texture-ripple'];
        f.texture = texturesList[Math.floor(Math.random() * texturesList.length)];

        f.pathElement.setAttribute("fill", f.color);
        if (f.texture === 'none') {
          f.textureOverlay.setAttribute("fill", "none");
        } else {
          f.textureOverlay.setAttribute("fill", `url(#${f.texture})`);
        }
        f.element.classList.remove('selected');
        drawFeatures(f, f.clippedGroup, "http://www.w3.org/2000/svg");
      });
      selectedFragment = null;
      uiPanel.classList.remove('visible');
      updateCachedPanelDimensions();
    });

    function triggerChangeShapeAnimation() {
      if (isMorphingShape) return;
      isMorphingShape = true;

      isFreeArrange = false;
      isCustomArranged = false;
      document.body.classList.remove('kintsugi');
      const freeArrangeBtn = document.getElementById('free-arrange-btn');
      if (freeArrangeBtn) freeArrangeBtn.style.display = '';
      const arrangeTools = document.getElementById('arrange-tools');
      if (arrangeTools) arrangeTools.style.display = 'none';
      const doneBtn = document.getElementById('done-arrange-btn');
      if (doneBtn) doneBtn.classList.add('hidden');

      const finalMessage = document.getElementById('final-message');
      if (finalMessage) {
        finalMessage.style.opacity = '';
        finalMessage.style.pointerEvents = '';
        finalMessage.classList.remove('visible');
      }

      const goldSvg = document.getElementById('gold-underlay-svg');
      if (goldSvg) {
        goldSvg.style.transition = 'opacity 0.25s ease';
        goldSvg.style.opacity = '0';
      }

      if (typeof playClink === 'function') playClink();
      if (typeof deselectFragment === 'function') deselectFragment();

      const isMobile = window.innerWidth < 768;
      const flyDistBase = isMobile ? 500 : 800;

      // 1. Calculate explosive outward vectors based on each fragment's centroid direction
      const scatterData = fragments.map((f) => {
        let dirX = f.cx;
        let dirY = f.cy;
        const mag = Math.hypot(dirX, dirY) || 1;
        dirX /= mag;
        dirY /= mag;

        const angle = Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 0.35;
        const dist = flyDistBase + Math.random() * (isMobile ? 180 : 300);

        return {
          startX: f.x,
          startY: f.y,
          startRot: f.rot,
          startScale: f.scale,
          targetX: f.x + Math.cos(angle) * dist,
          targetY: f.y + Math.sin(angle) * dist,
          targetRot: f.rot + (Math.random() - 0.5) * 160,
          targetScale: f.scale * (0.35 + Math.random() * 0.3)
        };
      });

      const easeInCubic = t => t * t * t;
      const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

      const flyOutDuration = 440; // ms
      const flyInDuration = 700;  // ms
      const startTime = performance.now();

      function animateFlyOut(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / flyOutDuration, 1);
        const ease = easeInCubic(progress);

        fragments.forEach((f, idx) => {
          const s = scatterData[idx];
          f.x = s.startX + (s.targetX - s.startX) * ease;
          f.y = s.startY + (s.targetY - s.startY) * ease;
          f.rot = s.startRot + (s.targetRot - s.startRot) * ease;
          f.scale = s.startScale + (s.targetScale - s.startScale) * ease;

          const fadeProgress = Math.max(0, (progress - 0.15) / 0.85);
          f.element.style.opacity = String(Math.max(0, 1 - fadeProgress));
        });

        if (progress < 1) {
          requestAnimationFrame(animateFlyOut);
        } else {
          // Shards have scattered completely off-screen and faded out!
          // Regenerate new pieces and features
          swapToNewFaceShape();

          // Phase 2: Inward assembly from perimeter
          const inStartTime = performance.now();
          requestAnimationFrame(function animateFlyIn(nowIn) {
            const elapsedIn = nowIn - inStartTime;
            const progressIn = Math.min(elapsedIn / flyInDuration, 1);
            const easeIn = easeOutCubic(progressIn);

            const gapScale = 0.03;
            fragments.forEach((f, idx) => {
              const inData = incomingData[idx];
              const destX = f.basex + f.cx * gapScale;
              const destY = f.basey + f.cy * gapScale;
              const destRot = f.baseRot;
              const destScale = 1;

              f.x = inData.startX + (destX - inData.startX) * easeIn;
              f.y = inData.startY + (destY - inData.startY) * easeIn;
              f.rot = inData.startRot + (destRot - inData.startRot) * easeIn;
              f.scale = inData.startScale + (destScale - inData.startScale) * easeIn;

              const fadeIn = Math.min(progressIn / 0.5, 1);
              f.element.style.opacity = String(fadeIn);
            });

            if (progressIn < 1) {
              requestAnimationFrame(animateFlyIn);
            } else {
              // Lock into final assembled coordinates
              const gapScale = 0.03;
              fragments.forEach(f => {
                f.x = f.basex + f.cx * gapScale;
                f.y = f.basey + f.cy * gapScale;
                f.rot = f.baseRot;
                f.scale = 1;
                f.element.style.opacity = '1';
                f.targetRot = undefined;
                f.targetScale = undefined;
                f.isDragging = false;
                f.hasMoved = false;
              });

              if (typeof playClink === 'function') playClink();

              if (finalMessage) {
                finalMessage.style.opacity = '';
                finalMessage.style.pointerEvents = '';
                finalMessage.classList.add('visible');
              }

              if (goldSvg) {
                goldSvg.style.transition = 'opacity 2.2s ease';
                goldSvg.style.opacity = '1';
              }

              isMorphingShape = false;
            }
          });
        }
      }

      let incomingData = [];

      function swapToNewFaceShape() {
        let newPieces = [];
        do {
          newPieces = generatePieces();
        } while (newPieces.length !== fragments.length);
        pieces = newPieces;
        updateGoldUnderlay(pieces);

        const skinPalette = [
          '#8c7c61', '#5e604f', '#d1c7b7', '#4a4542', '#9e8c78',
          '#b85d43', '#a36b54', '#d9a07b', '#b58e2a', '#703d2b',
          '#2b3e50', '#1c3a27', '#5c6b55', '#d5cbb8', '#426375',
          '#d9c8c0', '#b8c5b9', '#f2cc8f', '#c5bedb', '#3c3c3e',
          '#2a75d3', '#4ca93c', '#eac124', '#d13535', '#e462a3',
          '#ffffff', '#888888', '#222222'
        ];
        const skinColor = skinPalette[Math.floor(Math.random() * skinPalette.length)];
        let skinColor2 = skinPalette[Math.floor(Math.random() * skinPalette.length)];
        if (skinColor === skinColor2) skinColor2 = skinPalette[Math.floor(Math.random() * skinPalette.length)];

        const eyeColors = ['#ffffff', '#f0f0f0', '#e8e8e8'];
        const eyeColor = eyeColors[Math.floor(Math.random() * eyeColors.length)];
        const mouthColors = ['#c92a2a', '#1d70b8', '#111111', '#8c1616', '#4b1c73'];
        const mouthColor = mouthColors[Math.floor(Math.random() * mouthColors.length)];

        const inDistBase = isMobile ? 400 : 650;

        incomingData = fragments.map((f, index) => {
          const piece = pieces[index];
          f.path = piece.path;
          f.cx = piece.cx;
          f.cy = piece.cy;
          f.type = piece.type;
          f.element.style.transformOrigin = `${f.cx}px ${f.cy}px`;

          f.pathElement.setAttribute("d", f.path);
          f.textureOverlay.setAttribute("d", f.path);
          f.clipPathElem.setAttribute("d", f.path);
          f.glowPath.setAttribute("d", f.path);
          f.corePath.setAttribute("d", f.path);

          const length = f.corePath.getTotalLength();
          f.glowPath.style.strokeDasharray = `${length} ${length}`;
          f.glowPath.style.strokeDashoffset = length;
          f.corePath.style.strokeDasharray = `${length} ${length}`;
          f.corePath.style.strokeDashoffset = length;

          if (f.corePath.getAnimations) {
            f.glowPath.getAnimations().forEach(a => a.cancel());
            f.corePath.getAnimations().forEach(a => a.cancel());
          }

          if (piece.type === 'eye') {
            f.color = eyeColor;
          } else if (piece.type === 'mouth') {
            f.color = mouthColor;
          } else if (piece.type === 'nose') {
            f.color = skinColor2;
          } else {
            f.color = Math.random() > 0.4 ? skinColor : skinColor2;
          }
          f.pathElement.setAttribute("fill", f.color);
          drawFeatures(f, f.clippedGroup, "http://www.w3.org/2000/svg");

          let inDirX = piece.cx;
          let inDirY = piece.cy;
          const mag = Math.hypot(inDirX, inDirY) || 1;
          inDirX /= mag;
          inDirY /= mag;

          const angle = Math.atan2(inDirY, inDirX) + (Math.random() - 0.5) * 0.4;
          const dist = inDistBase + Math.random() * 180;

          return {
            startX: Math.cos(angle) * dist,
            startY: Math.sin(angle) * dist,
            startRot: (Math.random() - 0.5) * 80,
            startScale: 0.5 + Math.random() * 0.3
          };
        });

        fragments.forEach((f, idx) => {
          const inData = incomingData[idx];
          f.x = inData.startX;
          f.y = inData.startY;
          f.rot = inData.startRot;
          f.scale = inData.startScale;
          f.element.style.opacity = '0';
        });
      }

      requestAnimationFrame(animateFlyOut);
    }

    document.getElementById('change-shape-btn').addEventListener('click', () => {
      triggerChangeShapeAnimation();
    });


    document.getElementById('free-arrange-btn').addEventListener('click', () => {
      isFreeArrange = true;
      isCustomArranged = true;
      moveHistory = [];
      redoHistory = [];
      updateHistoryButtons();
      
      // Prevent fragments from jumping back to their initial floating scales/rotations
      fragments.forEach(f => {
        f.targetScale = f.scale;
        f.targetRot = f.rot;
      });

      const pac = document.getElementById('post-action-container');
      if (pac) {
        pac.style.transitionDelay = '0s'; // immediate hide
        pac.classList.remove('visible');
      }
      document.getElementById('arrange-tools').style.display = 'block';
      const doneBtn = document.getElementById('done-arrange-btn');
      if (doneBtn) doneBtn.classList.remove('hidden');

      // Hide gallery and about buttons when entering rearrange
      const headerNavGroup = document.querySelector('.header-nav-group');
      if (headerNavGroup) {
        headerNavGroup.style.transitionDelay = '0s'; // immediate hide
        headerNavGroup.style.opacity = '0';
        headerNavGroup.style.pointerEvents = 'none';
      }

      document.getElementById('style-menu-container').style.display = '';
      if (window.innerWidth < 768) {
        document.getElementById('style-menu-content').style.display = 'none';
        document.getElementById('style-arrow-icon').classList.remove('expanded');
        uiPanel.classList.remove('visible');
        updateCachedPanelDimensions();
      } else {
        document.getElementById('style-menu-content').style.display = 'flex';
        document.getElementById('style-arrow-icon').classList.add('expanded');
      }

      // Show info exclamation button
      const infoBtn = document.getElementById('info-btn');
      if (infoBtn) infoBtn.style.display = 'inline-flex';

      showGestureHint();

      const goldSvg = document.getElementById('gold-underlay-svg');
      if (goldSvg) {
        goldSvg.style.display = 'none';
      }
      
      const finalMessage = document.getElementById('final-message');
      if (finalMessage) {
        finalMessage.style.opacity = '0';
        finalMessage.style.pointerEvents = 'none';
        finalMessage.classList.remove('visible');
      }
    });

    function showGestureHint() {
      const gestureHint = document.getElementById('gesture-hint');
      if (!gestureHint) return;

      const isMobile = window.innerWidth < 768;
      let hintHTML = '';
      if (isMobile) {
        hintHTML = `
          <div class="controls-container">
            <div class="controls-title" style="margin-bottom:12px; font-size:11px; letter-spacing:0.2em; font-weight:600; color:#1e1d1a; opacity:0.4;">CONTROLS</div>
            <div class="controls-grid" style="display:flex; flex-direction:column; gap:14px; width:100%;">
              <div class="control-row" style="display:flex; flex-direction:row; align-items:center; gap:16px; text-align:left;">
                <span style="width:36px; height:36px; background:#f4f3ef; border: 1px solid rgba(0,0,0,0.05); border-radius:50%; display:flex; align-items:center; justify-content:center; color:#1e1d1a; flex-shrink:0;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="5 9 2 12 5 15"></polyline><polyline points="9 5 12 2 15 5"></polyline><polyline points="15 19 12 22 9 19"></polyline><polyline points="19 9 22 12 19 15"></polyline><line x1="2" y1="12" x2="22" y2="12"></line><line x1="12" y1="2" x2="12" y2="22"></line></svg>
                </span>
                <div>
                  <div class="control-icon-desc" style="font-size:12px; font-weight:600; color:#1e1d1a;">Drag Shard</div>
                  <div class="control-info-sub" style="font-size:9px; opacity:0.5; text-transform:uppercase; letter-spacing:1px; margin-top:1px;">Move shard freely</div>
                </div>
              </div>
              <div class="control-row" style="display:flex; flex-direction:row; align-items:center; gap:16px; text-align:left;">
                <span style="width:36px; height:36px; background:#f4f3ef; border: 1px solid rgba(0,0,0,0.05); border-radius:50%; display:flex; align-items:center; justify-content:center; color:#1e1d1a; flex-shrink:0;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
                </span>
                <div>
                  <div class="control-icon-desc" style="font-size:12px; font-weight:600; color:#1e1d1a;">Pinch / Stretch</div>
                  <div class="control-info-sub" style="font-size:9px; opacity:0.5; text-transform:uppercase; letter-spacing:1px; margin-top:1px;">Scale shard size</div>
                </div>
              </div>
              <div class="control-row" style="display:flex; flex-direction:row; align-items:center; gap:16px; text-align:left;">
                <span style="width:36px; height:36px; background:#f4f3ef; border: 1px solid rgba(0,0,0,0.05); border-radius:50%; display:flex; align-items:center; justify-content:center; color:#1e1d1a; flex-shrink:0;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6"></path><path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"></path></svg>
                </span>
                <div>
                  <div class="control-icon-desc" style="font-size:12px; font-weight:600; color:#1e1d1a;">Two-Finger Twist</div>
                  <div class="control-info-sub" style="font-size:9px; opacity:0.5; text-transform:uppercase; letter-spacing:1px; margin-top:1px;">Rotate shard</div>
                </div>
              </div>
            </div>
          </div>
        `;
      } else {
        hintHTML = `
          <div class="controls-container">
            <div class="controls-title" style="margin-bottom:12px; font-size:11px; letter-spacing:0.2em; font-weight:600; color:#1e1d1a; opacity:0.4;">CONTROLS</div>
            <div class="controls-grid" style="display:flex; flex-direction:column; gap:14px; width:100%;">
              <div class="control-row" style="display:flex; flex-direction:row; align-items:center; gap:16px; text-align:left;">
                <span style="width:36px; height:36px; background:#f4f3ef; border: 1px solid rgba(0,0,0,0.05); border-radius:50%; display:flex; align-items:center; justify-content:center; color:#1e1d1a; flex-shrink:0;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="5 9 2 12 5 15"></polyline><polyline points="9 5 12 2 15 5"></polyline><polyline points="15 19 12 22 9 19"></polyline><polyline points="19 9 22 12 19 15"></polyline><line x1="2" y1="12" x2="22" y2="12"></line><line x1="12" y1="2" x2="12" y2="22"></line></svg>
                </span>
                <div>
                  <div class="control-icon-desc" style="font-size:12px; font-weight:600; color:#1e1d1a;">Drag Mouse</div>
                  <div class="control-info-sub" style="font-size:9px; opacity:0.5; text-transform:uppercase; letter-spacing:1px; margin-top:1px;">Move shard freely</div>
                </div>
              </div>
              <div class="control-row" style="display:flex; flex-direction:row; align-items:center; gap:16px; text-align:left;">
                <span style="font-size:11px; font-weight:600; width:36px; height:36px; background:#f4f3ef; border: 1px solid rgba(0,0,0,0.05); border-radius:50%; display:flex; align-items:center; justify-content:center; color:#1e1d1a; flex-shrink:0; letter-spacing:-0.5px;">Z/X</span>
                <div>
                  <div class="control-icon-desc" style="font-size:12px; font-weight:600; color:#1e1d1a;">Rotate Keys</div>
                  <div class="control-info-sub" style="font-size:9px; opacity:0.5; text-transform:uppercase; letter-spacing:1px; margin-top:1px;">Spin shard</div>
                </div>
              </div>
              <div class="control-row" style="display:flex; flex-direction:row; align-items:center; gap:16px; text-align:left;">
                <span style="font-size:11px; font-weight:600; width:36px; height:36px; background:#f4f3ef; border: 1px solid rgba(0,0,0,0.05); border-radius:50%; display:flex; align-items:center; justify-content:center; color:#1e1d1a; flex-shrink:0; letter-spacing:-0.5px;">A/S</span>
                <div>
                  <div class="control-icon-desc" style="font-size:12px; font-weight:600; color:#1e1d1a;">Scale Keys</div>
                  <div class="control-info-sub" style="font-size:9px; opacity:0.5; text-transform:uppercase; letter-spacing:1px; margin-top:1px;">Resize shard</div>
                </div>
              </div>
              <div class="control-row" style="display:flex; flex-direction:row; align-items:center; gap:16px; text-align:left;">
                <span style="width:36px; height:36px; background:#f4f3ef; border: 1px solid rgba(0,0,0,0.05); border-radius:50%; display:flex; align-items:center; justify-content:center; color:#1e1d1a; flex-shrink:0;">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"></path><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"></path></svg>
                </span>
                <div>
                  <div class="control-icon-desc" style="font-size:12px; font-weight:600; color:#1e1d1a;">Undo / Redo</div>
                  <div class="control-info-sub" style="font-size:9px; opacity:0.5; text-transform:uppercase; letter-spacing:1px; margin-top:1px;">Ctrl/Cmd + Z / Y</div>
                </div>
              </div>
            </div>
          </div>
        `;
      }

      gestureHint.innerHTML = `
        ${hintHTML}
        <button id="close-hint-btn" class="primary-done-btn" style="width: 100%; height: 38px; font-size: 11px; margin-top: 20px; border-radius: 20px; text-align: center; justify-content: center; background:#1e1d1a; color:#e8e6e1; border:none; cursor:pointer;">GOT IT</button>
      `;

      gestureHint.style.display = 'block';
      gestureHint.classList.remove('shrinking');
      // Force reflow
      void gestureHint.offsetWidth;
      gestureHint.classList.add('visible');

      const closeBtn = document.getElementById('close-hint-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', hideGestureHint);
      }
    }

    function hideGestureHint() {
      const gestureHint = document.getElementById('gesture-hint');
      if (!gestureHint || !gestureHint.classList.contains('visible')) return;

      if (typeof playClink === 'function') playClink();
      gestureHint.classList.remove('visible');
      gestureHint.classList.add('shrinking');

      setTimeout(() => {
        if (gestureHint.classList.contains('shrinking')) {
          gestureHint.style.display = 'none';
          gestureHint.classList.remove('shrinking');
        }
      }, 600);
    }

    function updateHistoryButtons() {
      const undoBtn = document.getElementById('return-btn');
      const redoBtn = document.getElementById('redo-btn');
      if (undoBtn) {
        if (moveHistory.length > 0) {
          undoBtn.classList.remove('disabled');
        } else {
          undoBtn.classList.add('disabled');
        }
      }
      if (redoBtn) {
        if (redoHistory.length > 0) {
          redoBtn.classList.remove('disabled');
        } else {
          redoBtn.classList.add('disabled');
        }
      }
    }

    function undoAction() {
      if (moveHistory.length > 0) {
        const lastMove = moveHistory.pop();
        
        // Save current state for redo
        const redoMove = {
          frag: lastMove.frag,
          type: lastMove.type
        };

        if (lastMove.type === 'color') {
          redoMove.oldColor = lastMove.frag.color;
          lastMove.frag.color = lastMove.oldColor;
          lastMove.frag.pathElement.setAttribute("fill", lastMove.oldColor);
        } else if (lastMove.type === 'texture') {
          redoMove.oldTexture = lastMove.frag.texture;
          lastMove.frag.texture = lastMove.oldTexture;
          if (lastMove.oldTexture === 'none') {
            lastMove.frag.textureOverlay.setAttribute("fill", "none");
          } else {
            lastMove.frag.textureOverlay.setAttribute("fill", `url(#${lastMove.oldTexture})`);
          }
        } else {
          // spatial
          redoMove.oldX = lastMove.frag.x;
          redoMove.oldY = lastMove.frag.y;
          redoMove.oldRot = lastMove.frag.targetRot !== undefined ? lastMove.frag.targetRot : lastMove.frag.rot;
          redoMove.oldScale = lastMove.frag.targetScale !== undefined ? lastMove.frag.targetScale : lastMove.frag.scale;

          lastMove.frag.x = lastMove.oldX;
          lastMove.frag.y = lastMove.oldY;
          lastMove.frag.targetRot = lastMove.oldRot;
          lastMove.frag.targetScale = lastMove.oldScale;
        }

        redoHistory.push(redoMove);
        updateHistoryButtons();
      }
    }

    function redoAction() {
      if (redoHistory.length > 0) {
        const lastRedo = redoHistory.pop();

        // Save current state for undo
        const undoMove = {
          frag: lastRedo.frag,
          type: lastRedo.type
        };

        if (lastRedo.type === 'color') {
          undoMove.oldColor = lastRedo.frag.color;
          lastRedo.frag.color = lastRedo.oldColor;
          lastRedo.frag.pathElement.setAttribute("fill", lastRedo.oldColor);
        } else if (lastRedo.type === 'texture') {
          undoMove.oldTexture = lastRedo.frag.texture;
          lastRedo.frag.texture = lastRedo.oldTexture;
          if (lastRedo.oldTexture === 'none') {
            lastRedo.frag.textureOverlay.setAttribute("fill", "none");
          } else {
            lastRedo.frag.textureOverlay.setAttribute("fill", `url(#${lastRedo.oldTexture})`);
          }
        } else {
          // spatial
          undoMove.oldX = lastRedo.frag.x;
          undoMove.oldY = lastRedo.frag.y;
          undoMove.oldRot = lastRedo.frag.targetRot !== undefined ? lastRedo.frag.targetRot : lastRedo.frag.rot;
          undoMove.oldScale = lastRedo.frag.targetScale !== undefined ? lastRedo.frag.targetScale : lastRedo.frag.scale;

          lastRedo.frag.x = lastRedo.oldX;
          lastRedo.frag.y = lastRedo.oldY;
          lastRedo.frag.targetRot = lastRedo.oldRot;
          lastRedo.frag.targetScale = lastRedo.oldScale;
        }

        moveHistory.push(undoMove);
        updateHistoryButtons();
      }
    }

    document.getElementById('return-btn').addEventListener('click', undoAction);

    const redoBtn = document.getElementById('redo-btn');
    if (redoBtn) {
      redoBtn.addEventListener('click', redoAction);
    }

    function handleDoneArrange() {
      isFreeArrange = false;
      uiPanel.classList.remove('visible');

      const doneBtn = document.getElementById('done-arrange-btn');
      if (doneBtn) doneBtn.classList.add('hidden');
      
      const infoBtn = document.getElementById('info-btn');
      if (infoBtn) infoBtn.style.display = 'none';
      hideGestureHint();

      setTimeout(() => {
        if (!isFreeArrange) {
          document.getElementById('arrange-tools').style.display = 'none';
          document.getElementById('style-menu-container').style.display = '';
          document.getElementById('style-menu-content').style.display = 'flex';
          document.getElementById('style-arrow-icon').classList.add('expanded');
        }
      }, 700);
      deselectFragment();
      
      showFinalMessage();
    }

    const doneArrangeBtn = document.getElementById('done-arrange-btn');
    if (doneArrangeBtn) {
      doneArrangeBtn.addEventListener('click', handleDoneArrange);
    }


    const infoBtn = document.getElementById('info-btn');
    const gHint = document.getElementById('gesture-hint');
    if (infoBtn) {
      infoBtn.addEventListener('click', () => {
        if (window.gestureHintTimer) clearTimeout(window.gestureHintTimer);
        showGestureHint();
      });

      infoBtn.addEventListener('pointerenter', () => {
        if (window.innerWidth >= 768) {
          if (window.gestureHintTimer) clearTimeout(window.gestureHintTimer);
          if (window.gestureHintLeaveTimer) clearTimeout(window.gestureHintLeaveTimer);
          showGestureHint();
        }
      });

      infoBtn.addEventListener('pointerleave', () => {
        if (window.innerWidth >= 768) {
          window.gestureHintLeaveTimer = setTimeout(() => {
            hideGestureHint();
          }, 450);
        }
      });
    }

    if (gHint) {
      gHint.addEventListener('pointerenter', () => {
        if (window.gestureHintLeaveTimer) clearTimeout(window.gestureHintLeaveTimer);
      });
      gHint.addEventListener('pointerleave', () => {
        if (window.innerWidth >= 768) {
          window.gestureHintLeaveTimer = setTimeout(() => {
            hideGestureHint();
          }, 450);
        }
      });
    }

    document.getElementById('toggle-style-btn').addEventListener('click', () => {
      const content = document.getElementById('style-menu-content');
      const icon = document.getElementById('style-arrow-icon');
      if (content.style.display === 'none') {
        content.style.display = 'flex';
        icon.classList.add('expanded');
        setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
      } else {
        content.style.display = 'none';
        icon.classList.remove('expanded');
      }
    });



    function generateTitle() {
      const adjs = ["Weeping", "Geometric", "Blue", "Shattered", "Silent", "Cubist", "Abstract", "Fragmented", "Angular"];
      const nouns = ["Woman", "Musician", "Face", "Portrait", "Figure", "Dreamer", "Vessel", "Soul"];
      const suffixes = ["No. 42", "in Red", "with Guitar", "I", "II", "III", "Opus 7"];
      
      const a = adjs[Math.floor(Math.random() * adjs.length)];
      const n = nouns[Math.floor(Math.random() * nouns.length)];
      const s = suffixes[Math.floor(Math.random() * suffixes.length)];
      const article = /^[aeiou]/i.test(a) ? 'an' : 'a';
      
      return Math.random() > 0.3 ? `Portrait of ${article} ${a} ${n}` : `The ${a} ${n}, ${s}`;
    }

    function generateVesselBlob(userTitle, forGallery = false) {
      return new Promise((resolve, reject) => {
        const isGallery = forGallery;
        const w = isGallery ? 680 : window.innerWidth;
        const h = isGallery ? 680 : window.innerHeight;
        const bg = getComputedStyle(document.body).backgroundColor;
        const svgFilters = document.getElementById('filter-defs').innerHTML;

        let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
          ${svgFilters}
          <defs>
            <filter id="bgNoise">
              <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/>
            </filter>
          </defs>
          <rect width="100%" height="100%" fill="${bg}"/>
          <rect width="100%" height="100%" filter="url(#bgNoise)" opacity="0.04"/>
          
          <!-- Gold Underlay Export -->
          <g transform="translate(${w / 2}, ${h / 2})">
            ${(!isCustomArranged && document.getElementById('gold-underlay-svg') && document.getElementById('gold-underlay-svg').style.display !== 'none') ? document.getElementById('gold-underlay-svg').innerHTML : ''}
          </g>`;

        fragments.forEach(f => {
          const clipId = `save-clip-${f.id}`;
          const textureOverlayString = f.texture !== 'none' ? `<path d="${f.path}" fill="url(#${f.texture})" pointer-events="none" />` : '';
          
          svgContent += `
            <g transform="translate(${w / 2 + f.x + f.cx}, ${h / 2 + f.y + f.cy}) rotate(${f.rot}) scale(${f.scale}) translate(${-f.cx}, ${-f.cy})">
              <!-- Fragment Content -->
              <clipPath id="${clipId}">
                <path d="${f.path}" />
              </clipPath>
              <g clip-path="url(#${clipId})">
                <path d="${f.path}" fill="${f.color}" />
                ${textureOverlayString}
                ${f.featureSvgString || ''}
              </g>
            </g>`;
        });

        if (userTitle && userTitle.trim().length > 0) {
          const textY = forGallery ? (h / 2 + Math.min(w, h) / 2 - 35) : (h - 60);
          svgContent += `<text x="${w / 2}" y="${textY}" font-family="'Cormorant Garamond', Georgia, serif" font-size="18" font-weight="500" letter-spacing="4" fill="#5a5854" text-anchor="middle">${userTitle.trim()}</text>`;
        }

        svgContent += `</svg>`;

        const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          if (forGallery) {
            canvas.width = 500;
            canvas.height = 500;
            const ctx = canvas.getContext('2d');
            const cropSize = Math.min(w, h);
            const sx = (w - cropSize) / 2;
            const sy = (h - cropSize) / 2;
            ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, 500, 500);

            canvas.toBlob((jpgBlob) => {
              URL.revokeObjectURL(url);
              if (jpgBlob) {
                resolve(jpgBlob);
              } else {
                reject(new Error("Canvas toBlob failed"));
              }
            }, 'image/jpeg', 0.85); // High efficiency compressed JPEG for Firestore
          } else {
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            canvas.toBlob((pngBlob) => {
              URL.revokeObjectURL(url);
              if (pngBlob) {
                resolve(pngBlob);
              } else {
                reject(new Error("Canvas toBlob failed"));
              }
            }, 'image/png');
          }
        };
        img.onerror = (e) => {
          URL.revokeObjectURL(url);
          reject(e);
        };
        img.src = url;
      });
    }

    // -------------------------------------------------------------
    // Collector Edition Share Card Generator (9:16 Story & 4:5 Feed)
    // -------------------------------------------------------------
    function getEditArchetype(count) {
      const rounded = Math.round(count);
      if (rounded <= 0) return { label: "0 EDITS · UNTOUCHED", count: 0 };
      if (rounded <= 4) return { label: `${rounded} ${rounded === 1 ? 'EDIT' : 'EDITS'} · RESTRAINT`, count: rounded };
      if (rounded <= 15) return { label: `${rounded} EDITS · BALANCED`, count: rounded };
      if (rounded <= 25) return { label: `${rounded} EDITS · HOLDING ON`, count: rounded };
      return { label: `${rounded} EDITS · LET GO`, count: rounded };
    }

    function computeVesselBounds() {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      fragments.forEach(f => {
        const nums = (f.path || '').match(/-?\d*\.?\d+/g);
        if (!nums || nums.length < 2) return;
        const rad = ((f.rot || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const sc = f.scale || 1;
        for (let i = 0; i + 1 < nums.length; i += 2) {
          const px = parseFloat(nums[i]) - (f.cx || 0);
          const py = parseFloat(nums[i + 1]) - (f.cy || 0);
          const rx = (px * cos - py * sin) * sc + (f.x || 0) + (f.cx || 0);
          const ry = (px * sin + py * cos) * sc + (f.y || 0) + (f.cy || 0);
          if (rx < minX) minX = rx;
          if (rx > maxX) maxX = rx;
          if (ry < minY) minY = ry;
          if (ry > maxY) maxY = ry;
        }
      });
      if (!isFinite(minX)) return { cx: 0, cy: 0, size: 460 };
      const bw = Math.max(120, maxX - minX);
      const bh = Math.max(120, maxY - minY);
      const size = Math.max(bw, bh) * 1.24;
      return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, size };
    }

    function renderVesselArtImage(outputSize = 920) {
      return new Promise((resolve, reject) => {
        const bounds = computeVesselBounds();
        const vx = bounds.cx - bounds.size / 2;
        const vy = bounds.cy - bounds.size / 2;
        const svgFilters = document.getElementById('filter-defs').innerHTML;

        let goldMarkup = '';
        const goldEl = document.getElementById('gold-underlay-svg');
        if (!isCustomArranged && goldEl && goldEl.style.display !== 'none') {
          goldMarkup = goldEl.innerHTML;
        }

        let fragMarkup = '';
        fragments.forEach(f => {
          const clipId = `card-clip-${f.id}`;
          const textureOverlayString = f.texture !== 'none'
            ? `<path d="${f.path}" fill="url(#${f.texture})" pointer-events="none" />`
            : '';
          fragMarkup += `
            <g transform="translate(${f.x + f.cx}, ${f.y + f.cy}) rotate(${f.rot}) scale(${f.scale}) translate(${-f.cx}, ${-f.cy})">
              <clipPath id="${clipId}"><path d="${f.path}" /></clipPath>
              <g clip-path="url(#${clipId})">
                <path d="${f.path}" fill="${f.color}" />
                ${textureOverlayString}
                ${f.featureSvgString || ''}
              </g>
            </g>`;
        });

        const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="${outputSize}" height="${outputSize}" viewBox="${vx} ${vy} ${bounds.size} ${bounds.size}">
          ${svgFilters}
          <g>${goldMarkup}</g>
          ${fragMarkup}
        </svg>`;

        const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
        img.src = url;
      });
    }

    function drawBrandMarkCanvas(ctx, x, y, width, fillColor) {
      const s = width / 98;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      ctx.fillStyle = fillColor;
      const polys = [
        [[0, 0], [48, 0], [24, 24]],
        [[50, 0], [98, 0], [74, 24]],
        [[50, 29], [50, 43], [81, 36]],
        [[42, 55], [63, 55], [52.5, 66]]
      ];
      polys.forEach(pts => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }

    function wrapCanvasLines(ctx, text, maxWidth, maxLines = 3) {
      const words = (text || '').trim().split(/\s+/);
      if (!words.length || !words[0]) return [];
      const lines = [];
      let line = words[0];
      for (let i = 1; i < words.length; i++) {
        const test = line + ' ' + words[i];
        if (ctx.measureText(test).width <= maxWidth) {
          line = test;
        } else {
          lines.push(line);
          line = words[i];
          if (lines.length >= maxLines - 1) break;
        }
      }
      lines.push(line);
      return lines.slice(0, maxLines);
    }

    function drawRoundedRectPath(ctx, x, y, w, h, r) {
      const cr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + cr, y);
      ctx.arcTo(x + w, y, x + w, y + h, cr);
      ctx.arcTo(x + w, y + h, x, y + h, cr);
      ctx.arcTo(x, y + h, x, y, cr);
      ctx.arcTo(x, y, x + w, y, cr);
      ctx.closePath();
    }

    function drawSpacedText(ctx, text, x, y, letterSpacing, align = 'left') {
      const chars = Array.from(text);
      let totalW = 0;
      chars.forEach((ch, idx) => {
        totalW += ctx.measureText(ch).width + (idx < chars.length - 1 ? letterSpacing : 0);
      });
      let cursor = x;
      if (align === 'center') cursor = x - totalW / 2;
      else if (align === 'right') cursor = x - totalW;
      ctx.textAlign = 'left';
      chars.forEach(ch => {
        ctx.fillText(ch, cursor, y);
        cursor += ctx.measureText(ch).width + letterSpacing;
      });
    }

    let _cachedGrainPattern = null;
    function getFilmGrainTile() {
      if (_cachedGrainPattern) return _cachedGrainPattern;
      const tile = document.createElement('canvas');
      tile.width = 128;
      tile.height = 128;
      const tctx = tile.getContext('2d');
      const imgData = tctx.createImageData(128, 128);
      const d = imgData.data;
      let seed = 1337;
      for (let i = 0; i < d.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        const v = (seed & 255);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 255;
      }
      tctx.putImageData(imgData, 0, 0);
      _cachedGrainPattern = tile;
      return tile;
    }

    async function generateCollectorCardBlob({ title, theme = 'light', format = 'story', editionNo = '042' }) {
      if (document.fonts && document.fonts.ready) {
        try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 800))]); } catch (_) {}
      }

      const isDark = theme === 'dark';
      const isStory = format === 'story';
      const W = 1080;
      const H = isStory ? 1920 : 1350;

      const artImg = await renderVesselArtImage(960);
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // 1. Background & Studio Lighting
      if (isDark) {
        const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.42, 60, W * 0.5, H * 0.45, H * 0.72);
        bgGrad.addColorStop(0, '#25221d');
        bgGrad.addColorStop(0.54, '#141311');
        bgGrad.addColorStop(1, '#0a0908');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        const goldHalo = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.42, 460);
        goldHalo.addColorStop(0, 'rgba(212, 175, 55, 0.16)');
        goldHalo.addColorStop(0.5, 'rgba(212, 175, 55, 0.04)');
        goldHalo.addColorStop(1, 'rgba(212, 175, 55, 0)');
        ctx.fillStyle = goldHalo;
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = '#e8e6e1';
        ctx.fillRect(0, 0, W, H);

        const keyGrad = ctx.createRadialGradient(W * 0.5, H * 0.18, 40, W * 0.5, H * 0.25, H * 0.65);
        keyGrad.addColorStop(0, 'rgba(255, 253, 247, 0.78)');
        keyGrad.addColorStop(1, 'rgba(232, 230, 225, 0)');
        ctx.fillStyle = keyGrad;
        ctx.fillRect(0, 0, W, H);

        const warmGlow = ctx.createRadialGradient(W * 0.5, H * 0.44, 20, W * 0.5, H * 0.44, 440);
        warmGlow.addColorStop(0, 'rgba(212, 175, 55, 0.12)');
        warmGlow.addColorStop(1, 'rgba(212, 175, 55, 0)');
        ctx.fillStyle = warmGlow;
        ctx.fillRect(0, 0, W, H);
      }

      const inkPrimary = isDark ? '#f4f1ea' : '#181716';
      const inkSecondary = isDark ? 'rgba(244, 241, 234, 0.68)' : '#5b5852';
      const inkMuted = isDark ? 'rgba(244, 241, 234, 0.44)' : 'rgba(24, 23, 22, 0.46)';
      const goldAccent = isDark ? '#d4af37' : '#8c7330';

      // 2. Top Editorial Rail
      const padX = 78;
      const topY = isStory ? 112 : 68;
      drawBrandMarkCanvas(ctx, padX, topY - 4, 44, inkPrimary);

      ctx.fillStyle = inkPrimary;
      ctx.font = "500 15px 'Clash Grotesk Variable', 'Clash Grotesk', 'Plus Jakarta Sans', sans-serif";
      ctx.textBaseline = 'middle';
      drawSpacedText(ctx, 'IMPERFECT VESSEL', padX + 58, topY + 11, 3.6, 'left');

      const now = new Date();
      const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase();
      ctx.fillStyle = inkMuted;
      ctx.font = "500 14px 'Clash Grotesk Variable', 'Clash Grotesk', 'Plus Jakarta Sans', sans-serif";
      drawSpacedText(ctx, `${dateStr}  ·  NO. ${editionNo}`, W - padX, topY + 11, 2.8, 'right');

      // 3. Center Exhibition Artwork Mat Frame
      const matX = padX;
      const matW = W - padX * 2;
      const matY = isStory ? 210 : 146;
      const matH = isStory ? 950 : 680;

      ctx.save();
      drawRoundedRectPath(ctx, matX, matY, matW, matH, 36);
      ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(24, 23, 22, 0.10)';
      ctx.shadowBlur = isDark ? 64 : 44;
      ctx.shadowOffsetY = isDark ? 26 : 18;
      ctx.fillStyle = isDark ? 'rgba(255, 253, 248, 0.045)' : 'rgba(255, 254, 250, 0.72)';
      ctx.fill();
      ctx.restore();

      drawRoundedRectPath(ctx, matX, matY, matW, matH, 36);
      ctx.strokeStyle = isDark ? 'rgba(212, 175, 55, 0.24)' : 'rgba(24, 23, 22, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Subtle inner museum mat light
      ctx.save();
      drawRoundedRectPath(ctx, matX, matY, matW, matH, 36);
      ctx.clip();
      const matInnerGrad = ctx.createRadialGradient(W * 0.5, matY + matH * 0.48, 20, W * 0.5, matY + matH * 0.48, matW * 0.62);
      if (isDark) {
        matInnerGrad.addColorStop(0, 'rgba(244, 241, 234, 0.08)');
        matInnerGrad.addColorStop(1, 'rgba(244, 241, 234, 0)');
      } else {
        matInnerGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
        matInnerGrad.addColorStop(1, 'rgba(232, 230, 225, 0.08)');
      }
      ctx.fillStyle = matInnerGrad;
      ctx.fillRect(matX, matY, matW, matH);

      // Draw crisp centered live artwork
      const artBox = Math.min(matW - 88, matH - 88);
      const artX = (W - artBox) / 2;
      const artY = matY + (matH - artBox) / 2;
      ctx.drawImage(artImg, artX, artY, artBox, artBox);
      ctx.restore();

      // 4. Edit Intensity Badge Pill
      const archetype = getEditArchetype(editCount);
      const pillY = matY + matH + (isStory ? 66 : 44);
      ctx.font = "500 15px 'Clash Grotesk Variable', 'Clash Grotesk', 'Plus Jakarta Sans', sans-serif";
      const badgeLabel = archetype.label;
      let badgeTextW = 0;
      Array.from(badgeLabel).forEach((ch, idx) => {
        badgeTextW += ctx.measureText(ch).width + (idx < badgeLabel.length - 1 ? 3.0 : 0);
      });
      const pillW = badgeTextW + 68;
      const pillH = 44;
      const pillX = (W - pillW) / 2;

      drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 999);
      ctx.fillStyle = isDark ? 'rgba(244, 241, 234, 0.08)' : '#181716';
      ctx.fill();
      if (isDark) {
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.34)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Gold dot inside pill
      ctx.beginPath();
      ctx.arc(pillX + 26, pillY + pillH / 2, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#d4af37';
      ctx.fill();

      ctx.fillStyle = '#f4f1ea';
      ctx.textBaseline = 'middle';
      drawSpacedText(ctx, badgeLabel, pillX + 42, pillY + pillH / 2 + 0.5, 3.0, 'left');

      // 5. Artwork Title (Clash Grotesk Variable)
      const cleanTitle = (title || 'Untitled Vessel').trim();
      const titleSize = isStory ? 58 : 46;
      ctx.font = `500 ${titleSize}px 'Clash Grotesk Variable', 'Clash Grotesk', 'Plus Jakarta Sans', sans-serif`;
      ctx.fillStyle = inkPrimary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const titleLines = wrapCanvasLines(ctx, cleanTitle, W - padX * 2 - 24, 2);
      const titleStartY = pillY + pillH + (isStory ? 44 : 28);
      const titleLH = titleSize * 1.12;
      titleLines.forEach((ln, i) => {
        ctx.fillText(ln, W / 2, titleStartY + i * titleLH);
      });

      // 6. Emotional Reflection & Philosophical Quote
      const refStartY = titleStartY + titleLines.length * titleLH + (isStory ? 34 : 20);
      const refSize = isStory ? 34 : 26;
      ctx.font = `italic 400 ${refSize}px 'Cormorant Garamond', Georgia, serif`;
      ctx.fillStyle = goldAccent;
      ctx.textAlign = 'center';
      ctx.fillText(`“${currentFinalText}”`, W / 2, refStartY);

      const quoteSize = isStory ? 22 : 18;
      ctx.font = `400 ${quoteSize}px 'Cormorant Garamond', Georgia, serif`;
      ctx.fillStyle = inkSecondary;
      const quoteLines = wrapCanvasLines(ctx, currentFinalQuote, W - padX * 2 - 64, 2);
      const quoteStartY = refStartY + refSize + (isStory ? 18 : 12);
      quoteLines.forEach((ln, i) => {
        ctx.fillText(ln, W / 2, quoteStartY + i * (quoteSize * 1.42));
      });

      // 7. Bottom Viral Acquisition Footer Rail
      const footerLineY = H - (isStory ? 136 : 92);
      ctx.beginPath();
      ctx.moveTo(padX, footerLineY);
      ctx.lineTo(W - padX, footerLineY);
      ctx.strokeStyle = isDark ? 'rgba(244, 241, 234, 0.14)' : 'rgba(24, 23, 22, 0.12)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const footerTextY = footerLineY + (isStory ? 44 : 36);
      ctx.fillStyle = inkMuted;
      ctx.font = "500 13px 'Clash Grotesk Variable', 'Clash Grotesk', 'Plus Jakarta Sans', sans-serif";
      ctx.textBaseline = 'middle';
      drawSpacedText(ctx, 'BREAK PERFECTION · LET THE GOLD FILL THE CRACKS', padX, footerTextY, 2.6, 'left');

      const liveHost = (window.location.host && !/localhost|127\.0\.0\.1/i.test(window.location.host))
        ? window.location.host.toUpperCase()
        : 'IMPERFECTVESSEL.ART';
      ctx.fillStyle = isDark ? '#d4af37' : '#181716';
      ctx.font = "500 14px 'Clash Grotesk Variable', 'Clash Grotesk', 'Plus Jakarta Sans', sans-serif";
      drawSpacedText(ctx, liveHost, W - padX, footerTextY, 2.4, 'right');

      // 8. Soft Analog Vignette + Subtle 35mm Paper/Film Grain
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.35, W * 0.5, H * 0.5, H * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, isDark ? 'rgba(0,0,0,0.42)' : 'rgba(20,18,15,0.12)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.globalAlpha = isDark ? 0.032 : 0.024;
      ctx.globalCompositeOperation = 'overlay';
      const pat = ctx.createPattern(getFilmGrainTile(), 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();

      return new Promise((resolve, reject) => {
        canvas.toBlob((pngBlob) => {
          if (pngBlob) resolve(pngBlob);
          else reject(new Error('Collector card export failed'));
        }, 'image/png');
      });
    }

    // Collector Share Card Modal Controller
    const shareCardModal = document.getElementById('share-card-modal');
    const shareTitleInput = document.getElementById('share-art-title');
    const sharePreviewImg = document.getElementById('share-card-preview-img');
    const sharePreviewFrame = document.getElementById('share-preview-frame');
    const sharePreviewLoading = document.getElementById('share-preview-loading');
    const shareThemeGroup = document.getElementById('share-theme-group');
    const shareFormatGroup = document.getElementById('share-format-group');
    const shareCancelBtn = document.getElementById('share-cancel-btn');
    const shareDownloadBtn = document.getElementById('share-download-btn');
    const shareNativeBtn = document.getElementById('share-native-btn');

    const shareCardState = {
      theme: 'light',
      format: 'story',
      editionNo: String(Math.floor(10 + Math.random() * 890)).padStart(3, '0'),
      currentBlob: null,
      previewUrl: null,
      renderSeq: 0
    };

    async function refreshShareCardPreview() {
      if (!shareCardModal) return;
      const seq = ++shareCardState.renderSeq;
      if (sharePreviewLoading) sharePreviewLoading.classList.remove('hidden');
      if (sharePreviewFrame) {
        sharePreviewFrame.classList.toggle('format-feed', shareCardState.format === 'feed');
      }
      try {
        const blob = await generateCollectorCardBlob({
          title: shareTitleInput ? shareTitleInput.value : 'Imperfect Vessel',
          theme: shareCardState.theme,
          format: shareCardState.format,
          editionNo: shareCardState.editionNo
        });
        if (seq !== shareCardState.renderSeq) return;
        if (shareCardState.previewUrl) URL.revokeObjectURL(shareCardState.previewUrl);
        shareCardState.currentBlob = blob;
        shareCardState.previewUrl = URL.createObjectURL(blob);
        if (sharePreviewImg) {
          sharePreviewImg.src = shareCardState.previewUrl;
          sharePreviewImg.classList.add('loaded');
        }
        if (sharePreviewLoading) sharePreviewLoading.classList.add('hidden');
      } catch (err) {
        console.error('Collector card render error:', err);
      }
    }

    function downloadCollectorCardBlob(blob, title) {
      const slug = (title || 'imperfect-vessel').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vessel';
      const pngUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `imperfect-vessel-${slug}-${shareCardState.format}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(pngUrl), 1500);
    }

    document.getElementById('save-btn').addEventListener('click', () => {
      if (!shareCardModal) return;
      shareCardState.editionNo = String(Math.floor(10 + Math.random() * 890)).padStart(3, '0');
      if (shareTitleInput) shareTitleInput.value = generateTitle();
      shareCardModal.classList.add('visible');
      shareCardModal.setAttribute('aria-hidden', 'false');
      refreshShareCardPreview();
    });

    function closeShareCardModal() {
      if (!shareCardModal) return;
      if (shareTitleInput) shareTitleInput.blur();
      shareCardModal.classList.remove('visible');
      shareCardModal.setAttribute('aria-hidden', 'true');
      window.scrollTo(0, 0);
    }

    if (shareCancelBtn) shareCancelBtn.addEventListener('click', closeShareCardModal);
    if (shareCardModal) {
      shareCardModal.addEventListener('click', (e) => {
        if (e.target === shareCardModal) closeShareCardModal();
      });
    }

    let shareTitleDebounce = null;
    if (shareTitleInput) {
      shareTitleInput.addEventListener('input', () => {
        clearTimeout(shareTitleDebounce);
        shareTitleDebounce = setTimeout(refreshShareCardPreview, 180);
      });
    }

    if (shareThemeGroup) {
      shareThemeGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.share-toggle-btn');
        if (!btn) return;
        shareThemeGroup.querySelectorAll('.share-toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        shareCardState.theme = btn.dataset.theme;
        refreshShareCardPreview();
      });
    }

    if (shareFormatGroup) {
      shareFormatGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.share-toggle-btn');
        if (!btn) return;
        shareFormatGroup.querySelectorAll('.share-toggle-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        shareCardState.format = btn.dataset.format;
        refreshShareCardPreview();
      });
    }

    if (shareDownloadBtn) {
      shareDownloadBtn.addEventListener('click', async () => {
        if (!shareCardState.currentBlob) await refreshShareCardPreview();
        if (shareCardState.currentBlob) {
          downloadCollectorCardBlob(shareCardState.currentBlob, shareTitleInput ? shareTitleInput.value : 'vessel');
          const orig = shareDownloadBtn.textContent;
          shareDownloadBtn.textContent = 'SAVED';
          shareDownloadBtn.setAttribute('data-text', 'SAVED');
          setTimeout(() => {
            shareDownloadBtn.textContent = orig;
            shareDownloadBtn.setAttribute('data-text', orig);
          }, 1600);
        }
      });
    }

    if (shareNativeBtn) {
      shareNativeBtn.addEventListener('click', async () => {
        if (!shareCardState.currentBlob) await refreshShareCardPreview();
        const blob = shareCardState.currentBlob;
        if (!blob) return;
        const title = (shareTitleInput ? shareTitleInput.value.trim() : '') || 'Imperfect Vessel';
        const file = new File([blob], 'imperfect-vessel-card.png', { type: 'image/png' });
        const shareText = `${title} — "${currentFinalText}" · Created in Imperfect Vessel`;
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ title: 'Imperfect Vessel', text: shareText, files: [file] });
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
        }
        // Clean desktop fallback: instant download + feedback
        downloadCollectorCardBlob(blob, title);
        const orig = shareNativeBtn.textContent;
        shareNativeBtn.textContent = 'SAVED';
        shareNativeBtn.setAttribute('data-text', 'SAVED');
        setTimeout(() => {
          shareNativeBtn.textContent = orig;
          shareNativeBtn.setAttribute('data-text', orig);
        }, 1600);
      });
    }

    // Expose hook for automated visual QA testing
    window._ivGenerateCollectorCardBlob = generateCollectorCardBlob;

    // -------------------------------------------------------------
    // Firebase & Mock Service Layer for Gallery of Flaws
    // -------------------------------------------------------------
    const FIREBASE_CONFIG = {
      apiKey: "AIzaSyBz1sS-xPhk5w141qI9jk4_oiFqIDCUz88",
      authDomain: "imperfect-vessel.firebaseapp.com",
      projectId: "imperfect-vessel",
      storageBucket: "imperfect-vessel.firebasestorage.app",
      messagingSenderId: "663544579803",
      appId: "1:663544579803:web:be1503f41176b1cc372efe",
      measurementId: "G-RVMPLEP4VP"
    };

    class MockDBService {
      constructor() {
        console.log("Gallery of Flaws: Operating in Mock Mode (using localStorage).");
        this.storageKey = "imperfect_vessel_gallery";
        this.likesKey = "imperfect_vessel_likes";
        this._initMockData();
      }

      _initMockData() {
        let items = [];
        try {
          items = JSON.parse(localStorage.getItem(this.storageKey) || "[]");
        } catch (e) {
          items = [];
        }
        
        const hasLegacyBrokenSvg = Array.isArray(items) && items.some(it => typeof it.imageUrl === 'string' && it.imageUrl.startsWith('data:image/svg+xml;utf8,<svg'));
        if (!items || items.length === 0 || hasLegacyBrokenSvg) {
          const createSampleSvg = (bg, shards, title) => {
            const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="600" height="450"><rect width="600" height="450" fill="${bg}"/><g transform="translate(300, 210)">${shards}</g><text x="300" y="420" font-family="'Clash Grotesk Variable', 'Plus Jakarta Sans', sans-serif" font-size="16" letter-spacing="3" fill="#5a5854" text-anchor="middle">${title}</text></svg>`;
            return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
          };

          const svg1 = createSampleSvg('#e8e5df', `
            <polygon points="-80,-120 20,-140 60,-60 -30,-40" fill="#d8c8b8" stroke="#c5a059" stroke-width="3"/>
            <polygon points="30,-130 110,-90 90,10 10,-30" fill="#2e2c29" stroke="#c5a059" stroke-width="3"/>
            <polygon points="-110,-50 -20,-30 -40,80 -120,40" fill="#b8aba0" stroke="#c5a059" stroke-width="3"/>
            <polygon points="-10,-20 80,0 60,110 -20,70" fill="#e2dad0" stroke="#c5a059" stroke-width="3"/>
            <polygon points="-50,90 40,80 10,150 -60,140" fill="#1e1d1a" stroke="#c5a059" stroke-width="3"/>
            <circle cx="50" cy="-40" r="12" fill="none" stroke="#1e1d1a" stroke-width="2"/>
            <path d="M-60,-20 Q-40,-60 -20,-20" fill="none" stroke="#c5a059" stroke-width="2"/>
          `, 'Portrait of a Fractured Thought');

          const svg2 = createSampleSvg('#dedbd4', `
            <polygon points="-100,-100 0,-150 70,-80 -40,-40" fill="#3a3834" stroke="#d4af37" stroke-width="3.5"/>
            <polygon points="10,-140 120,-80 80,40 0,-20" fill="#c4b9ac" stroke="#d4af37" stroke-width="3.5"/>
            <polygon points="-80,-30 0,-10 -20,90 -90,50" fill="#eae5dd" stroke="#d4af37" stroke-width="3.5"/>
            <polygon points="10,0 90,50 40,140 -20,80" fill="#1a1917" stroke="#d4af37" stroke-width="3.5"/>
            <path d="M-30,-70 Q10,-10 40,-80" fill="none" stroke="#1e1d1a" stroke-width="2.5"/>
          `, 'Golden Solitude No. 4');

          const svg3 = createSampleSvg('#e5e2db', `
            <polygon points="-70,-130 40,-120 70,-40 -20,-60" fill="#b0a599" stroke="#c5a059" stroke-width="3"/>
            <polygon points="50,-110 110,-50 60,50 0,-30" fill="#22211e" stroke="#c5a059" stroke-width="3"/>
            <polygon points="-100,-40 -10,-50 -30,60 -90,40" fill="#f2ede6" stroke="#c5a059" stroke-width="3"/>
            <polygon points="0,-20 70,60 10,130 -40,50" fill="#7a746c" stroke="#c5a059" stroke-width="3"/>
          `, 'Unlearning Symmetry');

          items = [
            {
              id: "sample_vessel_1",
              title: "Portrait of a Fractured Thought",
              creatorName: "Kora Lin",
              likes: 18,
              createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
              imageUrl: svg1
            },
            {
              id: "sample_vessel_2",
              title: "Golden Solitude No. 4",
              creatorName: "T. Takahashi",
              likes: 34,
              createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
              imageUrl: svg2
            },
            {
              id: "sample_vessel_3",
              title: "Unlearning Symmetry",
              creatorName: "Elena Rostova",
              likes: 12,
              createdAt: new Date(Date.now() - 3600000 * 72).toISOString(),
              imageUrl: svg3
            }
          ];
          localStorage.setItem(this.storageKey, JSON.stringify(items));
        }
      }

      async publishVessel(title, creatorName, blob, vesselData) {
        const items = JSON.parse(localStorage.getItem(this.storageKey) || "[]");
        const reader = new FileReader();
        const dataUrl = await new Promise(resolve => {
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(blob);
        });
        const newItem = {
          id: "local_" + Math.random().toString(36).substr(2, 9),
          title: title || "UNTITLED VESSEL",
          creatorName: creatorName || "ANONYMOUS",
          creatorId: "local_user",
          likes: 0,
          createdAt: new Date().toISOString(),
          imageUrl: dataUrl,
          vesselData: vesselData
        };
        items.unshift(newItem);
        localStorage.setItem(this.storageKey, JSON.stringify(items));
        return newItem;
      }

      async fetchGallery(sortBy = "newest") {
        let items = JSON.parse(localStorage.getItem(this.storageKey) || "[]");
        if (sortBy === "popular") {
          items.sort((a, b) => b.likes - a.likes);
        } else {
          items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }
        return items;
      }

      async likeVessel(vesselId) {
        const items = JSON.parse(localStorage.getItem(this.storageKey) || "[]");
        const item = items.find(i => i.id === vesselId);
        if (!item) return false;
        
        const likesList = JSON.parse(localStorage.getItem(this.likesKey) || "[]");
        if (likesList.includes(vesselId)) {
          return false;
        }
        
        item.likes += 1;
        likesList.push(vesselId);
        localStorage.setItem(this.likesKey, JSON.stringify(likesList));
        localStorage.setItem(this.storageKey, JSON.stringify(items));
        return true;
      }
    }

    class FirebaseDBService {
      constructor(config, auth, db, storage, authModule, dbModule, storageModule) {
        this.config = config;
        this.auth = auth;
        this.db = db;
        this.storage = storage;
        this.authModule = authModule;
        this.dbModule = dbModule;
        this.storageModule = storageModule;
        this.currentUser = null;
        this._initAuth();
      }

      async _initAuth() {
        try {
          const userCredential = await this.authModule.signInAnonymously(this.auth);
          this.currentUser = userCredential.user;
          console.log("Firebase: Authenticated anonymously as:", this.currentUser.uid);
        } catch (error) {
          console.error("Firebase auth initialization failed:", error);
        }
      }

      async publishVessel(title, creatorName, blob, vesselData) {
        if (!this.currentUser) {
          throw new Error("User not authenticated.");
        }
        
        // Convert Blob to Base64 Data URL to completely bypass Storage CORS issues
        const reader = new FileReader();
        const dataUrl = await new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });

        const galleryRef = this.dbModule.collection(this.db, "gallery");
        const newDocRef = this.dbModule.doc(galleryRef);
        const vesselId = newDocRef.id;

        // Save metadata and coordinates
        const itemData = {
          id: vesselId,
          title: title || "UNTITLED VESSEL",
          creatorName: creatorName || "ANONYMOUS",
          creatorId: this.currentUser.uid,
          likes: 0,
          likedBy: [],
          createdAt: new Date().toISOString(),
          imageUrl: dataUrl,
          vesselData: vesselData
        };

        await this.dbModule.setDoc(newDocRef, itemData);
        return itemData;
      }

      async fetchGallery(sortBy = "newest") {
        const galleryRef = this.dbModule.collection(this.db, "gallery");
        
        let q;
        if (sortBy === "popular") {
          q = this.dbModule.query(galleryRef, this.dbModule.orderBy("likes", "desc"), this.dbModule.limit(30));
        } else {
          q = this.dbModule.query(galleryRef, this.dbModule.orderBy("createdAt", "desc"), this.dbModule.limit(30));
        }
        
        const snap = await this.dbModule.getDocs(q);
        const items = [];
        snap.forEach(doc => {
          items.push(doc.data());
        });
        return items;
      }

      async likeVessel(vesselId) {
        if (!this.currentUser) return false;
        const docRef = this.dbModule.doc(this.db, "gallery", vesselId);
        const docSnap = await this.dbModule.getDoc(docRef);
        if (!docSnap.exists()) return false;

        const data = docSnap.data();
        if (data.likedBy && data.likedBy.includes(this.currentUser.uid)) {
          return false;
        }

        await this.dbModule.updateDoc(docRef, {
          likes: this.dbModule.increment(1),
          likedBy: this.dbModule.arrayUnion(this.currentUser.uid)
        });
        return true;
      }
    }

    let dbService = new MockDBService(); // Immediately initialized so it never blocks or hangs
    async function initDatabaseService() {
      const isFirebaseConfigured = FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.apiKey.trim().length > 0 && !FIREBASE_CONFIG.apiKey.includes("YOUR_");

      if (isFirebaseConfigured) {
        try {
          const timeoutPromise = new Promise((_, reject) => 
            setTimeout(() => reject(new Error("Firebase CDN timeout")), 2500)
          );
          const loadPromise = Promise.all([
            import("https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js"),
            import("https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js"),
            import("https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js"),
            import("https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js")
          ]);

          const [appModule, authModule, dbModule, storageModule] = await Promise.race([loadPromise, timeoutPromise]);

          const app = appModule.initializeApp(FIREBASE_CONFIG);
          const auth = authModule.getAuth(app);
          const db = dbModule.getFirestore(app);
          const storage = storageModule.getStorage(app);

          dbService = new FirebaseDBService(FIREBASE_CONFIG, auth, db, storage, authModule, dbModule, storageModule);
          
          // Quiet background prefetch to prime cache
          dbService.fetchGallery("newest").then(items => {
            if (items && items.length > 0) {
              localStorage.setItem("imperfect_vessel_cached_community", JSON.stringify(items));
            }
          }).catch(() => {});
        } catch (err) {
          console.warn("Firebase CDN skipped or timed out, running in fast local mode:", err);
          dbService = new MockDBService();
        }
      } else {
        dbService = new MockDBService();
      }
    }

    // Trigger Service Init
    initDatabaseService();

    // -------------------------------------------------------------
    // Gallery & Publish Modal Handlers
    // -------------------------------------------------------------
    const publishModal = document.getElementById('publish-modal');
    const galleryOverlay = document.getElementById('gallery-overlay');
    const galleryGrid = document.getElementById('gallery-grid');
    const publishBtn = document.getElementById('publish-btn');
    const galleryBtn = document.getElementById('gallery-btn');

    // Open Publish Modal
    if (publishBtn) {
      publishBtn.addEventListener('click', () => {
        try {
          const titleEl = document.getElementById('publish-art-title');
          const nameEl = document.getElementById('publish-creator-name');
          if (titleEl && typeof generateTitle === 'function') titleEl.value = generateTitle();
          if (nameEl) nameEl.value = localStorage.getItem("im_creator_name") || "";
          if (publishModal) {
            publishModal.classList.add('visible');
          } else {
            alert("Publish modal not found. Please refresh the page.");
          }
        } catch(err) {
          console.error("Publish modal error:", err);
          alert("Error opening publish dialog: " + err.message);
        }
      });
    }

    // Cancel Publish
    const publishCancelBtn = document.getElementById('publish-cancel-btn');
    if (publishCancelBtn) {
      publishCancelBtn.addEventListener('click', () => {
        const titleEl = document.getElementById('publish-art-title');
        const creatorEl = document.getElementById('publish-creator-name');
        if (titleEl) titleEl.blur();
        if (creatorEl) creatorEl.blur();
        if (publishModal) publishModal.classList.remove('visible');
        window.scrollTo(0, 0);
      });
    }

    // Handle mobile keyboard dismiss scroll reset
    const artTitleInput = document.getElementById('publish-art-title');
    const creatorNameInput = document.getElementById('publish-creator-name');
    [artTitleInput, creatorNameInput].forEach(input => {
      if (input) {
        input.addEventListener('blur', () => {
          setTimeout(() => {
            window.scrollTo(0, 0);
          }, 150);
        });
      }
    });

    // Close Gallery
    function closeGalleryOverlay() {
      galleryOverlay.classList.remove('visible');
      document.documentElement.classList.remove('overlay-open');
      window.scrollTo(0, 0);
    }

    const galleryCloseBtn = document.getElementById('gallery-close-btn');
    if (galleryCloseBtn) {
      galleryCloseBtn.addEventListener('click', () => {
        closeGalleryOverlay();
      });
    }

    const galleryMobileCloseBtn = document.getElementById('gallery-mobile-close-btn');
    if (galleryMobileCloseBtn) {
      galleryMobileCloseBtn.addEventListener('click', () => {
        closeGalleryOverlay();
      });
    }

    // Toggle Filters
    let currentFilter = "newest";
    const filterNew = document.getElementById('gallery-filter-new');
    const filterPopular = document.getElementById('gallery-filter-popular');

    if (filterNew && filterPopular) {
      filterNew.addEventListener('click', () => {
        if (currentFilter === "newest") return;
        filterNew.classList.add('active');
        filterPopular.classList.remove('active');
        currentFilter = "newest";
        renderedGallerySignature = "";
        loadGalleryItems(true);
      });

      filterPopular.addEventListener('click', () => {
        if (currentFilter === "popular") return;
        filterPopular.classList.add('active');
        filterNew.classList.remove('active');
        currentFilter = "popular";
        renderedGallerySignature = "";
        loadGalleryItems(true);
      });
    }

    // Submit Publish
    const publishSubmitBtn = document.getElementById('publish-submit-btn');
    if (publishSubmitBtn) {
      publishSubmitBtn.addEventListener('click', async () => {
        
        const titleEl = document.getElementById('publish-art-title');
        const creatorEl = document.getElementById('publish-creator-name');
        const title = titleEl ? titleEl.value.trim() : '';
        const creatorName = creatorEl ? creatorEl.value.trim() : '';
        
        if (!title) {
          alert("Please enter a title for your artwork.");
          return;
        }

      // Save creator name preference
      if (creatorName) {
        localStorage.setItem("im_creator_name", creatorName);
      }

      const submitBtn = document.getElementById('publish-submit-btn');
      submitBtn.innerText = "PUBLISHING...";
      submitBtn.disabled = true;

      try {
        const pngBlob = await generateVesselBlob(title, true);
        
        // Structure coordinates
        const vesselData = {
          backgroundColor: getComputedStyle(document.body).backgroundColor,
          fragments: fragments.map(f => ({
            id: f.id,
            x: f.x,
            y: f.y,
            rot: f.rot,
            scale: f.scale,
            color: f.color,
            texture: f.texture,
            path: f.path,
            featureSvgString: f.featureSvgString || ""
          }))
        };

        await dbService.publishVessel(title, creatorName, pngBlob, vesselData);
        
        // Hide publish modal
        document.getElementById('publish-art-title').blur();
        document.getElementById('publish-creator-name').blur();
        publishModal.classList.remove('visible');
        window.scrollTo(0, 0);
        
        // Start Publish Ritual Sequence
        // 1. Fade out active page UI elements
        const postActionContainer = document.getElementById('post-action-container');
        const headerNavGroup = document.querySelector('.header-nav-group');
        const siteLogo = document.getElementById('site-logo');
        const finalMessage = document.getElementById('final-message');
        
        if (postActionContainer) {
          postActionContainer.style.opacity = '0';
          postActionContainer.style.pointerEvents = 'none';
        }
        if (headerNavGroup) {
          headerNavGroup.style.opacity = '0';
          headerNavGroup.style.pointerEvents = 'none';
        }
        if (siteLogo) {
          siteLogo.style.opacity = '0';
          siteLogo.style.pointerEvents = 'none';
        }
        if (finalMessage) {
          finalMessage.style.opacity = '0';
          finalMessage.style.pointerEvents = 'none';
        }

        // 2. Select and show emotional message
        const messages = [
          "Every crack deserves a place.",
          "Your vessel has found a home."
        ];
        const randomMsg = messages[Math.floor(Math.random() * messages.length)];
        const ritualOverlay = document.getElementById('ritual-overlay');
        if (ritualOverlay) {
          const msgEl = ritualOverlay.querySelector('.ritual-message');
          if (msgEl) msgEl.innerText = randomMsg;
          
          // Fade in message after modal hides
          setTimeout(() => {
            ritualOverlay.classList.add('visible');
          }, 300);
        }

        // 3. Pause, then transition to Gallery
        setTimeout(() => {
          if (ritualOverlay) {
            ritualOverlay.classList.remove('visible');
          }
          
          // Open Gallery overlay smoothly
          const galleryOverlay = document.getElementById('gallery-overlay');
          if (galleryOverlay) {
            renderedGallerySignature = "";
            loadGalleryItems(true);
            galleryOverlay.classList.add('visible');
            document.documentElement.classList.add('overlay-open');
            document.querySelectorAll('.overlay-close-btn').forEach(btn => btn.classList.remove('scrolled-down'));
          }
          
          // 4. Restore main UI styles behind the scenes
          setTimeout(() => {
            if (postActionContainer) {
              postActionContainer.style.opacity = '';
              postActionContainer.style.pointerEvents = '';
            }
            if (headerNavGroup) {
              headerNavGroup.style.opacity = '1';
              headerNavGroup.style.pointerEvents = 'auto';
            }
            if (siteLogo) {
              siteLogo.style.opacity = '';
              siteLogo.style.pointerEvents = '';
            }
            if (finalMessage) {
              finalMessage.style.opacity = '';
              finalMessage.style.pointerEvents = '';
            }
          }, 1000);
        }, 2600);
      } catch (err) {
        console.error("Publishing error:", err);
        alert("Failed to publish artwork. Please verify your connection.");
      } finally {
        submitBtn.innerText = "PUBLISH";
        submitBtn.disabled = false;
      }
    });
  }

    // Signature cache to prevent duplicate renders and jarring re-animations
    let renderedGallerySignature = "";

    function getGallerySignature(items) {
      if (!items || !items.length) return "empty";
      return items.map(i => `${i.id || ''}_${i.title || ''}_${(i.createdAt && (i.createdAt.seconds || i.createdAt)) || ''}_${i.imageUrl || ''}`).join('|');
    }

    // Render Gallery cards instantly to DOM
    function renderGalleryCards(items, animate = true) {
      if (!items || items.length === 0) {
        galleryGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 40px; opacity: 0.5; font-size: 14px;">The community is currently empty. Be the first to publish!</div>`;
        renderedGallerySignature = "empty";
        return;
      }

      const newSig = getGallerySignature(items);
      // If the rendered items are identical, DO NOTHING! Avoid double-render / flicker completely!
      if (newSig === renderedGallerySignature) {
        return;
      }
      renderedGallerySignature = newSig;

      galleryGrid.innerHTML = "";
      items.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'gallery-card';
        if (animate) {
          card.style.animationDelay = `${Math.min(index * 0.03, 0.25)}s`;
        } else {
          card.style.animation = 'none';
          card.style.opacity = '1';
        }
        
        const safeTitle = String(item.title || "Untitled");
        const safeCreator = String(item.creatorName || "Anonymous");
        const rawUrl = String(item.imageUrl || "");
        const safeImgUrl = /^(https?:\/\/|data:image\/)/i.test(rawUrl) ? rawUrl : "";

        // Format date
        let dateStr = "";
        if (item.createdAt) {
          const d = new Date(item.createdAt.seconds ? item.createdAt.seconds * 1000 : item.createdAt);
          dateStr = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
        }

        if (dateStr) {
          const dateEl = document.createElement('p');
          dateEl.className = 'card-date';
          dateEl.textContent = dateStr;
          card.appendChild(dateEl);
        }

        const previewWrap = document.createElement('div');
        previewWrap.className = 'card-preview-container';
        const previewImg = document.createElement('img');
        previewImg.className = 'card-preview';
        previewImg.loading = 'lazy';
        previewImg.src = safeImgUrl;
        previewImg.alt = safeTitle;
        previewWrap.appendChild(previewImg);
        card.appendChild(previewWrap);

        const infoEl = document.createElement('div');
        infoEl.className = 'card-info';
        const titleEl = document.createElement('h3');
        titleEl.className = 'card-title';
        titleEl.textContent = safeTitle;
        const creatorEl = document.createElement('p');
        creatorEl.className = 'card-creator';
        creatorEl.textContent = safeCreator;
        infoEl.appendChild(titleEl);
        infoEl.appendChild(creatorEl);
        card.appendChild(infoEl);

        // Click to enlarge pure image in Lightbox
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          if (safeImgUrl) openImageLightbox(safeImgUrl, safeTitle);
        });

        galleryGrid.appendChild(card);
      });
    }

    // Instant Stale-While-Revalidate Gallery Loader
    async function loadGalleryItems(forceAnimate = false) {
      let hasRendered = renderedGallerySignature !== "" && renderedGallerySignature !== "empty";

      // 1. Instant Cache: Render cached community items immediately with 0ms latency if not already rendered
      if (!hasRendered || forceAnimate) {
        let renderedFromCache = false;
        try {
          const cachedRaw = localStorage.getItem("imperfect_vessel_cached_community");
          if (cachedRaw) {
            const cachedItems = JSON.parse(cachedRaw);
            if (Array.isArray(cachedItems) && cachedItems.length > 0) {
              renderGalleryCards(cachedItems, true);
              renderedFromCache = true;
              hasRendered = true;
            }
          }
        } catch (e) {}

        // Fallback: If no cache yet, render mock/local data instantly so user never sees empty delay
        if (!renderedFromCache) {
          new MockDBService();
          const localItems = JSON.parse(localStorage.getItem("imperfect_vessel_gallery") || "[]");
          if (localItems.length > 0) {
            renderGalleryCards(localItems, true);
            hasRendered = true;
          } else if (!hasRendered) {
            galleryGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 40px; opacity: 0.5; font-size: 14px;">Loading community...</div>`;
          }
        }
      }

      // 2. Background Revalidation: Fetch latest updates from cloud with a strict 2.5s timeout
      try {
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error("Network sync timeout")), 2500)
        );
        const fetchPromise = dbService ? dbService.fetchGallery(currentFilter) : Promise.resolve([]);
        
        const freshItems = await Promise.race([fetchPromise, timeoutPromise]);
        if (freshItems && freshItems.length > 0) {
          // If items are already rendered (from cache or previous visit), do not replay entrance animation!
          const shouldAnimate = !hasRendered;
          renderGalleryCards(freshItems, shouldAnimate);
          localStorage.setItem("imperfect_vessel_cached_community", JSON.stringify(freshItems));
        }
      } catch (err) {
        console.warn("Gallery network sync timed out or offline, kept cached/local data:", err);
      }
    }

    // Pure Image Lightbox Controls
    const simpleLightbox = document.getElementById('image-lightbox');
    const simpleLightboxImg = document.getElementById('simple-lightbox-img');

    function openImageLightbox(imageUrl, altText) {
      if (!simpleLightbox || !simpleLightboxImg) return;
      simpleLightboxImg.src = imageUrl || '';
      simpleLightboxImg.alt = altText || 'Enlarged Artwork';
      simpleLightbox.classList.add('visible');
      simpleLightbox.setAttribute('aria-hidden', 'false');
    }

    function closeImageLightbox() {
      if (simpleLightbox) {
        simpleLightbox.classList.remove('visible');
        simpleLightbox.setAttribute('aria-hidden', 'true');
      }
    }

    if (simpleLightbox) {
      simpleLightbox.addEventListener('click', (e) => {
        e.stopPropagation();
        closeImageLightbox();
      });
    }

    // Remix Loader Function
    function loadVesselState(vesselData) {
      if (!vesselData || !vesselData.fragments) return;
      
      // Close gallery
      if (galleryOverlay) {
        galleryOverlay.classList.remove('visible');
      }
      document.documentElement.classList.remove('overlay-open');

      // Reset state variables
      isSettling = false;
      isFreeArrange = true;
      isCustomArranged = true;
      
      document.getElementById('free-arrange-btn').style.display = 'none';
      document.getElementById('arrange-tools').style.display = 'block';
      if (window.innerWidth < 768) {
        uiPanel.classList.remove('visible');
        updateCachedPanelDimensions();
      }
      
      // Show action buttons container
      document.getElementById('post-action-container').classList.add('visible');
      document.getElementById('let-go-btn').classList.add('hidden');
      const doneBtn = document.getElementById('done-arrange-btn');
      if (doneBtn) doneBtn.classList.remove('hidden');
      
      const goldSvg = document.getElementById('gold-underlay-svg');
      if (goldSvg) {
        goldSvg.style.display = 'none';
      }
      
      const finalMessage = document.getElementById('final-message');
      if (finalMessage) {
        finalMessage.style.opacity = '0';
        finalMessage.style.pointerEvents = 'none';
        finalMessage.classList.remove('visible');
      }

      // Hide gallery and about buttons when entering rearrange
      if (galleryBtn) galleryBtn.classList.remove('visible');
      if (aboutBtn) aboutBtn.classList.remove('visible');
      
      const canvasContainer = document.getElementById('canvas-container');
      const rect = canvasContainer.getBoundingClientRect();
      const cx = rect.width / 2;
      const cy = rect.height / 2;

      // Map fragments to canvas center
      fragments = vesselData.fragments.map((frag, idx) => {
        const f = new Fragment(frag.path, frag.x, frag.y, idx, frag.color, frag.texture, frag.featureSvgString);
        f.scale = frag.scale || 1;
        f.rot = frag.rot || 0;
        f.isPlaced = true;
        return f;
      });

      // Update edit count and trigger render
      editCount = 0;
      updateMetrics();
      renderCanvas();
    }

    // Open Gallery Handler
    if (galleryBtn) {
      galleryBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        galleryOverlay.classList.add('visible');
        document.documentElement.classList.add('overlay-open');
        document.querySelectorAll('.overlay-close-btn').forEach(btn => btn.classList.remove('scrolled-down'));
        loadGalleryItems();
      });
    }

    // About Overlay DOM refs (hoisted above overlay/popstate handlers)
    const aboutBtn = document.getElementById('about-btn');
    const aboutOverlay = document.getElementById('about-overlay');
    const aboutCloseBtn = document.getElementById('about-close-btn');
    const aboutMobileCloseBtn = document.getElementById('about-mobile-close-btn');

    function closeTopmostOverlay() {
      if (simpleLightbox && simpleLightbox.classList.contains('visible')) {
        closeImageLightbox();
        return true;
      }
      if (shareCardModal && shareCardModal.classList.contains('visible')) {
        closeShareCardModal();
        return true;
      }
      if (publishModal && publishModal.classList.contains('visible')) {
        const t = document.getElementById('publish-art-title');
        const c = document.getElementById('publish-creator-name');
        if (t) t.blur();
        if (c) c.blur();
        publishModal.classList.remove('visible');
        window.scrollTo(0, 0);
        return true;
      }
      if (galleryOverlay && galleryOverlay.classList.contains('visible')) {
        galleryOverlay.classList.remove('visible');
        document.documentElement.classList.remove('overlay-open');
        window.scrollTo(0, 0);
        return true;
      }
      if (aboutOverlay && aboutOverlay.classList.contains('visible')) {
        aboutOverlay.classList.remove('visible');
        document.documentElement.classList.remove('overlay-open');
        window.scrollTo(0, 0);
        return true;
      }
      return false;
    }

    // Push a lightweight history entry whenever an overlay/modal opens so browser Back closes it instead of leaving the site
    function pushOverlayHistory(tag) {
      try {
        if (!window.history || !window.history.pushState) return;
        if (!window.history.state || window.history.state.ivOverlay !== tag) {
          window.history.pushState({ ivOverlay: tag }, '');
        }
      } catch (_) {}
    }

    [galleryBtn, aboutBtn, publishBtn, document.getElementById('save-btn')].forEach((trigger) => {
      if (!trigger) return;
      trigger.addEventListener('click', () => pushOverlayHistory(trigger.id));
    });

    window.addEventListener('popstate', () => {
      closeTopmostOverlay();
    });

    // Universal Escape Key Handler for Overlays & Modals
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeTopmostOverlay();
      }
    });

    // Start loop
    mainRafId = requestAnimationFrame(animate);

    // About Overlay Interaction
    function closeAboutOverlay() {
      aboutOverlay.classList.remove('visible');
      document.documentElement.classList.remove('overlay-open');
      window.scrollTo(0, 0);
    }

    if (aboutBtn && aboutOverlay && aboutCloseBtn) {
      aboutBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        aboutOverlay.classList.add('visible');
        document.documentElement.classList.add('overlay-open');
        document.querySelectorAll('.overlay-close-btn').forEach(btn => btn.classList.remove('scrolled-down'));
      });

      aboutCloseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAboutOverlay();
      });

      if (aboutMobileCloseBtn) {
        aboutMobileCloseBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeAboutOverlay();
        });
      }
    }

    // Scroll listener to hide overlay close buttons when scrolled down, and show them at the very top
    const handleOverlayScroll = (e) => {
      const isScrolled = e.target.scrollTop > 10;
      const closeBtns = document.querySelectorAll('.overlay-close-btn');
      closeBtns.forEach(btn => {
        if (isScrolled) {
          btn.classList.add('scrolled-down');
        } else {
          btn.classList.remove('scrolled-down');
        }
      });
    };
    if (aboutOverlay) aboutOverlay.addEventListener('scroll', handleOverlayScroll);
    if (galleryOverlay) galleryOverlay.addEventListener('scroll', handleOverlayScroll);
