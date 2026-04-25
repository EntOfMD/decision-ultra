const MathUtils = {
  getQuarticEase: (p) => 1 - Math.pow(1 - p, 4),
  getPointerAngle: (rotation) => {
    let angle = (1.5 * Math.PI - (rotation % (Math.PI * 2))) % (Math.PI * 2);
    return angle < 0 ? angle + Math.PI * 2 : angle;
  },
  getWinnerIndex: (options, rotation) => {
    const pAngle = MathUtils.getPointerAngle(rotation);
    const sliceSize = (Math.PI * 2) / options.length;
    return Math.floor(pAngle / sliceSize) % options.length;
  },
};

const createConfettiSystem = () => {
  const canvas = document.getElementById("confettiCanvas");
  const ctx = canvas.getContext("2d");
  let particles = [];
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  window.addEventListener("resize", resize);
  resize();
  const burst = () => {
    for (let i = 0; i < 70; i++) {
      particles.push({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
        vX: (Math.random() - 0.5) * 12,
        vY: (Math.random() - 0.5) * 18 - 5,
        color: `hsl(${Math.random() * 360}, 70%, 60%)`,
        size: Math.random() * 6 + 4,
        life: 1,
      });
    }
    if (particles.length === 70) update();
  };
  const update = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((p, i) => {
      p.x += p.vX;
      p.y += p.vY;
      p.vY += 0.4;
      p.life -= 0.02;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.fillRect(p.x, p.y, p.size, p.size);
      if (p.life <= 0) particles.splice(i, 1);
    });
    if (particles.length > 0) requestAnimationFrame(update);
  };
  return { burst };
};

