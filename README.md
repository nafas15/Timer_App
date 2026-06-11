# Aura Focus - Productivity Timer

Aura Focus is a premium, glassmorphic Pomodoro and countdown timer application designed to elevate concentration and streamline workflow. Built entirely with vanilla web technologies, it offers a visual focus experience, ambient customization, a built-in synthesized audio alert engine, and integrated task tracking.

## Core Features

- **Dynamic Timer Modes**: Easily transition between predefined Focus, Short Break, and Long Break sessions, or configure a Custom timer with specific minute and second inputs.
- **Visual Countdown Progress**: An interactive SVG circular progress ring that dynamically updates and drains as time lapses.
- **Curated Visual Themes**: Support for multiple ambient style schemes (Aura, Sunset, Forest, Nordic) with glassmorphism panels, customized gradients, and blurred background glow accents.
- **Web Audio API Synthesizer**: Custom alerts generated dynamically on the client side using pure JavaScript oscillator synthesis. Sound profiles include:
  - Zen Gong: Warm, rich low-frequency bell tones.
  - Soft Chime: Bright, high-pitched multi-tonal chime chords.
  - Harp Strum: Arpeggiated chord progression.
  - Digital Alert: Classic retro arcade-style triple-beep sequence.
- **Ambient Clock Ticking**: An optional, low-volume ticking sound generated in real-time to provide an auditory tempo for focusing.
- **Task Management and Checklist**: A built-in checklist to add, delete, check, and select active tasks. Focus sessions completed are tracked and counted directly against their respective tasks.
- **Focus Log and History**: Persistent logging of completed sessions, recording details such as task association, duration, mode, and precise timestamps.
- **Advanced Configurations**: Fine-tune timer options including default focus/break durations, auto-starting sessions, audio previewing, volume adjustment, and full-screen view mode.
- **State Persistence**: Full settings, current task status, checklists, and historical logs are automatically saved to browser LocalStorage.

## Technology Stack

- **Markup**: Semantic HTML5 layout.
- **Styling**: Vanilla CSS3 using custom properties (CSS variables), CSS Grid, Flexbox layouts, ambient animation filters, and glassmorphic UI components.
- **Logic**: ES6+ JavaScript utilizing:
  - Web Audio API (real-time synthesizer sound generation)
  - LocalStorage API (session and state persistence)
  - Fullscreen API (distraction-free focus environment)

## Project Structure

The project consists of three core files:

```
├── index.html   # Defines the layout, drawers (settings and history), and SVG progress ring
├── style.css    # Core design system, theme variables, glassmorphism, responsive grid, animations
└── script.js    # Application state, event bindings, timer mechanics, and synthesizer logic
```

## Getting Started

### Local Setup
Since the project relies entirely on client-side vanilla technologies, it requires no installation steps or compiler toolchains.

1. Clone or download the repository.
2. Launch the application:
   - Double-click `index.html` to open it directly in a web browser.
   - Alternatively, serve it via a local development server such as VS Code Live Server or python's HTTP server:
     ```bash
     python -m http.server 8000
     ```
3. Open `http://localhost:8000` in your web browser.

## Synthesizer Implementation Details

Rather than loading heavy external audio assets (MP3/WAV files) over the network, Aura Focus uses the native Web Audio API to synthesize sounds. Oscillators generate raw waveforms (sine, triangle, square) with customized gain nodes and exponential decay envelopes:

- **Volume Modulation**: Sound levels are dynamically scaled using a volume multiplier adjusted from the configuration panel.
- **Warm Bell Sounds (Zen Gong)**: Achieved by layering multiple low frequencies (180Hz, 271Hz, 362Hz, 543Hz) with individual decay profiles.
- **Harp & Chimes (Soft Chime, Harp Strum)**: Leverages structured time-delays inside loops to strum or sound individual notes sequentially, mimicking actual string vibrations or chime bars.
- **Ticking Sound**: An instantaneous sine wave at 1500Hz that decays rapidly within 15 milliseconds, providing a clean, non-intrusive auditory tick.

## License

This project is open-source and free to use for personal or educational purposes.
