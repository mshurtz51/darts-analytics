(() => {
  const POINTS = {
    single_inner: 1,
    single_outer: 1,
    double: 2,
    triple: 3,
    outer_bull: 25,
    inner_bull: 50,
    miss: 0,
    bounce_out: 0,
  };

  const RING_LABELS = {
    single_inner: "Inner single",
    single_outer: "Outer single",
    double: "Double",
    triple: "Triple",
    outer_bull: "Outer bull",
    inner_bull: "Inner bull",
    miss: "Miss",
    bounce_out: "Bounce-out",
  };

  const state = {
    format: "x01",
    players: [],
    activePlayerId: "",
    turnNumber: 1,
    currentThrows: [],
    completedVisits: [],
    selectedNumber: null,
  };

  const elements = {
    playerForm: document.querySelector("#player-form"),
    displayName: document.querySelector("#display-name"),
    username: document.querySelector("#username"),
    playerMessage: document.querySelector("#player-message"),
    activePlayer: document.querySelector("#active-player"),
    playerCount: document.querySelector("#player-count"),
    x01Tab: document.querySelector("#x01-tab"),
    cricketTab: document.querySelector("#cricket-tab"),
    x01Settings: document.querySelector("#x01-settings"),
    cricketSettings: document.querySelector("#cricket-settings"),
    targetGrid: document.querySelector("#target-grid"),
    targetTitle: document.querySelector("#target-title"),
    targetPrompt: document.querySelector("#target-prompt"),
    entryInstructions: document.querySelector("#entry-instructions"),
    ringArea: document.querySelector("#ring-area"),
    entryMessage: document.querySelector("#entry-message"),
    dartCount: document.querySelector("#dart-count"),
    turnLabel: document.querySelector("#turn-label"),
    visitPlayer: document.querySelector("#visit-player"),
    currentThrows: document.querySelector("#current-throws"),
    undoButton: document.querySelector("#undo-button"),
    nextVisitButton: document.querySelector("#next-visit-button"),
    visitHistory: document.querySelector("#visit-history"),
    sessionCount: document.querySelector("#session-count"),
  };

  function getActivePlayer() {
    return state.players.find((player) => player.id === state.activePlayerId) ?? null;
  }

  function setMessage(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("is-error", isError);
  }

  function makeId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }

    return `player-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function addPlayer(event) {
    event.preventDefault();
    setMessage(elements.playerMessage, "");

    const displayName = elements.displayName.value.trim();
    const username = elements.username.value.trim().toLowerCase();

    if (!displayName) {
      setMessage(elements.playerMessage, "Enter a display name.", true);
      elements.displayName.focus();
      return;
    }

    if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(username)) {
      setMessage(elements.playerMessage, "Use 1–32 lowercase letters, numbers, underscores, or hyphens for the username.", true);
      elements.username.focus();
      return;
    }

    if (state.players.some((player) => player.username === username)) {
      setMessage(elements.playerMessage, "That username is already in this recording.", true);
      elements.username.focus();
      return;
    }

    const player = { id: makeId(), displayName, username };
    state.players.push(player);
    if (!state.activePlayerId) state.activePlayerId = player.id;
    elements.playerForm.reset();
    renderPlayers();
    renderVisit();
    elements.displayName.focus();
  }

  function renderPlayers() {
    elements.activePlayer.replaceChildren();

    if (state.players.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Add a player to begin";
      elements.activePlayer.append(option);
      elements.activePlayer.disabled = true;
    } else {
      for (const player of state.players) {
        const option = document.createElement("option");
        option.value = player.id;
        option.textContent = `${player.displayName} (@${player.username})`;
        elements.activePlayer.append(option);
      }

      elements.activePlayer.disabled = state.currentThrows.length > 0;
      elements.activePlayer.value = state.activePlayerId;
    }

    elements.playerCount.textContent = `${state.players.length} ${state.players.length === 1 ? "player" : "players"}`;
    updateEntryControls();
  }

  function updateEntryControls() {
    const noPlayer = state.players.length === 0;
    const atLimit = state.currentThrows.length >= 3;
    const recordingStarted = state.currentThrows.length > 0 || state.completedVisits.length > 0;

    elements.x01Tab.disabled = recordingStarted;
    elements.cricketTab.disabled = recordingStarted;
    document.querySelector("#game-context").disabled = recordingStarted;
    document.querySelector("#starting-score").disabled = recordingStarted;
    document.querySelector("#double-in").disabled = recordingStarted;
    document.querySelector("#double-out").disabled = recordingStarted;
    elements.playerForm.querySelectorAll("input, button").forEach((control) => {
      control.disabled = recordingStarted;
    });
    elements.targetGrid.querySelectorAll("button").forEach((button) => {
      button.disabled = noPlayer || atLimit;
    });
    document.querySelectorAll(".ring-button, .quick-button").forEach((button) => {
      button.disabled = noPlayer || atLimit || (button.classList.contains("ring-button") && state.selectedNumber === null);
    });
    elements.undoButton.disabled = state.currentThrows.length === 0;
    elements.nextVisitButton.disabled = state.currentThrows.length === 0 || state.players.length === 0;
  }

  function renderTargets() {
    const targetNumbers = Array.from({ length: 20 }, (_, index) => index + 1);

    elements.targetGrid.replaceChildren();
    elements.targetGrid.setAttribute("aria-label", state.format === "x01"
      ? "Numbered segments 1 through 20"
      : "Numbered segments 1 through 20; 15 through 20 are Cricket targets");

    for (const number of targetNumbers) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "target-button";
      if (state.format === "cricket" && number >= 15) {
        button.classList.add("is-cricket-target");
      }
      button.textContent = String(number);
      button.dataset.number = String(number);
      button.setAttribute("aria-pressed", String(state.selectedNumber === number));
      if (state.format === "cricket") {
        button.setAttribute("aria-label", number >= 15
          ? `${number}, Cricket scoring target`
          : `${number}, non-scoring Cricket segment`);
      }
      button.disabled = state.players.length === 0 || state.currentThrows.length >= 3;
      button.addEventListener("click", () => selectNumber(number));
      elements.targetGrid.append(button);
    }

    elements.targetTitle.textContent = "Numbered segment";
    elements.targetPrompt.textContent = state.selectedNumber === null
      ? (state.format === "x01" ? "Choose a number" : "Choose any number; 15–20 score Cricket marks")
      : `Choose the ring for ${state.selectedNumber}`;
    elements.entryInstructions.textContent = state.format === "x01"
      ? "Tap a number, then choose the ring."
      : "Tap where the dart landed, then choose the ring. Non-target numbers are recorded too.";

    elements.x01Settings.hidden = state.format !== "x01";
    elements.cricketSettings.hidden = state.format !== "cricket";
    elements.ringArea.hidden = false;
    updateEntryControls();
  }

  function selectNumber(number) {
    state.selectedNumber = number;
    setMessage(elements.entryMessage, "");
    renderTargets();
    document.querySelector(".ring-button:not(:disabled)")?.focus();
  }

  function setFormat(format) {
    if (state.currentThrows.length > 0 || state.completedVisits.length > 0) {
      setMessage(elements.entryMessage, "Start a new recording before changing game format.", true);
      return;
    }

    state.format = format;
    state.selectedNumber = null;
    elements.x01Tab.classList.toggle("is-active", format === "x01");
    elements.cricketTab.classList.toggle("is-active", format === "cricket");
    elements.x01Tab.setAttribute("aria-selected", String(format === "x01"));
    elements.cricketTab.setAttribute("aria-selected", String(format === "cricket"));
    renderTargets();
    setMessage(elements.entryMessage, "");
  }

  function handleFormatKeydown(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();

    let format;
    if (event.key === "Home") {
      format = "x01";
    } else if (event.key === "End") {
      format = "cricket";
    } else if (event.currentTarget === elements.x01Tab) {
      format = event.key === "ArrowRight" ? "cricket" : "x01";
    } else {
      format = event.key === "ArrowLeft" ? "x01" : "cricket";
    }

    const tab = format === "x01" ? elements.x01Tab : elements.cricketTab;
    setFormat(format);
    tab.focus();
  }

  function recordThrow(ring, number = null) {
    if (!getActivePlayer() || state.currentThrows.length >= 3) return;

    if (["single_inner", "single_outer", "double", "triple"].includes(ring) && number === null) {
      setMessage(elements.entryMessage, "Choose a numbered target first.", true);
      return;
    }

    const rawPoints = number === null
      ? POINTS[ring]
      : number * POINTS[ring];

    state.currentThrows.push({
      id: makeId(),
      dartNumber: state.currentThrows.length + 1,
      targetNumber: number,
      ring,
      rawPoints,
    });
    if (state.completedVisits.length === 0 && state.currentThrows.length === 1) {
      elements.playerForm.reset();
      setMessage(elements.playerMessage, "");
    }
    state.selectedNumber = null;
    setMessage(elements.entryMessage, "");
    renderTargets();
    renderVisit();
  }

  function renderVisit() {
    const player = getActivePlayer();
    elements.visitPlayer.textContent = player ? `${player.displayName} (@${player.username})` : "No player selected";
    elements.dartCount.textContent = String(Math.min(state.currentThrows.length + 1, 3));
    elements.turnLabel.textContent = `Visit ${state.turnNumber}`;
    elements.currentThrows.replaceChildren();

    if (state.currentThrows.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "Your recorded darts will appear here.";
      elements.currentThrows.append(empty);
    } else {
      for (const dart of state.currentThrows) {
        const item = document.createElement("li");
        const label = document.createElement("span");
        const points = document.createElement("span");
        label.className = "throw-label";
        points.className = "throw-points";
        label.textContent = `Dart ${dart.dartNumber}: ${dart.targetNumber === null ? "" : `${dart.targetNumber} · `}${RING_LABELS[dart.ring]}`;
        points.textContent = `${dart.rawPoints} ${dart.rawPoints === 1 ? "pt" : "pts"}`;
        item.append(label, points);
        elements.currentThrows.append(item);
      }
    }

    updateEntryControls();
  }

  function undoLastThrow() {
    if (state.currentThrows.length === 0) return;
    state.currentThrows.pop();
    state.selectedNumber = null;
    renderTargets();
    renderVisit();
  }

  function finishVisit() {
    const player = getActivePlayer();
    if (!player || state.currentThrows.length === 0) return;

    state.completedVisits.push({
      number: state.turnNumber,
      player,
      throws: [...state.currentThrows],
    });

    const currentIndex = state.players.findIndex((entry) => entry.id === player.id);
    const nextPlayer = state.players[(currentIndex + 1) % state.players.length];
    state.activePlayerId = nextPlayer.id;
    state.turnNumber += 1;
    state.currentThrows = [];
    state.selectedNumber = null;
    renderPlayers();
    renderTargets();
    renderVisit();
    renderHistory();
  }

  function renderHistory() {
    elements.visitHistory.replaceChildren();
    let totalDarts = 0;

    if (state.completedVisits.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "Completed visits will be listed here.";
      elements.visitHistory.append(empty);
    } else {
      for (const visit of state.completedVisits) {
        totalDarts += visit.throws.length;
        const item = document.createElement("li");
        const heading = document.createElement("strong");
        const details = document.createElement("span");
        const count = document.createElement("span");
        heading.textContent = `Visit ${visit.number} · ${visit.player.displayName} (@${visit.player.username})`;
        details.className = "history-meta";
        details.textContent = visit.throws.map((dart) => (
          `${dart.targetNumber === null ? "" : `${dart.targetNumber} `}${RING_LABELS[dart.ring]}`
        )).join(" · ");
        count.className = "history-meta";
        count.textContent = `${visit.throws.length} ${visit.throws.length === 1 ? "dart" : "darts"}`;
        item.append(heading, details, count);
        elements.visitHistory.append(item);
      }
    }

    const visitCount = state.completedVisits.length;
    elements.sessionCount.textContent = `${visitCount} ${visitCount === 1 ? "visit" : "visits"} · ${totalDarts} ${totalDarts === 1 ? "dart" : "darts"}`;
  }

  elements.playerForm.addEventListener("submit", addPlayer);
  elements.activePlayer.addEventListener("change", (event) => {
    state.activePlayerId = event.target.value;
    state.selectedNumber = null;
    renderTargets();
    renderVisit();
  });
  elements.x01Tab.addEventListener("click", () => setFormat("x01"));
  elements.cricketTab.addEventListener("click", () => setFormat("cricket"));
  elements.x01Tab.addEventListener("keydown", handleFormatKeydown);
  elements.cricketTab.addEventListener("keydown", handleFormatKeydown);
  document.querySelectorAll(".ring-button").forEach((button) => {
    button.addEventListener("click", () => recordThrow(button.dataset.ring, state.selectedNumber));
  });
  document.querySelectorAll(".quick-button").forEach((button) => {
    button.addEventListener("click", () => recordThrow(button.dataset.ring));
  });
  elements.undoButton.addEventListener("click", undoLastThrow);
  elements.nextVisitButton.addEventListener("click", finishVisit);

  renderPlayers();
  renderTargets();
  renderVisit();
  renderHistory();
})();
