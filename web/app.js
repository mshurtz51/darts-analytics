(() => {
  const PLAYER_STORAGE_KEY = "dartsAnalytics.players.v1";
  const LOCATION_STORAGE_KEY = "dartsAnalytics.locations.v1";
  const GAME_STORAGE_KEY = "dartsAnalytics.games.v1";
  const GAME_STORAGE_VERSION = 1;
  const apiEndpoint = document.querySelector('meta[name="darts-api-url"]')?.content ?? "";
  const csrfToken = document.querySelector('meta[name="darts-csrf-token"]')?.content ?? "";
  const CRICKET_TARGETS = ["20", "19", "18", "17", "16", "15", "bull"];
  const CRICKET_MARK_SYMBOLS = ["", "/", "X"];
  const NUMBERED_RINGS = ["single_inner", "single_outer", "double", "triple"];
  const POINT_MULTIPLIERS = {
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
    playerDirectory: [],
    directoryWritable: true,
    locations: [],
    locationsWritable: true,
    activePlayerId: "",
    roundNumber: 1,
    currentThrows: [],
    completedRounds: [],
    recordedGames: [],
    gameStarted: false,
    currentGame: null,
    gameStorageWritable: true,
    gameStorageIssue: "",
    reviewingGameId: "",
    submittingGameIds: new Set(),
    selectedNumber: null,
    x01Scores: {},
    x01Opened: {},
    cricketMarks: {},
    cricketScores: {},
    currentRoundResult: null,
  };

  const elements = {
    playerForm: document.querySelector("#player-form"),
    displayName: document.querySelector("#display-name"),
    username: document.querySelector("#username"),
    playerMessage: document.querySelector("#player-message"),
    locationForm: document.querySelector("#location-form"),
    newLocationName: document.querySelector("#new-location-name"),
    locationMessage: document.querySelector("#location-message"),
    savedPlayer: document.querySelector("#saved-player"),
    addExistingPlayer: document.querySelector("#add-existing-player"),
    activePlayer: document.querySelector("#active-player"),
    playerCount: document.querySelector("#player-count"),
    x01Tab: document.querySelector("#x01-tab"),
    cricketTab: document.querySelector("#cricket-tab"),
    x01Settings: document.querySelector("#x01-settings"),
    startingScore: document.querySelector("#starting-score"),
    doubleIn: document.querySelector("#double-in"),
    doubleOut: document.querySelector("#double-out"),
    gameContext: document.querySelector("#game-context"),
    locationName: document.querySelector("#location-name"),
    targetGrid: document.querySelector("#target-grid"),
    targetTitle: document.querySelector("#target-title"),
    targetPrompt: document.querySelector("#target-prompt"),
    entryInstructions: document.querySelector("#entry-instructions"),
    ringArea: document.querySelector("#ring-area"),
    entryMessage: document.querySelector("#entry-message"),
    scoreboardTitle: document.querySelector("#scoreboard-title"),
    scoreboardDescription: document.querySelector("#scoreboard-description"),
    scoreboardContent: document.querySelector("#scoreboard-content"),
    locationSummary: document.querySelector("#location-summary"),
    startGameButton: document.querySelector("#start-game-button"),
    entryLayout: document.querySelector("#entry-layout"),
    currentGameRoundsPanel: document.querySelector("#current-game-rounds-panel"),
    roundNumber: document.querySelector("#round-number"),
    dartCount: document.querySelector("#dart-count"),
    visitPlayer: document.querySelector("#visit-player"),
    currentThrows: document.querySelector("#current-throws"),
    roundPointsLabel: document.querySelector("#round-points-label"),
    roundPoints: document.querySelector("#round-points"),
    roundStateLabel: document.querySelector("#round-state-label"),
    roundStateValue: document.querySelector("#round-state-value"),
    roundStatus: document.querySelector("#round-status"),
    undoButton: document.querySelector("#undo-button"),
    nextRoundButton: document.querySelector("#next-round-button"),
    visitHistory: document.querySelector("#visit-history"),
    sessionCount: document.querySelector("#session-count"),
    recordedGames: document.querySelector("#recorded-games"),
    recordedGamesCount: document.querySelector("#recorded-games-count"),
    gameStorageStatus: document.querySelector("#game-storage-status"),
  };

  function getActivePlayer() {
    return state.players.find((player) => player.id === state.activePlayerId) ?? null;
  }

  function setMessage(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("is-error", isError);
  }

  function makeUuid() {
    if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
      throw new Error("Secure random generation is unavailable in this browser.");
    }
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function isUuid(value) {
    return typeof value === "string"
      && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }

  function makeId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `player-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function isSavedPlayer(value) {
    return value !== null
      && typeof value === "object"
      && typeof value.id === "string"
      && typeof value.displayName === "string"
      && typeof value.username === "string"
      && /^[a-z0-9][a-z0-9_-]{0,31}$/.test(value.username);
  }

  function hasUniquePlayerIds(players) {
    return new Set(players.map((player) => player.id)).size === players.length;
  }

  function isValidStoredGameSettings(game) {
    if (!game || typeof game !== "object"
      || typeof game.id !== "string"
      || !["x01", "cricket"].includes(game.format)
      || !["practice", "competitive"].includes(game.context)
      || typeof game.locationName !== "string"
      || !Array.isArray(game.players)
      || game.players.length === 0
      || !game.players.every(isSavedPlayer)
      || !hasUniquePlayerIds(game.players)
      || typeof game.startedAt !== "string") {
      return false;
    }

    return game.format === "x01"
      ? [301, 501, 701].includes(game.startingScore)
        && typeof game.doubleIn === "boolean"
        && typeof game.doubleOut === "boolean"
      : game.startingScore === null
        && game.doubleIn === null
        && game.doubleOut === null;
  }

  function isValidStoredThrow(dart, format, expectedNumber) {
    if (!dart || typeof dart !== "object"
      || typeof dart.id !== "string"
      || dart.dartNumber !== expectedNumber
      || !Object.prototype.hasOwnProperty.call(POINT_MULTIPLIERS, dart.ring)
      || !Number.isFinite(dart.rawPoints)) {
      return false;
    }

    const hasNumber = Number.isInteger(dart.targetNumber);
    if (NUMBERED_RINGS.includes(dart.ring) !== hasNumber) return false;
    if (hasNumber && (dart.targetNumber < 1 || dart.targetNumber > 20)) return false;
    if (format === "cricket" && hasNumber
      && (dart.targetNumber < 15 || dart.targetNumber > 20)) {
      return false;
    }
    return dart.rawPoints === rawPointsFor(dart.ring, dart.targetNumber);
  }

  function isValidStoredRound(round, game, roundNumber) {
    return round !== null
      && typeof round === "object"
      && round.number === roundNumber
      && round.format === game.format
      && isSavedPlayer(round.player)
      && game.players.some((player) => player.id === round.player.id)
      && Array.isArray(round.throws)
      && round.throws.length > 0
      && round.throws.length <= 3
      && round.throws.every((dart, index) => isValidStoredThrow(dart, game.format, index + 1))
      && typeof round.creditedPoints === "number"
      && typeof round.marksEarned === "number"
      && typeof round.bust === "boolean"
      && typeof round.won === "boolean";
  }

  function isValidStoredGame(game) {
    return isValidStoredGameSettings(game)
      && Number.isInteger(game.number)
      && game.number > 0
      && isSavedPlayer(game.winner)
      && game.players.some((player) => player.id === game.winner.id)
      && Array.isArray(game.rounds)
      && game.rounds.length > 0
      && game.rounds.every((round, index) => isValidStoredRound(round, game, index + 1))
      && game.rounds[game.rounds.length - 1].won
      && game.winner.id === game.rounds[game.rounds.length - 1].player.id
      && Array.isArray(game.finalScores)
      && game.finalScores.length === game.players.length
      && typeof game.completedAt === "string";
  }

  function isValidStoredCurrentGame(current) {
    if (!current || typeof current !== "object"
      || !isValidStoredGameSettings(current.currentGame)
      || current.format !== current.currentGame.format
      || !Array.isArray(current.players)
      || current.players.length !== current.currentGame.players.length
      || !current.players.every((player, index) => (
        isSavedPlayer(player) && player.id === current.currentGame.players[index].id
      ))
      || !current.players.some((player) => player.id === current.activePlayerId)
      || !Number.isInteger(current.roundNumber)
      || current.roundNumber < 1
      || !Array.isArray(current.completedRounds)
      || !current.completedRounds.every((round, index) => (
        isValidStoredRound(round, current.currentGame, index + 1)
      ))
      || current.completedRounds.length !== current.roundNumber - 1
      || !Array.isArray(current.currentThrows)
      || current.currentThrows.length > 3
      || !current.currentThrows.every((dart, index) => (
        isValidStoredThrow(dart, current.format, index + 1)
      ))) {
      return false;
    }

    if (current.format === "x01") {
      return current.players.every((player) => (
        Number.isFinite(current.x01Scores?.[player.id])
        && typeof current.x01Opened?.[player.id] === "boolean"
      ));
    }

    return current.players.every((player) => (
      Number.isFinite(current.cricketScores?.[player.id])
      && CRICKET_TARGETS.every((target) => (
        Number.isInteger(current.cricketMarks?.[player.id]?.[target])
        && current.cricketMarks[player.id][target] >= 0
        && current.cricketMarks[player.id][target] <= 3
      ))
    ));
  }

  function isValidGameStorage(value) {
    return value !== null
      && typeof value === "object"
      && value.version === GAME_STORAGE_VERSION
      && Array.isArray(value.recordedGames)
      && value.recordedGames.every(isValidStoredGame)
      && (value.current === null || isValidStoredCurrentGame(value.current));
  }

  function loadGameStorage() {
    let serialized;
    try {
      serialized = window.localStorage.getItem(GAME_STORAGE_KEY);
    } catch {
      state.gameStorageWritable = false;
      state.gameStorageIssue = "Browser storage is unavailable. Active games and recorded games cannot be saved.";
      return null;
    }

    if (serialized === null) return { version: GAME_STORAGE_VERSION, current: null, recordedGames: [] };

    let parsed;
    try {
      parsed = JSON.parse(serialized);
    } catch {
      state.gameStorageWritable = false;
      state.gameStorageIssue = "Saved game data could not be read and has not been overwritten.";
      return null;
    }

    if (!isValidGameStorage(parsed)) {
      state.gameStorageWritable = false;
      state.gameStorageIssue = "Saved game data is invalid or from an unsupported version; it has not been overwritten.";
      return null;
    }

    return parsed;
  }

  function restoreCurrentGame(current) {
    if (!current) return;

    state.format = current.format;
    state.players = current.players;
    state.activePlayerId = current.activePlayerId;
    state.roundNumber = current.roundNumber;
    state.currentThrows = current.currentThrows;
    state.completedRounds = current.completedRounds;
    state.currentGame = current.currentGame;
    state.gameStarted = true;
    state.x01Scores = current.x01Scores ?? {};
    state.x01Opened = current.x01Opened ?? {};
    state.cricketMarks = current.cricketMarks ?? {};
    state.cricketScores = current.cricketScores ?? {};
    state.selectedNumber = null;
    elements.startingScore.value = String(current.currentGame.startingScore ?? 501);
    elements.doubleIn.value = String(current.currentGame.doubleIn ?? false);
    elements.doubleOut.value = String(current.currentGame.doubleOut ?? true);
    elements.gameContext.value = current.currentGame.context;
    elements.x01Tab.classList.toggle("is-active", state.format === "x01");
    elements.cricketTab.classList.toggle("is-active", state.format === "cricket");
    elements.x01Tab.setAttribute("aria-pressed", String(state.format === "x01"));
    elements.cricketTab.setAttribute("aria-pressed", String(state.format === "cricket"));
    calculateCurrentRound();
  }

  function saveGameStorage() {
    if (!state.gameStorageWritable) return;

    const current = state.gameStarted && state.currentGame
      ? {
        format: state.format,
        players: state.players,
        activePlayerId: state.activePlayerId,
        roundNumber: state.roundNumber,
        currentThrows: state.currentThrows,
        completedRounds: state.completedRounds,
        currentGame: state.currentGame,
        x01Scores: state.x01Scores,
        x01Opened: state.x01Opened,
        cricketMarks: state.cricketMarks,
        cricketScores: state.cricketScores,
      }
      : null;
    const payload = {
      version: GAME_STORAGE_VERSION,
      current,
      recordedGames: state.recordedGames,
    };

    try {
      window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      state.gameStorageWritable = false;
      state.gameStorageIssue = "Browser storage could not save game data. Your latest changes are only in this tab.";
    }
  }

  function loadPlayerDirectory() {
    let serialized;
    try {
      serialized = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    } catch {
      state.directoryWritable = false;
      setMessage(elements.playerMessage, "Browser storage is unavailable. New players can be used for this game, but won't be saved for later.", true);
      return [];
    }

    if (!serialized) return [];

    let parsed;
    try {
      parsed = JSON.parse(serialized);
    } catch {
      state.directoryWritable = false;
      setMessage(elements.playerMessage, "The saved player list could not be read. It has not been overwritten; new players will be available for this game only.", true);
      return [];
    }

    if (!Array.isArray(parsed) || !parsed.every(isSavedPlayer)) {
      state.directoryWritable = false;
      setMessage(elements.playerMessage, "The saved player list has an invalid format. It has not been overwritten; new players will be available for this game only.", true);
      return [];
    }

    return parsed;
  }

  function loadLocationDirectory() {
    let serialized;
    try {
      serialized = window.localStorage.getItem(LOCATION_STORAGE_KEY);
    } catch {
      state.locationsWritable = false;
      setMessage(elements.locationMessage, "Browser storage is unavailable. New locations will be available for this page only.", true);
      return [];
    }

    if (!serialized) return [];

    let parsed;
    try {
      parsed = JSON.parse(serialized);
    } catch {
      state.locationsWritable = false;
      setMessage(elements.locationMessage, "The saved location list could not be read and has not been overwritten.", true);
      return [];
    }

    if (!Array.isArray(parsed) || !parsed.every((location) => (
      typeof location === "string" && location.trim().length > 0 && location.length <= 120
    ))) {
      state.locationsWritable = false;
      setMessage(elements.locationMessage, "The saved location list has an invalid format and has not been overwritten.", true);
      return [];
    }

    return parsed;
  }

  function savePlayerDirectory(players) {
    if (!state.directoryWritable) return false;

    try {
      window.localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(players));
      return true;
    } catch {
      state.directoryWritable = false;
      return false;
    }
  }

  function isRecordingStarted() {
    return state.gameStarted;
  }

  function saveLocationDirectory(locations) {
    if (!state.locationsWritable) return false;

    try {
      window.localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(locations));
      return true;
    } catch {
      state.locationsWritable = false;
      return false;
    }
  }

  function renderLocations() {
    const selectedLocation = state.currentGame?.locationName ?? elements.locationName.value;
    elements.locationName.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = state.locations.length > 0
      ? "No location selected"
      : "No saved locations";
    elements.locationName.append(placeholder);

    for (const location of state.locations) {
      const option = document.createElement("option");
      option.value = location;
      option.textContent = location;
      elements.locationName.append(option);
    }

    elements.locationName.value = state.locations.includes(selectedLocation)
      ? selectedLocation
      : "";
  }

  function addLocation(event) {
    event.preventDefault();
    setMessage(elements.locationMessage, "");

    if (state.gameStarted) {
      setMessage(elements.locationMessage, "Locations can't be changed during an active game.", true);
      return;
    }

    const name = elements.newLocationName.value.trim();
    if (!name) {
      setMessage(elements.locationMessage, "Enter a location name.", true);
      elements.newLocationName.focus();
      return;
    }

    const existing = state.locations.find((location) => location.toLowerCase() === name.toLowerCase());
    if (existing) {
      elements.locationName.value = existing;
      elements.locationForm.reset();
      elements.locationForm.closest("details").open = false;
      setMessage(elements.locationMessage, `${existing} is already saved; selected it for this game.`);
      renderScoreboard();
      return;
    }

    const nextLocations = [...state.locations, name];
    const saved = saveLocationDirectory(nextLocations);
    state.locations = nextLocations;
    renderLocations();
    elements.locationName.value = name;
    elements.locationForm.reset();
    elements.locationForm.closest("details").open = false;
    setMessage(elements.locationMessage, saved
      ? `${name} saved and selected for this game.`
      : `${name} selected for this game only; browser storage could not save it.`, !saved);
    renderScoreboard();
    updateEntryControls();
  }

  function startingScore() {
    return Number(elements.startingScore.value);
  }

  function doubleInEnabled() {
    return elements.doubleIn.value === "true";
  }

  function doubleOutEnabled() {
    return elements.doubleOut.value === "true";
  }

  function resetPlayerScores() {
    state.x01Scores = {};
    state.x01Opened = {};
    state.cricketMarks = {};
    state.cricketScores = {};

    for (const player of state.players) {
      if (state.format === "x01") {
        state.x01Scores[player.id] = startingScore();
        state.x01Opened[player.id] = !doubleInEnabled();
      } else {
        state.cricketMarks[player.id] = Object.fromEntries(CRICKET_TARGETS.map((target) => [target, 0]));
        state.cricketScores[player.id] = 0;
      }
    }

    state.currentRoundResult = null;
  }

  function addPlayerToGame(player) {
    if (state.players.some((entry) => entry.id === player.id)) {
      setMessage(elements.playerMessage, "That player is already in this game.", true);
      return false;
    }

    state.players.push(player);
    if (!state.activePlayerId) state.activePlayerId = player.id;
    resetPlayerScores();
    renderAll();
    return true;
  }

  function addPlayer(event) {
    event.preventDefault();
    setMessage(elements.playerMessage, "");

    if (isRecordingStarted()) {
      setMessage(elements.playerMessage, "Start a new game before adding players.", true);
      return;
    }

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

    if (state.playerDirectory.some((player) => player.username === username)) {
      setMessage(elements.playerMessage, "That username is already saved. Choose the existing player instead.", true);
      elements.username.focus();
      return;
    }

    const player = { id: makeId(), displayName, username };
    const nextDirectory = [...state.playerDirectory, player];
    const saved = savePlayerDirectory(nextDirectory);
    if (saved) {
      state.playerDirectory = nextDirectory;
    }

    elements.playerForm.reset();
    const added = addPlayerToGame(player);
    if (added && !saved) {
      setMessage(elements.playerMessage, "Player added for this game only; browser storage could not save the player list.", true);
    }
    elements.displayName.focus();
  }

  function addExistingPlayer() {
    const player = state.playerDirectory.find((entry) => entry.id === elements.savedPlayer.value);
    if (!player) {
      setMessage(elements.playerMessage, "Choose a saved player first.", true);
      return;
    }

    if (isRecordingStarted()) {
      setMessage(elements.playerMessage, "Start a new game before adding players.", true);
      return;
    }

    if (addPlayerToGame(player)) {
      setMessage(elements.playerMessage, `${player.displayName} added to this game.`);
    }
  }

  function renderSavedPlayers() {
    const selectedId = elements.savedPlayer.value;
    elements.savedPlayer.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    if (!state.directoryWritable && state.playerDirectory.length === 0) {
      placeholder.textContent = "Saved players unavailable";
    } else if (state.playerDirectory.length === 0) {
      placeholder.textContent = "No saved players in this browser";
    } else {
      placeholder.textContent = "Choose a saved player";
    }
    elements.savedPlayer.append(placeholder);

    for (const player of state.playerDirectory) {
      const option = document.createElement("option");
      option.value = player.id;
      option.textContent = `${player.displayName} (@${player.username})`;
      elements.savedPlayer.append(option);
    }

    elements.savedPlayer.value = state.playerDirectory.some((player) => player.id === selectedId)
      ? selectedId
      : "";
  }

  function renderPlayers() {
    renderSavedPlayers();
    elements.activePlayer.replaceChildren();

    if (state.players.length === 0) {
      const option = document.createElement("option");
      option.value = "";
      option.textContent = "Add a player to begin";
      elements.activePlayer.append(option);
    } else {
      for (const player of state.players) {
        const option = document.createElement("option");
        option.value = player.id;
        option.textContent = `${player.displayName} (@${player.username})`;
        elements.activePlayer.append(option);
      }
      elements.activePlayer.value = state.activePlayerId;
    }

    elements.playerCount.textContent = `${state.players.length} ${state.players.length === 1 ? "player" : "players"} in game`;
    updateEntryControls();
  }

  function updateEntryControls() {
    const gameStarted = isRecordingStarted();
    const result = state.currentRoundResult;
    const roundEnded = result?.bust || result?.won || state.currentThrows.length >= 3;
    const noPlayer = state.players.length === 0;

    elements.savedPlayer.disabled = gameStarted || state.playerDirectory.length === 0;
    elements.addExistingPlayer.disabled = gameStarted || state.playerDirectory.length === 0;
    elements.activePlayer.disabled = gameStarted || noPlayer;
    elements.x01Tab.disabled = gameStarted;
    elements.cricketTab.disabled = gameStarted;
    elements.gameContext.disabled = gameStarted;
    elements.locationName.disabled = gameStarted;
    elements.startingScore.disabled = gameStarted;
    elements.doubleIn.disabled = gameStarted;
    elements.doubleOut.disabled = gameStarted;
    elements.playerForm.querySelectorAll("input, button").forEach((control) => {
      control.disabled = gameStarted;
    });
    elements.locationForm.querySelectorAll("input, button").forEach((control) => {
      control.disabled = gameStarted;
    });

    elements.targetGrid.querySelectorAll("button").forEach((button) => {
      button.disabled = !gameStarted || noPlayer || roundEnded;
    });
    document.querySelectorAll(".ring-button, .quick-button").forEach((button) => {
      const ringNeedsNumber = button.classList.contains("ring-button");
      button.disabled = noPlayer
        || !gameStarted
        || roundEnded
        || (ringNeedsNumber && state.selectedNumber === null);
    });
    elements.startGameButton.disabled = gameStarted || noPlayer;
    elements.startGameButton.textContent = gameStarted ? "Game in progress" : "Start game";
    elements.undoButton.disabled = !gameStarted || state.currentThrows.length === 0;

    const canFinishRound = state.currentThrows.length > 0
      && (roundEnded || state.currentThrows.length >= 3)
      && gameStarted;
    elements.nextRoundButton.disabled = !canFinishRound;
    elements.nextRoundButton.textContent = result?.won ? "Finish game" : "Next round";
  }

  function renderTargets() {
    const targetNumbers = state.format === "x01"
      ? Array.from({ length: 20 }, (_, index) => index + 1)
      : [15, 16, 17, 18, 19, 20];

    elements.targetGrid.replaceChildren();
    elements.targetGrid.setAttribute("aria-label", state.format === "x01"
      ? "Numbered segments 1 through 20"
      : "Cricket targets 15 through 20");

    for (const number of targetNumbers) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "target-button";
      if (state.format === "cricket") button.classList.add("is-cricket-target");
      if (state.selectedNumber === number) button.classList.add("is-selected");
      button.textContent = String(number);
      button.dataset.number = String(number);
      button.setAttribute("aria-pressed", String(state.selectedNumber === number));
      button.disabled = !state.gameStarted
        || state.players.length === 0
        || Boolean(state.currentRoundResult?.bust || state.currentRoundResult?.won)
        || state.currentThrows.length >= 3;
      button.addEventListener("click", () => selectNumber(number));
      elements.targetGrid.append(button);
    }

    elements.targetTitle.textContent = state.format === "x01" ? "Numbered segment" : "Cricket target";
    elements.targetPrompt.textContent = state.selectedNumber === null
      ? (state.format === "x01" ? "Choose a number" : "Choose 15–20, or use a quick-entry button")
      : `Choose the ring for ${state.selectedNumber}`;
    elements.entryInstructions.textContent = !state.gameStarted
      ? "Set players and rules, then select Start game to begin."
      : state.format === "x01"
        ? "Tap a number, then choose the ring."
        : "For Cricket, select 15–20, bull, miss, or bounce-out.";

    elements.x01Settings.hidden = state.format !== "x01";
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
    if (isRecordingStarted()) {
      setMessage(elements.entryMessage, "Start a new game before changing game format.", true);
      return;
    }

    state.format = format;
    state.selectedNumber = null;
    resetPlayerScores();
    elements.x01Tab.classList.toggle("is-active", format === "x01");
    elements.cricketTab.classList.toggle("is-active", format === "cricket");
    elements.x01Tab.setAttribute("aria-pressed", String(format === "x01"));
    elements.cricketTab.setAttribute("aria-pressed", String(format === "cricket"));
    renderAll();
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

  function rawPointsFor(ring, number) {
    const value = POINT_MULTIPLIERS[ring];
    return value === null ? null : number === null ? value : number * value;
  }

  function isDouble(ring) {
    return ring === "double" || ring === "inner_bull";
  }

  function recordThrow(ring, number = null) {
    if (!getActivePlayer() || !state.gameStarted) return;
    if (state.currentThrows.length >= 3 || state.currentRoundResult?.bust || state.currentRoundResult?.won) return;

    if (NUMBERED_RINGS.includes(ring) && number === null) {
      setMessage(elements.entryMessage, "Choose a numbered target first.", true);
      return;
    }
    if (number !== null && state.format === "cricket" && (number < 15 || number > 20)) {
      setMessage(elements.entryMessage, "Only 15–20 are Cricket targets; record other numbered hits as a miss.", true);
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(POINT_MULTIPLIERS, ring)) return;

    const throwRecord = {
      id: makeId(),
      dartNumber: state.currentThrows.length + 1,
      targetNumber: number,
      ring,
      rawPoints: rawPointsFor(ring, number),
    };
    state.currentThrows.push(throwRecord);
    state.selectedNumber = null;
    setMessage(elements.entryMessage, "");
    calculateCurrentRound();
    renderAll();
  }

  function calculateX01Throws(throws, scoreBefore, openedBefore, game) {
    let remaining = scoreBefore;
    let creditedPoints = 0;
    let rawPoints = 0;
    let opened = openedBefore;
    let bust = false;
    let won = false;
    let throwsPlayed = 0;

    for (const dart of throws) {
      throwsPlayed += 1;
      rawPoints += dart.rawPoints ?? 0;
      let points = 0;
      if (!game.doubleIn || opened || isDouble(dart.ring)) {
        points = dart.rawPoints ?? 0;
        if (isDouble(dart.ring)) opened = true;
      }

      const nextScore = remaining - points;
      const invalidOne = game.doubleOut && nextScore === 1;
      const invalidZero = game.doubleOut && nextScore === 0 && !isDouble(dart.ring);
      if (nextScore < 0 || invalidOne || invalidZero) {
        bust = true;
        remaining = scoreBefore;
        creditedPoints = 0;
        break;
      }

      remaining = nextScore;
      creditedPoints += points;
      if (remaining === 0) {
        won = true;
        break;
      }
    }

    return {
      format: "x01",
      scoreBefore,
      scoreAfter: remaining,
      openedBefore,
      opened,
      creditedPoints,
      rawPoints,
      bust,
      won,
      throwsPlayed,
    };
  }

  function calculateX01Round() {
    const player = getActivePlayer();
    if (!player || !state.currentGame) return null;

    return calculateX01Throws(
      state.currentThrows,
      state.x01Scores[player.id] ?? state.currentGame.startingScore,
      state.x01Opened[player.id] ?? !state.currentGame.doubleIn,
      state.currentGame,
    );
  }

  function cricketTargetFor(dart) {
    if (dart.ring === "outer_bull" || dart.ring === "inner_bull") return "bull";
    return dart.targetNumber === null ? null : String(dart.targetNumber);
  }

  function cricketMarksFor(dart) {
    if (dart.ring === "double" || dart.ring === "inner_bull") return 2;
    if (dart.ring === "triple") return 3;
    if (dart.ring === "single_inner" || dart.ring === "single_outer" || dart.ring === "outer_bull") return 1;
    return 0;
  }

  function cricketTargetValue(target) {
    return target === "bull" ? 25 : Number(target);
  }

  function hasCricketWon(playerId, marks, scores, players) {
    const ownMarks = marks[playerId];
    if (!CRICKET_TARGETS.every((target) => ownMarks[target] >= 3)) return false;
    return players
      .filter((player) => player.id !== playerId)
      .every((player) => scores[playerId] >= scores[player.id]);
  }

  function calculateCricketThrows(throws, player, initialMarks, initialScores, game) {
    const marks = Object.fromEntries(game.players.map((entry) => [
      entry.id,
      { ...(initialMarks[entry.id] ?? Object.fromEntries(CRICKET_TARGETS.map((target) => [target, 0]))) },
    ]));
    const scores = { ...initialScores };
    const soloPractice = game.context === "practice" && game.players.length === 1;
    let roundPoints = 0;
    let marksEarned = 0;
    let rawPoints = 0;
    let won = false;
    const dartResults = [];

    for (const dart of throws) {
      rawPoints += dart.rawPoints ?? 0;
      const target = cricketTargetFor(dart);
      const hitMarks = cricketMarksFor(dart);
      let creditedMarks = 0;
      let points = 0;

      if (target !== null && hitMarks > 0) {
        const currentMarks = marks[player.id][target];
        const opponentsOpen = game.players.some((opponent) => (
          opponent.id !== player.id && marks[opponent.id][target] < 3
        ));
        creditedMarks = Math.min(hitMarks, Math.max(0, 3 - currentMarks));
        const excessMarks = hitMarks - creditedMarks;
        marks[player.id][target] = Math.min(3, currentMarks + hitMarks);
        if (opponentsOpen || soloPractice) points = excessMarks * cricketTargetValue(target);
        scores[player.id] = (scores[player.id] ?? 0) + points;
        marksEarned += creditedMarks;
        roundPoints += points;
      }

      dartResults.push({ points, marks: creditedMarks, target });
      if (hasCricketWon(player.id, marks, scores, game.players)) {
        won = true;
        break;
      }
    }

    return {
      format: "cricket",
      marks,
      scores,
      rawPoints,
      roundPoints,
      marksEarned,
      dartResults,
      won,
    };
  }

  function calculateCricketRound() {
    const player = getActivePlayer();
    if (!player || !state.currentGame) return null;

    return calculateCricketThrows(
      state.currentThrows,
      player,
      state.cricketMarks,
      state.cricketScores,
      state.currentGame,
    );
  }

  function calculateCurrentRound() {
    state.currentRoundResult = state.currentThrows.length === 0
      ? null
      : state.format === "x01" ? calculateX01Round() : calculateCricketRound();
  }

  function renderScoreboard() {
    elements.scoreboardContent.replaceChildren();
    elements.scoreboardTitle.textContent = state.format === "x01" ? "01 scoreboard" : "Cricket scoreboard";
    elements.scoreboardDescription.textContent = !state.gameStarted
      ? state.players.length > 0
        ? "Review the setup, then select Start game to lock players and rules."
        : "Add players and choose the game setup, then select Start game."
      : state.format === "x01"
        ? `Remaining scores · ${startingScore()} start · ${doubleOutEnabled() ? "double-out" : "straight-out"}`
        : "Each target is marked out of 3; points are shown beneath the target rows.";
    const location = elements.locationName.value.trim();
    elements.locationSummary.textContent = location ? `Location: ${location}` : "Location: not set";

    if (state.players.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "Add players to start a game.";
      elements.scoreboardContent.append(empty);
      return;
    }

    const table = document.createElement("table");
    table.className = "scoreboard-table";
    const caption = document.createElement("caption");
    caption.textContent = state.format === "x01"
      ? "Current remaining score for each player"
      : "Cricket marks out of three and cumulative points by player";
    table.append(caption);

    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    const firstHeader = document.createElement("th");
    firstHeader.scope = "col";
    firstHeader.textContent = state.format === "x01" ? "Player" : "Target";
    headerRow.append(firstHeader);

    for (const player of state.players) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = player.displayName;
      headerRow.append(th);
    }

    if (state.format === "x01") {
      const statusHeader = document.createElement("th");
      statusHeader.scope = "col";
      statusHeader.textContent = "Status";
      headerRow.append(statusHeader);
      head.append(headerRow);
      table.append(head);
      const body = document.createElement("tbody");

      for (const player of state.players) {
        const row = document.createElement("tr");
        const name = document.createElement("th");
        name.scope = "row";
        name.textContent = `${player.displayName} (@${player.username})`;
        const scoreCell = document.createElement("td");
        let score = state.x01Scores[player.id] ?? startingScore();
        if (player.id === state.activePlayerId && state.currentRoundResult) {
          score = state.currentRoundResult.scoreAfter;
        }
        scoreCell.className = "score-cell";
        scoreCell.textContent = String(score);
        const statusCell = document.createElement("td");
        if (state.currentRoundResult?.won && state.activePlayerId === player.id) {
          statusCell.textContent = "Winner";
        } else {
          const opened = player.id === state.activePlayerId && state.currentRoundResult
            ? state.currentRoundResult.opened
            : state.x01Opened[player.id];
          statusCell.textContent = state.format === "x01" && doubleInEnabled() && !opened ? "Not in" : "";
        }
        row.append(name, scoreCell, statusCell);
        body.append(row);
      }
      table.append(body);
    } else {
      head.append(headerRow);
      table.append(head);
      const body = document.createElement("tbody");
      const projectedMarks = state.currentRoundResult?.marks ?? state.cricketMarks;
      const projectedScores = state.currentRoundResult?.scores ?? state.cricketScores;

      for (const target of CRICKET_TARGETS) {
        const row = document.createElement("tr");
        const targetCell = document.createElement("th");
        targetCell.scope = "row";
        targetCell.textContent = target === "bull" ? "Bull" : target;
        row.append(targetCell);
        for (const player of state.players) {
          const cell = document.createElement("td");
          const marks = projectedMarks[player.id]?.[target] ?? 0;
          if (marks === 3) {
            const closedMark = document.createElement("span");
            closedMark.className = "cricket-mark-closed";
            closedMark.textContent = "X";
            cell.append(closedMark);
          } else {
            cell.textContent = CRICKET_MARK_SYMBOLS[marks] ?? "";
          }
          cell.setAttribute("aria-label", marks === 3
            ? "3 marks, target closed"
            : `${marks} ${marks === 1 ? "mark" : "marks"}`);
          if (marks >= 3) cell.className = "is-closed";
          row.append(cell);
        }
        body.append(row);
      }

      const pointsRow = document.createElement("tr");
      pointsRow.className = "points-row";
      const pointsHeader = document.createElement("th");
      pointsHeader.scope = "row";
      pointsHeader.textContent = "Points";
      pointsRow.append(pointsHeader);
      for (const player of state.players) {
        const pointsCell = document.createElement("td");
        pointsCell.textContent = String(projectedScores[player.id] ?? 0);
        if (state.currentRoundResult?.won && state.activePlayerId === player.id) pointsCell.textContent += " · Winner";
        pointsRow.append(pointsCell);
      }
      body.append(pointsRow);
      table.append(body);
    }

    elements.scoreboardContent.append(table);
  }

  function renderRound() {
    const player = getActivePlayer();
    elements.roundNumber.textContent = String(state.roundNumber);
    elements.visitPlayer.textContent = player
      ? `${player.displayName} (@${player.username})`
      : "No player selected";
    const nextDart = Math.min(state.currentThrows.length + 1, 3);
    elements.dartCount.textContent = state.currentRoundResult?.bust
      ? "BUST"
      : state.currentRoundResult?.won
        ? "CHECKOUT"
        : `Dart ${nextDart} of 3`;
    elements.currentThrows.replaceChildren();

    if (state.currentThrows.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = state.gameStarted
        ? "Your recorded darts will appear here."
        : "Press Start game to begin recording.";
      elements.currentThrows.append(empty);
    } else {
      for (const [index, dart] of state.currentThrows.entries()) {
        const item = document.createElement("li");
        const label = document.createElement("span");
        const points = document.createElement("span");
        label.className = "throw-label";
        points.className = "throw-points";
        label.textContent = `Dart ${dart.dartNumber}: ${dart.targetNumber === null ? "" : `${dart.targetNumber} · `}${RING_LABELS[dart.ring]}`;
        if (state.format === "cricket") {
          const dartResult = state.currentRoundResult?.dartResults[index];
          points.textContent = `${dartResult?.marks ?? 0} ${dartResult?.marks === 1 ? "mark" : "marks"} · +${dartResult?.points ?? 0} pts`;
        } else {
          const result = state.currentRoundResult;
          const uncredited = result?.bust || (doubleInEnabled()
            && !result?.openedBefore
            && !state.currentThrows.slice(0, index + 1).some((entry) => isDouble(entry.ring)));
          points.textContent = uncredited
            ? `${dart.rawPoints ?? 0} raw · 0 credited`
            : `${dart.rawPoints ?? 0} ${dart.rawPoints === 1 ? "pt" : "pts"}`;
        }
        item.append(label, points);
        elements.currentThrows.append(item);
      }
    }

    const result = state.currentRoundResult;
    if (state.format === "x01") {
      elements.roundPointsLabel.textContent = "Credited this round";
      elements.roundPoints.textContent = `${result?.creditedPoints ?? 0} pts`;
      elements.roundStateLabel.textContent = "Remaining";
      elements.roundStateValue.textContent = String(result?.scoreAfter ?? (player ? state.x01Scores[player.id] ?? startingScore() : startingScore()));
      if (!state.gameStarted) {
        elements.roundStatus.textContent = player
          ? "Review players and rules, then press Start game."
          : "Add a player, choose the game setup, then press Start game.";
      } else if (result?.bust) {
        elements.roundStateValue.textContent = `${result.scoreBefore} · reset`;
        elements.roundStatus.textContent = `BUST — no points count; score resets to ${result.scoreBefore}. Undo a dart or start the next round.`;
      } else if (result?.won) {
        elements.roundStatus.textContent = "Checkout! Exact zero with a double. Press Finish game to record the completed game.";
      } else if (result && state.currentThrows.length === 3) {
        elements.roundStatus.textContent = `Round complete: ${result.creditedPoints} points scored; ${result.scoreAfter} remain.`;
      } else if (result) {
        elements.roundStatus.textContent = `${result.creditedPoints} points credited so far; ${result.scoreAfter} remain.`;
      } else {
        elements.roundStatus.textContent = player
          ? "Record three darts, or finish early with a valid checkout."
          : "Add a player to begin.";
      }
    } else {
      elements.roundPointsLabel.textContent = "Points this round";
      elements.roundPoints.textContent = `+${result?.roundPoints ?? 0} pts`;
      elements.roundStateLabel.textContent = "Marks added";
      elements.roundStateValue.textContent = String(result?.marksEarned ?? 0);
      if (!state.gameStarted) {
        elements.roundStatus.textContent = player
          ? "Review players and rules, then press Start game."
          : "Add players, choose the game setup, then press Start game.";
      } else if (result?.won) {
        elements.roundStatus.textContent = "All targets closed and the score is tied or ahead. Press Finish game to record the completed game.";
      } else if (result && state.currentThrows.length === 3) {
        elements.roundStatus.textContent = `Round complete: ${result.roundPoints} points earned and ${result.marksEarned} marks added.`;
      } else if (result) {
        elements.roundStatus.textContent = `${result.roundPoints} points earned and ${result.marksEarned} marks added so far.`;
      } else if (player && state.players.length === 1) {
        elements.roundStatus.textContent = state.currentGame?.context === "practice"
          ? "Solo Practice: extra hits on closed targets score points."
          : "Points require an opponent with an open target.";
      } else {
        elements.roundStatus.textContent = player
          ? "Record up to three darts. The scoreboard shows each target as marks out of 3."
          : "Add players to begin.";
      }
    }

    updateEntryControls();
  }

  function startGame() {
    if (state.gameStarted || state.players.length === 0) return;

    state.currentGame = {
      id: makeId(),
      format: state.format,
      context: elements.gameContext.value,
      locationName: elements.locationName.value,
      startingScore: state.format === "x01" ? startingScore() : null,
      doubleIn: state.format === "x01" ? doubleInEnabled() : null,
      doubleOut: state.format === "x01" ? doubleOutEnabled() : null,
      players: state.players.map((player) => ({ ...player })),
      startedAt: new Date().toISOString(),
    };
    state.gameStarted = true;
    resetPlayerScores();
    elements.playerForm.closest("details").open = false;
    elements.locationForm.closest("details").open = false;
    setMessage(elements.playerMessage, "");
    setMessage(elements.entryMessage, "");
    renderAll();
  }

  function makeRoundRecord(player, result) {
    return {
      number: state.roundNumber,
      player: { ...player },
      format: state.currentGame.format,
      throws: state.currentThrows.map((dart) => ({ ...dart })),
      location: state.currentGame.locationName,
      rawPoints: result.rawPoints,
      creditedPoints: state.currentGame.format === "x01" ? result.creditedPoints : result.roundPoints,
      scoreBefore: result.scoreBefore ?? null,
      scoreAfter: result.scoreAfter ?? null,
      marksEarned: result.marksEarned ?? 0,
      bust: Boolean(result.bust),
      won: Boolean(result.won),
    };
  }

  function recalculateRecordedGame(game) {
    const players = game.players;
    const rounds = [];
    let winner = null;
    let finalScores;

    if (game.format === "x01") {
      const scores = Object.fromEntries(players.map((player) => [player.id, game.startingScore]));
      const opened = Object.fromEntries(players.map((player) => [player.id, !game.doubleIn]));
      let lastResult = null;

      for (const [index, round] of game.rounds.entries()) {
        const player = players.find((entry) => entry.id === round.player.id);
        if (!player) return null;
        const result = calculateX01Throws(
          round.throws,
          scores[player.id],
          opened[player.id],
          game,
        );
        if ((result.won || result.bust) && result.throwsPlayed !== round.throws.length) return null;
        if (result.won && index !== game.rounds.length - 1) return null;

        scores[player.id] = result.scoreAfter;
        opened[player.id] = result.opened;
        rounds.push({
          ...round,
          rawPoints: result.rawPoints,
          creditedPoints: result.creditedPoints,
          scoreBefore: result.scoreBefore,
          scoreAfter: result.scoreAfter,
          marksEarned: 0,
          bust: result.bust,
          won: result.won,
        });
        if (result.won) winner = player;
        lastResult = result;
      }

      if (!lastResult?.won) return null;
      finalScores = players.map((player) => ({
        playerId: player.id,
        remaining: scores[player.id],
      }));
    } else {
      let marks = Object.fromEntries(players.map((player) => [
        player.id,
        Object.fromEntries(CRICKET_TARGETS.map((target) => [target, 0])),
      ]));
      let scores = Object.fromEntries(players.map((player) => [player.id, 0]));
      let lastResult = null;

      for (const [index, round] of game.rounds.entries()) {
        const player = players.find((entry) => entry.id === round.player.id);
        if (!player) return null;
        const result = calculateCricketThrows(round.throws, player, marks, scores, game);
        if (result.won && result.dartResults.length !== round.throws.length) return null;
        if (result.won && index !== game.rounds.length - 1) return null;

        marks = result.marks;
        scores = result.scores;
        rounds.push({
          ...round,
          rawPoints: result.rawPoints,
          creditedPoints: result.roundPoints,
          scoreBefore: null,
          scoreAfter: null,
          marksEarned: result.marksEarned,
          bust: false,
          won: result.won,
        });
        if (result.won) winner = player;
        lastResult = result;
      }

      if (!lastResult?.won) return null;
      finalScores = players.map((player) => ({
        playerId: player.id,
        points: scores[player.id],
        marks: { ...marks[player.id] },
      }));
    }

    return {
      ...game,
      rounds,
      winner: { ...winner },
      finalScores,
    };
  }

  function commitRoundState(player, result) {
    if (state.currentGame.format === "x01") {
      state.x01Scores[player.id] = result.scoreAfter;
      state.x01Opened[player.id] = result.opened;
    } else {
      state.cricketMarks = result.marks;
      state.cricketScores = result.scores;
    }
  }

  function finishRound() {
    const player = getActivePlayer();
    const result = state.currentRoundResult;
    if (!state.gameStarted || !player || !result || state.currentThrows.length === 0) return;
    if (result.won) {
      finishGame();
      return;
    }

    state.completedRounds.push(makeRoundRecord(player, result));
    commitRoundState(player, result);
    const currentIndex = state.players.findIndex((entry) => entry.id === player.id);
    state.activePlayerId = state.players[(currentIndex + 1) % state.players.length].id;
    state.roundNumber += 1;
    state.currentThrows = [];
    state.currentRoundResult = null;
    state.selectedNumber = null;
    renderAll();
  }

  function finishGame() {
    const player = getActivePlayer();
    const result = state.currentRoundResult;
    if (!state.gameStarted || !state.currentGame || !player || !result?.won) return;

    const finalRound = makeRoundRecord(player, result);
    const rounds = [...state.completedRounds, finalRound];
    const finalScores = state.currentGame.players.map((gamePlayer) => {
      if (state.currentGame.format === "x01") {
        return {
          playerId: gamePlayer.id,
          remaining: gamePlayer.id === player.id ? result.scoreAfter : state.x01Scores[gamePlayer.id],
        };
      }

      return {
        playerId: gamePlayer.id,
        points: result.scores[gamePlayer.id] ?? state.cricketScores[gamePlayer.id] ?? 0,
        marks: { ...(result.marks[gamePlayer.id] ?? state.cricketMarks[gamePlayer.id]) },
      };
    });

    state.recordedGames.push({
      id: state.currentGame.id,
      number: state.recordedGames.length + 1,
      format: state.currentGame.format,
      context: state.currentGame.context,
      locationName: state.currentGame.locationName,
      startingScore: state.currentGame.startingScore,
      doubleIn: state.currentGame.doubleIn,
      doubleOut: state.currentGame.doubleOut,
      players: state.currentGame.players.map((gamePlayer) => ({ ...gamePlayer })),
      winner: { ...player },
      rounds,
      finalScores,
      startedAt: state.currentGame.startedAt,
      completedAt: new Date().toISOString(),
    });

    resetAfterFinishedGame();
    renderAll();
  }

  function resetAfterFinishedGame() {
    state.format = "x01";
    state.players = [];
    state.activePlayerId = "";
    state.roundNumber = 1;
    state.currentThrows = [];
    state.completedRounds = [];
    state.currentGame = null;
    state.gameStarted = false;
    state.selectedNumber = null;
    state.currentRoundResult = null;
    state.x01Scores = {};
    state.x01Opened = {};
    state.cricketMarks = {};
    state.cricketScores = {};

    elements.playerForm.reset();
    elements.playerForm.closest("details").open = false;
    elements.savedPlayer.value = "";
    elements.locationForm.reset();
    elements.locationForm.closest("details").open = false;
    elements.locationName.value = "";
    elements.startingScore.value = "501";
    elements.doubleIn.value = "false";
    elements.doubleOut.value = "true";
    elements.gameContext.value = "practice";
    elements.x01Tab.classList.add("is-active");
    elements.cricketTab.classList.remove("is-active");
    elements.x01Tab.setAttribute("aria-pressed", "true");
    elements.cricketTab.setAttribute("aria-pressed", "false");
    setMessage(elements.playerMessage, "");
    setMessage(elements.locationMessage, "");
    setMessage(elements.entryMessage, "");
  }

  function undoLastThrow() {
    if (!state.gameStarted || state.currentThrows.length === 0) return;
    state.currentThrows.pop();
    state.selectedNumber = null;
    calculateCurrentRound();
    renderAll();
  }

  function roundSummary(round) {
    if (round.format === "x01") {
      if (round.bust) return `BUST · 0 credited · reset to ${round.scoreBefore}`;
      if (round.won) return `Checkout · ${round.creditedPoints} credited`;
      return `${round.creditedPoints} credited · ${round.scoreAfter} remaining`;
    }
    return `${round.creditedPoints} points · ${round.marksEarned} marks added`;
  }

  function roundThrowsSummary(round) {
    return round.throws.map((dart) => (
      `${dart.targetNumber === null ? "" : `${dart.targetNumber} `}${RING_LABELS[dart.ring]}`
    )).join(" · ");
  }

  function makeCorrectionForm(game) {
    const form = document.createElement("form");
    form.className = "game-correction-form";
    form.dataset.correctionForm = "";
    form.dataset.gameId = game.id;

    for (const [roundIndex, round] of game.rounds.entries()) {
      const fieldset = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = `Round ${round.number} · ${round.player.displayName}`;
      fieldset.append(legend);

      for (const [dartIndex, dart] of round.throws.entries()) {
        const row = document.createElement("div");
        row.className = "correction-throw-row";
        const dartLabel = document.createElement("strong");
        dartLabel.textContent = `Dart ${dartIndex + 1}`;

        const targetLabel = document.createElement("label");
        targetLabel.textContent = "Target";
        const targetSelect = document.createElement("select");
        targetSelect.dataset.correctionTarget = "";
        targetSelect.dataset.roundIndex = String(roundIndex);
        targetSelect.dataset.dartIndex = String(dartIndex);
        const noTarget = document.createElement("option");
        noTarget.value = "";
        noTarget.textContent = "No numbered target";
        targetSelect.append(noTarget);
        const targetNumbers = game.format === "x01"
          ? Array.from({ length: 20 }, (_, index) => index + 1)
          : [15, 16, 17, 18, 19, 20];
        for (const number of targetNumbers) {
          const option = document.createElement("option");
          option.value = String(number);
          option.textContent = String(number);
          targetSelect.append(option);
        }
        targetSelect.value = dart.targetNumber === null ? "" : String(dart.targetNumber);
        targetLabel.append(targetSelect);

        const ringLabel = document.createElement("label");
        ringLabel.textContent = "Ring / outcome";
        const ringSelect = document.createElement("select");
        ringSelect.dataset.correctionRing = "";
        ringSelect.dataset.roundIndex = String(roundIndex);
        ringSelect.dataset.dartIndex = String(dartIndex);
        for (const [ring, label] of Object.entries(RING_LABELS)) {
          const option = document.createElement("option");
          option.value = ring;
          option.textContent = label;
          ringSelect.append(option);
        }
        ringSelect.value = dart.ring;
        ringLabel.append(ringSelect);
        row.append(dartLabel, targetLabel, ringLabel);
        fieldset.append(row);
      }

      form.append(fieldset);
    }

    const error = document.createElement("p");
    error.className = "status-message correction-error";
    error.dataset.correctionError = "";
    error.setAttribute("role", "alert");
    const actions = document.createElement("div");
    actions.className = "correction-actions";
    const saveButton = document.createElement("button");
    saveButton.className = "button button-primary";
    saveButton.type = "submit";
    saveButton.textContent = "Save corrections";
    const cancelButton = document.createElement("button");
    cancelButton.className = "button button-tertiary";
    cancelButton.type = "button";
    cancelButton.dataset.cancelCorrection = game.id;
    cancelButton.textContent = "Cancel";
    actions.append(saveButton, cancelButton);
    form.append(error, actions);
    return form;
  }

  function saveGameCorrections(form) {
    const gameIndex = state.recordedGames.findIndex((game) => game.id === form.dataset.gameId);
    if (gameIndex < 0) return;

    const game = state.recordedGames[gameIndex];
    if (game.submittedAt || game.submissionAttempted) return;
    const correctedGame = {
      ...game,
      rounds: game.rounds.map((round) => ({
        ...round,
        throws: round.throws.map((dart) => ({ ...dart })),
      })),
    };

    for (const targetSelect of form.querySelectorAll("[data-correction-target]")) {
      const roundIndex = Number(targetSelect.dataset.roundIndex);
      const dartIndex = Number(targetSelect.dataset.dartIndex);
      const ringSelect = form.querySelector(
        `[data-correction-ring][data-round-index="${roundIndex}"][data-dart-index="${dartIndex}"]`,
      );
      const targetNumber = targetSelect.value === "" ? null : Number(targetSelect.value);
      const ring = ringSelect.value;
      const error = form.querySelector("[data-correction-error]");
      if (NUMBERED_RINGS.includes(ring) !== (targetNumber !== null)) {
        error.textContent = `Round ${roundIndex + 1}, dart ${dartIndex + 1}: numbered rings need a target; bulls, misses, and bounce-outs must not have one.`;
        return;
      }
      if (game.format === "cricket" && targetNumber !== null
        && (targetNumber < 15 || targetNumber > 20)) {
        error.textContent = `Round ${roundIndex + 1}, dart ${dartIndex + 1}: Cricket targets are 15–20.`;
        return;
      }

      const dart = correctedGame.rounds[roundIndex].throws[dartIndex];
      dart.targetNumber = targetNumber;
      dart.ring = ring;
      dart.rawPoints = rawPointsFor(ring, targetNumber);
    }

    const recalculated = recalculateRecordedGame(correctedGame);
    if (!recalculated) {
      form.querySelector("[data-correction-error]").textContent =
        "These changes would make the game incomplete or invalid. No corrections were saved.";
      return;
    }

    state.recordedGames[gameIndex] = recalculated;
    state.reviewingGameId = "";
    renderAll();
  }

  async function submitRecordedGame(gameId) {
    const game = state.recordedGames.find((entry) => entry.id === gameId);
    if (!game || game.submittedAt || state.submittingGameIds.has(gameId)) return;
    if (!apiEndpoint || !csrfToken) {
      setMessage(elements.gameStorageStatus, "Secure submission is available only on the protected recorder.", true);
      return;
    }
    if (!state.gameStorageWritable) {
      setMessage(elements.gameStorageStatus, "This browser cannot save the retry key. The game was not submitted.", true);
      return;
    }

    if (!game.submissionId) {
      try {
        game.submissionId = isUuid(game.id) ? game.id : makeUuid();
      } catch {
        setMessage(elements.gameStorageStatus, "A secure submission id could not be created. The game was not submitted.", true);
        return;
      }
    }

    game.submissionError = "";
    game.submissionAttempted = true;
    saveGameStorage();
    if (!state.gameStorageWritable) {
      setMessage(elements.gameStorageStatus, "The retry key could not be saved. The game was not submitted.", true);
      return;
    }
    state.reviewingGameId = "";
    state.submittingGameIds.add(gameId);
    renderAll();

    const payload = {
      submissionId: game.submissionId,
      format: game.format,
      context: game.context,
      locationName: game.locationName,
      startingScore: game.startingScore,
      doubleIn: game.doubleIn,
      doubleOut: game.doubleOut,
      players: game.players.map((player) => ({
        id: player.id,
        displayName: player.displayName,
        username: player.username,
      })),
      rounds: game.rounds.map((round) => ({
        number: round.number,
        playerId: round.player.id,
        throws: round.throws.map((dart) => ({
          dartNumber: dart.dartNumber,
          targetNumber: dart.targetNumber,
          ring: dart.ring,
        })),
      })),
      startedAt: game.startedAt,
      completedAt: game.completedAt,
    };

    try {
      const response = await fetch(apiEndpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(payload),
      });
      let result;
      try {
        result = await response.json();
      } catch {
        game.submissionError = "The server returned an unreadable response. Retry this game.";
        return;
      }
      if (!response.ok || result?.ok !== true || typeof result.gameId !== "string") {
        game.submissionError = typeof result?.error === "string"
          ? result.error
          : "The game was not confirmed by the server. Retry it.";
        if ([400, 413, 415, 422].includes(response.status)) {
          delete game.submissionId;
          game.submissionAttempted = false;
        }
        return;
      }

      game.serverGameId = result.gameId;
      game.submittedAt = result.submittedAt || new Date().toISOString();
      game.submissionError = "";
    } catch {
      game.submissionError = "The server could not be reached. Retry this game; its saved submission id is unchanged.";
    } finally {
      state.submittingGameIds.delete(gameId);
      renderAll();
    }
  }

  function renderHistory() {
    elements.visitHistory.replaceChildren();
    let totalDarts = 0;

    if (state.completedRounds.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = state.gameStarted
        ? "Completed rounds from this game will appear here."
        : "Start a game to see its rounds here.";
      elements.visitHistory.append(empty);
    } else {
      for (const round of state.completedRounds) {
        totalDarts += round.throws.length;
        const item = document.createElement("li");
        const heading = document.createElement("strong");
        const details = document.createElement("span");
        const score = document.createElement("span");
        heading.textContent = `Round ${round.number} · ${round.player.displayName} (@${round.player.username})`;
        details.className = "history-meta";
        details.textContent = roundThrowsSummary(round);
        score.className = "history-meta";
        score.textContent = `${roundSummary(round)} · ${round.throws.length} ${round.throws.length === 1 ? "dart" : "darts"}`;
        item.append(heading, details, score);
        elements.visitHistory.append(item);
      }
    }

    const roundCount = state.completedRounds.length;
    elements.sessionCount.textContent = `${roundCount} ${roundCount === 1 ? "round" : "rounds"} · ${totalDarts} ${totalDarts === 1 ? "dart" : "darts"}`;
  }

  function renderRecordedGames() {
    elements.recordedGames.replaceChildren();

    if (state.recordedGames.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-state";
      empty.textContent = "Finished games will appear here.";
      elements.recordedGames.append(empty);
    } else {
      for (const game of state.recordedGames) {
        const item = document.createElement("li");
        const details = document.createElement("details");
        details.className = "recorded-game";
        const summary = document.createElement("summary");
        const gameTitle = document.createElement("strong");
        const gameMeta = document.createElement("p");
        const rounds = document.createElement("ol");
        const reviewButton = document.createElement("button");

        const format = game.format === "x01" ? `${game.startingScore} 01` : "Cricket";
        gameTitle.textContent = `Game ${game.number} · ${format} · Winner: ${game.winner.displayName}`;
        details.open = state.reviewingGameId === game.id;
        summary.append(gameTitle);
        gameMeta.className = "recorded-game-meta";
        const location = game.locationName ? ` · ${game.locationName}` : "";
        gameMeta.textContent = `${game.context === "competitive" ? "Competitive" : "Practice"}${location} · ${game.rounds.length} ${game.rounds.length === 1 ? "round" : "rounds"} · ${new Date(game.completedAt).toLocaleString()}`;
        rounds.className = "game-round-list";

        for (const round of game.rounds) {
          const roundItem = document.createElement("li");
          const roundTitle = document.createElement("strong");
          const throws = document.createElement("span");
          const score = document.createElement("span");
          roundTitle.textContent = `Round ${round.number} · ${round.player.displayName} (@${round.player.username})`;
          throws.textContent = roundThrowsSummary(round);
          score.textContent = roundSummary(round);
          roundItem.append(roundTitle, throws, score);
          rounds.append(roundItem);
        }

        details.append(summary, gameMeta, rounds);
        if (!game.submittedAt && !game.submissionAttempted) {
          reviewButton.className = "button button-tertiary review-game-button";
          reviewButton.type = "button";
          reviewButton.dataset.reviewGame = game.id;
          reviewButton.textContent = "Review / correct throws";
          details.append(reviewButton);
        } else if (game.submittedAt) {
          const submitted = document.createElement("p");
          submitted.className = "status-message";
          submitted.textContent = "Submitted to the protected server; local corrections are locked.";
          details.append(submitted);
        } else {
          const pending = document.createElement("p");
          pending.className = "status-message";
          pending.textContent = "Submission is not confirmed. Retry this game before making local corrections.";
          details.append(pending);
        }
        if (state.reviewingGameId === game.id && !game.submittedAt && !game.submissionAttempted) {
          details.append(makeCorrectionForm(game));
        }
        if (apiEndpoint && !game.submittedAt) {
          const submitButton = document.createElement("button");
          submitButton.className = "button button-primary";
          submitButton.type = "button";
          submitButton.dataset.submitGame = game.id;
          submitButton.disabled = state.submittingGameIds.has(game.id);
          submitButton.textContent = submitButton.disabled ? "Submitting..." : "Submit game securely";
          details.append(submitButton);
        }
        if (apiEndpoint && game.submissionError) {
          const submissionError = document.createElement("p");
          submissionError.className = "status-message is-error";
          submissionError.setAttribute("role", "alert");
          submissionError.textContent = game.submissionError;
          details.append(submissionError);
        }
        item.append(details);
        elements.recordedGames.append(item);
      }
    }

    const gameCount = state.recordedGames.length;
    elements.recordedGamesCount.textContent = `${gameCount} ${gameCount === 1 ? "game" : "games"}`;
  }

  function renderAll() {
    elements.entryLayout.hidden = !state.gameStarted;
    elements.currentGameRoundsPanel.hidden = !state.gameStarted;
    renderPlayers();
    renderLocations();
    renderTargets();
    renderScoreboard();
    renderRound();
    renderHistory();
    renderRecordedGames();
    saveGameStorage();
    setMessage(elements.gameStorageStatus, state.gameStorageIssue, Boolean(state.gameStorageIssue));
  }

  state.playerDirectory = loadPlayerDirectory();
  state.locations = loadLocationDirectory();
  const savedGameStorage = loadGameStorage();
  if (savedGameStorage) {
    state.recordedGames = savedGameStorage.recordedGames;
    restoreCurrentGame(savedGameStorage.current);
  }
  elements.playerForm.addEventListener("submit", addPlayer);
  elements.locationForm.addEventListener("submit", addLocation);
  elements.addExistingPlayer.addEventListener("click", addExistingPlayer);
  elements.activePlayer.addEventListener("change", (event) => {
    state.activePlayerId = event.target.value;
    state.selectedNumber = null;
    calculateCurrentRound();
    renderAll();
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
  elements.nextRoundButton.addEventListener("click", finishRound);
  elements.startGameButton.addEventListener("click", startGame);
  elements.recordedGames.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const submitButton = event.target.closest("[data-submit-game]");
    if (submitButton) {
      void submitRecordedGame(submitButton.dataset.submitGame);
      return;
    }
    const reviewButton = event.target.closest("[data-review-game]");
    if (reviewButton) {
      state.reviewingGameId = reviewButton.dataset.reviewGame;
      renderRecordedGames();
      return;
    }

    const cancelButton = event.target.closest("[data-cancel-correction]");
    if (cancelButton) {
      state.reviewingGameId = "";
      renderRecordedGames();
    }
  });
  elements.recordedGames.addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLSelectElement)
      || !event.target.matches("[data-correction-ring]")
      || NUMBERED_RINGS.includes(event.target.value)) {
      return;
    }

    const targetSelect = elements.recordedGames.querySelector(
      `[data-correction-target][data-round-index="${event.target.dataset.roundIndex}"][data-dart-index="${event.target.dataset.dartIndex}"]`,
    );
    if (targetSelect) targetSelect.value = "";
  });
  elements.recordedGames.addEventListener("submit", (event) => {
    if (!(event.target instanceof HTMLFormElement)
      || !event.target.matches("[data-correction-form]")) {
      return;
    }

    event.preventDefault();
    saveGameCorrections(event.target);
  });
  elements.locationName.addEventListener("change", renderScoreboard);
  [elements.startingScore, elements.doubleIn, elements.doubleOut].forEach((control) => {
    control.addEventListener("change", () => {
      if (!isRecordingStarted()) {
        resetPlayerScores();
        renderAll();
      }
    });
  });

  renderAll();
})();
