(() => {
    'use strict';

    // =========================================================================
    // Configuration & Constants
    // =========================================================================
    const LOGICAL_H = 720;
    const GROUND_H = 92;
    const PLAYABLE_H = LOGICAL_H - GROUND_H;
    const MAX_DT = 0.05;
    const SLOW_MO_DURATION = 4.5;
    const SLOW_MO_FACTOR = 0.62;
    const INVULN_DURATION = 1.6;
    const GAMEOVER_INPUT_LOCK = 0.48;
    const STORAGE_KEY = 'flappy_modiji_v2_save';

    const DIFFICULTIES = {
        easy: {
            id: 'easy',
            label: 'CHAI BREAK',
            shortLabel: 'Easy',
            gravity: 1320,
            jumpVel: -470,
            baseSpeed: 220,
            maxSpeed: 315,
            baseGap: 235,
            minGap: 185,
            spacing: 365,
            movePipeAt: 24,
            moveAmp: 34,
            moveFreq: 1.15,
            speedRamp: 2.2,
            gapShrink: 1.4,
        },
        normal: {
            id: 'normal',
            label: 'CLASSIC',
            shortLabel: 'Normal',
            gravity: 1520,
            jumpVel: -510,
            baseSpeed: 265,
            maxSpeed: 400,
            baseGap: 196,
            minGap: 154,
            spacing: 325,
            movePipeAt: 14,
            moveAmp: 46,
            moveFreq: 1.45,
            speedRamp: 3.1,
            gapShrink: 1.7,
        },
        hard: {
            id: 'hard',
            label: 'LOK SABHA',
            shortLabel: 'Hard',
            gravity: 1700,
            jumpVel: -540,
            baseSpeed: 315,
            maxSpeed: 465,
            baseGap: 168,
            minGap: 138,
            spacing: 295,
            movePipeAt: 6,
            moveAmp: 58,
            moveFreq: 1.75,
            speedRamp: 3.9,
            gapShrink: 1.9,
        },
    };

    const MILESTONES = {
        10: 'WAH MODIJI!',
        25: '56 INCH!',
        50: 'SUPERSTAR!',
        75: 'UNSTOPPABLE!',
        100: 'LEGENDARY!',
    };

    const MEDALS = [
        { min: 50, key: 'diamond', letter: 'D', name: 'DIAMOND' },
        { min: 30, key: 'gold', letter: 'G', name: 'GOLD' },
        { min: 15, key: 'silver', letter: 'S', name: 'SILVER' },
        { min: 5, key: 'bronze', letter: 'B', name: 'BRONZE' },
        { min: 0, key: 'none', letter: '—', name: 'NONE' },
    ];

    const ASSETS = {
        bg: 'background/sansad.png',
        tajMahal: 'background/taj_mahal.png',
        qutubMinar: 'background/qutub_minar.png',
        indiaGate: 'background/india_gate.png',
        redFort: 'background/red_fort.png',
        pipeFace: 'background/Rahul_Gandhi.png',
        modiIdle: 'Modiji-png/modi.png',
        modiFlap: 'Modiji-png/Modi 1.png',
        sfxPoint: 'Audio/wahmodijii.mp3',
        sfxDie: 'Audio/die.mp3',
        sfxOver: 'Audio/Khtam.mp3',
    };

    const MONUMENT_LINEUP = [
        { key: 'bg', hDesktop: 238, hMobile: 176, gapDesktop: 210, gapMobile: 130 },
        { key: 'indiaGate', hDesktop: 268, hMobile: 204, gapDesktop: 190, gapMobile: 120 },
        { key: 'qutubMinar', hDesktop: 344, hMobile: 268, gapDesktop: 190, gapMobile: 120 },
        { key: 'tajMahal', hDesktop: 294, hMobile: 224, gapDesktop: 210, gapMobile: 130 },
        { key: 'redFort', hDesktop: 256, hMobile: 196, gapDesktop: 210, gapMobile: 130 },
    ];

    // =========================================================================
    // Persistent Storage
    // =========================================================================
    const DEFAULT_SAVE = {
        difficulty: 'normal',
        muted: false,
        voiceEnabled: true,
        disclaimerAccepted: false,
        best: { easy: 0, normal: 0, hard: 0 },
        leaderboard: [],
    };

    const Storage = {
        load() {
            try {
                const raw = window.localStorage.getItem(STORAGE_KEY);
                if (!raw) return structuredClone(DEFAULT_SAVE);
                const parsed = JSON.parse(raw);
                return {
                    difficulty: DIFFICULTIES[parsed.difficulty] ? parsed.difficulty : 'normal',
                    muted: Boolean(parsed.muted),
                    voiceEnabled: parsed.voiceEnabled !== false,
                    disclaimerAccepted: Boolean(parsed.disclaimerAccepted),
                    best: {
                        easy: Number(parsed.best?.easy) || 0,
                        normal: Number(parsed.best?.normal) || 0,
                        hard: Number(parsed.best?.hard) || 0,
                    },
                    leaderboard: Array.isArray(parsed.leaderboard)
                        ? parsed.leaderboard.slice(0, 5).map((entry) => ({
                              score: Number(entry.score) || 0,
                              coins: Number(entry.coins) || 0,
                              pipes: Number(entry.pipes) || 0,
                              diff: DIFFICULTIES[entry.diff] ? entry.diff : 'normal',
                              ts: Number(entry.ts) || Date.now(),
                          }))
                        : [],
                };
            } catch {
                return structuredClone(DEFAULT_SAVE);
            }
        },
        save(data) {
            try {
                window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
            } catch {
                // Storage may be unavailable in private browsing or restricted contexts.
            }
        },
    };

    // =========================================================================
    // Hybrid Audio Manager (Original Meme MP3s + Crisp Web Audio SFX)
    // =========================================================================
    class SoundManager {
        constructor(muted, voiceEnabled) {
            this.muted = muted;
            this.voiceEnabled = voiceEnabled;
            this.ctx = null;
            this.overTimer = null;
            this.lastPointVoice = 0;

            this.clips = {
                point: this._createClip(ASSETS.sfxPoint, 0.72),
                die: this._createClip(ASSETS.sfxDie, 0.78),
                over: this._createClip(ASSETS.sfxOver, 0.68),
            };
        }

        _createClip(src, volume) {
            const audio = new Audio(src);
            audio.preload = 'auto';
            audio.volume = volume;
            return audio;
        }

        unlock() {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            if (!this.ctx) {
                try {
                    this.ctx = new AudioCtx();
                } catch {
                    this.ctx = null;
                    return;
                }
            }
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        }

        setMuted(val) {
            this.muted = val;
            if (val) this.stopAllVoices();
        }

        setVoiceEnabled(val) {
            this.voiceEnabled = val;
            if (!val) this.stopAllVoices();
        }

        stopAllVoices() {
            if (this.overTimer) {
                clearTimeout(this.overTimer);
                this.overTimer = null;
            }
            Object.values(this.clips).forEach((clip) => {
                try {
                    clip.pause();
                    clip.currentTime = 0;
                } catch {
                    // Ignore media reset errors before load.
                }
            });
        }

        _playVoice(key, restart = false) {
            if (this.muted || !this.voiceEnabled) return;
            const clip = this.clips[key];
            if (!clip) return;
            try {
                if (restart || clip.ended || clip.paused) {
                    clip.currentTime = 0;
                    const p = clip.play();
                    if (p && typeof p.catch === 'function') p.catch(() => {});
                }
            } catch {
                // Autoplay or decoding failures should never break gameplay.
            }
        }

        _tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.08, delay = 0) {
            if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
            const now = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        }

        playFlap() {
            this._tone(210, 420, 0.095, 'triangle', 0.07);
        }

        playScore() {
            this._tone(660, 880, 0.1, 'sine', 0.065);
            const now = performance.now();
            if (now - this.lastPointVoice > 850) {
                this.lastPointVoice = now;
                this._playVoice('point', true);
            }
        }

        playCoin(streak = 1) {
            const pitch = Math.min(1.35, 1 + (streak - 1) * 0.07);
            this._tone(784 * pitch, 784 * pitch, 0.08, 'triangle', 0.08, 0);
            this._tone(1046 * pitch, 1175 * pitch, 0.14, 'triangle', 0.08, 0.06);
        }

        playPowerUp(kind) {
            if (kind === 'shield') {
                this._tone(440, 554, 0.09, 'sine', 0.075, 0);
                this._tone(554, 659, 0.09, 'sine', 0.075, 0.06);
                this._tone(659, 880, 0.16, 'triangle', 0.08, 0.12);
            } else {
                this._tone(880, 440, 0.24, 'sine', 0.075, 0);
                this._tone(660, 330, 0.26, 'triangle', 0.06, 0.08);
            }
        }

        playShieldBreak() {
            this._tone(520, 140, 0.22, 'sawtooth', 0.085, 0);
            this._tone(900, 320, 0.18, 'triangle', 0.07, 0.04);
        }

        playMilestone() {
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((n, idx) => this._tone(n, n, 0.14, 'triangle', 0.07, idx * 0.075));
        }

        playCrash(isGroundOnly = false) {
            this.stopAllVoices();
            this._tone(isGroundOnly ? 160 : 220, 52, 0.28, 'sawtooth', 0.11, 0);
            this._playVoice('die', true);
            this.overTimer = setTimeout(() => {
                this.overTimer = null;
                this._playVoice('over', true);
            }, 680);
        }

        playClick() {
            this._tone(520, 620, 0.055, 'sine', 0.045);
        }
    }

    // =========================================================================
    // Helper Functions
    // =========================================================================
    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    function getMedal(score) {
        return MEDALS.find((m) => score >= m.min) || MEDALS[MEDALS.length - 1];
    }

    function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
        const nearestX = clamp(cx, rx, rx + rw);
        const nearestY = clamp(cy, ry, ry + rh);
        const dx = cx - nearestX;
        const dy = cy - nearestY;
        return dx * dx + dy * dy <= cr * cr;
    }

    function drawRoundedRect(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    }

    // =========================================================================
    // Main Game Engine
    // =========================================================================
    class FlappyModijiGame {
        constructor() {
            this.canvas = document.getElementById('game-canvas');
            this.ctx = this.canvas.getContext('2d');

            this.save = Storage.load();
            this.sound = new SoundManager(this.save.muted, this.save.voiceEnabled);

            this.images = {};
            this._preloadImages();

            this.dom = this._bindDom();
            this.logicalW = 1280;
            this.dpr = 1;
            this.scale = 1;

            // Core state machine: START | READY | PLAY | PAUSED | DYING | GAMEOVER
            this.state = 'START';
            this.prevStateBeforeBoard = 'START';
            this.difficulty = this.save.difficulty;
            this.score = 0;
            this.pipesPassed = 0;
            this.coinsCollected = 0;
            this.streak = 0;
            this.newBestTriggered = false;
            this.bestForRun = this.save.best[this.difficulty] || 0;

            // World & juice timers
            this.time = 0;
            this.worldScroll = 0;
            this.bgScroll = 0;
            this.hitstopTimer = 0;
            this.shakeTimer = 0;
            this.shakeMag = 0;
            this.flashAlpha = 0;
            this.flashColor = '#ffffff';
            this.gameOverLock = 0;
            this.pipeSpawnDist = 0;
            this.pipesSpawned = 0;
            this.nextShieldAt = 7;
            this.nextSlowAt = 11;

            // Bird state
            this.bird = {
                x: 220,
                y: PLAYABLE_H * 0.44,
                vy: 0,
                angle: 0,
                flapTimer: 0,
                squash: 1,
                hitRadius: 23,
                hasShield: false,
                invulnTimer: 0,
                slowTimer: 0,
                trailTimer: 0,
            };

            // Entities
            this.pipes = [];
            this.pickups = [];
            this.particles = [];
            this.popups = [];
            this.clouds = this._createClouds();
            this.stars = this._createStars();
            this.skylineScroll = 0;

            // Loop bookkeeping
            this.lastFrameTime = 0;
            this.rafId = null;

            this._bindEvents();
            this._handleResize();
            this._syncUiSettings();
            this._syncBestDisplays();
            this._setState('START');

            this.lastFrameTime = performance.now();
            this.rafId = requestAnimationFrame((ts) => this._loop(ts));
        }

        _preloadImages() {
            const entries = [
                ['bg', ASSETS.bg],
                ['tajMahal', ASSETS.tajMahal],
                ['qutubMinar', ASSETS.qutubMinar],
                ['indiaGate', ASSETS.indiaGate],
                ['redFort', ASSETS.redFort],
                ['pipeFace', ASSETS.pipeFace],
                ['modiIdle', ASSETS.modiIdle],
                ['modiFlap', ASSETS.modiFlap],
            ];
            for (const [key, src] of entries) {
                const img = new Image();
                img.src = src;
                this.images[key] = img;
            }
        }

        _bindDom() {
            return {
                hud: document.getElementById('hud'),
                hudScore: document.getElementById('hud-score'),
                hudBestVal: document.getElementById('hud-best-val'),
                hudCoinsVal: document.getElementById('hud-coins-val'),
                hudShieldPill: document.getElementById('hud-shield-pill'),
                hudSlowPill: document.getElementById('hud-slow-pill'),
                hudSlowTime: document.getElementById('hud-slow-time'),
                hudSlowFill: document.getElementById('hud-slow-fill'),
                hudStreak: document.getElementById('hud-streak'),

                cornerControls: document.getElementById('corner-controls'),
                btnCornerVoice: document.getElementById('btn-corner-voice'),
                voiceLabel: document.getElementById('voice-label'),
                btnCornerMute: document.getElementById('btn-corner-mute'),
                cornerSoundOn: document.getElementById('corner-sound-on'),
                cornerSoundOff: document.getElementById('corner-sound-off'),
                btnLeaderboard: document.getElementById('btn-leaderboard'),

                btnMute: document.getElementById('btn-mute'),
                iconSoundOn: document.getElementById('icon-sound-on'),
                iconSoundOff: document.getElementById('icon-sound-off'),
                btnPause: document.getElementById('btn-pause'),

                readyBanner: document.getElementById('ready-banner'),

                overlayStart: document.getElementById('overlay-start'),
                startBestMode: document.getElementById('start-best-mode'),
                startBestVal: document.getElementById('start-best-val'),
                btnPlay: document.getElementById('btn-play'),

                overlayPause: document.getElementById('overlay-pause'),
                btnResume: document.getElementById('btn-resume'),
                btnPauseRestart: document.getElementById('btn-pause-restart'),
                btnPauseHome: document.getElementById('btn-pause-home'),

                overlayGameOver: document.getElementById('overlay-gameover'),
                newBestBadge: document.getElementById('new-best-badge'),
                medalDisplay: document.getElementById('medal-display'),
                medalLetter: document.getElementById('medal-letter'),
                medalName: document.getElementById('medal-name'),
                goScore: document.getElementById('go-score'),
                goBest: document.getElementById('go-best'),
                goMode: document.getElementById('go-mode'),
                goPipes: document.getElementById('go-pipes'),
                goCoins: document.getElementById('go-coins'),
                btnRetry: document.getElementById('btn-retry'),
                btnShare: document.getElementById('btn-share'),
                btnGoBoard: document.getElementById('btn-go-board'),
                btnGoHome: document.getElementById('btn-go-home'),
                shareToast: document.getElementById('share-toast'),

                overlayLeaderboard: document.getElementById('overlay-leaderboard'),
                lbList: document.getElementById('lb-list'),
                btnLbClear: document.getElementById('btn-lb-clear'),
                btnLbClose: document.getElementById('btn-lb-close'),

                overlayDisclaimer: document.getElementById('overlay-disclaimer'),
                btnDisclaimerAccept: document.getElementById('btn-disclaimer-accept'),
                btnDisclaimerCancel: document.getElementById('btn-disclaimer-cancel'),

                diffButtons: Array.from(document.querySelectorAll('.diff-btn')),
            };
        }

        _bindEvents() {
            window.addEventListener('resize', () => this._handleResize());
            window.addEventListener('orientationchange', () => {
                setTimeout(() => this._handleResize(), 120);
            });

            document.addEventListener('visibilitychange', () => {
                if (document.hidden && this.state === 'PLAY') {
                    this.pauseGame();
                }
            });

            // Keyboard controls
            window.addEventListener('keydown', (e) => {
                const key = e.key;
                const disclaimerOpen = !this.dom.overlayDisclaimer.classList.contains('hidden');
                if (disclaimerOpen) {
                    if (key === 'Escape') {
                        e.preventDefault();
                        this._closeDisclaimer();
                    }
                    return;
                }
                if (key === ' ' || key === 'ArrowUp' || key === 'w' || key === 'W') {
                    if (e.repeat) return;
                    if (this.state === 'PLAY' || this.state === 'READY') {
                        e.preventDefault();
                        this.flap();
                        return;
                    }
                    if (!this.dom.overlayLeaderboard.classList.contains('hidden')) return;
                    if (this.state === 'GAMEOVER' && this.gameOverLock <= 0) {
                        e.preventDefault();
                        this._requestStart();
                        return;
                    }
                    if (this.state === 'START' && document.activeElement === document.body) {
                        e.preventDefault();
                        this._requestStart();
                    }
                } else if (key === 'Enter') {
                    if (e.repeat) return;
                    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
                    if (!this.dom.overlayLeaderboard.classList.contains('hidden')) return;
                    if (this.state === 'START' || (this.state === 'GAMEOVER' && this.gameOverLock <= 0)) {
                        e.preventDefault();
                        this._requestStart();
                    } else if (this.state === 'PAUSED') {
                        e.preventDefault();
                        this.resumeGame();
                    }
                } else if (key === 'p' || key === 'P' || key === 'Escape') {
                    if (e.repeat) return;
                    if (!this.dom.overlayLeaderboard.classList.contains('hidden')) {
                        this._closeLeaderboard();
                        return;
                    }
                    if (this.state === 'PLAY' || this.state === 'READY') {
                        this.pauseGame();
                    } else if (this.state === 'PAUSED') {
                        this.resumeGame();
                    }
                } else if (key === 'm' || key === 'M') {
                    if (e.repeat) return;
                    this._toggleMute();
                } else if (key === 'v' || key === 'V') {
                    if (e.repeat) return;
                    this._toggleVoice();
                }
            });

            // Canvas pointer control (unified mouse + touch + pen)
            this.canvas.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                this.sound.unlock();
                if (this.state === 'READY' || this.state === 'PLAY') {
                    e.preventDefault();
                    this.flap();
                }
            });

            // Difficulty buttons (both Start & Game Over screens stay synced)
            this.dom.diffButtons.forEach((btn) => {
                btn.addEventListener('click', () => {
                    this.sound.unlock();
                    this.sound.playClick();
                    const chosen = btn.dataset.diff;
                    if (DIFFICULTIES[chosen]) {
                        this.difficulty = chosen;
                        this.save.difficulty = chosen;
                        Storage.save(this.save);
                        this._syncBestDisplays();
                    }
                });
            });

            // Buttons
            this.dom.btnPlay.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this._requestStart();
            });
            this.dom.btnDisclaimerAccept.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this.save.disclaimerAccepted = true;
                Storage.save(this.save);
                this._closeDisclaimer();
                this.startRun();
            });
            this.dom.btnDisclaimerCancel.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this._closeDisclaimer();
            });
            this.dom.btnRetry.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this.startRun();
            });
            this.dom.btnPause.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                if (this.state === 'PLAY' || this.state === 'READY') this.pauseGame();
            });
            this.dom.btnResume.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this.resumeGame();
            });
            this.dom.btnPauseRestart.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this.startRun();
            });
            this.dom.btnPauseHome.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this.goHome();
            });
            this.dom.btnGoHome.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this.goHome();
            });

            this.dom.btnMute.addEventListener('click', () => this._toggleMute());
            this.dom.btnCornerMute.addEventListener('click', () => this._toggleMute());
            this.dom.btnCornerVoice.addEventListener('click', () => this._toggleVoice());

            this.dom.btnLeaderboard.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this._openLeaderboard('START');
            });
            this.dom.btnGoBoard.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this._openLeaderboard('GAMEOVER');
            });
            this.dom.btnLbClose.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this._closeLeaderboard();
            });
            this.dom.btnLbClear.addEventListener('click', () => {
                this.sound.unlock();
                this.sound.playClick();
                this.save.leaderboard = [];
                this.save.best = { easy: 0, normal: 0, hard: 0 };
                Storage.save(this.save);
                this._syncBestDisplays();
                this._renderLeaderboard();
            });

            this.dom.btnShare.addEventListener('click', () => this._shareScore());
        }

        _handleResize() {
            const vw = Math.max(320, window.innerWidth);
            const vh = Math.max(420, window.innerHeight);
            this.dpr = Math.min(window.devicePixelRatio || 1, 2);
            this.canvas.width = Math.round(vw * this.dpr);
            this.canvas.height = Math.round(vh * this.dpr);
            this.scale = vh / LOGICAL_H;
            this.logicalW = vw / this.scale;
            this.bird.x = clamp(this.logicalW * 0.27, 74, 300);

            if (this.clouds.length) {
                this.clouds.forEach((c) => {
                    if (c.x > this.logicalW + 220) c.x = Math.random() * this.logicalW;
                });
            }
        }

        _createClouds() {
            const list = [];
            const rows = [
                { yMin: 28, yMax: 130, scaleMin: 0.65, scaleMax: 0.9, speedMin: 12, speedMax: 20, alpha: 0.65 },
                { yMin: 82, yMax: 235, scaleMin: 0.9, scaleMax: 1.35, speedMin: 22, speedMax: 36, alpha: 0.9 },
            ];
            for (let i = 0; i < 8; i++) {
                const layer = rows[i % 2];
                list.push({
                    x: (i / 8) * 1500 + Math.random() * 140,
                    y: lerp(layer.yMin, layer.yMax, Math.random()),
                    scale: lerp(layer.scaleMin, layer.scaleMax, Math.random()),
                    speed: lerp(layer.speedMin, layer.speedMax, Math.random()),
                    alpha: layer.alpha,
                    variant: i % 3,
                });
            }
            return list;
        }

        _createStars() {
            const list = [];
            for (let i = 0; i < 42; i++) {
                list.push({
                    u: Math.random(),
                    y: 18 + Math.random() * 290,
                    r: 1.4 + Math.random() * 2.2,
                    phase: Math.random() * Math.PI * 2,
                });
            }
            return list;
        }

        _syncUiSettings() {
            const muted = this.save.muted;
            this.sound.setMuted(muted);
            this.dom.iconSoundOn.classList.toggle('hidden', muted);
            this.dom.iconSoundOff.classList.toggle('hidden', !muted);
            this.dom.cornerSoundOn.classList.toggle('hidden', muted);
            this.dom.cornerSoundOff.classList.toggle('hidden', !muted);

            const voiceOn = this.save.voiceEnabled;
            this.sound.setVoiceEnabled(voiceOn);
            this.dom.voiceLabel.textContent = voiceOn ? 'VOICE ON' : 'VOICE OFF';
            this.dom.btnCornerVoice.classList.toggle('voice-off', !voiceOn);
        }

        _syncBestDisplays() {
            const cfg = DIFFICULTIES[this.difficulty];
            const bestVal = this.save.best[this.difficulty] || 0;
            this.dom.startBestMode.textContent = cfg.label;
            this.dom.startBestVal.textContent = String(bestVal);
            this.dom.hudBestVal.textContent = String(bestVal);
            this.dom.goMode.textContent = cfg.label;

            this.dom.diffButtons.forEach((btn) => {
                const active = btn.dataset.diff === this.difficulty;
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-checked', String(active));
            });
        }

        _toggleMute() {
            this.sound.unlock();
            this.save.muted = !this.save.muted;
            Storage.save(this.save);
            this._syncUiSettings();
            if (!this.save.muted) this.sound.playClick();
        }

        _toggleVoice() {
            this.sound.unlock();
            this.save.voiceEnabled = !this.save.voiceEnabled;
            Storage.save(this.save);
            this._syncUiSettings();
            this.sound.playClick();
        }

        _setState(next) {
            this.state = next;
            this.dom.overlayStart.classList.toggle('hidden', next !== 'START');
            this.dom.overlayPause.classList.toggle('hidden', next !== 'PAUSED');
            this.dom.overlayGameOver.classList.toggle('hidden', next !== 'GAMEOVER');
            this.dom.readyBanner.classList.toggle('hidden', next !== 'READY');
            this.dom.hud.classList.toggle('hidden', next !== 'READY' && next !== 'PLAY' && next !== 'DYING');
            this.dom.cornerControls.classList.toggle('hidden', next !== 'START' && next !== 'PAUSED' && next !== 'GAMEOVER');

            if (next === 'GAMEOVER') {
                this.dom.shareToast.classList.add('hidden');
            }
        }

        _requestStart() {
            if (!this.save.disclaimerAccepted) {
                this.dom.overlayDisclaimer.classList.remove('hidden');
                this.dom.btnDisclaimerAccept.focus();
                return;
            }
            this.startRun();
        }

        _closeDisclaimer() {
            this.dom.overlayDisclaimer.classList.add('hidden');
        }

        startRun() {
            this.sound.stopAllVoices();
            this._handleResize();

            this.score = 0;
            this.pipesPassed = 0;
            this.coinsCollected = 0;
            this.streak = 0;
            this.newBestTriggered = false;
            this.bestForRun = this.save.best[this.difficulty] || 0;

            this.pipes = [];
            this.pickups = [];
            this.particles = [];
            this.popups = [];

            this.pipeSpawnDist = 0;
            this.pipesSpawned = 0;
            this.nextShieldAt = 7 + Math.floor(Math.random() * 4);
            this.nextSlowAt = 11 + Math.floor(Math.random() * 4);

            this.hitstopTimer = 0;
            this.shakeTimer = 0;
            this.flashAlpha = 0;
            this.gameOverLock = 0;
            this.bgScroll = 0;
            this.skylineScroll = 0;

            this.bird.y = PLAYABLE_H * 0.44;
            this.bird.vy = 0;
            this.bird.angle = 0;
            this.bird.flapTimer = 0;
            this.bird.squash = 1;
            this.bird.hasShield = false;
            this.bird.invulnTimer = 0;
            this.bird.slowTimer = 0;
            this.bird.trailTimer = 0;

            this._updateHud(false);
            this._setState('READY');
        }

        goHome() {
            this.sound.stopAllVoices();
            this.pipes = [];
            this.pickups = [];
            this.particles = [];
            this.popups = [];
            this.bird.y = PLAYABLE_H * 0.44;
            this.bird.vy = 0;
            this.bird.angle = 0;
            this.bird.hasShield = false;
            this.bird.slowTimer = 0;
            this.bgScroll = 0;
            this.skylineScroll = 0;
            this._syncBestDisplays();
            this._setState('START');
        }

        pauseGame() {
            if (this.state !== 'PLAY' && this.state !== 'READY') return;
            this._stateBeforePause = this.state;
            this._setState('PAUSED');
        }

        resumeGame() {
            if (this.state !== 'PAUSED') return;
            this.lastFrameTime = performance.now();
            this._setState(this._stateBeforePause || 'PLAY');
        }

        flap() {
            const cfg = DIFFICULTIES[this.difficulty];
            if (this.state === 'READY') {
                this._setState('PLAY');
                this.pipeSpawnDist = cfg.spacing * 0.52;
            }
            if (this.state !== 'PLAY') return;

            this.bird.vy = cfg.jumpVel;
            this.bird.flapTimer = 0.16;
            this.bird.squash = 1.18;
            this.sound.playFlap();

            // Subtle air puff particles behind Modiji
            for (let i = 0; i < 6; i++) {
                this.particles.push({
                    x: this.bird.x - 18 + Math.random() * 14,
                    y: this.bird.y + 12 + Math.random() * 12,
                    vx: -80 - Math.random() * 90,
                    vy: 20 + Math.random() * 80,
                    r: 3 + Math.random() * 4.5,
                    color: i % 2 === 0 ? '#fffdf6' : '#ffd23f',
                    life: 0.28 + Math.random() * 0.18,
                    maxLife: 0.46,
                    gravity: 40,
                });
            }
        }

        _currentSpeed() {
            const cfg = DIFFICULTIES[this.difficulty];
            const raw = Math.min(cfg.maxSpeed, cfg.baseSpeed + this.pipesPassed * cfg.speedRamp);
            return this.bird.slowTimer > 0 ? raw * SLOW_MO_FACTOR : raw;
        }

        _currentGap() {
            const cfg = DIFFICULTIES[this.difficulty];
            return Math.max(cfg.minGap, cfg.baseGap - this.pipesPassed * cfg.gapShrink);
        }

        _pipeWidth() {
            return this.logicalW < 420 ? 74 : 88;
        }

        _spawnPipe() {
            const cfg = DIFFICULTIES[this.difficulty];
            const pw = this._pipeWidth();
            const gap = this._currentGap();
            const marginTop = 64;
            const marginBottom = 74;
            const maxCenter = PLAYABLE_H - marginBottom - gap / 2;
            const minCenter = marginTop + gap / 2;
            const baseCenterY = lerp(minCenter, maxCenter, Math.random());

            const canMove = this.pipesPassed >= cfg.movePipeAt && Math.random() < 0.6;
            const moveAmp = canMove ? Math.min(cfg.moveAmp, Math.max(18, Math.min(baseCenterY - minCenter, maxCenter - baseCenterY) * 0.85)) : 0;

            const pipe = {
                x: this.logicalW + pw * 0.8,
                w: pw,
                baseCenterY,
                centerY: baseCenterY,
                gap,
                moving: moveAmp > 12,
                moveAmp,
                moveFreq: cfg.moveFreq * (0.85 + Math.random() * 0.3),
                phase: Math.random() * Math.PI * 2,
                scored: false,
                passedFlash: 0,
                shattered: false,
            };

            this.pipes.push(pipe);
            this.pipesSpawned++;

            // Decide if a collectible spawns safely inside the gap
            let pickupType = null;
            if (this.pipesSpawned >= this.nextShieldAt && !this.bird.hasShield) {
                pickupType = 'shield';
                this.nextShieldAt = this.pipesSpawned + 11 + Math.floor(Math.random() * 5);
            } else if (this.pipesSpawned >= this.nextSlowAt && this.bird.slowTimer <= 0) {
                pickupType = 'slow';
                this.nextSlowAt = this.pipesSpawned + 13 + Math.floor(Math.random() * 5);
            } else if (Math.random() < 0.56) {
                pickupType = 'coin';
            }

            if (pickupType) {
                this.pickups.push({
                    type: pickupType,
                    pipe,
                    x: pipe.x + pw / 2,
                    y: pipe.centerY,
                    yOffset: pickupType === 'coin' ? (Math.random() - 0.5) * Math.min(48, gap * 0.25) : 0,
                    r: pickupType === 'coin' ? 18 : 20,
                    collected: false,
                    pulse: Math.random() * Math.PI * 2,
                });
            }
        }

        _addPopup(x, y, text, color = '#ffd23f', size = 24) {
            this.popups.push({
                x,
                y,
                text,
                color,
                size,
                vy: -68,
                life: 0.95,
                maxLife: 0.95,
            });
        }

        _burst(x, y, colors, count = 16, speedMin = 90, speedMax = 290, gravity = 520) {
            for (let i = 0; i < count; i++) {
                const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
                const spd = lerp(speedMin, speedMax, Math.random());
                this.particles.push({
                    x,
                    y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 45,
                    r: 3 + Math.random() * 5.2,
                    color: colors[i % colors.length],
                    life: 0.42 + Math.random() * 0.34,
                    maxLife: 0.76,
                    gravity,
                });
            }
        }

        _addScore(delta, x, y, labelOverride = null) {
            this.score += delta;
            this._updateHud(true);

            if (labelOverride) {
                this._addPopup(x, y, labelOverride, '#ffd23f', 23);
            } else {
                this._addPopup(x, y, `+${delta}`, '#ffd23f', 26);
            }

            if (this.score > this.bestForRun && !this.newBestTriggered && this.bestForRun > 0) {
                this.newBestTriggered = true;
                this.sound.playMilestone();
                this._addPopup(this.bird.x + 20, Math.max(84, this.bird.y - 68), 'NEW BEST!', '#ff6b1a', 28);
                this._burst(this.bird.x, this.bird.y - 24, ['#ff9933', '#ffffff', '#138808', '#ffd23f'], 20, 120, 320, 380);
            }

            // Milestone celebrations
            if (MILESTONES[this.score]) {
                this.sound.playMilestone();
                this._addPopup(this.logicalW * 0.5, 165, MILESTONES[this.score], '#ffffff', 34);
                this._burst(this.bird.x, this.bird.y, ['#ff9933', '#ffffff', '#138808', '#ffd23f'], 24, 140, 340, 300);
            }
        }

        _updateHud(bumpScore = false) {
            this.dom.hudScore.textContent = String(this.score);
            this.dom.hudCoinsVal.textContent = String(this.coinsCollected);
            this.dom.hudBestVal.textContent = String(Math.max(this.bestForRun, this.score));

            if (bumpScore) {
                this.dom.hudScore.classList.remove('bump');
                void this.dom.hudScore.offsetWidth;
                this.dom.hudScore.classList.add('bump');
                setTimeout(() => this.dom.hudScore.classList.remove('bump'), 150);
            }

            this.dom.hudShieldPill.classList.toggle('hidden', !this.bird.hasShield);
            const showSlow = this.bird.slowTimer > 0;
            this.dom.hudSlowPill.classList.toggle('hidden', !showSlow);
            if (showSlow) {
                this.dom.hudSlowTime.textContent = `${this.bird.slowTimer.toFixed(1)}s`;
                this.dom.hudSlowFill.style.width = `${clamp((this.bird.slowTimer / SLOW_MO_DURATION) * 100, 0, 100)}%`;
            }

            if (this.streak >= 2) {
                this.dom.hudStreak.textContent = `STREAK x${this.streak}`;
                this.dom.hudStreak.classList.remove('hidden');
            } else {
                this.dom.hudStreak.classList.add('hidden');
            }
        }

        _triggerShieldSave(pipe = null) {
            this.bird.hasShield = false;
            this.bird.invulnTimer = INVULN_DURATION;
            this.shakeTimer = 0.24;
            this.shakeMag = 9;
            this.flashAlpha = 0.45;
            this.flashColor = '#ffffff';
            this.hitstopTimer = 0.055;
            if (pipe) pipe.shattered = true;

            this.sound.playShieldBreak();
            this._burst(this.bird.x, this.bird.y, ['#ff9933', '#ffffff', '#138808', '#38bdf8'], 24, 120, 340, 340);
            this._addPopup(this.bird.x, this.bird.y - 44, 'SAVED!', '#4ade80', 30);
            this._updateHud(false);
        }

        _triggerCrash(isGroundOnly = false) {
            if (this.state === 'DYING' || this.state === 'GAMEOVER') return;

            this.state = 'DYING';
            this.hitstopTimer = 0.075;
            this.shakeTimer = 0.34;
            this.shakeMag = 12;
            this.flashAlpha = 0.55;
            this.flashColor = '#ff3b30';
            this.bird.vy = isGroundOnly ? 0 : Math.max(this.bird.vy, -180);

            this.sound.playCrash(isGroundOnly);
            this._burst(this.bird.x, this.bird.y, ['#ff7a18', '#ffd23f', '#e63946', '#ffffff'], 22, 110, 330, 560);

            if (isGroundOnly) {
                this._finalizeGameOver();
            }
        }

        _finalizeGameOver() {
            if (this.state === 'GAMEOVER') return;

            // Update persistent best & leaderboard
            const prevBest = this.save.best[this.difficulty] || 0;
            const isNewBest = this.score > prevBest;
            if (isNewBest) {
                this.save.best[this.difficulty] = this.score;
            }
            if (this.score > 0) {
                this.save.leaderboard.push({
                    score: this.score,
                    coins: this.coinsCollected,
                    pipes: this.pipesPassed,
                    diff: this.difficulty,
                    ts: Date.now(),
                });
                this.save.leaderboard.sort((a, b) => b.score - a.score || b.coins - a.coins);
                this.save.leaderboard = this.save.leaderboard.slice(0, 5);
            }
            Storage.save(this.save);
            this._syncBestDisplays();

            // Populate Game Over card
            const medal = getMedal(this.score);
            this.dom.medalDisplay.className = `medal medal-${medal.key}`;
            this.dom.medalLetter.textContent = medal.letter;
            this.dom.medalName.textContent = medal.name;

            this.dom.goScore.textContent = String(this.score);
            this.dom.goBest.textContent = String(this.save.best[this.difficulty] || 0);
            this.dom.goMode.textContent = DIFFICULTIES[this.difficulty].label;
            this.dom.goPipes.textContent = String(this.pipesPassed);
            this.dom.goCoins.textContent = String(this.coinsCollected);
            this.dom.newBestBadge.classList.toggle('hidden', !isNewBest);

            this.gameOverLock = GAMEOVER_INPUT_LOCK;
            this._setState('GAMEOVER');
        }

        _openLeaderboard(fromState) {
            this.prevStateBeforeBoard = fromState;
            this._renderLeaderboard();
            this.dom.overlayLeaderboard.classList.remove('hidden');
        }

        _closeLeaderboard() {
            this.dom.overlayLeaderboard.classList.add('hidden');
        }

        _renderLeaderboard() {
            const list = this.dom.lbList;
            list.innerHTML = '';
            if (!this.save.leaderboard.length) {
                const empty = document.createElement('div');
                empty.className = 'lb-empty';
                empty.textContent = 'No scores yet — take flight and set the first record!';
                list.appendChild(empty);
                return;
            }
            this.save.leaderboard.forEach((entry, idx) => {
                const row = document.createElement('div');
                row.className = 'lb-row';

                const rank = document.createElement('span');
                rank.className = 'lb-rank';
                rank.textContent = String(idx + 1);

                const score = document.createElement('span');
                score.className = 'lb-score';
                score.textContent = `${entry.score} pts`;

                const coins = document.createElement('span');
                coins.className = 'lb-coins';
                coins.textContent = `${entry.coins} coins`;

                const mode = document.createElement('span');
                mode.className = 'lb-mode';
                mode.textContent = DIFFICULTIES[entry.diff]?.shortLabel || 'Normal';

                row.append(rank, score, coins, mode);
                list.appendChild(row);
            });
        }

        async _shareScore() {
            this.sound.unlock();
            this.sound.playClick();
            const cfg = DIFFICULTIES[this.difficulty];
            const medal = getMedal(this.score);
            const text = `Flappy Modiji (${cfg.label}) — ${this.score} Deshbhakti Points | ${this.pipesPassed} Pipes | ${this.coinsCollected} Coins${medal.key !== 'none' ? ` | ${medal.name} Medal` : ''}!`;

            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(text);
                } else {
                    const ta = document.createElement('textarea');
                    ta.value = text;
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    ta.remove();
                }
                this.dom.shareToast.textContent = 'Copied to clipboard!';
            } catch {
                this.dom.shareToast.textContent = text;
            }
            this.dom.shareToast.classList.remove('hidden');
            setTimeout(() => this.dom.shareToast.classList.add('hidden'), 2600);
        }

        // =====================================================================
        // Main Loop
        // =====================================================================
        _loop(now) {
            const rawDt = (now - this.lastFrameTime) / 1000;
            this.lastFrameTime = now;
            const dt = clamp(rawDt, 0, MAX_DT);

            this._update(dt);
            this._render();

            this.rafId = requestAnimationFrame((ts) => this._loop(ts));
        }

        _update(dt) {
            this.time += dt;

            if (this.gameOverLock > 0) {
                this.gameOverLock = Math.max(0, this.gameOverLock - dt);
            }

            if (this.state === 'PAUSED') return;

            if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
            if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.9);

            // Particles and floating text keep animating smoothly even during game over
            this._updateParticles(dt);
            this._updatePopups(dt);

            if (this.hitstopTimer > 0) {
                this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
                return;
            }

            const ambientScroll = this.state === 'PLAY' ? this._currentSpeed() : this.state === 'DYING' || this.state === 'GAMEOVER' ? 0 : 95;
            this.worldScroll += ambientScroll * dt;
            if (this.state === 'PLAY') {
                this.bgScroll += ambientScroll * 0.3 * dt;
                this.skylineScroll += ambientScroll * 0.14 * dt;
            }

            // Drift clouds smoothly (even slightly when idle on Start/Ready)
            const cloudBoost = this.state === 'DYING' || this.state === 'GAMEOVER' ? 6 : ambientScroll * 0.12;
            for (const c of this.clouds) {
                c.x -= (c.speed + cloudBoost) * dt;
                if (c.x < -210) {
                    c.x = this.logicalW + 60 + Math.random() * 160;
                    c.y = c.variant === 0 ? 32 + Math.random() * 110 : 75 + Math.random() * 155;
                }
            }

            // Spring squash back to 1
            this.bird.squash = lerp(this.bird.squash, 1, clamp(dt * 12, 0, 1));
            if (this.bird.flapTimer > 0) this.bird.flapTimer = Math.max(0, this.bird.flapTimer - dt);
            if (this.bird.invulnTimer > 0) this.bird.invulnTimer = Math.max(0, this.bird.invulnTimer - dt);

            if (this.state === 'START' || this.state === 'READY') {
                const centerY = this.state === 'START' ? PLAYABLE_H * 0.25 : PLAYABLE_H * 0.44;
                this.bird.y = centerY + Math.sin(this.time * 3.8) * 14;
                this.bird.angle = Math.sin(this.time * 3.8) * 0.08;
                return;
            }

            if (this.state === 'DYING') {
                const cfg = DIFFICULTIES[this.difficulty];
                this.bird.vy += cfg.gravity * 1.15 * dt;
                this.bird.y += this.bird.vy * dt;
                this.bird.angle = Math.min(Math.PI * 0.56, this.bird.angle + dt * 5.2);
                if (this.bird.y + this.bird.hitRadius >= PLAYABLE_H) {
                    this.bird.y = PLAYABLE_H - this.bird.hitRadius;
                    this._finalizeGameOver();
                }
                return;
            }

            if (this.state !== 'PLAY') return;

            // Active Play Update
            const cfg = DIFFICULTIES[this.difficulty];
            const speed = this._currentSpeed();

            if (this.bird.slowTimer > 0) {
                this.bird.slowTimer = Math.max(0, this.bird.slowTimer - dt);
                this._updateHud(false);
            }

            // Bird physics
            this.bird.vy += cfg.gravity * dt;
            this.bird.y += this.bird.vy * dt;
            const targetAngle = clamp(this.bird.vy / 640, -0.42, 1.05);
            this.bird.angle = lerp(this.bird.angle, targetAngle, clamp(dt * 11, 0, 1));

            // Sparkling cape ribbon trail when shielded, slow-mo, or high streak
            if (this.bird.hasShield || this.bird.slowTimer > 0 || this.streak >= 2) {
                this.bird.trailTimer -= dt;
                if (this.bird.trailTimer <= 0) {
                    this.bird.trailTimer = 0.035;
                    const palette = this.bird.slowTimer > 0
                        ? ['#38bdf8', '#e0f2fe']
                        : ['#ff9933', '#ffffff', '#138808'];
                    this.particles.push({
                        x: this.bird.x - 34,
                        y: this.bird.y + (Math.random() - 0.5) * 26,
                        vx: -speed * 0.45,
                        vy: (Math.random() - 0.5) * 24,
                        r: 3.5 + Math.random() * 2.5,
                        color: palette[Math.floor(Math.random() * palette.length)],
                        life: 0.34,
                        maxLife: 0.34,
                        gravity: 0,
                    });
                }
            }

            // Ceiling check
            if (this.bird.y - this.bird.hitRadius <= 0) {
                this.bird.y = this.bird.hitRadius;
                this.bird.vy = 110;
            }

            // Ground check
            if (this.bird.y + this.bird.hitRadius >= PLAYABLE_H) {
                this.bird.y = PLAYABLE_H - this.bird.hitRadius;
                if (this.bird.hasShield) {
                    this.bird.vy = cfg.jumpVel * 0.92;
                    this._triggerShieldSave(null);
                } else {
                    this._triggerCrash(true);
                    return;
                }
            }

            // Pipe spawning (distance-based so all refresh rates & screen widths match!)
            this.pipeSpawnDist += speed * dt;
            if (this.pipeSpawnDist >= cfg.spacing) {
                this.pipeSpawnDist -= cfg.spacing;
                this._spawnPipe();
            }

            // Pipe movement, scoring, & collision
            for (let i = this.pipes.length - 1; i >= 0; i--) {
                const p = this.pipes[i];
                p.x -= speed * dt;
                if (p.passedFlash > 0) p.passedFlash = Math.max(0, p.passedFlash - dt * 2.8);

                if (p.moving) {
                    const freqScale = this.bird.slowTimer > 0 ? SLOW_MO_FACTOR : 1;
                    p.phase += p.moveFreq * freqScale * dt;
                    p.centerY = p.baseCenterY + Math.sin(p.phase) * p.moveAmp;
                }

                // Pass pipe -> score +1
                if (!p.scored && p.x + p.w < this.bird.x - this.bird.hitRadius * 0.5) {
                    p.scored = true;
                    p.passedFlash = 1;
                    this.pipesPassed++;
                    this.sound.playScore();
                    this._addScore(1, this.bird.x, this.bird.y - 44);
                }

                // Collision check
                if (!p.shattered && this.bird.invulnTimer <= 0) {
                    const topH = p.centerY - p.gap / 2;
                    const botY = p.centerY + p.gap / 2;
                    const hitTop = circleRectCollide(this.bird.x, this.bird.y, this.bird.hitRadius, p.x, 0, p.w, topH);
                    const hitBot = circleRectCollide(this.bird.x, this.bird.y, this.bird.hitRadius, p.x, botY, p.w, PLAYABLE_H - botY);
                    if (hitTop || hitBot) {
                        if (this.bird.hasShield) {
                            this._triggerShieldSave(p);
                        } else {
                            this._triggerCrash(false);
                            return;
                        }
                    }
                }

                if (p.x + p.w < -120) {
                    this.pipes.splice(i, 1);
                }
            }

            // Pickups (coins, shield, slow-mo)
            for (let i = this.pickups.length - 1; i >= 0; i--) {
                const item = this.pickups[i];
                item.pulse += dt * 4.8;
                item.x = item.pipe.x + item.pipe.w / 2;
                item.y = item.pipe.centerY + item.yOffset + Math.sin(item.pulse) * 6;

                if (!item.collected) {
                    const dx = this.bird.x - item.x;
                    const dy = this.bird.y - item.y;
                    const rr = this.bird.hitRadius + item.r + 6;
                    if (dx * dx + dy * dy <= rr * rr) {
                        item.collected = true;
                        this._collectPickup(item);
                    } else if (item.type === 'coin' && item.x < this.bird.x - 110) {
                        // Missed coin resets streak cleanly
                        if (this.streak > 0) {
                            this.streak = 0;
                            this._updateHud(false);
                        }
                    }
                }

                if (item.collected || item.x < -80) {
                    this.pickups.splice(i, 1);
                }
            }
        }

        _collectPickup(item) {
            if (item.type === 'coin') {
                this.coinsCollected++;
                this.streak++;
                this.sound.playCoin(this.streak);
                const bonus = this.streak >= 3 ? 3 : 2;
                const label = this.streak >= 3 ? `+${bonus} x${this.streak}!` : `+${bonus} COIN!`;
                this._addScore(bonus, item.x, item.y - 26, label);
                this._burst(item.x, item.y, ['#ffd23f', '#fff7b2', '#ff9933'], 14, 70, 220, 260);
            } else if (item.type === 'shield') {
                this.bird.hasShield = true;
                this.sound.playPowerUp('shield');
                this._addPopup(item.x, item.y - 28, 'KAVACH SHIELD!', '#4ade80', 24);
                this._burst(item.x, item.y, ['#ff9933', '#ffffff', '#138808'], 18, 90, 260, 180);
                this._updateHud(false);
            } else if (item.type === 'slow') {
                this.bird.slowTimer = SLOW_MO_DURATION;
                this.sound.playPowerUp('slow');
                this._addPopup(item.x, item.y - 28, 'SLOW-MO!', '#38bdf8', 25);
                this._burst(item.x, item.y, ['#38bdf8', '#e0f2fe', '#2563eb'], 18, 90, 240, 140);
                this._updateHud(false);
            }
        }

        _updateParticles(dt) {
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const pt = this.particles[i];
                pt.life -= dt;
                if (pt.life <= 0) {
                    this.particles.splice(i, 1);
                    continue;
                }
                pt.vy += pt.gravity * dt;
                pt.x += pt.vx * dt;
                pt.y += pt.vy * dt;
            }
        }

        _updatePopups(dt) {
            for (let i = this.popups.length - 1; i >= 0; i--) {
                const pop = this.popups[i];
                pop.life -= dt;
                if (pop.life <= 0) {
                    this.popups.splice(i, 1);
                    continue;
                }
                pop.y += pop.vy * dt;
                pop.vy *= Math.pow(0.28, dt);
            }
        }

        // =====================================================================
        // Rendering
        // =====================================================================
        _getSkyBlend() {
            // Smooth cycle: 0=Day, 1=Golden Sunset, 2=Twilight/Night, 3=Dawn
            const phase = (this.score / 15) % 4;
            return phase;
        }

        _render() {
            const ctx = this.ctx;
            ctx.save();
            ctx.scale(this.dpr * this.scale, this.dpr * this.scale);

            // Screen shake
            if (this.shakeTimer > 0) {
                const intensity = (this.shakeTimer / 0.34) * this.shakeMag;
                ctx.translate((Math.random() - 0.5) * 2 * intensity, (Math.random() - 0.5) * 2 * intensity);
            }

            this._renderBackground(ctx);
            this._renderClouds(ctx);
            this._renderPipes(ctx);
            this._renderPickups(ctx);
            this._renderGround(ctx);
            this._renderParticles(ctx);
            this._renderBird(ctx);
            this._renderPopups(ctx);

            // Slow-mo subtle vignette
            if (this.bird.slowTimer > 0 && this.state === 'PLAY') {
                const grad = ctx.createRadialGradient(
                    this.logicalW / 2,
                    PLAYABLE_H / 2,
                    this.logicalW * 0.28,
                    this.logicalW / 2,
                    PLAYABLE_H / 2,
                    Math.max(this.logicalW, LOGICAL_H) * 0.65
                );
                grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
                grad.addColorStop(1, 'rgba(14, 116, 144, 0.28)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, this.logicalW, LOGICAL_H);
            }

            // Impact flash
            if (this.flashAlpha > 0) {
                ctx.fillStyle = this.flashColor;
                ctx.globalAlpha = this.flashAlpha;
                ctx.fillRect(0, 0, this.logicalW, LOGICAL_H);
                ctx.globalAlpha = 1;
            }

            ctx.restore();
        }

        _renderBackground(ctx) {
            const phase = this._getSkyBlend();
            let sunsetFactor = 0;
            let nightAlpha = 0;
            let dawnFactor = 0;

            if (phase >= 0.75 && phase < 1.75) {
                sunsetFactor = phase < 1.25 ? (phase - 0.75) / 0.5 : 1 - (phase - 1.25) / 0.5;
            } else if (phase >= 1.75 && phase < 3.25) {
                if (phase < 2.25) nightAlpha = (phase - 1.75) / 0.5;
                else if (phase < 2.75) nightAlpha = 1;
                else nightAlpha = 1 - (phase - 2.75) / 0.5;
            } else if (phase >= 3.25) {
                dawnFactor = phase < 3.65 ? (phase - 3.25) / 0.4 : 1 - (phase - 3.65) / 0.35;
            }

            // 1. Clean dynamic sky gradient (no baked clouds or watermarks!)
            const sky = ctx.createLinearGradient(0, 0, 0, PLAYABLE_H);
            sky.addColorStop(0, '#4fc3f7');
            sky.addColorStop(0.62, '#8fddff');
            sky.addColorStop(1, '#d8f4ff');
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, this.logicalW, PLAYABLE_H + 10);

            if (sunsetFactor > 0.01) {
                const warm = ctx.createLinearGradient(0, 0, 0, PLAYABLE_H);
                warm.addColorStop(0, `rgba(255, 112, 48, ${(sunsetFactor * 0.58).toFixed(3)})`);
                warm.addColorStop(0.65, `rgba(255, 179, 92, ${(sunsetFactor * 0.52).toFixed(3)})`);
                warm.addColorStop(1, `rgba(255, 224, 150, ${(sunsetFactor * 0.45).toFixed(3)})`);
                ctx.fillStyle = warm;
                ctx.fillRect(0, 0, this.logicalW, PLAYABLE_H + 10);
            }

            if (dawnFactor > 0.01) {
                const dawn = ctx.createLinearGradient(0, 0, 0, PLAYABLE_H);
                dawn.addColorStop(0, `rgba(147, 112, 219, ${(dawnFactor * 0.34).toFixed(3)})`);
                dawn.addColorStop(0.55, `rgba(255, 158, 181, ${(dawnFactor * 0.44).toFixed(3)})`);
                dawn.addColorStop(1, `rgba(255, 232, 185, ${(dawnFactor * 0.4).toFixed(3)})`);
                ctx.fillStyle = dawn;
                ctx.fillRect(0, 0, this.logicalW, PLAYABLE_H + 10);
            }

            if (nightAlpha > 0.01) {
                const night = ctx.createLinearGradient(0, 0, 0, PLAYABLE_H);
                night.addColorStop(0, `rgba(10, 20, 52, ${(nightAlpha * 0.9).toFixed(3)})`);
                night.addColorStop(1, `rgba(28, 49, 94, ${(nightAlpha * 0.82).toFixed(3)})`);
                ctx.fillStyle = night;
                ctx.fillRect(0, 0, this.logicalW, PLAYABLE_H + 10);
            }

            // 2. Dynamic Sun (Day / Sunset / Dawn)
            const sunAlpha = clamp(1 - nightAlpha * 1.35, 0, 1);
            if (sunAlpha > 0.02) {
                const sunX = this.logicalW * 0.22;
                const sunY = 112 + sunsetFactor * 105 + dawnFactor * 72;
                ctx.save();
                ctx.globalAlpha = sunAlpha;
                const halo = ctx.createRadialGradient(sunX, sunY, 24, sunX, sunY, 108);
                halo.addColorStop(0, sunsetFactor > 0.25 ? 'rgba(255, 210, 96, 0.55)' : 'rgba(255, 255, 240, 0.5)');
                halo.addColorStop(1, 'rgba(255, 244, 180, 0)');
                ctx.fillStyle = halo;
                ctx.beginPath();
                ctx.arc(sunX, sunY, 108, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = sunsetFactor > 0.35 ? '#ffd166' : '#fffef2';
                ctx.beginPath();
                ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // 3. Twinkling stars & crescent moon at night
            if (nightAlpha > 0.05) {
                ctx.save();
                for (const s of this.stars) {
                    const twinkle = 0.5 + 0.5 * Math.sin(this.time * 3.2 + s.phase);
                    ctx.globalAlpha = nightAlpha * (0.35 + twinkle * 0.65);
                    ctx.fillStyle = '#fff9d6';
                    ctx.fillRect(s.u * this.logicalW, s.y, s.r * 1.5, s.r * 1.5);
                }
                const moonX = this.logicalW * 0.8;
                const moonY = 104;
                ctx.globalAlpha = nightAlpha * 0.95;
                ctx.fillStyle = '#fff4c2';
                ctx.beginPath();
                ctx.arc(moonX, moonY, 30, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(13, 27, 62, 0.92)';
                ctx.beginPath();
                ctx.arc(moonX + 11, moonY - 7, 26, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }

            // Save tint metadata for landmark pass after moving clouds
            this._lastSkyMood = { sunsetFactor, nightAlpha, dawnFactor };
        }

        _renderClouds(ctx) {
            const { nightAlpha, sunsetFactor } = this._lastSkyMood || { nightAlpha: 0, sunsetFactor: 0 };
            ctx.save();
            for (const c of this.clouds) {
                const s = c.scale;
                ctx.globalAlpha = c.alpha * (1 - nightAlpha * 0.55);
                const topColor = sunsetFactor > 0.3 ? '#fff2e2' : '#ffffff';
                const shadeColor = sunsetFactor > 0.3 ? '#f7c59f' : '#d5effd';
                ctx.fillStyle = topColor;
                if (c.variant === 0) {
                    ctx.fillRect(c.x, c.y, 108 * s, 18 * s);
                    ctx.fillRect(c.x + 14 * s, c.y - 12 * s, 72 * s, 14 * s);
                    ctx.fillRect(c.x + 34 * s, c.y - 22 * s, 32 * s, 12 * s);
                    ctx.fillStyle = shadeColor;
                    ctx.fillRect(c.x, c.y + 13 * s, 108 * s, 6 * s);
                } else if (c.variant === 1) {
                    ctx.fillRect(c.x, c.y, 92 * s, 16 * s);
                    ctx.fillRect(c.x + 12 * s, c.y - 10 * s, 58 * s, 12 * s);
                    ctx.fillRect(c.x + 22 * s, c.y - 18 * s, 26 * s, 10 * s);
                    ctx.fillStyle = shadeColor;
                    ctx.fillRect(c.x, c.y + 11 * s, 92 * s, 6 * s);
                } else {
                    ctx.fillRect(c.x, c.y, 126 * s, 16 * s);
                    ctx.fillRect(c.x + 16 * s, c.y - 12 * s, 88 * s, 14 * s);
                    ctx.fillRect(c.x + 30 * s, c.y - 22 * s, 32 * s, 12 * s);
                    ctx.fillRect(c.x + 70 * s, c.y - 18 * s, 24 * s, 10 * s);
                    ctx.fillStyle = shadeColor;
                    ctx.fillRect(c.x, c.y + 11 * s, 126 * s, 6 * s);
                }
            }
            ctx.restore();

            // Distant rolling garden treeline + seamless scrolling Sansad Bhavan cutout
            this._renderSkyline(ctx);
        }

        _renderSkyline(ctx) {
            const { sunsetFactor, nightAlpha, dawnFactor } = this._lastSkyMood || { sunsetFactor: 0, nightAlpha: 0, dawnFactor: 0 };

            // Distant low pixel shrubs/trees along the horizon (seamless modulo wrap!)
            const bushTile = 120;
            const bushOff = this.skylineScroll % bushTile;
            ctx.save();
            ctx.fillStyle = nightAlpha > 0.35 ? '#1f4a3d' : '#4fb55d';
            for (let x = -bushOff - bushTile; x < this.logicalW + bushTile; x += bushTile) {
                ctx.fillRect(x, PLAYABLE_H - 28, bushTile + 2, 30);
                ctx.fillRect(x + 10, PLAYABLE_H - 42, 42, 16);
                ctx.fillRect(x + 18, PLAYABLE_H - 50, 26, 10);
                ctx.fillRect(x + 68, PLAYABLE_H - 38, 38, 12);
                ctx.fillRect(x + 78, PLAYABLE_H - 46, 18, 10);
            }
            ctx.restore();

            // Seamless scrolling Indian monument parade (starts with Sansad Bhavan centered)
            const isCompact = this.logicalW < 520;
            const items = [];
            let totalPeriod = 0;
            for (const def of MONUMENT_LINEUP) {
                const img = this.images[def.key];
                if (!img || !img.complete || img.naturalWidth <= 0) continue;
                const drawH = isCompact ? def.hMobile : def.hDesktop;
                const drawW = drawH * (img.naturalWidth / img.naturalHeight);
                const gap = isCompact ? def.gapMobile : def.gapDesktop;
                items.push({ img, drawW, drawH, offsetX: totalPeriod });
                totalPeriod += drawW + gap;
            }

            if (items.length > 0 && totalPeriod > 0) {
                const anchorStart = (this.logicalW - items[0].drawW) * 0.5;
                const wrappedOffset = ((this.bgScroll % totalPeriod) + totalPeriod) % totalPeriod;
                const firstLoop = Math.floor((-anchorStart - totalPeriod + wrappedOffset) / totalPeriod);
                const maxLoop = Math.ceil((this.logicalW - anchorStart + wrappedOffset) / totalPeriod) + 1;

                for (let loop = firstLoop; loop <= maxLoop; loop++) {
                    const loopBase = anchorStart + loop * totalPeriod - wrappedOffset;
                    for (const item of items) {
                        const x = loopBase + item.offsetX;
                        if (x + item.drawW < -20 || x > this.logicalW + 20) continue;
                        ctx.drawImage(item.img, x, PLAYABLE_H - item.drawH + 4, item.drawW, item.drawH);
                    }
                }
            }

            // Soft atmospheric lighting wash (full playable height — zero horizon seam!)
            if (sunsetFactor > 0.02) {
                ctx.fillStyle = `rgba(255, 130, 45, ${(sunsetFactor * 0.12).toFixed(3)})`;
                ctx.fillRect(0, 0, this.logicalW, PLAYABLE_H);
            }
            if (dawnFactor > 0.02) {
                ctx.fillStyle = `rgba(255, 165, 195, ${(dawnFactor * 0.09).toFixed(3)})`;
                ctx.fillRect(0, 0, this.logicalW, PLAYABLE_H);
            }
            if (nightAlpha > 0.02) {
                ctx.fillStyle = `rgba(11, 24, 58, ${(nightAlpha * 0.36).toFixed(3)})`;
                ctx.fillRect(0, 0, this.logicalW, PLAYABLE_H);
            }
        }

        _renderPipes(ctx) {
            const face = this.images.pipeFace;
            for (const p of this.pipes) {
                const topH = p.centerY - p.gap / 2;
                const botY = p.centerY + p.gap / 2;
                const botH = PLAYABLE_H - botY;

                ctx.save();
                if (p.shattered) {
                    ctx.globalAlpha = 0.28;
                }

                // Top pillar (extends from top edge down to topH)
                if (topH > 0) {
                    this._drawPipeSegment(ctx, p.x, -4, p.w, topH + 4, true, p, face);
                }
                // Bottom pillar (extends from botY down to ground)
                if (botH > 0) {
                    this._drawPipeSegment(ctx, p.x, botY, p.w, botH + 4, false, p, face);
                }

                ctx.restore();
            }
        }

        _drawPipeSegment(ctx, x, y, w, h, isTop, pipe, faceImg) {
            const capH = 34;
            const capOver = 7;

            // Body gradient (crisp emerald arcade pillar with 3D cylindrical sheen)
            const bodyGrad = ctx.createLinearGradient(x, 0, x + w, 0);
            if (pipe.moving) {
                bodyGrad.addColorStop(0, '#0f5c4d');
                bodyGrad.addColorStop(0.22, '#22a684');
                bodyGrad.addColorStop(0.45, '#5ad6b2');
                bodyGrad.addColorStop(0.76, '#148266');
                bodyGrad.addColorStop(1, '#094036');
            } else {
                bodyGrad.addColorStop(0, '#136b32');
                bodyGrad.addColorStop(0.2, '#28b852');
                bodyGrad.addColorStop(0.44, '#6be07d');
                bodyGrad.addColorStop(0.78, '#1b8f3e');
                bodyGrad.addColorStop(1, '#0e4c23');
            }

            ctx.fillStyle = bodyGrad;
            ctx.fillRect(x, y, w, h);

            // Subtle white sheen on pass flash
            if (pipe.passedFlash > 0) {
                ctx.fillStyle = `rgba(255, 240, 150, ${(pipe.passedFlash * 0.35).toFixed(3)})`;
                ctx.fillRect(x, y, w, h);
            }

            // Body outline
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#0f2137';
            ctx.strokeRect(x, y, w, h);

            // Cap coordinates (always at the mouth facing the gap)
            const capY = isTop ? y + h - capH : y;
            const capX = x - capOver;
            const capW = w + capOver * 2;

            ctx.fillStyle = bodyGrad;
            drawRoundedRect(ctx, capX, capY, capW, capH, 6);
            ctx.fill();
            ctx.stroke();

            // Tricolor accent band right along the mouth edge
            const bandY = isTop ? capY + capH - 10 : capY + 2;
            const segW = (capW - 6) / 3;
            ctx.fillStyle = '#ff9933';
            ctx.fillRect(capX + 3, bandY, segW, 7);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(capX + 3 + segW, bandY, segW, 7);
            ctx.fillStyle = '#138808';
            ctx.fillRect(capX + 3 + segW * 2, bandY, segW, 7);

            // Prominent circular portrait emblem of Rahul_Gandhi.png near the pipe mouth
            const radius = Math.min(w * 0.44, 34);
            const portraitOffset = radius + 44;
            const hasRoom = h > portraitOffset + radius - 6;
            if (faceImg && faceImg.complete && faceImg.naturalWidth > 0 && hasRoom) {
                const cx = x + w / 2;
                const cy = isTop ? y + h - portraitOffset : y + portraitOffset;

                ctx.save();
                ctx.beginPath();
                ctx.arc(cx, cy, radius + 3.5, 0, Math.PI * 2);
                ctx.fillStyle = '#0f2137';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(cx, cy, radius + 1, 0, Math.PI * 2);
                ctx.fillStyle = pipe.moving ? '#ffd23f' : '#fffdf6';
                ctx.fill();

                ctx.beginPath();
                ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
                ctx.clip();

                // Light backing behind transparent PNG portrait
                ctx.fillStyle = '#e8f4fc';
                ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

                // Focus upper-center of portrait so the face fills the medallion crisply
                const sW = faceImg.naturalWidth;
                const sH = faceImg.naturalHeight;
                const cropSize = Math.min(sW, sH) * 0.86;
                const sx = (sW - cropSize) * 0.5;
                const sy = Math.max(0, sH * 0.01);
                ctx.drawImage(faceImg, sx, sy, cropSize, cropSize, cx - radius + 1, cy - radius + 1, radius * 2 - 2, radius * 2 - 2);
                ctx.restore();
            }

            // Moving-pipe indicator chevrons
            if (pipe.moving && h > capH + 14) {
                const cx = x + w / 2;
                const cy = isTop ? capY - 12 : capY + capH + 12;
                ctx.fillStyle = '#ffd23f';
                ctx.beginPath();
                if (isTop) {
                    ctx.moveTo(cx, cy - 6);
                    ctx.lineTo(cx - 7, cy + 4);
                    ctx.lineTo(cx + 7, cy + 4);
                } else {
                    ctx.moveTo(cx, cy + 6);
                    ctx.lineTo(cx - 7, cy - 4);
                    ctx.lineTo(cx + 7, cy - 4);
                }
                ctx.closePath();
                ctx.fill();
            }
        }

        _renderPickups(ctx) {
            for (const item of this.pickups) {
                if (item.collected) continue;
                ctx.save();
                ctx.translate(item.x, item.y);

                if (item.type === 'coin') {
                    const spinX = 0.72 + Math.abs(Math.cos(item.pulse)) * 0.28;
                    ctx.scale(spinX, 1);

                    // Soft glow
                    ctx.beginPath();
                    ctx.arc(0, 0, item.r + 8, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 210, 63, 0.34)';
                    ctx.fill();

                    // Coin rim & core
                    ctx.beginPath();
                    ctx.arc(0, 0, item.r, 0, Math.PI * 2);
                    ctx.fillStyle = '#ffd23f';
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = '#0f2137';
                    ctx.fill();
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(0, 0, item.r - 5, 0, Math.PI * 2);
                    ctx.fillStyle = '#f59e0b';
                    ctx.fill();

                    // Star emblem
                    ctx.fillStyle = '#fff9d6';
                    ctx.font = '900 18px "Trebuchet MS", Arial, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('★', 0, 1);
                } else if (item.type === 'shield') {
                    const bobScale = 1 + Math.sin(item.pulse * 1.3) * 0.08;
                    ctx.scale(bobScale, bobScale);

                    ctx.beginPath();
                    ctx.arc(0, 0, item.r + 9, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 153, 51, 0.3)';
                    ctx.fill();

                    // Tricolor shield orb
                    ctx.beginPath();
                    ctx.arc(0, 0, item.r, 0, Math.PI * 2);
                    const grad = ctx.createLinearGradient(0, -item.r, 0, item.r);
                    grad.addColorStop(0, '#ff9933');
                    grad.addColorStop(0.45, '#ffffff');
                    grad.addColorStop(1, '#138808');
                    ctx.fillStyle = grad;
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = '#0f2137';
                    ctx.fill();
                    ctx.stroke();

                    // Crisp inner shield glyph
                    ctx.beginPath();
                    ctx.moveTo(0, -10);
                    ctx.lineTo(9, -6);
                    ctx.lineTo(8, 3);
                    ctx.quadraticCurveTo(5, 9, 0, 12);
                    ctx.quadraticCurveTo(-5, 9, -8, 3);
                    ctx.lineTo(-9, -6);
                    ctx.closePath();
                    ctx.fillStyle = '#0f2137';
                    ctx.fill();
                    ctx.beginPath();
                    ctx.moveTo(0, -7);
                    ctx.lineTo(6, -4);
                    ctx.lineTo(5, 2);
                    ctx.quadraticCurveTo(3, 6, 0, 8.5);
                    ctx.quadraticCurveTo(-3, 6, -5, 2);
                    ctx.lineTo(-6, -4);
                    ctx.closePath();
                    ctx.fillStyle = '#ffd23f';
                    ctx.fill();
                } else if (item.type === 'slow') {
                    const bobScale = 1 + Math.sin(item.pulse * 1.2) * 0.08;
                    ctx.scale(bobScale, bobScale);

                    ctx.beginPath();
                    ctx.arc(0, 0, item.r + 9, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
                    ctx.fill();

                    ctx.beginPath();
                    ctx.arc(0, 0, item.r, 0, Math.PI * 2);
                    ctx.fillStyle = '#e0f2fe';
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = '#0f2137';
                    ctx.fill();
                    ctx.stroke();

                    // Clock hands
                    ctx.strokeStyle = '#0284c7';
                    ctx.lineWidth = 3.2;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(0, -10);
                    ctx.moveTo(0, 0);
                    ctx.lineTo(7, 3);
                    ctx.stroke();
                    ctx.fillStyle = '#0f2137';
                    ctx.beginPath();
                    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                }

                ctx.restore();
            }
        }

        _renderGround(ctx) {
            const y = PLAYABLE_H;

            // Top dark border
            ctx.fillStyle = '#0f2137';
            ctx.fillRect(0, y, this.logicalW, 4);

            // Vibrant grass turf strip
            ctx.fillStyle = '#53b948';
            ctx.fillRect(0, y + 4, this.logicalW, 20);
            ctx.fillStyle = '#7be05b';
            ctx.fillRect(0, y + 4, this.logicalW, 6);

            // Scrolling diagonal lawn stripes
            const stripeW = 36;
            const offset = this.worldScroll % (stripeW * 2);
            ctx.fillStyle = '#409939';
            for (let sx = -offset - stripeW * 2; sx < this.logicalW + stripeW * 2; sx += stripeW * 2) {
                ctx.beginPath();
                ctx.moveTo(sx, y + 24);
                ctx.lineTo(sx + stripeW, y + 24);
                ctx.lineTo(sx + stripeW + 12, y + 4);
                ctx.lineTo(sx + 12, y + 4);
                ctx.closePath();
                ctx.fill();
            }

            // Grass lip shadow
            ctx.fillStyle = '#2b6f26';
            ctx.fillRect(0, y + 24, this.logicalW, 5);

            // Warm sandy/terracotta ground base (matching Parliament sandstone tones)
            const dirtGrad = ctx.createLinearGradient(0, y + 29, 0, LOGICAL_H);
            dirtGrad.addColorStop(0, '#c88c52');
            dirtGrad.addColorStop(1, '#9d6431');
            ctx.fillStyle = dirtGrad;
            ctx.fillRect(0, y + 29, this.logicalW, GROUND_H - 29);

            // Subtle scrolling ground pebbles
            const pebbleStep = 84;
            const pOff = this.worldScroll % pebbleStep;
            ctx.fillStyle = 'rgba(110, 62, 22, 0.35)';
            for (let px = -pOff - pebbleStep; px < this.logicalW + pebbleStep; px += pebbleStep) {
                ctx.fillRect(px + 12, y + 44, 14, 6);
                ctx.fillRect(px + 50, y + 64, 18, 7);
                ctx.fillRect(px + 30, y + 76, 10, 5);
            }
        }

        _renderBird(ctx) {
            const b = this.bird;
            ctx.save();
            ctx.translate(b.x, b.y);

            // Invulnerability blink after shield break
            if (b.invulnTimer > 0 && Math.floor(b.invulnTimer * 18) % 2 === 0) {
                ctx.globalAlpha = 0.55;
            }

            // Kavach tricolor shield aura
            if (b.hasShield) {
                const pulse = 1 + Math.sin(this.time * 7) * 0.05;
                ctx.save();
                ctx.scale(pulse, pulse);
                ctx.beginPath();
                ctx.arc(0, 0, 48, 0, Math.PI * 2);
                const sGrad = ctx.createRadialGradient(0, 0, 26, 0, 0, 48);
                sGrad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
                sGrad.addColorStop(0.7, 'rgba(255, 153, 51, 0.22)');
                sGrad.addColorStop(1, 'rgba(19, 136, 8, 0.45)');
                ctx.fillStyle = sGrad;
                ctx.fill();
                ctx.lineWidth = 3.5;
                ctx.strokeStyle = '#ffd23f';
                ctx.setLineDash([12, 8]);
                ctx.lineDashOffset = -this.time * 55;
                ctx.stroke();
                ctx.restore();
            }

            ctx.rotate(b.angle);
            const scaleY = 1 / b.squash;
            ctx.scale(b.squash, scaleY);

            const useFlap = b.flapTimer > 0 || (this.state === 'READY' && Math.sin(this.time * 10) > 0.35);
            const sprite = useFlap ? this.images.modiFlap : this.images.modiIdle;

            if (sprite && sprite.complete && sprite.naturalWidth > 0) {
                // Anchor head/chest horizontally so Modi 1.png's extended cape stretches LEFT cleanly
                const drawH = 68;
                const drawW = drawH * (sprite.naturalWidth / sprite.naturalHeight);
                const anchorRight = 46;
                ctx.drawImage(sprite, anchorRight - drawW, -drawH * 0.52, drawW, drawH);
            } else {
                // Clean vector fallback if sprite hasn't loaded yet
                ctx.beginPath();
                ctx.arc(0, 0, b.hitRadius, 0, Math.PI * 2);
                ctx.fillStyle = '#ff7a18';
                ctx.strokeStyle = '#0f2137';
                ctx.lineWidth = 3;
                ctx.fill();
                ctx.stroke();
            }

            ctx.restore();
        }

        _renderParticles(ctx) {
            for (const pt of this.particles) {
                const alpha = clamp(pt.life / pt.maxLife, 0, 1);
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = pt.color;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, pt.r * (0.4 + alpha * 0.6), 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }

        _renderPopups(ctx) {
            for (const pop of this.popups) {
                const alpha = clamp(pop.life / (pop.maxLife * 0.65), 0, 1);
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.font = `900 ${pop.size}px "Trebuchet MS", "Arial Black", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.lineWidth = 5;
                ctx.strokeStyle = '#0f2137';
                ctx.lineJoin = 'round';
                ctx.strokeText(pop.text, pop.x, pop.y);
                ctx.fillStyle = pop.color;
                ctx.fillText(pop.text, pop.x, pop.y);
                ctx.restore();
            }
        }
    }

    // Boot once DOM is ready (defer already ensures this, extra guard keeps it safe)
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => new FlappyModijiGame());
    } else {
        new FlappyModijiGame();
    }
})();
