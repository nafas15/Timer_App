document.addEventListener('DOMContentLoaded', ()=>{
  let timerInterval = null;
  let isRunning = false;
  let duration = 240; // seconds
  let timeRemaining = duration;

  const display = document.getElementById('timer');
  const startStopBtn = document.getElementById('startStopBtn');
  const resetBtn = document.getElementById('resetBtn');
  const setBtn = document.getElementById('setBtn');
  const minutesInput = document.getElementById('minutesInput');
  const secondsInput = document.getElementById('secondsInput');
  const presets = document.querySelectorAll('.preset');
  const progressBar = document.getElementById('progressBar');

  function formatTime(s){
    const m = Math.floor(s/60);
    const sec = s%60;
    return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  }

  function updateDisplay(){
    display.textContent = formatTime(timeRemaining);
    const pct = Math.max(0, Math.min(100, (1 - timeRemaining / duration) * 100));
    progressBar.style.width = `${pct}%`;
    progressBar.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  function tick(){
    if(timeRemaining > 0){
      timeRemaining -= 1;
      updateDisplay();
    } else {
      stopTimer();
      playAlarm();
    }
  }

  function startTimer(){
    if(isRunning) return;
    isRunning = true;
    startStopBtn.textContent = 'Stop';
    minutesInput.disabled = true; secondsInput.disabled = true; setBtn.disabled = true;
    timerInterval = setInterval(tick, 1000);
  }

  function stopTimer(){
    isRunning = false;
    startStopBtn.textContent = 'Start';
    minutesInput.disabled = false; secondsInput.disabled = false; setBtn.disabled = false;
    if(timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  }

  function resetTimer(){
    stopTimer();
    timeRemaining = duration;
    updateDisplay();
  }

  function setDurationFromInputs(){
    const m = Math.max(0, parseInt(minutesInput.value) || 0);
    const s = Math.max(0, Math.min(59, parseInt(secondsInput.value) || 0));
    duration = m*60 + s;
    if(duration <= 0) duration = 60;
    timeRemaining = duration;
    updateDisplay();
  }

  function playAlarm(){
    try{
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.value = 0.0001;
      o.connect(g); g.connect(ctx.destination);
      o.start(); g.gain.exponentialRampToValueAtTime(0.45, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1);
      o.stop(ctx.currentTime + 1);
    }catch(e){
      console.warn('Audio failed', e);
    }
  }

  // wire events
  startStopBtn.addEventListener('click', ()=>{
    if(isRunning) stopTimer(); else startTimer();
  });

  resetBtn.addEventListener('click', ()=>{
    resetTimer();
  });

  setBtn.addEventListener('click', ()=>{
    setDurationFromInputs();
  });

  presets.forEach(btn => {
    btn.addEventListener('click', ()=>{
      const m = parseInt(btn.dataset.min,10) || 1;
      minutesInput.value = m; secondsInput.value = 0;
      setDurationFromInputs();
    });
  });

  // initialize
  duration = Math.max(1, parseInt(minutesInput.value || '4')*60 + parseInt(secondsInput.value || '0'));
  timeRemaining = duration;
  updateDisplay();
});
