(() => {
  const PLAYER_STORAGE_KEY = "dartsAnalytics.players.v1";
  const LOCATION_STORAGE_KEY = "dartsAnalytics.locations.v1";
  const GAME_STORAGE_KEY = "dartsAnalytics.games.v1";
  const GAME_STORAGE_VERSION = 1;
  const apiEndpoint = document.querySelector('meta[name="darts-api-url"]')?.content ?? "";
  const directoryEndpoint = document.querySelector('meta[name="darts-directory-url"]')?.content ?? "";
  const csrfToken = document.querySelector('meta[name="darts-csrf-token"]')?.content ?? "";
  const CRICKET_TARGETS = ["20", "19", "18", "17", "16", "15", "bull"];
  const CRICKET_MARK_SYMBOLS = ["", "/", "X"];
  const TARGET_GROUPS = [[20, 19, 18, 17, 16, 15], [14, 13, 12, 11, 10], [9, 8, 7, 6, 5], [4, 3, 2, 1]];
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
    localPlayerDirectory: [],
    directoryWritable: true,
    locations: [],
    localLocations: [],
    locationsWritable: true,
    directoryReady: false,
    directoryBusy: false,
    teamSubmissionVersion: 0,
    activePlayerId: "",
    teamMode: false,
    teamCount: 2,
    teamAssignments: {},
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
    x01Scores: {},
    x01Opened: {},
    cricketMarks: {},
    cricketScores: {},
    currentRoundResult: null,
    targetGroup: 0,
    recapGameId: "",
  };

  const elements = {
    playerForm: document.querySelector("#player-form"),
    displayName: document.querySelector("#display-name"),
    username: document.querySelector("#username"),
    playerMessage: document.querySelector("#player-message"),
    directoryControls: document.querySelector("#shared-directory-controls"),
    directoryMessage: document.querySelector("#directory-message"),
    refreshDirectory: document.querySelector("#refresh-directory"),
    playerDirectoryHelp: document.querySelector("#player-directory-help"),
    localPlayersDetails: document.querySelector("#local-players-details"),
    localPlayersList: document.querySelector("#local-players-list"),
    localLocationsDetails: document.querySelector("#local-locations-details"),
    localLocationsList: document.querySelector("#local-locations-list"),
    locationForm: document.querySelector("#location-form"),
    newLocationName: document.querySelector("#new-location-name"),
    locationMessage: document.querySelector("#location-message"),
    savedPlayer: document.querySelector("#saved-player"),
    addExistingPlayer: document.querySelector("#add-existing-player"),
    activePlayer: document.querySelector("#active-player"),
    playerCount: document.querySelector("#player-count"),
    teamSetup: document.querySelector("#team-setup"),
    teamMode: document.querySelector("#team-mode"),
    teamAssignment: document.querySelector("#team-assignment"),
    teamCount: document.querySelector("#team-count"),
    teamPlayers: document.querySelector("#team-players"),
    teamMessage: document.querySelector("#team-message"),
    x01Tab: document.querySelector("#x01-tab"),
    ladderTab: document.querySelector("#ladder-tab"),
    ladderRules: document.querySelector("#ladder-rules"),
    cricketTab: document.querySelector("#cricket-tab"),
    x01Settings: document.querySelector("#x01-settings"),
    startingScore: document.querySelector("#starting-score"),
    doubleIn: document.querySelector("#double-in"),
    doubleOut: document.querySelector("#double-out"),
    doubleBull: document.querySelector("#double-bull"),
    doubleBullHelp: document.querySelector("#double-bull-help"),
    gameContext: document.querySelector("#game-context"),
    locationName: document.querySelector("#location-name"),
    targetGrid: document.querySelector("#target-grid"),
    targetGroups: document.querySelector("#target-groups"),
    entryInstructions: document.querySelector("#entry-instructions"),
    entryMessage: document.querySelector("#entry-message"),
    scoreboardTitle: document.querySelector("#scoreboard-title"),
    scoreboardDescription: document.querySelector("#scoreboard-description"),
    scoreboardContent: document.querySelector("#scoreboard-content"),
    scoreboardPanel: document.querySelector("#scoreboard-panel"),
    gameControls: document.querySelector("#game-controls"),
    gameDetails: document.querySelector("#game-details"),
    activeGameDetails: document.querySelector("#active-game-details"),
    gameSettingsSummary: document.querySelector("#game-settings-summary"),
    activeScoreboard: document.querySelector("#active-scoreboard"),
    activeGameControls: document.querySelector("#active-game-controls"),
    activeGameHistory: document.querySelector("#active-game-history"),
    compactScoreLabel: document.querySelector("#compact-score-label"),
    compactScoreValue: document.querySelector("#compact-score-value"),
    compactCricketMarks: document.querySelector("#compact-cricket-marks"),
    locationSummary: document.querySelector("#location-summary"),
    startGameButton: document.querySelector("#start-game-button"),
    cancelGameButton: document.querySelector("#cancel-game-button"),
    finish121Button: document.querySelector("#finish-121-button"),
    cancelGameDialog: document.querySelector("#cancel-game-dialog"),
    cancelGameMessage: document.querySelector("#cancel-game-message"),
    keepUnfinishedGame: document.querySelector("#keep-unfinished-game"),
    discardGame: document.querySelector("#discard-game"),
    continueGame: document.querySelector("#continue-game"),
    undoRoundDialog: document.querySelector("#undo-round-dialog"),
    confirmUndoRound: document.querySelector("#confirm-undo-round"),
    cancelUndoRound: document.querySelector("#cancel-undo-round"),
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
    recordedGamesTitle: document.querySelector("#recorded-games-title"),
    recordedGamesCount: document.querySelector("#recorded-games-count"),
    newGameButton: document.querySelector("#new-game-button"),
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

  function validTeams(game) {
    if (game.teams === undefined) return true;
    if (game.format === "121" || !Array.isArray(game.teams)
      || game.teams.length < 2 || game.teams.length > game.players.length) return false;
    const numbers = new Set();
    const members = new Set();
    for (const team of game.teams) {
      if (!team || typeof team !== "object"
        || !Number.isInteger(team.number) || team.number < 1 || team.number > game.teams.length
        || numbers.has(team.number) || !Array.isArray(team.playerIds) || team.playerIds.length === 0) return false;
      numbers.add(team.number);
      for (const id of team.playerIds) {
        if (typeof id !== "string" || members.has(id) || !game.players.some((player) => player.id === id)) return false;
        members.add(id);
      }
    }
    return members.size === game.players.length;
  }

  function teamForPlayer(game, playerId) {
    return game?.teams?.find((team) => team.playerIds.includes(playerId)) ?? null;
  }

  function teammates(game, playerId) {
    return teamForPlayer(game, playerId)?.playerIds ?? [playerId];
  }

  function expectedTeamPlayer(game, roundIndex) {
    const team = game.teams[roundIndex % game.teams.length];
    return team.playerIds[Math.floor(roundIndex / game.teams.length) % team.playerIds.length];
  }

  function isValidStoredGameSettings(game) {
    if (!game || typeof game !== "object"
      || typeof game.id !== "string"
      || !["x01", "121", "cricket"].includes(game.format)
      || !["practice", "competitive"].includes(game.context)
      || typeof game.locationName !== "string"
      || !Array.isArray(game.players)
      || game.players.length === 0
      || !game.players.every(isSavedPlayer)
      || !hasUniquePlayerIds(game.players)
      || !validTeams(game)
      || typeof game.startedAt !== "string"
      || (game.doubleBull !== undefined && typeof game.doubleBull !== "boolean")
      || (game.singleBull50 !== undefined && typeof game.singleBull50 !== "boolean")
      || (game.singleBull50 === true && game.doubleBull !== false)
      || (game.doubleBull === false && (game.format !== "x01" || game.doubleIn || game.doubleOut))) {
      return false;
    }

    if (game.format === "121") {
      return game.context === "practice" && game.startingScore === 121
        && game.doubleIn === false && game.doubleOut === true;
    }
    return game.format === "x01"
      ? [301, 501, 701].includes(game.startingScore)
        && typeof game.doubleIn === "boolean"
        && typeof game.doubleOut === "boolean"
      : game.startingScore === null
        && game.doubleIn === null
        && game.doubleOut === null;
  }

  function isValidStoredThrow(dart, expectedNumber) {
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
      && round.throws.every((dart, index) => isValidStoredThrow(dart, index + 1))
      && typeof round.creditedPoints === "number"
      && typeof round.marksEarned === "number"
      && typeof round.bust === "boolean"
      && typeof round.won === "boolean";
  }

  function isValidStoredGame(game) {
    const unfinished = game?.unfinished === true;
    return isValidStoredGameSettings(game)
      && Number.isInteger(game.number)
      && game.number > 0
      && (game.unfinished === undefined || typeof game.unfinished === "boolean")
      && Array.isArray(game.rounds)
      && game.rounds.every((round, index) => (
        isValidStoredRound(round, game, index + 1)
        && (!game.teams || round.player.id === expectedTeamPlayer(game, index))
      ))
      && (game.format === "121" ? game.winner === null : unfinished
        ? game.winner === null && game.rounds.every((round) => !round.won)
        : game.rounds.length > 0
          && isSavedPlayer(game.winner)
          && game.players.some((player) => player.id === game.winner.id)
          && game.rounds[game.rounds.length - 1].won
          && game.winner.id === game.rounds[game.rounds.length - 1].player.id)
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
        && (!current.currentGame.teams || round.player.id === expectedTeamPlayer(current.currentGame, index))
      ))
      || current.completedRounds.length !== current.roundNumber - 1
      || (current.currentGame.teams
        && current.activePlayerId !== expectedTeamPlayer(current.currentGame, current.completedRounds.length))
      || !Array.isArray(current.currentThrows)
      || current.currentThrows.length > 3
      || !current.currentThrows.every((dart, index) => (
        isValidStoredThrow(dart, index + 1)
      ))) {
      return false;
    }

    if (current.format !== "cricket") {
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
    elements.startingScore.value = String(current.currentGame.startingScore ?? 501);
    elements.doubleIn.value = String(current.currentGame.doubleIn ?? false);
    elements.doubleOut.value = String(current.currentGame.doubleOut ?? true);
    elements.doubleBull.value = String(current.currentGame.doubleBull ?? true);
    elements.gameContext.value = current.currentGame.context;
    elements.x01Tab.classList.toggle("is-active", state.format === "x01");
    elements.ladderTab.classList.toggle("is-active", state.format === "121");
    elements.cricketTab.classList.toggle("is-active", state.format === "cricket");
    elements.x01Tab.setAttribute("aria-pressed", String(state.format === "x01"));
    elements.ladderTab.setAttribute("aria-pressed", String(state.format === "121"));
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

  function renderLocalImports() {
    if (!directoryEndpoint) return;
    const players = state.localPlayerDirectory.filter((local) => (
      !state.playerDirectory.some((shared) => shared.username === local.username)
    ));
    const locations = state.localLocations.filter((local) => (
      !state.locations.some((shared) => shared.toLowerCase() === local.toLowerCase())
    ));
    const renderList = (container, entries, label, share) => {
      container.replaceChildren();
      if (entries.length === 0) {
        const empty = document.createElement("p");
        empty.className = "field-help";
        empty.textContent = "No unshared entries found on this browser.";
        container.append(empty);
        return;
      }
      for (const entry of entries) {
        const row = document.createElement("div");
        row.className = "directory-import-row";
        const name = document.createElement("span");
        name.textContent = label(entry);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "button button-secondary";
        button.textContent = "Share";
        button.setAttribute("aria-label", `Share ${label(entry)}`);
        button.disabled = state.gameStarted || state.directoryBusy || !state.directoryReady;
        button.addEventListener("click", () => void share(entry));
        row.append(name, button);
        container.append(row);
      }
    };
    renderList(elements.localPlayersList, players, (player) => `${player.displayName} (@${player.username})`,
      (player) => updateDirectory({ kind: "player", displayName: player.displayName, username: player.username }));
    renderList(elements.localLocationsList, locations, (location) => location,
      (location) => updateDirectory({ kind: "location", name: location }));
  }

  async function updateDirectory(entry = null) {
    if (!directoryEndpoint || state.directoryBusy || (entry && state.gameStarted)) return false;
    state.directoryBusy = true;
    setMessage(elements.directoryMessage, entry ? "Saving to the shared directory..." : "Loading shared lists...");
    updateEntryControls();
    renderLocalImports();
    try {
      const options = entry ? {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify(entry),
      } : {};
      const response = await fetch(directoryEndpoint, { ...options, credentials: "same-origin", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "The shared directory request failed.");
      if (!data.ok || !Array.isArray(data.players) || !data.players.every((player) => isSavedPlayer(player) && isUuid(player.id))
        || !Array.isArray(data.locations) || !data.locations.every((location) => typeof location === "string" && location.trim() && location.length <= 120)) {
        throw new Error("The shared directory returned invalid data.");
      }
      state.playerDirectory = data.players;
      state.locations = data.locations;
      state.directoryReady = true;
      state.teamSubmissionVersion = data.teamSubmissionVersion === 1 ? 1 : 0;
      setMessage(elements.directoryMessage, entry ? "Saved to the shared directory." : "Shared lists are up to date.");
      renderAll();
      return true;
    } catch (error) {
      state.directoryReady = false;
      state.teamSubmissionVersion = 0;
      const detail = error instanceof Error ? error.message : "The server could not be reached.";
      setMessage(elements.directoryMessage, `${detail} Refresh the shared lists before trying again.`, true);
      if (state.gameStarted) {
        setMessage(elements.entryMessage, `Shared lists: ${detail} Your active game is still available.`, true);
      }
      return false;
    } finally {
      state.directoryBusy = false;
      updateEntryControls();
      renderLocalImports();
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

    if (state.gameStarted && selectedLocation && !state.locations.includes(selectedLocation)) {
      const option = document.createElement("option");
      option.value = selectedLocation;
      option.textContent = selectedLocation;
      elements.locationName.append(option);
    }
    elements.locationName.value = state.locations.includes(selectedLocation) || state.gameStarted
      ? selectedLocation : "";
  }

  async function addLocation(event) {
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

    if (directoryEndpoint) {
      if (!state.directoryReady || !await updateDirectory({ kind: "location", name })) return;
      const saved = state.locations.find((location) => location.toLowerCase() === name.toLowerCase());
      if (!saved) {
        setMessage(elements.locationMessage, "The saved location was not returned by the server. Refresh the shared lists.", true);
        return;
      }
      elements.locationName.value = saved;
      elements.locationForm.reset();
      elements.locationForm.closest("details").open = false;
      setMessage(elements.locationMessage, `${saved} saved and selected for this game.`);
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
    return state.format === "121" ? 121 : Number(elements.startingScore.value);
  }

  function doubleInEnabled() {
    return state.format !== "121" && elements.doubleIn.value === "true";
  }

  function doubleOutEnabled() {
    return state.format === "121" || elements.doubleOut.value === "true";
  }

  function resetPlayerScores() {
    state.x01Scores = {};
    state.x01Opened = {};
    state.cricketMarks = {};
    state.cricketScores = {};

    for (const player of state.players) {
      if (state.format !== "cricket") {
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

  async function addPlayer(event) {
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

    if (directoryEndpoint) {
      if (!state.directoryReady || !await updateDirectory({ kind: "player", displayName, username })) return;
      const sharedPlayer = state.playerDirectory.find((player) => player.username === username);
      if (!sharedPlayer) {
        setMessage(elements.playerMessage, "The saved player was not returned by the server. Refresh the shared lists.", true);
        return;
      }
      elements.playerForm.reset();
      if (addPlayerToGame(sharedPlayer)) setMessage(elements.playerMessage, `${displayName} saved and added to this game.`);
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
      placeholder.textContent = directoryEndpoint ? "No shared players available" : "No saved players in this browser";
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
    renderTeamSetup();
    updateEntryControls();
  }

  function teamSetupValid() {
    if (!state.teamMode || state.format === "121") return true;
    const assignments = state.players.map((player) => state.teamAssignments[player.id]);
    return state.players.length >= 2 && state.players.length <= 32 && assignments.every((number) => (
      Number.isInteger(number) && number >= 1 && number <= state.teamCount
    )) && Array.from({ length: state.teamCount }, (_, index) => index + 1)
      .every((number) => assignments.includes(number));
  }

  function renderTeamSetup() {
    elements.teamSetup.hidden = state.format === "121" || state.players.length < 2;
    elements.teamMode.value = state.teamMode ? "teams" : "individual";
    elements.teamMode.disabled = state.gameStarted;
    elements.teamAssignment.hidden = !state.teamMode;
    if (!state.teamMode || elements.teamSetup.hidden) return;
    state.teamCount = Math.min(Math.max(2, state.teamCount), state.players.length);
    elements.teamCount.replaceChildren();
    for (let number = 2; number <= Math.min(state.players.length, 32); number++) {
      const option = document.createElement("option");
      option.value = String(number);
      option.textContent = String(number);
      elements.teamCount.append(option);
    }
    elements.teamCount.value = String(state.teamCount);
    elements.teamCount.disabled = state.gameStarted;
    elements.teamPlayers.replaceChildren();
    for (const player of state.players) {
      const label = document.createElement("label");
      label.textContent = `${player.displayName} (@${player.username})`;
      const select = document.createElement("select");
      select.dataset.teamPlayer = player.id;
      select.disabled = state.gameStarted;
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose a team";
      select.append(placeholder);
      for (let number = 1; number <= state.teamCount; number++) {
        const option = document.createElement("option");
        option.value = String(number);
        option.textContent = `Team ${number}`;
        select.append(option);
      }
      select.value = String(state.teamAssignments[player.id] ?? "");
      label.append(select);
      elements.teamPlayers.append(label);
    }
    setMessage(elements.teamMessage, state.players.length > 32 ? "Team games support at most 32 players."
      : teamSetupValid() ? "" : "Assign every player and fill every team.", !teamSetupValid());
  }

  function updateEntryControls() {
    const gameStarted = isRecordingStarted();
    const result = state.currentRoundResult;
    const roundEnded = result?.bust || result?.won || state.currentThrows.length >= 3;
    const noPlayer = state.players.length === 0;

    const directoryUnavailable = Boolean(directoryEndpoint) && (!state.directoryReady || state.directoryBusy);
    elements.savedPlayer.disabled = gameStarted || directoryUnavailable || state.playerDirectory.length === 0;
    elements.addExistingPlayer.disabled = gameStarted || directoryUnavailable || state.playerDirectory.length === 0;
    elements.activePlayer.disabled = gameStarted || noPlayer;
    elements.x01Tab.disabled = gameStarted;
    elements.ladderTab.disabled = gameStarted;
    elements.cricketTab.disabled = gameStarted;
    if (state.format === "121") elements.gameContext.value = "practice";
    elements.gameContext.disabled = gameStarted || state.format === "121";
    elements.locationName.disabled = gameStarted || directoryUnavailable;
    elements.startingScore.disabled = gameStarted;
    elements.doubleIn.disabled = gameStarted;
    elements.doubleOut.disabled = gameStarted;
    const bullRequired = state.format !== "x01" || doubleInEnabled() || doubleOutEnabled();
    if (bullRequired) elements.doubleBull.value = "true";
    elements.doubleBull.disabled = gameStarted || bullRequired;
    elements.doubleBullHelp.textContent = gameStarted && state.currentGame?.doubleBull === false
      && state.currentGame.singleBull50 !== true
      ? "This saved game uses the previous single-bull rule: both areas score 25."
      : "Double bull is required for Cricket, 121, and double-in or double-out games.";
    elements.playerForm.querySelectorAll("input, button").forEach((control) => {
      control.disabled = gameStarted || directoryUnavailable;
    });
    elements.locationForm.querySelectorAll("input, button").forEach((control) => {
      control.disabled = gameStarted || directoryUnavailable;
    });

    elements.targetGrid.querySelectorAll("button").forEach((button) => {
      button.disabled = !gameStarted || noPlayer || roundEnded;
    });
    document.querySelectorAll(".quick-button").forEach((button) => {
      button.disabled = noPlayer || !gameStarted || roundEnded;
    });
    elements.startGameButton.disabled = gameStarted || noPlayer || directoryUnavailable || !teamSetupValid();
    elements.refreshDirectory.disabled = state.directoryBusy;
    elements.startGameButton.textContent = gameStarted ? "Game in progress" : "Start game";
    elements.cancelGameButton.hidden = !gameStarted;
    elements.finish121Button.hidden = !gameStarted || state.format !== "121";
    elements.undoButton.disabled = !gameStarted || state.currentThrows.length === 0;

    const canFinishRound = state.currentThrows.length > 0
      && (roundEnded || state.currentThrows.length >= 3)
      && gameStarted;
    elements.nextRoundButton.disabled = !canFinishRound;
    const finished121 = state.format === "121" && result?.won && state.currentGame
      && progress121(state.currentGame, state.completedRounds)[state.activePlayerId].target === 170;
    elements.nextRoundButton.textContent = result?.won && (state.format !== "121" || finished121)
      ? "Finish game" : "Confirm round";
  }

  function renderTargets() {
    const focusedButton = document.activeElement?.closest("#target-grid button");
    const focusedRing = focusedButton?.dataset.ring;
    const focusedNumber = focusedButton?.dataset.number;
    elements.targetGrid.replaceChildren();
    elements.targetGroups.querySelectorAll("button").forEach((button) => {
      button.setAttribute("aria-pressed", String(Number(button.dataset.group) === state.targetGroup));
    });
    const targets = TARGET_GROUPS[state.targetGroup];
    elements.targetGrid.append(document.createElement("span"));
    for (let column = 0; column < 6; column++) {
      const heading = document.createElement("span");
      heading.className = "throw-grid-target";
      if (targets[column] !== undefined) {
        heading.textContent = String(targets[column]);
        if (state.format === "cricket" && targets[column] < 15) heading.classList.add("is-cricket-miss");
      }
      elements.targetGrid.append(heading);
    }
    for (const [ring, label] of [
      ["single_inner", "Inner single"], ["single_outer", "Outer single"],
      ["double", "Double"], ["triple", "Triple"],
    ]) {
      const heading = document.createElement("span");
      heading.className = "throw-grid-ring";
      heading.textContent = label;
      elements.targetGrid.append(heading);
      for (let column = 0; column < 6; column++) {
        const target = targets[column];
        if (target === undefined) {
          elements.targetGrid.append(document.createElement("span"));
          continue;
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "throw-grid-button";
        button.textContent = "○";
        const cricketMiss = state.format === "cricket" && target < 15;
        button.setAttribute("aria-label", `${label} ${target}${cricketMiss ? ", Cricket miss" : ""}`);
        button.dataset.ring = ring;
        button.dataset.number = String(target);
        button.addEventListener("click", () => recordThrow(ring, target));
        elements.targetGrid.append(button);
      }
    }
    elements.entryInstructions.textContent = state.format === "cricket" && state.targetGroup > 0
      ? "1–14 are Cricket misses" : "One tap per dart";
    document.querySelectorAll(".quick-button[data-ring$='bull']").forEach((button) => {
      const ring = button.dataset.ring;
      const game = state.currentGame ?? { doubleBull: elements.doubleBull.value === "true", singleBull50: true };
      const value = state.format === "cricket"
        ? ring === "inner_bull" ? "2 marks" : "1 mark"
        : `${pointsForGame({ ring, rawPoints: rawPointsFor(ring, null) }, game)} points`;
      button.setAttribute("aria-label", `${RING_LABELS[ring]}, ${value}`);
    });

    elements.x01Settings.hidden = state.format !== "x01";
    elements.ladderRules.hidden = state.format !== "121";
    updateEntryControls();
    if (focusedRing) {
      const buttons = elements.targetGrid.querySelectorAll("button");
      const replacement = [...buttons].find((button) => (
        button.dataset.ring === focusedRing && button.dataset.number === focusedNumber
      ));
      if (replacement && !replacement.disabled) replacement.focus({ preventScroll: true });
    }
  }

  function setFormat(format) {
    if (isRecordingStarted()) {
      setMessage(elements.entryMessage, "Start a new game before changing game format.", true);
      return;
    }

    state.format = format;
    resetPlayerScores();
    elements.x01Tab.classList.toggle("is-active", format === "x01");
    elements.ladderTab.classList.toggle("is-active", format === "121");
    elements.cricketTab.classList.toggle("is-active", format === "cricket");
    elements.x01Tab.setAttribute("aria-pressed", String(format === "x01"));
    elements.ladderTab.setAttribute("aria-pressed", String(format === "121"));
    elements.cricketTab.setAttribute("aria-pressed", String(format === "cricket"));
    renderAll();
    setMessage(elements.entryMessage, "");
  }

  function handleFormatKeydown(event) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();

    const tabs = [elements.x01Tab, elements.ladderTab, elements.cricketTab];
    const formats = ["x01", "121", "cricket"];
    const current = tabs.indexOf(event.currentTarget);
    const index = event.key === "Home" ? 0 : event.key === "End" ? 2
      : Math.max(0, Math.min(2, current + (event.key === "ArrowRight" ? 1 : -1)));
    const format = formats[index];
    const tab = tabs[index];
    setFormat(format);
    tab.focus();
  }

  function rawPointsFor(ring, number) {
    const value = POINT_MULTIPLIERS[ring];
    return value === null ? null : number === null ? value : number * value;
  }

  function pointsForGame(dart, game) {
    if (game.doubleBull === false && (dart.ring === "inner_bull" || dart.ring === "outer_bull")) {
      return game.singleBull50 === true ? 50 : 25;
    }
    return dart.rawPoints;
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
    if (!Object.prototype.hasOwnProperty.call(POINT_MULTIPLIERS, ring)) return;

    const throwRecord = {
      id: makeId(),
      dartNumber: state.currentThrows.length + 1,
      targetNumber: number,
      ring,
      rawPoints: rawPointsFor(ring, number),
    };
    state.currentThrows.push(throwRecord);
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
        points = pointsForGame(dart, game) ?? 0;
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

  function initial121Progress(players) {
    return Object.fromEntries(players.map((player) => [player.id, {
      target: 121, floor: 121, remaining: 121, visits: 0, checkouts: 0, finished: false,
    }]));
  }

  function advance121(progress, result, completeRound) {
    progress.remaining = result.scoreAfter;
    if (!completeRound) return;
    progress.visits += 1;
    if (result.won) {
      progress.checkouts += 1;
      if (progress.visits === 1) progress.floor = progress.target;
      if (progress.target === 170) {
        progress.finished = true;
      } else {
        progress.target += 1;
      }
      progress.remaining = progress.target;
      progress.visits = 0;
    } else if (progress.visits === 3) {
      progress.target = Math.max(progress.floor, progress.target - 1);
      progress.remaining = progress.target;
      progress.visits = 0;
    }
  }

  function progress121(game, rounds) {
    const progress = initial121Progress(game.players);
    for (const round of rounds) {
      const player = progress[round.player.id];
      const result = calculateX01Throws(round.throws, player.remaining, true, game);
      advance121(player, result, result.won || result.bust || round.throws.length === 3);
    }
    return progress;
  }

  function calculateX01Round() {
    const player = getActivePlayer();
    if (!player || !state.currentGame) return null;

    return calculateX01Throws(
      state.currentThrows,
      state.format === "121"
        ? progress121(state.currentGame, state.completedRounds)[player.id].remaining
        : state.x01Scores[player.id] ?? state.currentGame.startingScore,
      state.x01Opened[player.id] ?? !state.currentGame.doubleIn,
      state.currentGame,
    );
  }

  function cricketTargetFor(dart) {
    if (dart.ring === "outer_bull" || dart.ring === "inner_bull") return "bull";
    return dart.targetNumber >= 15 && dart.targetNumber <= 20 ? String(dart.targetNumber) : null;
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
    const ownTeam = teamForPlayer(game, player.id);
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
          opponent.id !== player.id
          && (!ownTeam || !ownTeam.playerIds.includes(opponent.id))
          && marks[opponent.id][target] < 3
        ));
        creditedMarks = Math.min(hitMarks, Math.max(0, 3 - currentMarks));
        const excessMarks = hitMarks - creditedMarks;
        marks[player.id][target] = Math.min(3, currentMarks + hitMarks);
        if (opponentsOpen || soloPractice) points = excessMarks * cricketTargetValue(target);
        scores[player.id] = (scores[player.id] ?? 0) + points;
        for (const memberId of teammates(game, player.id)) {
          marks[memberId] = { ...marks[player.id] };
          scores[memberId] = scores[player.id];
        }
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
      : state.format !== "cricket" ? calculateX01Round() : calculateCricketRound();
  }

  function renderScoreboard() {
    elements.scoreboardContent.replaceChildren();
    elements.scoreboardTitle.textContent = state.format === "121" ? "121 scoreboard"
      : state.format === "x01" ? "01 scoreboard" : "Cricket scoreboard";
    elements.scoreboardDescription.textContent = !state.gameStarted
      ? state.players.length > 0
        ? "Review the setup, then select Start game to lock players and rules."
        : "Add players and choose the game setup, then select Start game."
      : state.format === "121"
        ? "Nine darts per target · first-round checkout locks the floor · double-out"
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

    const scoreboardPlayers = state.currentGame?.teams
      ? state.currentGame.teams.map((team) => state.players.find((player) => player.id === team.playerIds[0]))
      : state.players;
    const table = document.createElement("table");
    table.className = "scoreboard-table";
    const caption = document.createElement("caption");
    caption.textContent = state.format !== "cricket"
      ? `Current remaining score for each ${state.currentGame?.teams ? "team" : "player"}`
      : `Cricket marks out of three and cumulative points by ${state.currentGame?.teams ? "team" : "player"}`;
    table.append(caption);

    const head = document.createElement("thead");
    const headerRow = document.createElement("tr");
    const firstHeader = document.createElement("th");
    firstHeader.scope = "col";
    firstHeader.textContent = state.format !== "cricket" ? state.currentGame?.teams ? "Team" : "Player" : "Target";
    headerRow.append(firstHeader);

    if (state.format !== "cricket") {
      const ladder = state.format === "121" && state.currentGame
        ? progress121(state.currentGame, state.completedRounds) : null;
      const scoreHeader = document.createElement("th");
      scoreHeader.scope = "col";
      scoreHeader.textContent = "Remaining";
      headerRow.append(scoreHeader);
      const statusHeader = document.createElement("th");
      statusHeader.scope = "col";
      statusHeader.textContent = "Status";
      headerRow.append(statusHeader);
      head.append(headerRow);
      table.append(head);
      const body = document.createElement("tbody");

      for (const player of scoreboardPlayers) {
        const row = document.createElement("tr");
        const name = document.createElement("th");
        name.scope = "row";
        const team = teamForPlayer(state.currentGame, player.id);
        name.textContent = team ? `Team ${team.number}` : `${player.displayName} (@${player.username})`;
        const scoreCell = document.createElement("td");
        let score = ladder ? ladder[player.id].remaining : state.x01Scores[player.id] ?? startingScore();
        const isActive = teammates(state.currentGame, player.id).includes(state.activePlayerId);
        if (isActive && state.currentRoundResult) {
          score = state.currentRoundResult.scoreAfter;
        }
        scoreCell.className = "score-cell";
        scoreCell.textContent = String(score);
        const statusCell = document.createElement("td");
        if (ladder) {
          const progress = ladder[player.id];
          statusCell.textContent = `Target ${progress.target} · floor ${progress.floor} · round ${progress.visits + 1} of 3 · ${progress.checkouts} checkouts`;
        } else if (state.currentRoundResult?.won && isActive) {
          statusCell.textContent = "Winner";
        } else {
          const opened = isActive && state.currentRoundResult
            ? state.currentRoundResult.opened
            : state.x01Opened[player.id];
          statusCell.textContent = state.format === "x01" && doubleInEnabled() && !opened ? "Not in" : "";
        }
        row.append(name, scoreCell, statusCell);
        body.append(row);
      }
      table.append(body);
    } else {
      for (const player of scoreboardPlayers) {
        const th = document.createElement("th");
        th.scope = "col";
        const team = teamForPlayer(state.currentGame, player.id);
        th.textContent = team ? `Team ${team.number}` : player.displayName;
        headerRow.append(th);
      }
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
        for (const player of scoreboardPlayers) {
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
      for (const player of scoreboardPlayers) {
        const pointsCell = document.createElement("td");
        pointsCell.textContent = String(projectedScores[player.id] ?? 0);
        if (state.currentRoundResult?.won
          && teammates(state.currentGame, player.id).includes(state.activePlayerId)) pointsCell.textContent += " · Winner";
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
      ? `${player.displayName} (@${player.username})${teamForPlayer(state.currentGame, player.id) ? ` · Team ${teamForPlayer(state.currentGame, player.id).number}` : ""}`
      : "No player selected";
    const nextDart = Math.min(state.currentThrows.length + 1, 3);
    elements.dartCount.textContent = state.currentRoundResult?.bust
      ? "BUST"
      : state.currentRoundResult?.won
        ? "CHECKOUT"
        : `Dart ${nextDart} of 3`;
    elements.currentThrows.replaceChildren();

    for (let index = 0; index < 3; index++) {
      const dart = state.currentThrows[index];
      if (!dart) {
        const empty = document.createElement("li");
        empty.className = "empty-state";
        empty.textContent = `Dart ${index + 1} · —`;
        elements.currentThrows.append(empty);
      } else {
        const item = document.createElement("li");
        const label = document.createElement("span");
        const points = document.createElement("span");
        label.className = "throw-label";
        points.className = "throw-points";
        const shortRing = {
          single_inner: "Inner", single_outer: "Outer", double: "D", triple: "T",
          inner_bull: "Inner bull", outer_bull: "Outer bull", miss: "Miss", bounce_out: "Bounce",
        }[dart.ring];
        label.textContent = dart.targetNumber === null ? shortRing
          : dart.ring === "double" || dart.ring === "triple" ? `${shortRing}${dart.targetNumber}`
            : `${shortRing} ${dart.targetNumber}`;
        if (state.format === "cricket") {
          const dartResult = state.currentRoundResult?.dartResults[index];
          const cricketMiss = dart.targetNumber !== null && cricketTargetFor(dart) === null;
          points.textContent = cricketMiss
            ? "0 marks · miss"
            : `${dartResult?.marks ?? 0} ${dartResult?.marks === 1 ? "mark" : "marks"} · +${dartResult?.points ?? 0}`;
          if (cricketMiss) item.setAttribute("aria-label", `${label.textContent}, Cricket miss, 0 marks`);
        } else {
          const result = state.currentRoundResult;
          const uncredited = result?.bust || (doubleInEnabled()
            && !result?.openedBefore
            && !state.currentThrows.slice(0, index + 1).some((entry) => isDouble(entry.ring)));
          const pointsValue = pointsForGame(dart, state.currentGame);
          points.textContent = uncredited
            ? `${dart.rawPoints ?? 0} raw · 0 credited`
            : `${pointsValue ?? 0} ${pointsValue === 1 ? "pt" : "pts"}`;
        }
        item.append(label, points);
        elements.currentThrows.append(item);
      }
    }

    const result = state.currentRoundResult;
    if (state.format !== "cricket") {
      elements.roundPointsLabel.textContent = "Credited this round";
      elements.roundPoints.textContent = `${result?.creditedPoints ?? 0} pts`;
      elements.roundStateLabel.textContent = "Remaining";
      const remaining = state.format === "121" && player && state.currentGame
        ? progress121(state.currentGame, state.completedRounds)[player.id].remaining
        : player ? state.x01Scores[player.id] ?? startingScore() : startingScore();
      elements.roundStateValue.textContent = String(result?.scoreAfter ?? remaining);
      if (!state.gameStarted) {
        elements.roundStatus.textContent = player
          ? "Review players and rules, then press Start game."
          : "Add a player, choose the game setup, then press Start game.";
      } else if (result?.bust) {
        elements.roundStateValue.textContent = `${result.scoreBefore} · reset`;
        elements.roundStatus.textContent = `BUST — score resets to ${result.scoreBefore}. Undo or confirm the round.`;
      } else if (result?.won) {
        elements.roundStatus.textContent = state.format === "121"
          ? progress121(state.currentGame, state.completedRounds)[player.id].target === 170
            ? "170 checkout! Select Finish game to record the session."
            : "Checkout! Confirm the round to advance your target."
          : "Checkout! Confirm to finish the game.";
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

    elements.compactScoreLabel.textContent = state.format === "cricket" ? "Points"
      : state.format === "121" && player && state.currentGame
        ? `Remaining · target ${progress121(state.currentGame, state.completedRounds)[player.id].target}`
        : "Remaining";
    elements.compactScoreValue.textContent = state.format === "cricket"
      ? String(result?.scores?.[player?.id] ?? state.cricketScores[player?.id] ?? 0)
      : elements.roundStateValue.textContent;
    elements.compactCricketMarks.hidden = state.format !== "cricket";
    elements.compactCricketMarks.replaceChildren();
    if (state.format === "cricket" && player) {
      const marks = result?.marks?.[player.id] ?? state.cricketMarks[player.id];
      for (const target of CRICKET_TARGETS) {
        const count = marks?.[target] ?? 0;
        const item = document.createElement("span");
        const label = document.createElement("span");
        const mark = document.createElement("strong");
        label.textContent = target === "bull" ? "Bull" : target;
        mark.textContent = count === 3 ? "X" : CRICKET_MARK_SYMBOLS[count] || "–";
        if (count === 3) mark.className = "cricket-mark-closed";
        item.setAttribute("aria-label", `${label.textContent}: ${count} ${count === 1 ? "mark" : "marks"}`);
        item.append(label, mark);
        elements.compactCricketMarks.append(item);
      }
    }
    elements.roundStatus.classList.toggle("is-routine", !result?.bust && !result?.won);
    updateEntryControls();
  }

  function startGame() {
    if (state.gameStarted || state.players.length === 0 || !teamSetupValid()) return;

    if (state.format === "121") {
      const first = state.players.findIndex((player) => player.id === state.activePlayerId);
      state.players = [...state.players.slice(first), ...state.players.slice(0, first)];
    }
    state.currentGame = {
      id: makeId(),
      format: state.format,
      context: elements.gameContext.value,
      locationName: elements.locationName.value,
      startingScore: state.format !== "cricket" ? startingScore() : null,
      doubleIn: state.format !== "cricket" ? doubleInEnabled() : null,
      doubleOut: state.format !== "cricket" ? doubleOutEnabled() : null,
      doubleBull: elements.doubleBull.value === "true",
      singleBull50: elements.doubleBull.value === "false",
      players: state.players.map((player) => ({ ...player })),
      startedAt: new Date().toISOString(),
    };
    if (state.teamMode && state.format !== "121") {
      const teams = Array.from({ length: state.teamCount }, (_, index) => ({
        number: index + 1,
        playerIds: state.players.filter((player) => state.teamAssignments[player.id] === index + 1)
          .map((player) => player.id),
      }));
      const firstTeam = teams.findIndex((team) => team.playerIds.includes(state.activePlayerId));
      const orderedTeams = [...teams.slice(firstTeam), ...teams.slice(0, firstTeam)];
      const firstPlayer = orderedTeams[0].playerIds.indexOf(state.activePlayerId);
      orderedTeams[0].playerIds = [
        ...orderedTeams[0].playerIds.slice(firstPlayer),
        ...orderedTeams[0].playerIds.slice(0, firstPlayer),
      ];
      state.currentGame.teams = orderedTeams;
    }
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
      creditedPoints: state.currentGame.format !== "cricket" ? result.creditedPoints : result.roundPoints,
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

    if (game.format === "121") {
      const progress = initial121Progress(players);
      for (const [index, round] of game.rounds.entries()) {
        const player = progress[round.player.id];
        if (!player || Object.values(progress).some((entry) => entry.finished)) return null;
        const result = calculateX01Throws(round.throws, player.remaining, true, game);
        if ((result.won || result.bust) && result.throwsPlayed !== round.throws.length) return null;
        if (!result.won && !result.bust && round.throws.length < 3 && index !== game.rounds.length - 1) return null;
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
        advance121(player, result, result.won || result.bust || round.throws.length === 3);
      }
      if (game.unfinished && Object.values(progress).some((entry) => entry.finished)) return null;
      finalScores = players.map((player) => ({ playerId: player.id, ...progress[player.id] }));
    } else if (game.format === "x01") {
      const scores = Object.fromEntries(players.map((player) => [player.id, game.startingScore]));
      const opened = Object.fromEntries(players.map((player) => [player.id, !game.doubleIn]));
      let lastResult = null;

      for (const [index, round] of game.rounds.entries()) {
        const player = players.find((entry) => entry.id === round.player.id);
        if (!player || (game.teams && player.id !== expectedTeamPlayer(game, index))) return null;
        const result = calculateX01Throws(
          round.throws,
          scores[player.id],
          opened[player.id],
          game,
        );
        if ((result.won || result.bust) && result.throwsPlayed !== round.throws.length) return null;
        if (result.won && index !== game.rounds.length - 1) return null;
        if (!result.won && !result.bust && round.throws.length < 3
          && !(game.unfinished && index === game.rounds.length - 1)) return null;

        for (const memberId of teammates(game, player.id)) {
          scores[memberId] = result.scoreAfter;
          opened[memberId] = result.opened;
        }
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

      if (game.unfinished ? winner !== null : !lastResult?.won) return null;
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
        if (!player || (game.teams && player.id !== expectedTeamPlayer(game, index))) return null;
        const result = calculateCricketThrows(round.throws, player, marks, scores, game);
        if (result.won && result.dartResults.length !== round.throws.length) return null;
        if (result.won && index !== game.rounds.length - 1) return null;
        if (!result.won && round.throws.length < 3
          && !(game.unfinished && index === game.rounds.length - 1)) return null;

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

      if (game.unfinished ? winner !== null : !lastResult?.won) return null;
      finalScores = players.map((player) => ({
        playerId: player.id,
        points: scores[player.id],
        marks: { ...marks[player.id] },
      }));
    }

    return {
      ...game,
      rounds,
      winner: winner ? { ...winner } : null,
      finalScores,
    };
  }

  function commitRoundState(player, result) {
    if (state.currentGame.format !== "cricket") {
      for (const memberId of teammates(state.currentGame, player.id)) {
        state.x01Scores[memberId] = result.scoreAfter;
        state.x01Opened[memberId] = result.opened;
      }
    } else {
      state.cricketMarks = result.marks;
      state.cricketScores = result.scores;
    }
  }

  function finishRound() {
    const player = getActivePlayer();
    const result = state.currentRoundResult;
    if (!state.gameStarted || !player || !result || state.currentThrows.length === 0) return;
    if (state.currentThrows.length < 3 && !result.bust && !result.won) return;
    if (result.won && state.format !== "121") {
      finishGame();
      return;
    }
    if (result.won && state.format === "121"
      && progress121(state.currentGame, state.completedRounds)[player.id].target === 170) {
      finish121Game();
      return;
    }

    state.completedRounds.push(makeRoundRecord(player, result));
    commitRoundState(player, result);
    const currentIndex = state.players.findIndex((entry) => entry.id === player.id);
    state.activePlayerId = state.currentGame.teams
      ? expectedTeamPlayer(state.currentGame, state.completedRounds.length)
      : state.players[(currentIndex + 1) % state.players.length].id;
    state.roundNumber += 1;
    state.currentThrows = [];
    state.currentRoundResult = null;
    renderAll();
  }

  function finishGame() {
    const player = getActivePlayer();
    const result = state.currentRoundResult;
    if (!state.gameStarted || !state.currentGame || !player || !result?.won) return;
    if (!state.gameStorageWritable) {
      setMessage(elements.entryMessage, "Browser storage is unavailable. The active game has not been changed.", true);
      return;
    }

    const finalRound = makeRoundRecord(player, result);
    const rounds = [...state.completedRounds, finalRound];
    const finalScores = state.currentGame.players.map((gamePlayer) => {
      if (state.currentGame.format === "x01") {
        return {
          playerId: gamePlayer.id,
          remaining: teammates(state.currentGame, player.id).includes(gamePlayer.id)
            ? result.scoreAfter : state.x01Scores[gamePlayer.id],
        };
      }

      return {
        playerId: gamePlayer.id,
        points: result.scores[gamePlayer.id] ?? state.cricketScores[gamePlayer.id] ?? 0,
        marks: { ...(result.marks[gamePlayer.id] ?? state.cricketMarks[gamePlayer.id]) },
      };
    });

    const game = {
      id: state.currentGame.id,
      number: state.recordedGames.length + 1,
      format: state.currentGame.format,
      context: state.currentGame.context,
      locationName: state.currentGame.locationName,
      startingScore: state.currentGame.startingScore,
      doubleIn: state.currentGame.doubleIn,
      doubleOut: state.currentGame.doubleOut,
      doubleBull: state.currentGame.doubleBull,
      singleBull50: state.currentGame.singleBull50,
      players: state.currentGame.players.map((gamePlayer) => ({ ...gamePlayer })),
      winner: { ...player },
      rounds,
      finalScores,
      startedAt: state.currentGame.startedAt,
      completedAt: new Date().toISOString(),
    };
    if (state.currentGame.teams) game.teams = state.currentGame.teams;
    const recordedGames = [...state.recordedGames, game];
    try {
      window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify({
        version: GAME_STORAGE_VERSION, current: null, recordedGames,
      }));
    } catch {
      setMessage(elements.entryMessage, "Browser storage could not save this game. The active game has not been changed.", true);
      return;
    }
    state.recordedGames = recordedGames;
    state.recapGameId = game.id;
    resetAfterFinishedGame();
    renderAll();
  }

  function finish121Game() {
    if (!state.gameStarted || state.format !== "121" || !state.currentGame) return;
    if (!state.gameStorageWritable) {
      setMessage(elements.entryMessage, "Browser storage is unavailable. The active game has not been changed.", true);
      return;
    }
    const rounds = [...state.completedRounds];
    if (state.currentThrows.length > 0) rounds.push(makeRoundRecord(getActivePlayer(), state.currentRoundResult));
    const game = recalculateRecordedGame({
      ...state.currentGame,
      number: state.recordedGames.length + 1,
      winner: null,
      rounds,
      completedAt: new Date().toISOString(),
    });
    if (!game) {
      setMessage(elements.entryMessage, "This 121 session could not be recorded. The active game has not been changed.", true);
      return;
    }
    const recordedGames = [...state.recordedGames, game];
    try {
      window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify({
        version: GAME_STORAGE_VERSION, current: null, recordedGames,
      }));
    } catch {
      setMessage(elements.entryMessage, "Browser storage could not save this session. The active game has not been changed.", true);
      return;
    }
    state.recordedGames = recordedGames;
    state.recapGameId = game.id;
    resetAfterFinishedGame();
    renderAll();
  }

  function cancelGame(keep) {
    if (!state.gameStarted || !state.currentGame) return;
    if (!state.gameStorageWritable) {
      setMessage(elements.cancelGameMessage, "Browser storage is unavailable. The active game has not been changed.", true);
      return;
    }
    if (keep && state.format !== "121" && state.currentRoundResult?.won) {
      setMessage(elements.cancelGameMessage, "This game has a winning dart. Continue the game and select Finish game, or undo that dart.", true);
      return;
    }
    if (keep && state.format === "121" && state.currentRoundResult?.won
      && progress121(state.currentGame, state.completedRounds)[state.activePlayerId].target === 170) {
      setMessage(elements.cancelGameMessage, "A 170 checkout finishes the session. Continue and select Finish game, or undo that dart.", true);
      return;
    }

    const recordedGames = [...state.recordedGames];
    if (keep) {
      const rounds = [...state.completedRounds];
      if (state.currentThrows.length > 0) {
        rounds.push(makeRoundRecord(getActivePlayer(), state.currentRoundResult));
      }
      const game = recalculateRecordedGame({
        ...state.currentGame,
        number: recordedGames.length + 1,
        unfinished: true,
        winner: null,
        rounds,
        completedAt: new Date().toISOString(),
      });
      if (!game) {
        setMessage(elements.cancelGameMessage, "The unfinished game could not be recorded. Your active game has not been changed.", true);
        return;
      }
      recordedGames.push(game);
    }

    try {
      window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify({
        version: GAME_STORAGE_VERSION,
        current: null,
        recordedGames,
      }));
    } catch {
      setMessage(elements.cancelGameMessage, "Browser storage could not save this change. Your active game has not been changed.", true);
      return;
    }
    state.recordedGames = recordedGames;
    state.recapGameId = keep ? state.currentGame.id : "";
    elements.cancelGameDialog.close();
    resetAfterFinishedGame();
    renderAll();
  }

  function resetAfterFinishedGame() {
    state.format = "x01";
    state.players = [];
    state.activePlayerId = "";
    state.teamMode = false;
    state.teamCount = 2;
    state.teamAssignments = {};
    state.roundNumber = 1;
    state.currentThrows = [];
    state.completedRounds = [];
    state.currentGame = null;
    state.gameStarted = false;
    state.currentRoundResult = null;
    state.targetGroup = 0;
    elements.gameDetails.open = false;
    elements.activeGameDetails.open = false;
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
    elements.doubleBull.value = "true";
    elements.gameContext.value = "practice";
    elements.x01Tab.classList.add("is-active");
    elements.ladderTab.classList.remove("is-active");
    elements.cricketTab.classList.remove("is-active");
    elements.x01Tab.setAttribute("aria-pressed", "true");
    elements.ladderTab.setAttribute("aria-pressed", "false");
    elements.cricketTab.setAttribute("aria-pressed", "false");
    setMessage(elements.playerMessage, "");
    setMessage(elements.locationMessage, "");
    setMessage(elements.entryMessage, "");
  }

  function undoLastThrow() {
    if (!state.gameStarted || state.currentThrows.length === 0) return;
    state.currentThrows.pop();
    calculateCurrentRound();
    renderAll();
  }

  function reopenLastRound() {
    if (!state.gameStarted || !state.currentGame || state.completedRounds.length === 0) return;
    if (!state.gameStorageWritable) {
      setMessage(elements.entryMessage, "Browser storage is unavailable. The active game has not been changed.", true);
      return;
    }

    const game = state.currentGame;
    const previousRounds = state.completedRounds.slice(0, -1);
    const lastRound = state.completedRounds[state.completedRounds.length - 1];
    const x01Scores = {};
    const x01Opened = {};
    let cricketMarks = {};
    let cricketScores = {};
    const ladder = game.format === "121" ? initial121Progress(game.players) : null;

    for (const player of game.players) {
      if (game.format === "cricket") {
        cricketMarks[player.id] = Object.fromEntries(CRICKET_TARGETS.map((target) => [target, 0]));
        cricketScores[player.id] = 0;
      } else {
        x01Scores[player.id] = game.startingScore;
        x01Opened[player.id] = !game.doubleIn;
      }
    }

    for (const round of previousRounds) {
      const playerId = round.player.id;
      if (game.format === "cricket") {
        const result = calculateCricketThrows(round.throws, round.player, cricketMarks, cricketScores, game);
        cricketMarks = result.marks;
        cricketScores = result.scores;
      } else {
        const scoreBefore = ladder ? ladder[playerId].remaining : x01Scores[playerId];
        const result = calculateX01Throws(round.throws, scoreBefore, x01Opened[playerId], game);
        for (const memberId of teammates(game, playerId)) {
          x01Scores[memberId] = result.scoreAfter;
          x01Opened[memberId] = result.opened;
        }
        if (ladder) advance121(ladder[playerId], result, true);
      }
    }

    const current = {
      format: state.format,
      players: state.players,
      activePlayerId: lastRound.player.id,
      roundNumber: lastRound.number,
      currentThrows: lastRound.throws.map((dart) => ({ ...dart })),
      completedRounds: previousRounds,
      currentGame: game,
      x01Scores,
      x01Opened,
      cricketMarks,
      cricketScores,
    };
    try {
      window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify({
        version: GAME_STORAGE_VERSION,
        current,
        recordedGames: state.recordedGames,
      }));
    } catch {
      setMessage(elements.entryMessage, "Browser storage could not save this change. The active game has not been changed.", true);
      return;
    }

    Object.assign(state, current);
    calculateCurrentRound();
    elements.activeGameDetails.open = false;
    setMessage(elements.entryMessage, "Previous round reopened. Undo darts and re-enter them as needed.");
    renderAll();
  }

  function roundSummary(round) {
    if (round.format !== "cricket") {
      if (round.bust) return `BUST · 0 credited · reset to ${round.scoreBefore}`;
      if (round.won) return `Checkout · ${round.creditedPoints} credited`;
      return `${round.creditedPoints} credited · ${round.scoreAfter} remaining`;
    }
    return `${round.creditedPoints} points · ${round.marksEarned} marks added`;
  }

  function roundThrowsSummary(round) {
    return round.throws.map((dart) => (
      `${dart.targetNumber === null ? "" : `${dart.targetNumber} `}${RING_LABELS[dart.ring]}${round.format === "cricket" && dart.targetNumber !== null && cricketTargetFor(dart) === null ? " (Cricket miss)" : ""}`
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
        const targetNumbers = Array.from({ length: 20 }, (_, index) => index + 1);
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

      const dart = correctedGame.rounds[roundIndex].throws[dartIndex];
      dart.targetNumber = targetNumber;
      dart.ring = ring;
      dart.rawPoints = rawPointsFor(ring, targetNumber);
    }

    const recalculated = recalculateRecordedGame(correctedGame);
    if (!recalculated) {
      form.querySelector("[data-correction-error]").textContent =
        "These changes would make the recorded game invalid. No corrections were saved.";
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
    if (game.teams && (!state.directoryReady || state.teamSubmissionVersion !== 1)) {
      setMessage(elements.gameStorageStatus, "Team submission is unavailable until the server is updated. Your game remains saved on this browser.", true);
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
    if (game.unfinished) payload.unfinished = true;
    if (game.doubleBull === false) payload.doubleBull = false;
    if (game.singleBull50 === true) payload.singleBull50 = true;
    if (game.teams) payload.teams = game.teams;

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
        if (state.gameStarted && round === state.completedRounds[state.completedRounds.length - 1]) {
          const undo = document.createElement("button");
          undo.type = "button";
          undo.className = "button button-tertiary history-undo-button";
          undo.textContent = "Undo throws";
          undo.setAttribute("aria-label", `Undo throws in round ${round.number}`);
          undo.addEventListener("click", () => {
            if (state.currentThrows.length > 0) {
              elements.undoRoundDialog.showModal();
            } else {
              reopenLastRound();
            }
          });
          item.append(heading, undo);
        } else {
          item.append(heading);
        }
        details.className = "history-meta";
        details.textContent = roundThrowsSummary(round);
        score.className = "history-meta";
        score.textContent = `${roundSummary(round)} · ${round.throws.length} ${round.throws.length === 1 ? "dart" : "darts"}`;
        item.append(details, score);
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
      empty.textContent = "Recorded games will appear here.";
      elements.recordedGames.append(empty);
    } else {
      for (const game of state.recordedGames.filter((entry) => !state.recapGameId || entry.id === state.recapGameId)) {
        const item = document.createElement("li");
        const row = document.createElement("div");
        row.className = "recorded-game-row";
        const details = document.createElement("details");
        details.className = "recorded-game";
        const actions = document.createElement("div");
        actions.className = "recorded-game-actions";
        const summary = document.createElement("summary");
        const gameTitle = document.createElement("strong");
        const gameMeta = document.createElement("p");
        const rounds = document.createElement("ol");
        const reviewButton = document.createElement("button");

        const format = game.format === "x01" ? `${game.startingScore} 01` : game.format === "121" ? "121" : "Cricket";
        gameTitle.textContent = game.unfinished
          ? `Game ${game.number} · ${format} · Unfinished`
          : game.format === "121" ? `Game ${game.number} · 121 · Practice`
            : `Game ${game.number} · ${format} · Winner: ${game.teams ? `Team ${teamForPlayer(game, game.winner.id).number}` : game.winner.displayName}`;
        details.open = state.recapGameId === game.id || state.reviewingGameId === game.id;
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

        details.append(summary, gameMeta);
        if (game.teams) {
          const teams = document.createElement("p");
          teams.className = "recorded-game-meta";
          teams.textContent = game.teams.map((team) => `Team ${team.number}: ${team.playerIds
            .map((id) => game.players.find((player) => player.id === id).displayName).join(", ")}`).join(" · ");
          details.append(teams);
        }
        if (game.format === "121") {
          const progress = document.createElement("p");
          progress.className = "recorded-game-meta";
          progress.textContent = game.players.map((player) => {
            const score = game.finalScores.find((entry) => entry.playerId === player.id);
            return `${player.displayName}: target ${score.target}, floor ${score.floor}, ${score.checkouts} checkouts`;
          }).join(" · ");
          details.append(progress);
        }
        details.append(rounds);
        if (!game.submittedAt && !game.submissionAttempted) {
          reviewButton.className = "button button-tertiary review-game-button";
          reviewButton.type = "button";
          reviewButton.dataset.reviewGame = game.id;
          reviewButton.textContent = "Review / correct throws";
          details.append(reviewButton);
        }
        if (state.reviewingGameId === game.id && !game.submittedAt && !game.submissionAttempted) {
          details.append(makeCorrectionForm(game));
        }
        if (game.submittedAt) {
          const submitted = document.createElement("p");
          submitted.className = "status-message";
          submitted.textContent = "Submitted to the protected server.";
          actions.append(submitted);
        } else if (apiEndpoint) {
          const submitButton = document.createElement("button");
          submitButton.className = "button button-primary";
          submitButton.type = "button";
          submitButton.dataset.submitGame = game.id;
          submitButton.disabled = state.submittingGameIds.has(game.id);
          submitButton.textContent = submitButton.disabled ? "Submitting..." : "Submit game securely";
          actions.append(submitButton);
          if (game.submissionAttempted && !game.submissionError) {
            const pending = document.createElement("p");
            pending.className = "status-message";
            pending.textContent = "Submission is not yet confirmed. Wait for the result before making corrections.";
            actions.append(pending);
          }
        }
        if (apiEndpoint && game.submissionError) {
          const submissionError = document.createElement("p");
          submissionError.className = "status-message is-error";
          submissionError.setAttribute("role", "alert");
          submissionError.textContent = game.submissionError;
          actions.append(submissionError);
        }
        row.append(details, actions);
        item.append(row);
        elements.recordedGames.append(item);
      }
    }

    const gameCount = state.recordedGames.length;
    elements.recordedGamesCount.textContent = `${gameCount} ${gameCount === 1 ? "game" : "games"}`;
  }

  function renderAll() {
    document.body.classList.toggle("game-active", state.gameStarted);
    document.body.classList.toggle("recap-active", Boolean(state.recapGameId));
    elements.entryLayout.hidden = !state.gameStarted;
    elements.currentGameRoundsPanel.hidden = !state.gameStarted;
    elements.newGameButton.hidden = !state.recapGameId;
    elements.recordedGamesTitle.textContent = state.recapGameId ? "Game recap" : "Recorded games";
    if (state.gameStarted) {
      elements.activeScoreboard.append(elements.scoreboardContent);
      elements.activeGameControls.append(elements.gameControls);
      elements.activeGameHistory.append(elements.currentGameRoundsPanel);
      const game = state.currentGame;
      const rules = game.format === "x01"
        ? ` · ${game.doubleIn ? "double in" : "straight in"}, ${game.doubleOut ? "double out" : "straight out"} · ${game.doubleBull === false ? game.singleBull50 ? "single bull 50/50" : "previous single bull 25/25" : "double bull 50/25"}`
        : "";
      const participants = game.teams
        ? game.teams.map((team) => `Team ${team.number}: ${team.playerIds
          .map((id) => game.players.find((player) => player.id === id).displayName).join(", ")}`).join(" · ")
        : game.players.map((player) => player.displayName).join(", ");
      elements.gameSettingsSummary.textContent = `${participants} · ${game.format === "x01" ? `${game.startingScore} 01` : game.format === "121" ? "121" : "Cricket"} · ${game.context}${rules}${game.locationName ? ` · ${game.locationName}` : ""}`;
    } else {
      elements.scoreboardPanel.insertBefore(elements.scoreboardContent, elements.locationSummary);
      elements.scoreboardPanel.querySelector(".scoreboard-heading").append(elements.gameControls);
      elements.entryLayout.after(elements.currentGameRoundsPanel);
    }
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

  state.localPlayerDirectory = loadPlayerDirectory();
  state.localLocations = loadLocationDirectory();
  state.playerDirectory = directoryEndpoint ? [] : state.localPlayerDirectory;
  state.locations = directoryEndpoint ? [] : state.localLocations;
  elements.directoryControls.hidden = !directoryEndpoint;
  elements.localLocationsDetails.hidden = !directoryEndpoint;
  if (directoryEndpoint) elements.playerDirectoryHelp.textContent = "New players are saved to the shared directory.";
  const savedGameStorage = loadGameStorage();
  if (savedGameStorage) {
    state.recordedGames = savedGameStorage.recordedGames;
    restoreCurrentGame(savedGameStorage.current);
  }
  elements.playerForm.addEventListener("submit", addPlayer);
  elements.locationForm.addEventListener("submit", addLocation);
  elements.refreshDirectory.addEventListener("click", () => void updateDirectory());
  elements.addExistingPlayer.addEventListener("click", addExistingPlayer);
  elements.teamMode.addEventListener("change", () => {
    state.teamMode = elements.teamMode.value === "teams";
    renderAll();
  });
  elements.teamCount.addEventListener("change", () => {
    state.teamCount = Number(elements.teamCount.value);
    for (const id of Object.keys(state.teamAssignments)) {
      if (state.teamAssignments[id] > state.teamCount) delete state.teamAssignments[id];
    }
    renderAll();
  });
  elements.teamPlayers.addEventListener("change", (event) => {
    const select = event.target.closest("select[data-team-player]");
    if (!select) return;
    if (select.value) state.teamAssignments[select.dataset.teamPlayer] = Number(select.value);
    else delete state.teamAssignments[select.dataset.teamPlayer];
    renderAll();
  });
  elements.activePlayer.addEventListener("change", (event) => {
    state.activePlayerId = event.target.value;
    calculateCurrentRound();
    renderAll();
  });
  elements.x01Tab.addEventListener("click", () => setFormat("x01"));
  elements.ladderTab.addEventListener("click", () => setFormat("121"));
  elements.cricketTab.addEventListener("click", () => setFormat("cricket"));
  elements.x01Tab.addEventListener("keydown", handleFormatKeydown);
  elements.ladderTab.addEventListener("keydown", handleFormatKeydown);
  elements.cricketTab.addEventListener("keydown", handleFormatKeydown);
  document.querySelectorAll(".quick-button").forEach((button) => {
    button.addEventListener("click", () => recordThrow(button.dataset.ring));
  });
  elements.undoButton.addEventListener("click", undoLastThrow);
  elements.confirmUndoRound.addEventListener("click", () => {
    elements.undoRoundDialog.close();
    reopenLastRound();
  });
  elements.cancelUndoRound.addEventListener("click", () => elements.undoRoundDialog.close());
  elements.nextRoundButton.addEventListener("click", finishRound);
  elements.startGameButton.addEventListener("click", startGame);
  elements.newGameButton.addEventListener("click", () => {
    state.recapGameId = "";
    renderAll();
  });
  elements.targetGroups.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-group]");
    if (!button) return;
    state.targetGroup = Number(button.dataset.group);
    renderTargets();
  });
  elements.finish121Button.addEventListener("click", finish121Game);
  elements.cancelGameButton.addEventListener("click", () => {
    setMessage(elements.cancelGameMessage, "");
    elements.cancelGameDialog.showModal();
  });
  elements.continueGame.addEventListener("click", () => elements.cancelGameDialog.close());
  elements.keepUnfinishedGame.addEventListener("click", () => cancelGame(true));
  elements.discardGame.addEventListener("click", () => cancelGame(false));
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
  [elements.startingScore, elements.doubleIn, elements.doubleOut, elements.doubleBull].forEach((control) => {
    control.addEventListener("change", () => {
      if (!isRecordingStarted()) {
        resetPlayerScores();
        renderAll();
      }
    });
  });

  renderAll();
  if (directoryEndpoint) void updateDirectory();
})();