const initializeApp = () => {
  let state = {
    options: JSON.parse(localStorage.getItem("spinnerData")) || [
      { id: 1, name: "Option 1" },
      { id: 2, name: "Option 2" },
    ],
    history: JSON.parse(localStorage.getItem("spinnerHistory")) || [],
    presets: JSON.parse(localStorage.getItem("spinnerPresets")) || [],
    rotation: 0,
    isSpinning: false,
    needsPrerender: false,
  };

  const colors = [
    "#6366f1",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#ec4899",
    "#06b6d4",
    "#f97316",
    "#a855f7",
    "#14b8a6",
  ];
  const canvas = document.getElementById("wheelCanvas");
  const offscreenCanvas = document.createElement("canvas");
  const spinBtn = document.getElementById("spinBtn");
  const addBtn = document.getElementById("addBtn");
  const banner = document.getElementById("result-banner");
  const listCard = document.getElementById("listCard");
  const confetti = createConfettiSystem();

  const save = () => {
    localStorage.setItem("spinnerData", JSON.stringify(state.options));
    localStorage.setItem("spinnerHistory", JSON.stringify(state.history));
    localStorage.setItem("spinnerPresets", JSON.stringify(state.presets));
  };

  const menuOpen = document.getElementById("menuOpen");
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("overlay");

  const toggleSidebar = () => {
    sidebar.classList.toggle("open");
    overlay.classList.toggle("show");
  };

  menuOpen.onclick = toggleSidebar;
  overlay.onclick = toggleSidebar;

  document.getElementById("savePresetBtn").onclick = () => {
    let name = prompt("Name for this preset:");
    if (!name) return;
    name = name.trim();

    const existingIdx = state.presets.findIndex(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    );
    if (existingIdx !== -1) {
      if (!confirm(`"${name}" already exists. Overwrite?`)) return;
      state.presets[existingIdx].data = JSON.parse(
        JSON.stringify(state.options)
      );
    } else {
      state.presets.push({
        id: Date.now(),
        name,
        data: JSON.parse(JSON.stringify(state.options)),
      });
    }

    save();
    renderPresets();
  };

  const renderPresets = () => {
    const container = document.getElementById("presetContainer");
    container.innerHTML = state.presets
      .map(
        (p) => `
            <div class="preset-item">
                <div class="preset-name" onclick="loadPreset(${p.id})">${p.name}</div>
                <button class="del-btn" style="font-size: 1rem" onclick="deletePreset(${p.id})">✕</button>
            </div>
        `
      )
      .join("");
  };

  window.loadPreset = (id) => {
    if (state.isSpinning) return; // Silent guard
    const p = state.presets.find((x) => x.id === id);
    if (p) {
      state.options = JSON.parse(JSON.stringify(p.data));
      state.needsPrerender = true;
      updateUIList();
      toggleSidebar();
    }
  };

  window.deletePreset = (id) => {
    if (state.isSpinning) return;
    if (confirm("Delete preset?")) {
      state.presets = state.presets.filter((p) => p.id !== id);
      save();
      renderPresets();
    }
  };

  const playEffects = () => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(550, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
    if (navigator.vibrate) navigator.vibrate(8);
  };

  const prerenderWheel = () => {
    const size = canvas.parentElement.clientWidth;
    if (size === 0) return;
    const dpr = window.devicePixelRatio || 2;
    offscreenCanvas.width = canvas.width = size * dpr;
    offscreenCanvas.height = canvas.height = size * dpr;
    const ctx = offscreenCanvas.getContext("2d");
    ctx.scale(dpr, dpr);

    const count = state.options.length;
    const slice = (Math.PI * 2) / count;
    const cx = size / 2;
    const radius = cx - 10;

    state.options.forEach((opt, i) => {
      const startAngle = i * slice;
      ctx.beginPath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.moveTo(cx, cx);
      ctx.arc(cx, cx, radius, startAngle, startAngle + slice);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cx);
      ctx.rotate(startAngle + slice / 2);
      ctx.fillStyle = "white";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(opt.name.substring(0, 15), radius - 20, 5);
      ctx.restore();
    });
    render();
  };

  const render = () => {
    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(state.rotation);
    ctx.drawImage(offscreenCanvas, -size / 2, -size / 2);
    ctx.restore();
  };

  const updateUIList = () => {
    const container = document.getElementById("listContainer");
    container.innerHTML = "";
    addBtn.disabled = state.options.length >= 10 || state.isSpinning;
    addBtn.textContent =
      state.options.length >= 10 ? "MAX OPTIONS REACHED (10)" : "+ ADD OPTION";

    state.options.forEach((opt) => {
      const div = document.createElement("div");
      div.className = "option-row";
      div.innerHTML = `
                <input type="text" class="opt-name-input" value="${opt.name}" placeholder="Enter choice...">
                <button class="del-btn">✕</button>
            `;

      const nameInput = div.querySelector(".opt-name-input");
      nameInput.oninput = (e) => {
        opt.name = e.target.value;
        state.needsPrerender = true;
      };

      div.querySelector(".del-btn").onclick = () => {
        if (state.isSpinning) return;
        if (state.options.length > 1) {
          state.options = state.options.filter((o) => o.id !== opt.id);
          state.needsPrerender = true;
          updateUIList();
        }
      };
      container.appendChild(div);
    });
  };

  const spin = () => {
    if (state.isSpinning) return;

    state.isSpinning = true;
    spinBtn.disabled = true;
    addBtn.disabled = true;
    listCard.classList.add("locked");

    banner.textContent = "SPINNING...";
    const duration = 4000;
    const start = performance.now();
    const spinAmount = (10 + Math.random() * 8) * (Math.PI * 2);
    const initial = state.rotation;
    let lastIdx = -1;

    const animate = (now) => {
      const p = Math.min((now - start) / duration, 1);
      state.rotation = initial + spinAmount * MathUtils.getQuarticEase(p);
      const currentIdx = MathUtils.getWinnerIndex(
        state.options,
        state.rotation
      );
      if (currentIdx !== lastIdx) {
        playEffects();
        lastIdx = currentIdx;
      }
      render();

      if (p < 1) {
        requestAnimationFrame(animate);
      } else {
        state.isSpinning = false;
        spinBtn.disabled = false;
        listCard.classList.remove("locked");

        const winner = state.options[currentIdx].name || "Empty Option";
        banner.textContent = winner;
        confetti.burst();

        state.history = [winner, ...state.history].slice(0, 5);
        save();
        renderHistory();
        updateUIList(); // Re-checks the 10-item limit for the add button
      }
    };
    requestAnimationFrame(animate);
  };

  const renderHistory = () => {
    document.getElementById("historyList").innerHTML = state.history
      .map((h) => `<div class="history-tag">${h}</div>`)
      .join("");
  };

  const loop = () => {
    if (state.needsPrerender) {
      prerenderWheel();
      save();
      state.needsPrerender = false;
    }
    requestAnimationFrame(loop);
  };

  addBtn.onclick = () => {
    if (state.isSpinning) return;
    if (state.options.length < 10) {
      state.options.push({
        id: Date.now(),
        name: `Option ${state.options.length + 1}`,
      });
      updateUIList();
      state.needsPrerender = true;
    }
  };

  spinBtn.onclick = spin;
  window.onresize = prerenderWheel;

  prerenderWheel();
  updateUIList();
  renderHistory();
  renderPresets();
  loop();
};
