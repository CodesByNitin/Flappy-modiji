# Flappy Modiji

A fast, polished arcade Flappy game built with vanilla **HTML5 Canvas**, **CSS3**, and **JavaScript** — no build step, no frameworks, and zero external dependencies.

Dodge moving pillars beneath a scrolling skyline of iconic Indian monuments, chain coin streaks, grab power-ups, chase **Diamond** medals, and enjoy a hybrid soundtrack of classic meme audio and synthesized Web Audio sound effects.

---

## Screenshots

| Start Screen | Gameplay | Game Over |
| :---: | :---: | :---: |
| ![Start Screen](screenshots/start-screen.png) | ![Gameplay](screenshots/gameplay.png) | ![Game Over](screenshots/game-over.png) |

---

## Features

- **3 Difficulty Modes** — Each mode tracks its own saved best score and progressively ramps up speed and narrows pipe gaps as you clear more pipes:
  | Mode | Subtitle | Base → Max Speed | Base → Min Gap | Moving Pipes Start |
  | :--- | :--- | :---: | :---: | :---: |
  | **Easy** | Chai Break | 220 → 315 | 235 → 185 | Pipe 24 |
  | **Normal** | Classic | 265 → 400 | 196 → 154 | Pipe 14 |
  | **Hard** | Lok Sabha | 315 → 465 | 168 → 138 | Pipe 6 |

- **Power-Ups & Collectibles**
  - **Coins** — `+2` Deshbhakti Points (or `+3` on a `3×+` streak). Missing a coin resets your streak.
  - **Kavach Shield** — Tricolor protective aura that absorbs one pipe or ground impact, shatters the pipe, and grants brief invulnerability (`1.6s`).
  - **Slow-Mo** — Slows world speed and moving pipes to `0.62×` for `4.5s` with a live HUD timer bar and subtle vignette.

- **Dynamic Sky & Landmark Parade**
  - Smooth 4-phase sky cycle — **Day → Golden Sunset → Night (twinkling stars & crescent moon) → Dawn** — advancing as your score climbs.
  - Seamless parallax skyline featuring **Sansad Bhavan**, **India Gate**, **Qutub Minar**, **Taj Mahal**, and **Red Fort**.

- **Arcade Juice & Milestones**
  - Hitstop frames, screen shake, impact flashes, squash-and-stretch flapping, ribbon particle trails, and floating score popups.
  - Milestone celebrations at **10** (`WAH MODIJI!`), **25** (`56 INCH!`), **50** (`SUPERSTAR!`), **75** (`UNSTOPPABLE!`), and **100** (`LEGENDARY!`).

- **Medals, Leaderboard & Sharing**
  - Earn **Bronze** (`5+`), **Silver** (`15+`), **Gold** (`30+`), or **Diamond** (`50+`) medals.
  - Automatic `localStorage` persistence for per-difficulty high scores, a **Top 5 Leaderboard**, difficulty selection, and audio settings.
  - One-click **Share Score** button that copies a formatted run summary to your clipboard.

- **Hybrid Audio Engine**
  - Mixes meme voice clips (`Audio/wahmodijii.mp3`, `Audio/die.mp3`, `Audio/Khtam.mp3`) with synthesized **Web Audio API** sound effects (flap, score, pitch-escalating coin streaks, shield break, slow-mo, milestones, crash, UI clicks).
  - Independent **Mute** and **Voice ON/OFF** toggles.

- **Responsive & Accessible**
  - Full-viewport DPR-scaled canvas (`100dvh`) with mobile safe-area inset support and unified pointer/touch controls.
  - Auto-pauses when switching browser tabs or minimizing the window.
  - Built-in one-time bilingual parody disclaimer (English / हिन्दी) before the first run.

---

## Controls

| Action | Input |
| :--- | :--- |
| **Flap / Start** | `Space`, `↑`, `W`, Left Click, or Tap |
| **Start / Retry / Resume** | `Enter` |
| **Pause / Resume** | `P` or `Esc` *(also closes modals)* |
| **Mute / Unmute All Audio** | `M` |
| **Toggle Meme Voice Clips** | `V` |

---

## Getting Started

### Play Locally

1. Clone the repository:
   ```bash
   git clone https://github.com/CodesByNitin/Flappy-modiji.git
   cd Flappy-modiji
   ```

2. Run it using a local static server (recommended so audio preloading and assets work cleanly across all browsers):
   - **Python 3:**
     ```bash
     python -m http.server 8000
     ```
     Then open `http://localhost:8000` in your browser.
   - **VS Code:** Install the **Live Server** extension, right-click `index.html`, and select **Open with Live Server**.
   - **Direct open:** You can also open `index.html` directly in most modern browsers.

### Deploy on GitHub Pages

1. Push the repository to GitHub (`main` branch).
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick `main` and `/ (root)`, and click **Save**.
4. Your game will be live at `https://codesbynitin.github.io/Flappy-modiji/`.

---

## Project Structure

```text
Flappy-modiji/
├── Audio/
│   ├── Khtam.mp3            # Game over voice clip
│   ├── die.mp3              # Crash voice clip
│   └── wahmodijii.mp3       # Score voice clip
├── Modiji-png/
│   ├── Modi 1.png           # Flap sprite
│   └── modi.png             # Idle sprite
├── background/
│   ├── Rahul_Gandhi.png     # Pipe medallion portrait
│   ├── india_gate.png       # India Gate landmark
│   ├── qutub_minar.png      # Qutub Minar landmark
│   ├── red_fort.png         # Red Fort landmark
│   ├── sansad.png           # Sansad Bhavan landmark
│   └── taj_mahal.png        # Taj Mahal landmark
├── screenshots/
│   ├── start-screen.png     # Title & difficulty selector
│   ├── gameplay.png         # Active flight with pipes, coins & monuments
│   └── game-over.png        # Scorecard, medals & sharing options
├── LICENSE                  # MIT License
├── README.md                # Project documentation
├── index.html               # Markup, HUD, overlays, and modals
├── style.css                # Styling, animations, and responsive layout
└── script.js                # Game engine, physics, renderer, audio, and storage
```

---

## Customization

All gameplay tuning and asset paths live near the top of `script.js`:

- **`DIFFICULTIES`** — Adjust gravity, jump impulse, speeds, gaps, spacing, and moving-pipe thresholds.
- **`MILESTONES`** — Customize score celebration popups.
- **`MEDALS`** — Change score thresholds and medal tiers.
- **`ASSETS`** & **`MONUMENT_LINEUP`** — Swap sprites, audio clips, or skyline landmark heights and spacing.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## Disclaimer / अस्वीकरण

> **English:** This game is purely a work of **satire and parody**, created solely for fun and entertainment. It is not affiliated with, endorsed by, or connected to any political leader, party, or government body. No disrespect or offense is intended toward any individual, community, or institution.
>
> **हिन्दी:** यह गेम पूरी तरह से **व्यंग्य और पैरोडी** पर आधारित है, जिसे केवल मनोरंजन के उद्देश्य से बनाया गया है। इसका किसी भी राजनेता, राजनीतिक दल या सरकारी संस्था से कोई संबंध नहीं है। किसी भी व्यक्ति, समुदाय या संस्था का अपमान करने का कोई उद्देश्य नहीं है।
