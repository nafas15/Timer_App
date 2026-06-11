document.addEventListener('DOMContentLoaded', () => {
    // ==========================================================================
    // STATE & CONFIGURATION
    // ==========================================================================
    let isRunning = false;
    let timerMode = 'work'; // 'work', 'short-break', 'long-break', 'custom'
    let duration = 1500; // default 25 min in seconds
    let timeRemaining = duration;
    let timerInterval = null;
    let audioContext = null;

    // Load settings from LocalStorage or use defaults
    const defaultSettings = {
        theme: 'dark-aura',
        workDur: 25,
        shortBreakDur: 5,
        longBreakDur: 15,
        autoStartBreaks: false,
        autoStartWork: false,
        alarmSound: 'zen-gong',
        volume: 50,
        tickingEnabled: false
    };
    let settings = JSON.parse(localStorage.getItem('aura_timer_settings')) || defaultSettings;

    // Load tasks and history from LocalStorage
    let tasks = JSON.parse(localStorage.getItem('aura_timer_tasks')) || [];
    let activeTaskId = localStorage.getItem('aura_timer_active_task_id') || null;
    let historyLogs = JSON.parse(localStorage.getItem('aura_timer_history')) || [];

    // SVG path constant (Circumference for radius 130 is 2 * PI * 130 = 816.8)
    const RING_CIRCUMFERENCE = 816.8;

    // ==========================================================================
    // DOM ELEMENTS
    // ==========================================================================
    const body = document.body;
    
    // Timer Displays
    const timerDisplay = document.getElementById('timer-display');
    const timerState = document.getElementById('timer-state');
    const progressCircle = document.getElementById('progress-circle');
    const currentTaskDisplay = document.getElementById('current-task-display');

    // Controls
    const startPauseBtn = document.getElementById('start-pause-btn');
    const startBtnText = document.getElementById('start-btn-text');
    const playIcon = document.getElementById('play-icon');
    const pauseIcon = document.getElementById('pause-icon');
    const resetBtn = document.getElementById('reset-btn');
    const skipBtn = document.getElementById('skip-btn');
    const fullscreenBtn = document.getElementById('fullscreen-btn');
    
    // Tabs
    const tabWork = document.getElementById('tab-work');
    const tabShort = document.getElementById('tab-short');
    const tabLong = document.getElementById('tab-long');
    const tabCustom = document.getElementById('tab-custom');
    const modeTabs = [tabWork, tabShort, tabLong, tabCustom];

    // Custom Panel Inputs
    const customInputsPanel = document.getElementById('custom-inputs-panel');
    const customMinutesInput = document.getElementById('custom-minutes-input');
    const customSecondsInput = document.getElementById('custom-seconds-input');
    const customSetBtn = document.getElementById('custom-set-btn');

    // Drawers
    const settingsBtn = document.getElementById('settings-btn');
    const settingsDrawer = document.getElementById('settings-drawer');
    const closeSettingsBtn = document.getElementById('close-settings-btn');

    const historyBtn = document.getElementById('history-btn');
    const historyDrawer = document.getElementById('history-drawer');
    const closeHistoryBtn = document.getElementById('close-history-btn');

    // Settings Inputs
    const themeOptionBtns = document.querySelectorAll('.theme-option-btn');
    const workDurationInput = document.getElementById('work-duration-input');
    const shortBreakInput = document.getElementById('short-break-input');
    const longBreakInput = document.getElementById('long-break-input');
    const autostartBreaksToggle = document.getElementById('autostart-breaks-toggle');
    const autostartWorkToggle = document.getElementById('autostart-work-toggle');
    const alarmSelect = document.getElementById('alarm-select');
    const previewAlarmBtn = document.getElementById('preview-alarm-btn');
    const tickToggle = document.getElementById('tick-toggle');
    const volumeSlider = document.getElementById('volume-slider');
    const volumeLbl = document.getElementById('volume-lbl');

    // Tasks DOM
    const addTaskForm = document.getElementById('add-task-form');
    const taskInput = document.getElementById('task-input');
    const tasksList = document.getElementById('tasks-list');
    const taskCompletedFraction = document.getElementById('task-completed-fraction');

    // History DOM
    const historyList = document.getElementById('history-list');
    const historyEmpty = document.getElementById('history-empty');
    const clearHistoryBtn = document.getElementById('clear-history-btn');

    // ==========================================================================
    // INITIALIZATION & THEMES
    // ==========================================================================
    function initApp() {
        applyTheme(settings.theme);
        loadSettingsToUI();
        setMode(timerMode, false);
        renderTasks();
        renderHistory();
        updateDisplay();
    }

    function applyTheme(themeName) {
        body.className = `theme-${themeName}`;
        themeOptionBtns.forEach(btn => {
            if (btn.dataset.theme === themeName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        settings.theme = themeName;
        saveSettings();
    }

    function loadSettingsToUI() {
        workDurationInput.value = settings.workDur;
        shortBreakInput.value = settings.shortBreakDur;
        longBreakInput.value = settings.longBreakDur;
        autostartBreaksToggle.checked = settings.autoStartBreaks;
        autostartWorkToggle.checked = settings.autoStartWork;
        alarmSelect.value = settings.alarmSound;
        tickToggle.checked = settings.tickingEnabled;
        volumeSlider.value = settings.volume;
        volumeLbl.textContent = `${settings.volume}%`;
    }

    function saveSettings() {
        localStorage.setItem('aura_timer_settings', JSON.stringify(settings));
    }

    // ==========================================================================
    // AUDIO ENGINE (Web Audio API Synthesizer)
    // ==========================================================================
    function initAudioContext() {
        if (!audioContext) {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }
    }

    // Play synthesized alert sound
    function playAlarm(soundType) {
        initAudioContext();
        const volMultiplier = settings.volume / 100;
        if (volMultiplier === 0) return;

        const now = audioContext.currentTime;
        const mainGain = audioContext.createGain();
        mainGain.gain.setValueAtTime(0.0001, now);
        mainGain.connect(audioContext.destination);

        switch (soundType) {
            case 'zen-gong':
                // Warm, rich low-frequency bell sound
                const oscs = [180, 271, 362, 543];
                const gains = [0.5, 0.25, 0.15, 0.1];
                
                mainGain.gain.exponentialRampToValueAtTime(0.7 * volMultiplier, now + 0.05);
                mainGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.5);

                oscs.forEach((freq, idx) => {
                    const osc = audioContext.createOscillator();
                    const oscGain = audioContext.createGain();
                    
                    osc.type = idx === 0 ? 'sine' : 'triangle';
                    osc.frequency.setValueAtTime(freq, now);
                    
                    oscGain.gain.setValueAtTime(gains[idx], now);
                    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + (3.5 - idx * 0.5));
                    
                    osc.connect(oscGain);
                    oscGain.connect(mainGain);
                    
                    osc.start(now);
                    osc.stop(now + 4);
                });
                break;

            case 'soft-chime':
                // Bright high-pitched chime
                const chimes = [987.77, 1318.51, 1567.98]; // B5, E6, G6
                mainGain.gain.exponentialRampToValueAtTime(0.4 * volMultiplier, now + 0.02);
                mainGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

                chimes.forEach((freq, idx) => {
                    const osc = audioContext.createOscillator();
                    const oscGain = audioContext.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.08); // Slight delay for harp/chime feel
                    
                    oscGain.gain.setValueAtTime(0.3, now + idx * 0.08);
                    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 1.2);
                    
                    osc.connect(oscGain);
                    oscGain.connect(mainGain);
                    
                    osc.start(now + idx * 0.08);
                    osc.stop(now + 2);
                });
                break;

            case 'harp-strum':
                // Smooth arpeggiated chord strum
                const harpNotes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C4, E4, G4, C5, E5
                mainGain.gain.exponentialRampToValueAtTime(0.5 * volMultiplier, now + 0.01);
                mainGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);

                harpNotes.forEach((freq, idx) => {
                    const osc = audioContext.createOscillator();
                    const oscGain = audioContext.createGain();
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(freq, now + idx * 0.06); // Strum delay
                    
                    oscGain.gain.setValueAtTime(0.25, now + idx * 0.06);
                    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.8);
                    
                    osc.connect(oscGain);
                    oscGain.connect(mainGain);
                    
                    osc.start(now + idx * 0.06);
                    osc.stop(now + 2);
                });
                break;

            case 'digital-alert':
                // Vintage arcade 3-beep alarm
                mainGain.gain.exponentialRampToValueAtTime(0.5 * volMultiplier, now + 0.01);
                mainGain.gain.setValueAtTime(0.5 * volMultiplier, now + 0.7); // keep active

                for (let i = 0; i < 3; i++) {
                    const osc = audioContext.createOscillator();
                    const oscGain = audioContext.createGain();
                    osc.type = 'square';
                    osc.frequency.setValueAtTime(880, now + i * 0.25);
                    
                    oscGain.gain.setValueAtTime(0, now);
                    oscGain.gain.setValueAtTime(0.3, now + i * 0.25);
                    oscGain.gain.setValueAtTime(0, now + i * 0.25 + 0.12);
                    
                    osc.connect(oscGain);
                    oscGain.connect(mainGain);
                    
                    osc.start(now + i * 0.25);
                    osc.stop(now + 1);
                }
                
                // Ramp down final envelope
                mainGain.gain.setValueAtTime(0.0001, now + 0.8);
                break;
        }
    }

    // Gentle clock ticking sound
    function playTickSound() {
        if (!settings.tickingEnabled) return;
        initAudioContext();
        const vol = (settings.volume / 100) * 0.05; // extremely quiet ambient sound
        if (vol === 0) return;

        const now = audioContext.currentTime;
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(1500, now);
        // Instant pop that decays in 15ms
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);

        osc.connect(gain);
        gain.connect(audioContext.destination);

        osc.start(now);
        osc.stop(now + 0.02);
    }

    // ==========================================================================
    // TIMER CORE MECHANICS
    // ==========================================================================
    function setMode(mode, stopCurrent = true) {
        if (stopCurrent) {
            stopTimer();
        }
        timerMode = mode;
        
        // Update tab styling
        modeTabs.forEach(tab => {
            if (tab.dataset.mode === mode) {
                tab.classList.add('active');
                tab.setAttribute('aria-selected', 'true');
            } else {
                tab.classList.remove('active');
                tab.setAttribute('aria-selected', 'false');
            }
        });

        // Set duration based on selected mode
        if (mode === 'work') {
            duration = settings.workDur * 60;
            timerState.textContent = 'Ready to Focus';
        } else if (mode === 'short-break') {
            duration = settings.shortBreakDur * 60;
            timerState.textContent = 'Coffee Break';
        } else if (mode === 'long-break') {
            duration = settings.longBreakDur * 60;
            timerState.textContent = 'Unwind Break';
        } else if (mode === 'custom') {
            const min = parseInt(customMinutesInput.value, 10) || 0;
            const sec = parseInt(customSecondsInput.value, 10) || 0;
            duration = (min * 60) + sec;
            if (duration <= 0) duration = 60; // fallback to 1 min
            timerState.textContent = 'Custom Session';
        }

        // Show/hide custom inputs panel
        if (mode === 'custom') {
            customInputsPanel.classList.remove('hidden');
        } else {
            customInputsPanel.classList.add('hidden');
        }

        timeRemaining = duration;
        updateDisplay();
    }

    function updateDisplay() {
        const m = Math.floor(timeRemaining / 60);
        const s = timeRemaining % 60;
        const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        
        // Update clock digits
        timerDisplay.textContent = formatted;
        
        // Update Page Title
        let titleEmoji = '✦';
        if (isRunning) {
            titleEmoji = timerMode === 'work' ? '⏳' : '☕';
        }
        document.title = `${titleEmoji} ${formatted} — Aura Focus`;

        // Update Circular Progress Fill
        // Starts fully colored (offset 0) and drains to empty (offset 816.8)
        let percentRemaining = timeRemaining / duration;
        if (duration === 0) percentRemaining = 0;
        const offset = RING_CIRCUMFERENCE * (1 - percentRemaining);
        progressCircle.style.strokeDashoffset = offset;
    }

    function tick() {
        if (timeRemaining > 0) {
            timeRemaining -= 1;
            updateDisplay();
            playTickSound();
        } else {
            handleTimerComplete();
        }
    }

    function startTimer() {
        if (isRunning) return;
        initAudioContext();
        isRunning = true;
        
        // Update UI
        startBtnText.textContent = 'Pause';
        playIcon.classList.add('hidden');
        pauseIcon.classList.remove('hidden');
        timerDisplay.classList.add('ticking');
        
        // Set ticking status
        if (timerMode === 'work') {
            timerState.textContent = 'Focusing...';
        } else if (timerMode === 'short-break' || timerMode === 'long-break') {
            timerState.textContent = 'Resting...';
        }

        timerInterval = setInterval(tick, 1000);
    }

    function stopTimer() {
        if (!isRunning) return;
        isRunning = false;
        
        // Update UI
        startBtnText.textContent = 'Start';
        playIcon.classList.remove('hidden');
        pauseIcon.classList.add('hidden');
        timerDisplay.classList.remove('ticking');
        
        if (timerMode === 'work') {
            timerState.textContent = 'Focus Paused';
        } else {
            timerState.textContent = 'Break Paused';
        }

        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    function resetTimer() {
        stopTimer();
        setMode(timerMode, false);
    }

    function skipSession() {
        stopTimer();
        // Skip forwards: Work -> Short Break -> Work -> Long Break -> Work
        if (timerMode === 'work') {
            // Count total work logs today to decide between short or long break
            const completedWorkToday = historyLogs.filter(h => h.mode === 'work').length;
            if (completedWorkToday > 0 && completedWorkToday % 4 === 0) {
                setMode('long-break');
            } else {
                setMode('short-break');
            }
            if (settings.autoStartBreaks) startTimer();
        } else {
            setMode('work');
            if (settings.autoStartWork) startTimer();
        }
    }

    function handleTimerComplete() {
        stopTimer();
        playAlarm(settings.alarmSound);
        
        // Add session log to history
        logSessionToHistory();

        // Increment active task sessions count
        if (timerMode === 'work' && activeTaskId) {
            const task = tasks.find(t => t.id === activeTaskId);
            if (task) {
                task.sessionsCount = (task.sessionsCount || 0) + 1;
                saveTasks();
                renderTasks();
            }
        }

        // Auto transition
        setTimeout(() => {
            if (timerMode === 'work') {
                const completedWork = historyLogs.filter(h => h.mode === 'work').length;
                if (completedWork > 0 && completedWork % 4 === 0) {
                    setMode('long-break');
                } else {
                    setMode('short-break');
                }
                if (settings.autoStartBreaks) startTimer();
            } else {
                setMode('work');
                if (settings.autoStartWork) startTimer();
            }
        }, 1200); // 1.2s delay to allow sound chime to begin playing cleanly
    }

    // ==========================================================================
    // HISTORY & DATA LOGGING
    // ==========================================================================
    function logSessionToHistory() {
        let activeTaskTitle = '';
        if (activeTaskId) {
            const task = tasks.find(t => t.id === activeTaskId);
            if (task) activeTaskTitle = task.title;
        }

        let modeLabel = 'Focus Session';
        if (timerMode === 'short-break') modeLabel = 'Short Break';
        else if (timerMode === 'long-break') modeLabel = 'Long Break';
        else if (timerMode === 'custom') modeLabel = 'Custom Timer';

        const record = {
            id: Date.now().toString(),
            mode: timerMode,
            label: modeLabel,
            duration: duration,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            taskTitle: activeTaskTitle
        };

        historyLogs.unshift(record); // newest first
        localStorage.setItem('aura_timer_history', JSON.stringify(historyLogs));
        renderHistory();
    }

    function renderHistory() {
        historyList.innerHTML = '';
        if (historyLogs.length === 0) {
            historyEmpty.classList.remove('hidden');
            clearHistoryBtn.classList.add('hidden');
            return;
        }

        historyEmpty.classList.add('hidden');
        clearHistoryBtn.classList.remove('hidden');

        historyLogs.forEach(record => {
            const li = document.createElement('li');
            li.className = 'history-item';
            
            let tagClass = 'tag-custom';
            if (record.mode === 'work') tagClass = 'tag-work';
            if (record.mode.includes('break')) tagClass = 'tag-break';

            const min = Math.round(record.duration / 60);

            li.innerHTML = `
                <div class="history-top">
                    <span class="history-tag ${tagClass}">${record.label} (${min}m)</span>
                    <span class="history-time">${record.timestamp}</span>
                </div>
                ${record.taskTitle ? `<div class="history-bottom">✦ ${record.taskTitle}</div>` : ''}
            `;
            historyList.appendChild(li);
        });
    }

    function clearHistory() {
        historyLogs = [];
        localStorage.setItem('aura_timer_history', JSON.stringify(historyLogs));
        renderHistory();
    }

    // ==========================================================================
    // TASK CHECKLIST MANAGEMENT
    // ==========================================================================
    function renderTasks() {
        tasksList.innerHTML = '';
        let completedCount = 0;
        
        tasks.forEach(task => {
            if (task.completed) completedCount++;

            const li = document.createElement('li');
            li.className = `task-item ${task.completed ? 'completed' : ''} ${task.id === activeTaskId ? 'active-session' : ''}`;
            li.dataset.id = task.id;

            const sessionsCount = task.sessionsCount || 0;
            const checkIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

            li.innerHTML = `
                <div class="task-left">
                    <label class="task-checkbox-wrapper">
                        <input type="checkbox" ${task.completed ? 'checked' : ''} class="task-check-input">
                        <span class="task-checkbox">${checkIcon}</span>
                    </label>
                    <span class="task-title-text">${task.title}</span>
                    ${sessionsCount > 0 ? `<span class="task-meta">${sessionsCount} 🍅</span>` : ''}
                </div>
                <div class="task-right">
                    <button class="task-btn-delete" aria-label="Delete Task" title="Delete Task">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </div>
            `;

            // Click listener for checking item or selecting active task
            li.addEventListener('click', (e) => {
                // Ignore if clicking delete button
                if (e.target.closest('.task-btn-delete')) return;

                // Handle Checkbox Change
                if (e.target.closest('.task-checkbox-wrapper')) {
                    toggleTaskCompleted(task.id);
                } else {
                    // Selecting task as the active task to track Focus sessions
                    toggleTaskActive(task.id);
                }
            });

            // Delete listener
            const delBtn = li.querySelector('.task-btn-delete');
            delBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteTask(task.id);
            });

            tasksList.appendChild(li);
        });

        // Update checklist summary fraction
        taskCompletedFraction.textContent = `${completedCount} / ${tasks.length}`;

        // Update main screen active task description
        updateActiveTaskDisplay();
    }

    function addTask(title) {
        const cleanTitle = title.trim();
        if (!cleanTitle) return;

        const newTask = {
            id: Date.now().toString(),
            title: cleanTitle,
            completed: false,
            sessionsCount: 0
        };

        tasks.push(newTask);
        saveTasks();
        
        // Auto-select as active task if none is active
        if (!activeTaskId) {
            activeTaskId = newTask.id;
            localStorage.setItem('aura_timer_active_task_id', activeTaskId);
        }

        renderTasks();
    }

    function deleteTask(id) {
        tasks = tasks.filter(t => t.id !== id);
        if (activeTaskId === id) {
            activeTaskId = null;
            localStorage.removeItem('aura_timer_active_task_id');
        }
        saveTasks();
        renderTasks();
    }

    function toggleTaskCompleted(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            saveTasks();
            renderTasks();
        }
    }

    function toggleTaskActive(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        
        if (activeTaskId === id) {
            activeTaskId = null; // deselect
            localStorage.removeItem('aura_timer_active_task_id');
        } else {
            activeTaskId = id;
            localStorage.setItem('aura_timer_active_task_id', activeTaskId);
        }
        renderTasks();
    }

    function updateActiveTaskDisplay() {
        if (!activeTaskId) {
            currentTaskDisplay.textContent = 'No active task selected';
            return;
        }

        const task = tasks.find(t => t.id === activeTaskId);
        if (task) {
            currentTaskDisplay.textContent = task.title;
        } else {
            activeTaskId = null;
            localStorage.removeItem('aura_timer_active_task_id');
            currentTaskDisplay.textContent = 'No active task selected';
        }
    }

    function saveTasks() {
        localStorage.setItem('aura_timer_tasks', JSON.stringify(tasks));
    }

    // ==========================================================================
    // DRAWERS (OPEN/CLOSE LOGIC)
    // ==========================================================================
    function openDrawer(drawer) {
        // Close other drawer first
        settingsDrawer.classList.remove('open');
        historyDrawer.classList.remove('open');
        
        drawer.classList.add('open');
    }

    function closeDrawer(drawer) {
        drawer.classList.remove('open');
    }

    // ==========================================================================
    // FULLSCREEN ENGINE
    // ==========================================================================
    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(err => {
                console.warn(`Error enabling fullscreen: ${err.message}`);
            });
        } else {
            document.exitFullscreen();
        }
    }

    // ==========================================================================
    // EVENT BINDINGS
    // ==========================================================================
    
    // Core buttons
    startPauseBtn.addEventListener('click', () => {
        if (isRunning) {
            stopTimer();
        } else {
            startTimer();
        }
    });

    resetBtn.addEventListener('click', resetTimer);
    skipBtn.addEventListener('click', skipSession);
    fullscreenBtn.addEventListener('click', toggleFullscreen);

    // Modes tabs selection
    modeTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            setMode(tab.dataset.mode);
        });
    });

    // Apply custom inputs button
    customSetBtn.addEventListener('click', () => {
        setMode('custom');
    });

    // Form Task Addition
    addTaskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        addTask(taskInput.value);
        taskInput.value = '';
    });

    // Drawers controls
    settingsBtn.addEventListener('click', () => openDrawer(settingsDrawer));
    closeSettingsBtn.addEventListener('click', () => closeDrawer(settingsDrawer));
    
    historyBtn.addEventListener('click', () => openDrawer(historyDrawer));
    closeHistoryBtn.addEventListener('click', () => closeDrawer(historyDrawer));
    clearHistoryBtn.addEventListener('click', clearHistory);

    // Settings adjustments listeners
    themeOptionBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            applyTheme(btn.dataset.theme);
        });
    });

    workDurationInput.addEventListener('change', () => {
        let val = Math.max(1, parseInt(workDurationInput.value, 10) || 25);
        workDurationInput.value = val;
        settings.workDur = val;
        saveSettings();
        if (timerMode === 'work') resetTimer();
    });

    shortBreakInput.addEventListener('change', () => {
        let val = Math.max(1, parseInt(shortBreakInput.value, 10) || 5);
        shortBreakInput.value = val;
        settings.shortBreakDur = val;
        saveSettings();
        if (timerMode === 'short-break') resetTimer();
    });

    longBreakInput.addEventListener('change', () => {
        let val = Math.max(1, parseInt(longBreakInput.value, 10) || 15);
        longBreakInput.value = val;
        settings.longBreakDur = val;
        saveSettings();
        if (timerMode === 'long-break') resetTimer();
    });

    autostartBreaksToggle.addEventListener('change', () => {
        settings.autoStartBreaks = autostartBreaksToggle.checked;
        saveSettings();
    });

    autostartWorkToggle.addEventListener('change', () => {
        settings.autoStartWork = autostartWorkToggle.checked;
        saveSettings();
    });

    alarmSelect.addEventListener('change', () => {
        settings.alarmSound = alarmSelect.value;
        saveSettings();
    });

    previewAlarmBtn.addEventListener('click', () => {
        playAlarm(settings.alarmSound);
    });

    tickToggle.addEventListener('change', () => {
        settings.tickingEnabled = tickToggle.checked;
        saveSettings();
    });

    volumeSlider.addEventListener('input', () => {
        settings.volume = parseInt(volumeSlider.value, 10);
        volumeLbl.textContent = `${settings.volume}%`;
        saveSettings();
    });

    // Close drawers on outside click
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#settings-drawer') && !e.target.closest('#settings-btn') && settingsDrawer.classList.contains('open')) {
            closeDrawer(settingsDrawer);
        }
        if (!e.target.closest('#history-drawer') && !e.target.closest('#history-btn') && historyDrawer.classList.contains('open')) {
            closeDrawer(historyDrawer);
        }
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
        // Prevent triggers when typing inside inputs
        if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA' || document.activeElement.tagName === 'SELECT') {
            return;
        }

        switch (e.key.toLowerCase()) {
            case ' ':
                e.preventDefault(); // prevent window scrolling
                startPauseBtn.click();
                break;
            case 'r':
                resetBtn.click();
                break;
            case 's':
                skipBtn.click();
                break;
            case 'f':
                toggleFullscreen();
                break;
            case 'escape':
                closeDrawer(settingsDrawer);
                closeDrawer(historyDrawer);
                break;
        }
    });

    // Initialize the app state
    initApp();
});
