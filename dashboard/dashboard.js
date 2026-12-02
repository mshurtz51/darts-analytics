(() => {
  const element = (id) => document.getElementById(id);
  const status = element("darts-dashboard-status");
  const includeUnfinished = element("darts-include-unfinished");
  const formatFilter = element("darts-format-filter");
  const contextFilter = element("darts-context-filter");
  const playerFilter = element("darts-player-filter");
  const compareFilter = element("darts-compare-filter");
  const trendPlayerFilter = element("darts-trend-player-filter");
  const trendCompareFilter = element("darts-trend-compare-filter");
  const trendFormatFilter = element("darts-trend-format-filter");
  const trendContextFilter = element("darts-trend-context-filter");
  const trendViewFilter = element("darts-trend-view-filter");
  const heatmapPlayerFilter = element("darts-heatmap-player-filter");
  const heatmapCompareFilter = element("darts-heatmap-compare-filter");
  const heatmapFormatFilter = element("darts-heatmap-format-filter");
  const heatmapContextFilter = element("darts-heatmap-context-filter");
  const heatmapScopeFilter = element("darts-heatmap-scope-filter");
  const heatmapGameField = element("darts-heatmap-game-field");
  const heatmapGameFilter = element("darts-heatmap-game-filter");
  const heatmapPercentageToggle = element("darts-heatmap-percentage-toggle");
  const closeoutPlayerFilter = element("darts-closeout-player-filter");
  const closeoutCompareFilter = element("darts-closeout-compare-filter");
  const closeoutContextFilter = element("darts-closeout-context-filter");
  const historyPlayerFilter = element("darts-history-player-filter");
  const historyFormatFilter = element("darts-history-format-filter");
  const historyContextFilter = element("darts-history-context-filter");
  const historyPeriodFilter = element("darts-history-period-filter");
  const trendMetric = element("darts-trend-metric");
  const playerCards = element("darts-player-cards");
  const trendChart = element("darts-trend-chart");
  const trendLegend = element("darts-trend-legend");
  const heatmaps = element("darts-heatmaps");
  const closeoutCards = element("darts-closeout-cards");
  const x01Leaderboard = element("darts-x01-leaderboard");
  const cricketLeaderboard = element("darts-cricket-leaderboard");
  const gameHistory = element("darts-game-history");
  const svgNamespace = "http://www.w3.org/2000/svg";
  const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  const boardNumbers = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const summaryFields = [
    "games",
    "finishedGames",
    "wins",
    "rounds",
    "darts",
    "finishedDarts",
    "points",
    "lowTons",
    "highTons",
    "checkoutOpportunities",
    "checkoutConversions",
    "checkoutBustVisits",
  ];
  const dashboard = { players: [], games: [] };
  let dashboardAvailable = false;
  let dashboardError = "";
  let showHeatmapPercentages = false;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  }

  function formatNumber(value) {
    return numberFormat.format(Number.isFinite(value) ? value : 0);
  }

  function formatLabel(format) {
    return format === "x01" ? "01" : format === "121" ? "121" : "Cricket";
  }

  function contextLabel(context) {
    return context === "competitive" ? "Competitive" : "Practice";
  }

  function dashboardDate(value) {
    const isoValue = value.includes("T") ? value : value.replace(" ", "T");
    const hasTimeZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(isoValue);
    return new Date(hasTimeZone ? isoValue : `${isoValue}Z`);
  }

  function playerLabel(player) {
    return typeof player.username === "string" && player.username !== ""
      ? `${player.displayName} (@${player.username})`
      : player.displayName;
  }

  function matchesFilters(row) {
    const format = formatFilter.value;
    const context = contextFilter.value;
    return (format === "all" || row.format === format)
      && (context === "all" || row.context === context);
  }

  function emptyMessage(container, message, className = "darts-dashboard-empty") {
    const paragraph = document.createElement("p");
    paragraph.className = className;
    paragraph.textContent = message;
    container.replaceChildren(paragraph);
  }

  function newSummary() {
    return {
      games: 0,
      finishedGames: 0,
      wins: 0,
      rounds: 0,
      darts: 0,
      finishedDarts: 0,
      points: 0,
      lowTons: 0,
      highTons: 0,
      checkoutOpportunities: 0,
      checkoutConversions: 0,
      checkoutBustVisits: 0,
    };
  }

  function addMonthlyRow(summary, row) {
    for (const field of summaryFields) {
      const value = Number(row[field]);
      summary[field] += Number.isFinite(value) ? value : 0;
    }
  }

  function groupRows(rows, includeMonth = false) {
    const groups = new Map();
    for (const row of rows) {
      const key = includeMonth
        ? `${row.month}|${row.format}|${row.context}`
        : `${row.format}|${row.context}`;
      if (!groups.has(key)) {
        groups.set(key, {
          ...(includeMonth ? { month: row.month } : {}),
          format: row.format,
          context: row.context,
          ...newSummary(),
        });
      }
      addMonthlyRow(groups.get(key), row);
    }
    return [...groups.values()];
  }

  function scoringRate(summary, format) {
    if (format !== "cricket") {
      return summary.darts > 0 ? (summary.points * 3) / summary.darts : null;
    }
    return summary.rounds > 0 ? summary.points / summary.rounds : null;
  }

  function winRate(summary) {
    return summary.finishedGames > 0 ? (summary.wins * 100) / summary.finishedGames : null;
  }

  function playerGameRows(playerKey) {
    return selectedPlayerGames(playerKey, "all", "all")
      .filter(matchesFilters)
      .map((game) => ({
        ...gameSummaryForPlayer(game, playerKey),
        format: game.format,
        context: game.context,
        month: game.month,
      }));
  }

  function metricValue(summary, format, metric) {
    if (metric === "winRate") {
      return winRate(summary);
    }
    if (metric === "dartsPerGame") {
      return summary.finishedGames > 0 ? summary.finishedDarts / summary.finishedGames : null;
    }
    return scoringRate(summary, format);
  }

  function metricName(format) {
    return format !== "cricket" ? "3-dart average" : "Points per round";
  }

  function renderPlayerGroup(parent, group) {
    const groupCard = document.createElement("div");
    groupCard.className = "darts-dashboard-stat-group";

    const heading = document.createElement("h4");
    heading.textContent = `${formatLabel(group.format)} · ${contextLabel(group.context)}`;
    groupCard.append(heading);

    const stats = [
      ["Games", formatNumber(group.games)],
      [metricName(group.format), scoringRate(group, group.format) === null
        ? "—"
        : formatNumber(scoringRate(group, group.format))],
    ];
    if (group.format !== "121") {
      stats.splice(1, 0,
        ["W–L", `${formatNumber(group.wins)}–${formatNumber(group.finishedGames - group.wins)}`],
        ["Win rate", group.finishedGames > 0 ? `${formatNumber(winRate(group))}%` : "—"]);
      stats.push(["Darts / finished game", group.finishedGames > 0 ? formatNumber(group.finishedDarts / group.finishedGames) : "—"]);
    }
    if (group.format === "x01") {
      stats.push(["Low Tons", formatNumber(group.lowTons)]);
      stats.push(["High Tons", formatNumber(group.highTons)]);
    }

    const list = document.createElement("dl");
    list.className = "darts-dashboard-stat-grid";
    for (const [label, value] of stats) {
      const item = document.createElement("div");
      const term = document.createElement("dt");
      const description = document.createElement("dd");
      term.textContent = label;
      description.textContent = value;
      item.append(term, description);
      list.append(item);
    }
    groupCard.append(list);
    parent.append(groupCard);
  }

  function renderPlayerCards() {
    playerCards.replaceChildren();
    const keys = [playerFilter.value, compareFilter.value].filter(Boolean);
    if (keys.length === 0) {
      emptyMessage(playerCards, "Player data is not available yet.");
      return;
    }

    for (const [index, key] of keys.entries()) {
      const player = dashboard.players.find((candidate) => candidate.key === key);
      if (!player) {
        continue;
      }
      const card = document.createElement("article");
      card.className = `darts-dashboard-player-card${index === 1 ? " is-comparison" : ""}`;
      const heading = document.createElement("h3");
      heading.textContent = index === 1 ? `Compared with ${playerLabel(player)}` : playerLabel(player);
      card.append(heading);

      const groups = groupRows(playerGameRows(key));
      if (groups.length === 0) {
        emptyMessage(card, "No eligible games in this selection.");
      } else {
        for (const group of groups) {
          renderPlayerGroup(card, group);
        }
      }
      playerCards.append(card);
    }
  }

  function createSvgElement(tagName, attributes = {}, text = "") {
    const node = document.createElementNS(svgNamespace, tagName);
    for (const [name, value] of Object.entries(attributes)) {
      node.setAttribute(name, String(value));
    }
    if (text !== "") {
      node.textContent = text;
    }
    return node;
  }

  function appendChartMessage(message) {
    trendChart.replaceChildren(
      createSvgElement("text", {
        x: 410,
        y: 170,
        "text-anchor": "middle",
        class: "darts-chart-empty",
      }, message),
    );
    trendLegend.replaceChildren();
  }

  function isFinishableScore(score, doubleOut) {
    if (!Number.isInteger(score)) {
      return false;
    }
    if (!doubleOut) {
      return score >= 1 && score <= 180;
    }
    return score >= 2
      && score <= 170
      && ![159, 162, 163, 165, 166, 168, 169].includes(score);
  }

  function gameSummaryForPlayer(game, playerKey) {
    const player = game.players.find((candidate) => candidate.playerKey === playerKey);
    if (!player) {
      return null;
    }

    const summary = newSummary();
    summary.games = 1;
    summary.finishedGames = game.status === "unfinished" || game.format === "121" ? 0 : 1;
    summary.wins = player.isWinner ? 1 : 0;
    for (const turn of game.turns.filter((candidate) => candidate.playerKey === playerKey)) {
      summary.rounds += 1;
      summary.darts += turn.throws.length;
      if (summary.finishedGames) summary.finishedDarts += turn.throws.length;
      summary.points += turn.creditedScore;
      if (game.format === "x01") {
        summary.lowTons += turn.creditedScore >= 100 && turn.creditedScore < 140 ? 1 : 0;
        summary.highTons += turn.creditedScore >= 140 ? 1 : 0;
        if (game.doubleIn === false
          && typeof game.doubleOut === "boolean"
          && (game.status !== "unfinished" || turn.throws.length === 3 || turn.isBust)
          && isFinishableScore(turn.scoreBefore, game.doubleOut)) {
          summary.checkoutOpportunities += 1;
          summary.checkoutConversions += turn.scoreAfter === 0 && player.isWinner ? 1 : 0;
          summary.checkoutBustVisits += turn.isBust ? 1 : 0;
        }
      }
    }
    return summary;
  }

  function selectedPlayerGames(playerKey, format, context) {
    const originalOrder = new Map(dashboard.games.map((game, index) => [game.key, index]));
    return dashboard.games
      .filter((game) => (
        (includeUnfinished.checked || game.status !== "unfinished")
        && (format === "all" || game.format === format)
        && (context === "all" || game.context === context)
        && game.players.some((player) => player.playerKey === playerKey)
      ))
      .sort((left, right) => (
        dashboardDate(left.completedAt).getTime() - dashboardDate(right.completedAt).getTime()
        || originalOrder.get(left.key) - originalOrder.get(right.key)
      ));
  }

  function bucketForGame(game, view, index) {
    const date = dashboardDate(game.completedAt);
    if (view === "game") {
      return {
        key: `game-${String(index + 1).padStart(8, "0")}`,
        label: `Game ${index + 1}`,
        detail: `${formatGameDate(game.completedAt)} · ${game.venue || "Venue not recorded"}`,
      };
    }
    if (view === "year") {
      const year = String(date.getUTCFullYear());
      return { key: year, label: year, detail: year };
    }
    if (view === "month") {
      const month = game.month;
      const label = new Intl.DateTimeFormat(undefined, {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(date);
      return { key: month, label, detail: label };
    }

    const weekStart = new Date(Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - ((date.getUTCDay() + 6) % 7),
    ));
    const key = weekStart.toISOString().slice(0, 10);
    const label = `Week of ${new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(weekStart)}`;
    return { key, label, detail: label };
  }

  function chartMetricRows(playerKey, metric, view, format, context) {
    const games = selectedPlayerGames(playerKey, format, context);
    const values = new Map();
    const buckets = new Map();

    for (const [index, game] of games.entries()) {
      const summary = gameSummaryForPlayer(game, playerKey);
      if (!summary) {
        continue;
      }
      const bucket = bucketForGame(game, view, index);
      if (view === "game") {
        values.set(bucket.key, {
          value: metricValue(summary, game.format, metric),
          label: bucket.label,
          detail: `${bucket.detail} · ${game.status === "unfinished" ? "Unfinished" : game.format === "121" ? "Practice" : summary.wins ? "Win" : "Loss"}`,
        });
        continue;
      }
      if (!buckets.has(bucket.key)) {
        buckets.set(bucket.key, {
          ...bucket,
          format: game.format,
          summary: newSummary(),
        });
      }
      addMonthlyRow(buckets.get(bucket.key).summary, summary);
    }

    for (const [key, bucket] of buckets) {
      values.set(key, {
        value: metricValue(bucket.summary, bucket.format, metric),
        label: bucket.label,
        detail: bucket.detail,
      });
    }
    return values;
  }

  function renderTrendChart() {
    trendChart.replaceChildren();
    trendLegend.replaceChildren();
    const metric = trendMetric.value;
    const view = trendViewFilter.value;
    const selectedFormat = trendFormatFilter.value;
    const keys = [trendPlayerFilter.value, trendCompareFilter.value].filter(Boolean);
    const viewLabel = { game: "Game", week: "Week", month: "Month", year: "Year" }[view];
    if (keys.length === 0) {
      appendChartMessage("Select a player to view performance.");
      return;
    }
    if (metric === "scoringRate" && selectedFormat === "all") {
      appendChartMessage("Choose one format to compare scoring rates; 01 averages and Cricket points per round use different scales.");
      return;
    }

    const colors = ["#b53632", "#315e80"];
    const series = keys.map((key, index) => {
      const player = dashboard.players.find((candidate) => candidate.key === key);
      return {
        key,
        label: player ? playerLabel(player) : "Player",
        color: colors[index],
        values: chartMetricRows(
          key,
          metric,
          view,
          selectedFormat,
          trendContextFilter.value,
        ),
      };
    }).filter((line) => line.values.size > 0);
    const periods = [...new Set(series.flatMap((line) => [...line.values.keys()]))].sort();
    if (periods.length === 0) {
      appendChartMessage(`No eligible ${viewLabel.toLocaleLowerCase()} results in this selection.`);
      return;
    }

    const allValues = series.flatMap((line) => [...line.values.values()])
      .map((point) => point.value)
      .filter((value) => Number.isFinite(value));
    if (allValues.length === 0) {
      appendChartMessage("There are not enough recorded turns to chart this metric.");
      return;
    }

    const width = 820;
    const height = 330;
    const margin = { top: 20, right: 24, bottom: 52, left: 66 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    let minValue = metric === "winRate" ? 0 : Math.min(...allValues);
    let maxValue = metric === "winRate" ? 100 : Math.max(...allValues);
    if (maxValue === minValue) {
      maxValue = minValue + 1;
    }
    if (metric !== "winRate") {
      const padding = (maxValue - minValue) * 0.12;
      minValue = Math.max(0, minValue - padding);
      maxValue += padding;
    }
    const xFor = (index) => margin.left + (periods.length === 1
      ? plotWidth / 2
      : (index * plotWidth) / (periods.length - 1));
    const yFor = (value) => margin.top + ((maxValue - value) / (maxValue - minValue)) * plotHeight;
    const metricTitle = metric === "winRate"
      ? "Win rate (%)"
      : metric === "dartsPerGame"
        ? "Darts per game"
        : selectedFormat === "x01" ? "3-dart average" : "Points per round";
    trendChart.setAttribute("aria-label", `${viewLabel} by ${metricTitle}`);

    for (let tick = 0; tick <= 4; tick += 1) {
      const value = minValue + ((maxValue - minValue) * tick) / 4;
      const y = yFor(value);
      trendChart.append(
        createSvgElement("line", {
          x1: margin.left,
          x2: width - margin.right,
          y1: y,
          y2: y,
          class: "darts-chart-grid",
        }),
        createSvgElement("text", {
          x: margin.left - 10,
          y: y + 4,
          "text-anchor": "end",
          class: "darts-chart-axis-label",
        }, formatNumber(value)),
      );
    }

    const labelStep = Math.max(1, Math.ceil(periods.length / 6));
    for (let index = 0; index < periods.length; index += 1) {
      if (index % labelStep !== 0 && index !== periods.length - 1) {
        continue;
      }
      const point = series.map((line) => line.values.get(periods[index])).find(Boolean);
      trendChart.append(createSvgElement("text", {
        x: xFor(index),
        y: height - 18,
        "text-anchor": "middle",
        class: "darts-chart-axis-label",
      }, point ? point.label : periods[index]));
    }

    for (const line of series) {
      let segment = "";
      let hasPoint = false;
      for (let index = 0; index < periods.length; index += 1) {
        const pointData = line.values.get(periods[index]);
        const value = pointData ? pointData.value : null;
        if (!Number.isFinite(value)) {
          if (segment !== "") {
            trendChart.append(createSvgElement("path", {
              d: segment,
              class: "darts-chart-line",
              stroke: line.color,
            }));
            segment = "";
          }
          continue;
        }
        const x = xFor(index);
        const y = yFor(value);
        segment += `${segment === "" ? "M" : "L"}${x},${y} `;
        hasPoint = true;
        const point = createSvgElement("circle", {
          cx: x,
          cy: y,
          r: 4.5,
          class: "darts-chart-point",
          fill: line.color,
          tabindex: 0,
          "aria-label": `${line.label}, ${pointData.label}, ${formatNumber(value)} ${metricTitle}`,
        });
        point.append(createSvgElement(
          "title",
          {},
          `${line.label} · ${pointData.label} · ${pointData.detail} · ${formatNumber(value)} ${metricTitle}`,
        ));
        trendChart.append(point);
      }
      if (segment !== "") {
        trendChart.append(createSvgElement("path", {
          d: segment,
          class: "darts-chart-line",
          stroke: line.color,
        }));
      }
      if (hasPoint) {
        const legendItem = document.createElement("span");
        legendItem.className = "darts-dashboard-legend-item";
        const swatch = document.createElement("span");
        swatch.className = "darts-dashboard-legend-swatch";
        swatch.style.backgroundColor = line.color;
        swatch.setAttribute("aria-hidden", "true");
        legendItem.append(swatch, document.createTextNode(line.label));
        trendLegend.append(legendItem);
      }
    }

    trendChart.prepend(createSvgElement("text", {
      x: 12,
      y: margin.top + plotHeight / 2,
      transform: `rotate(-90 12 ${margin.top + plotHeight / 2})`,
      "text-anchor": "middle",
      class: "darts-chart-axis-label",
    }, metricTitle));
  }

  function polarPoint(radius, degrees) {
    const radians = ((degrees - 90) * Math.PI) / 180;
    return {
      x: 200 + radius * Math.cos(radians),
      y: 200 + radius * Math.sin(radians),
    };
  }

  function sectorPath(innerRadius, outerRadius, startDegrees, endDegrees) {
    const outerStart = polarPoint(outerRadius, startDegrees);
    const outerEnd = polarPoint(outerRadius, endDegrees);
    const innerEnd = polarPoint(innerRadius, endDegrees);
    const innerStart = polarPoint(innerRadius, startDegrees);
    const largeArc = endDegrees - startDegrees > 180 ? 1 : 0;
    return [
      `M ${outerStart.x} ${outerStart.y}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
      `L ${innerEnd.x} ${innerEnd.y}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
      "Z",
    ].join(" ");
  }

  function heatColor(share) {
    if (share <= 0) {
      return "#f4f1eb";
    }
    const intensity = Math.sqrt(Math.min(1, share));
    const start = [246, 230, 215];
    const end = [165, 35, 40];
    const rgb = start.map((value, index) => Math.round(value + (end[index] - value) * intensity));
    return `rgb(${rgb.join(",")})`;
  }

  function appendHeatmapDataLabel(svg, centerDegrees, innerRadius, outerRadius, share, small = false) {
    const point = polarPoint((innerRadius + outerRadius) / 2, centerDegrees);
    const label = createSvgElement("text", {
      x: point.x,
      y: point.y,
      class: `darts-heatmap-data-label${small ? " is-small" : ""}`,
      "text-anchor": "middle",
      "dominant-baseline": "central",
      "aria-hidden": "true",
    });
    label.textContent = `${formatNumber(share)}%`;
    svg.append(label);
  }

  function drawHeatmapCard(player, rows, selectedFormat, showPercentages) {
    const card = document.createElement("article");
    card.className = "darts-dashboard-heatmap-card";
    const heading = document.createElement("h3");
    heading.textContent = playerLabel(player);
    card.append(heading);

    const counts = new Map();
    const unplaced = { miss: 0, bounce_out: 0 };
    let mappedTotal = 0;
    let nonCricketHits = 0;
    for (const row of rows) {
      if (row.ring === "miss" || row.ring === "bounce_out") {
        unplaced[row.ring] += Number(row.darts) || 0;
        continue;
      }
      const target = row.target === null ? "bull" : String(row.target);
      const key = `${target}|${row.ring}`;
      const darts = Number(row.darts) || 0;
      counts.set(key, (counts.get(key) || 0) + darts);
      mappedTotal += darts;
      if (row.target !== null && Number(row.target) < 15) {
        nonCricketHits += darts;
      }
    }

    const svg = createSvgElement("svg", {
      viewBox: "0 0 400 400",
      role: "img",
      "aria-label": `Recorded target and ring distribution for ${player.displayName}`,
      class: "darts-heatmap-board",
    });
    const rings = [
      { name: "single_outer", label: "Outer single", inner: 100, outer: 144 },
      { name: "double", label: "Double", inner: 144, outer: 160 },
      { name: "triple", label: "Triple", inner: 86, outer: 100 },
      { name: "single_inner", label: "Inner single", inner: 30, outer: 86 },
    ];
    for (let index = 0; index < boardNumbers.length; index += 1) {
      const target = boardNumbers[index];
      const center = index * 18;
      for (const ring of rings) {
        const count = counts.get(`${target}|${ring.name}`) || 0;
        const share = mappedTotal > 0 ? (count * 100) / mappedTotal : 0;
        const cricketMissZone = selectedFormat === "cricket" && target < 15;
        const description = `${target} ${ring.label}: ${formatNumber(share)}% of mapped hits${cricketMissZone ? " (Cricket miss)" : ""}`;
        const path = createSvgElement("path", {
          d: sectorPath(ring.inner, ring.outer, center - 9, center + 9),
          fill: heatColor(mappedTotal > 0 ? count / mappedTotal : 0),
          class: "darts-heatmap-zone",
          tabindex: 0,
          "aria-label": description,
        });
        path.append(createSvgElement("title", {}, description));
        svg.append(path);
        if (showPercentages && count > 0) {
          appendHeatmapDataLabel(svg, center, ring.inner, ring.outer, share);
        }
      }
      const labelPoint = polarPoint(176, center);
      svg.append(createSvgElement("text", {
        x: labelPoint.x,
        y: labelPoint.y,
        "text-anchor": "middle",
        "dominant-baseline": "central",
        class: "darts-heatmap-number",
      }, String(target)));
    }

    for (const bull of [
      { key: "outer_bull", label: "Outer bull", inner: 15, outer: 30 },
      { key: "inner_bull", label: "Inner bull", inner: 0, outer: 15 },
    ]) {
      const count = counts.get(`bull|${bull.key}`) || 0;
      const share = mappedTotal > 0 ? (count * 100) / mappedTotal : 0;
      const bullNode = bull.inner === 0
        ? createSvgElement("circle", {
          cx: 200,
          cy: 200,
          r: bull.outer,
          fill: heatColor(mappedTotal > 0 ? count / mappedTotal : 0),
          class: "darts-heatmap-zone",
          tabindex: 0,
          "aria-label": `Inner bull: ${formatNumber(share)}% of mapped hits`,
        })
        : createSvgElement("circle", {
          cx: 200,
          cy: 200,
          r: bull.outer,
          fill: heatColor(mappedTotal > 0 ? count / mappedTotal : 0),
          class: "darts-heatmap-zone",
          tabindex: 0,
          "aria-label": `Outer bull: ${formatNumber(share)}% of mapped hits`,
        });
      bullNode.setAttribute("stroke", "#5a5550");
      bullNode.setAttribute("stroke-width", "1");
      bullNode.append(createSvgElement(
        "title",
        {},
        `${bull.label}: ${formatNumber(share)}% of mapped hits`,
      ));
      svg.append(bullNode);
      if (showPercentages && count > 0) {
        appendHeatmapDataLabel(svg, 0, bull.inner, bull.outer, share, true);
      }
    }
    card.append(svg);

    const note = document.createElement("p");
    note.className = "darts-dashboard-heatmap-summary";
    note.textContent = `${formatNumber(mappedTotal)} mapped hits · ${formatNumber(unplaced.miss)} unplaced misses · ${formatNumber(unplaced.bounce_out)} bounce-outs`;
    if (selectedFormat === "cricket") {
      note.textContent += ` · ${formatNumber(nonCricketHits)} hits on non-Cricket numbers (scored as misses)`;
    }
    card.append(note);

    const ringLegend = document.createElement("p");
    ringLegend.className = "darts-dashboard-heatmap-legend";
    ringLegend.textContent = showPercentages
      ? "Each labeled zone shows its percentage of mapped hits; unplaced misses and bounce-outs are listed separately."
      : "Shade = share of this player’s mapped hits. Select Show percentages to label hit zones; unplaced misses and bounce-outs are listed separately.";
    card.append(ringLegend);
    return card;
  }

  function heatmapGameLabel(game, playerKey) {
    const date = new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(dashboardDate(game.completedAt));
    const playerTurns = game.turns
      .filter((turn) => turn.playerKey === playerKey)
      .sort((left, right) => left.turnNumber - right.turnNumber);
    const dartsThrown = playerTurns.reduce((total, turn) => total + turn.throws.length, 0);
    const gameName = game.format === "x01"
      ? `01 (${formatNumber(game.startingScore)})`
      : formatLabel(game.format);
    const unfinished = game.status === "unfinished" ? " · Unfinished" : "";
    return `${date} · ${gameName}${unfinished} · ${formatNumber(dartsThrown)} darts thrown · ${game.venue || "Venue not recorded"}`;
  }

  function renderHeatmapGameOptions() {
    const previousGame = heatmapGameFilter.value;
    heatmapGameField.hidden = heatmapScopeFilter.value !== "game";
    heatmapGameFilter.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select a game";
    heatmapGameFilter.append(placeholder);

    const games = heatmapPlayerFilter.value
      ? selectedPlayerGames(
        heatmapPlayerFilter.value,
        heatmapFormatFilter.value,
        heatmapContextFilter.value,
      )
      : [];
    for (const game of games) {
      const option = document.createElement("option");
      option.value = game.key;
      option.textContent = heatmapGameLabel(game, heatmapPlayerFilter.value);
      heatmapGameFilter.append(option);
    }
    heatmapGameFilter.disabled = games.length === 0;
    heatmapGameFilter.value = games.some((game) => game.key === previousGame)
      ? previousGame
      : "";
  }

  function periodMatchesGame(game, period) {
    const date = dashboardDate(game.completedAt);
    const now = new Date();
    if (period === "week") {
      return date.getTime() >= now.getTime() - (7 * 24 * 60 * 60 * 1000)
        && date.getTime() <= now.getTime();
    }
    if (period === "month") {
      return date.getUTCFullYear() === now.getUTCFullYear()
        && date.getUTCMonth() === now.getUTCMonth();
    }
    if (period === "year") {
      return date.getUTCFullYear() === now.getUTCFullYear();
    }
    return true;
  }

  function heatmapScopeMatches(game) {
    return heatmapScopeFilter.value === "game"
      ? game.key === heatmapGameFilter.value
      : periodMatchesGame(game, heatmapScopeFilter.value);
  }

  function heatmapRowsForPlayer(games, playerKey) {
    return games.flatMap((game) => game.turns
      .filter((turn) => turn.playerKey === playerKey)
      .flatMap((turn) => turn.throws.map((dart) => ({
        ring: dart.ring,
        target: dart.segmentNumber,
        darts: 1,
      }))));
  }

  function renderHeatmaps() {
    heatmaps.replaceChildren();
    const keys = [heatmapPlayerFilter.value, heatmapCompareFilter.value].filter(Boolean);
    if (keys.length === 0) {
      emptyMessage(heatmaps, "Select a player to view target-zone distribution.");
      return;
    }
    if (heatmapScopeFilter.value === "game" && heatmapGameFilter.value === "") {
      emptyMessage(heatmaps, "Choose a game to view its throw distribution.");
      return;
    }

    for (const key of keys) {
      const player = dashboard.players.find((candidate) => candidate.key === key);
      if (!player) {
        continue;
      }
      const availableGames = selectedPlayerGames(
        key,
        heatmapFormatFilter.value,
        heatmapContextFilter.value,
      );
      const playerGames = availableGames.filter(heatmapScopeMatches).filter((game) => (
        game.players.some((gamePlayer) => gamePlayer.playerKey === key)
      ));
      if (playerGames.length === 0) {
        const card = document.createElement("article");
        card.className = "darts-dashboard-heatmap-card";
        const heading = document.createElement("h3");
        heading.textContent = playerLabel(player);
        card.append(heading);
        emptyMessage(card, "This player did not participate in the selected game.");
        heatmaps.append(card);
        continue;
      }
      const rows = heatmapRowsForPlayer(playerGames, key);
      heatmaps.append(drawHeatmapCard(
        player,
        rows,
        heatmapFormatFilter.value,
        showHeatmapPercentages,
      ));
    }
  }

  function finishSummaryForGames(playerKey, games) {
    const summary = newSummary();
    for (const game of games) {
      const gameSummary = gameSummaryForPlayer(game, playerKey);
      if (!gameSummary) {
        continue;
      }
      summary.checkoutOpportunities += gameSummary.checkoutOpportunities;
      summary.checkoutConversions += gameSummary.checkoutConversions;
      summary.checkoutBustVisits += gameSummary.checkoutBustVisits;
    }
    return summary;
  }

  function finishConversionSummary(summary) {
    if (summary.checkoutOpportunities === 0) {
      return "—";
    }
    const rate = (summary.checkoutConversions * 100) / summary.checkoutOpportunities;
    return `${formatNumber(summary.checkoutConversions)}/${formatNumber(summary.checkoutOpportunities)} (${formatNumber(rate)}%)`;
  }

  function renderCloseoutPerformance() {
    closeoutCards.replaceChildren();
    const keys = [closeoutPlayerFilter.value, closeoutCompareFilter.value].filter(Boolean);
    if (keys.length === 0) {
      emptyMessage(closeoutCards, "Select a player to view checkout performance.");
      return;
    }

    for (const [index, key] of keys.entries()) {
      const player = dashboard.players.find((candidate) => candidate.key === key);
      if (!player) {
        continue;
      }
      const card = document.createElement("article");
      card.className = `darts-dashboard-player-card${index === 1 ? " is-comparison" : ""}`;
      const heading = document.createElement("h3");
      heading.textContent = index === 1 ? `Compared with ${playerLabel(player)}` : playerLabel(player);
      card.append(heading);

      const games = selectedPlayerGames(key, "x01", closeoutContextFilter.value);
      if (games.length === 0) {
        emptyMessage(card, "No eligible 01 games in this selection.");
      } else {
        const finishRules = [
          { doubleOut: true, label: "Double-out" },
          { doubleOut: false, label: "Straight-out" },
        ];
        const contexts = closeoutContextFilter.value === "all"
          ? ["practice", "competitive"].filter((context) => games.some((game) => game.context === context))
          : [closeoutContextFilter.value];
        for (const context of contexts) {
          const contextGames = games.filter((game) => game.context === context);
          const summary = contextGames.reduce((total, game) => {
            addMonthlyRow(total, gameSummaryForPlayer(game, key));
            return total;
          }, newSummary());
          const groupCard = document.createElement("div");
          groupCard.className = "darts-dashboard-stat-group";
          const groupHeading = document.createElement("h4");
          groupHeading.textContent = `01 · ${contextLabel(context)}`;
          groupCard.append(groupHeading);

          const overallStats = [
            ["3-dart average (all 01 games)", scoringRate(summary, "x01") === null
              ? "—"
              : formatNumber(scoringRate(summary, "x01"))],
            ["01 games", formatNumber(summary.games)],
          ];
          const overallList = document.createElement("dl");
          overallList.className = "darts-dashboard-stat-grid";
          for (const [label, value] of overallStats) {
            const item = document.createElement("div");
            const term = document.createElement("dt");
            const description = document.createElement("dd");
            term.textContent = label;
            description.textContent = value;
            item.append(term, description);
            overallList.append(item);
          }
          groupCard.append(overallList);

          for (const rule of finishRules) {
            const ruleGames = contextGames.filter((game) => (
              game.doubleIn === false && game.doubleOut === rule.doubleOut
            ));
            const finishes = finishSummaryForGames(key, ruleGames);
            const ruleCard = document.createElement("div");
            ruleCard.className = "darts-dashboard-stat-group darts-dashboard-closeout-rule";
            const ruleHeading = document.createElement("h5");
            ruleHeading.textContent = `${rule.label} finishes`;
            ruleCard.append(ruleHeading);

            const stats = [
              ["Eligible games", formatNumber(ruleGames.length)],
              ["Finishable visits", formatNumber(finishes.checkoutOpportunities)],
              ["Successful finishes", formatNumber(finishes.checkoutConversions)],
              ["Finish conversion", finishConversionSummary(finishes)],
              ["Bust visits", formatNumber(finishes.checkoutBustVisits)],
            ];
            const list = document.createElement("dl");
            list.className = "darts-dashboard-stat-grid";
            for (const [label, value] of stats) {
              const item = document.createElement("div");
              const term = document.createElement("dt");
              const description = document.createElement("dd");
              term.textContent = label;
              description.textContent = value;
              item.append(term, description);
              list.append(item);
            }
            ruleCard.append(list);

            const explanation = document.createElement("p");
            explanation.className = "darts-dashboard-closeout-note";
            explanation.textContent = ruleGames.length === 0
              ? `No straight-in ${rule.label.toLowerCase()} 01 games are recorded in this selection.`
              : finishes.checkoutOpportunities === 0
                ? `No turns started on a finishable ${rule.label.toLowerCase()} score in these games.`
                : "A finishable visit starts on a score that can be finished in one turn; a finish counts only when the player wins on that turn.";
            ruleCard.append(explanation);
            groupCard.append(ruleCard);
          }
          card.append(groupCard);
        }
      }
      closeoutCards.append(card);
    }
  }

  function renderLeaderboardTable(container, rows, format) {
    container.replaceChildren();
    const formatRows = rows.filter((row) => row.format === format);
    if (formatRows.length === 0) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = format === "x01" ? 11 : 7;
      cell.textContent = `No ${formatLabel(format)} results match these filters.`;
      row.append(cell);
      container.append(row);
      return;
    }

    for (const stats of formatRows) {
      const row = document.createElement("tr");
      const playerCell = document.createElement("td");
      const choosePlayer = document.createElement("button");
      choosePlayer.type = "button";
      choosePlayer.className = "darts-dashboard-player-link";
      choosePlayer.dataset.playerSelect = stats.player.key;
      choosePlayer.textContent = playerLabel(stats.player);
      playerCell.append(choosePlayer);
      row.append(playerCell);

      const values = format === "x01"
        ? [
          contextLabel(stats.context),
          formatNumber(stats.games),
          `${formatNumber(stats.wins)}–${formatNumber(stats.finishedGames - stats.wins)}`,
          stats.finishedGames > 0 ? `${formatNumber(winRate(stats))}%` : "—",
          scoringRate(stats, "x01") === null ? "—" : formatNumber(scoringRate(stats, "x01")),
          stats.finishedGames > 0 ? formatNumber(stats.finishedDarts / stats.finishedGames) : "—",
          finishConversionSummary(stats),
          formatNumber(stats.checkoutBustVisits),
          formatNumber(stats.lowTons),
          formatNumber(stats.highTons),
        ]
        : [
          contextLabel(stats.context),
          formatNumber(stats.games),
          `${formatNumber(stats.wins)}–${formatNumber(stats.finishedGames - stats.wins)}`,
          stats.finishedGames > 0 ? `${formatNumber(winRate(stats))}%` : "—",
          scoringRate(stats, "cricket") === null ? "—" : formatNumber(scoringRate(stats, "cricket")),
          stats.finishedGames > 0 ? formatNumber(stats.finishedDarts / stats.finishedGames) : "—",
        ];
      for (const value of values) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      container.append(row);
    }
  }

  function renderLeaderboard() {
    const rows = [];
    for (const player of dashboard.players) {
      const groups = groupRows(playerGameRows(player.key));
      for (const group of groups) {
        if (group.format === "x01") {
          const finishStats = finishSummaryForGames(
            player.key,
            selectedPlayerGames(player.key, "x01", group.context),
          );
          group.checkoutOpportunities = finishStats.checkoutOpportunities;
          group.checkoutConversions = finishStats.checkoutConversions;
          group.checkoutBustVisits = finishStats.checkoutBustVisits;
        }
        rows.push({ player, ...group });
      }
    }
    rows.sort((left, right) => (
      right.games - left.games
      || (winRate(right) ?? -1) - (winRate(left) ?? -1)
      || left.player.displayName.localeCompare(right.player.displayName)
    ));
    renderLeaderboardTable(x01Leaderboard, rows, "x01");
    renderLeaderboardTable(cricketLeaderboard, rows, "cricket");
  }

  function formatGameDate(value) {
    const date = dashboardDate(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  function ringLabel(ring) {
    const labels = {
      single_inner: "Inner single",
      single_outer: "Outer single",
      double: "Double",
      triple: "Triple",
      outer_bull: "Outer bull",
      inner_bull: "Inner bull",
      miss: "Miss",
      bounce_out: "Bounce-out",
    };
    return labels[ring] || ring;
  }

  function renderGameHistory() {
    gameHistory.replaceChildren();
    const games = dashboard.games.filter((game) => (
      (includeUnfinished.checked || game.status !== "unfinished")
      && (historyPlayerFilter.value === ""
        || game.players.some((player) => player.playerKey === historyPlayerFilter.value))
      && (historyFormatFilter.value === "all" || game.format === historyFormatFilter.value)
      && (historyContextFilter.value === "all" || game.context === historyContextFilter.value)
      && periodMatchesGame(game, historyPeriodFilter.value)
    ));
    if (games.length === 0) {
      emptyMessage(gameHistory, "No submitted game histories match these filters.");
      return;
    }

    for (const game of games) {
      const details = document.createElement("details");
      details.className = "darts-dashboard-game";
      const summary = document.createElement("summary");
      const teamNumbers = [...new Set(game.players.map((player) => player.teamNumber).filter(Number.isInteger))];
      const participants = teamNumbers.length > 0
        ? teamNumbers.map((number) => `Team ${number}: ${game.players
          .filter((player) => player.teamNumber === number)
          .map((player) => `${player.displayName} (@${player.username})`).join(", ")}`).join(" vs ")
        : game.players.map((player) => `${player.displayName} (@${player.username})`).join(" vs ");
      const winner = game.winnerTeamNumber
        ? ` · Winner: Team ${game.winnerTeamNumber}`
        : game.winner ? ` · Winner: ${game.winner.displayName} (@${game.winner.username})` : "";
      const venue = game.venue || "Venue not recorded";
      const unfinished = game.status === "unfinished" ? " · Unfinished" : "";
      summary.textContent = `${formatGameDate(game.completedAt)} · ${formatLabel(game.format)} · ${contextLabel(game.context)}${unfinished} · ${venue} · ${participants}${winner}`;
      details.append(summary);

      const content = document.createElement("div");
      content.className = "darts-dashboard-game-content";
      const metadata = document.createElement("dl");
      metadata.className = "darts-dashboard-game-meta";
      const metadataEntries = [
        ["Venue", venue],
        ["Status", game.status === "unfinished" ? "Unfinished" : game.status === "corrected" ? "Corrected" : "Submitted"],
        ["Starting score", game.startingScore === null ? "—" : formatNumber(game.startingScore)],
        ["Rules", game.format === "121" ? "121 ladder, double bull"
          : game.format === "x01"
            ? `${game.doubleIn ? "Double-in" : "Straight-in"}, ${game.doubleOut ? "double-out" : "straight-out"}, ${game.doubleBull === false ? game.singleBull50 ? "single bull (50/50)" : "previous single bull (25/25)" : "double bull (50/25)"}`
            : "Standard Cricket"],
      ];
      for (const [label, value] of metadataEntries) {
        const item = document.createElement("div");
        const term = document.createElement("dt");
        const description = document.createElement("dd");
        term.textContent = label;
        description.textContent = value;
        item.append(term, description);
        metadata.append(item);
      }
      content.append(metadata);

      const turnsHeading = document.createElement("h4");
      turnsHeading.textContent = "Round-by-round history";
      content.append(turnsHeading);
      const turnsList = document.createElement("ol");
      turnsList.className = "darts-dashboard-game-turns";
      for (const turn of game.turns) {
        const turnItem = document.createElement("li");
        const scoreBefore = turn.scoreBefore === null ? "—" : formatNumber(turn.scoreBefore);
        const scoreAfter = turn.scoreAfter === null ? "—" : formatNumber(turn.scoreAfter);
        const bust = turn.isBust ? " · Bust" : "";
        const turnSummary = document.createElement("p");
        turnSummary.textContent = `Round ${formatNumber(turn.turnNumber)} · ${turn.displayName} (@${turn.username}) · ${scoreBefore} → ${scoreAfter} · ${formatNumber(turn.creditedScore)} credited points${bust}`;
        turnItem.append(turnSummary);

        const throwsList = document.createElement("ul");
        throwsList.className = "darts-dashboard-game-throws";
        for (const dart of turn.throws) {
          const dartItem = document.createElement("li");
          const target = dart.segmentNumber === null
            ? ringLabel(dart.ring)
            : `${ringLabel(dart.ring)} ${formatNumber(dart.segmentNumber)}`;
          const points = game.doubleBull === false && ["inner_bull", "outer_bull"].includes(dart.ring)
            ? game.singleBull50 ? 50 : 25
            : dart.rawPoints;
          const cricketMiss = game.format === "cricket" && dart.segmentNumber !== null && dart.segmentNumber < 15;
          dartItem.textContent = cricketMiss
            ? `Dart ${formatNumber(dart.dartNumber)}: ${target} · Cricket miss (0 marks)`
            : `Dart ${formatNumber(dart.dartNumber)}: ${target} · ${formatNumber(points)} points`;
          throwsList.append(dartItem);
        }
        turnItem.append(throwsList);
        turnsList.append(turnItem);
      }
      content.append(turnsList);
      details.append(content);
      gameHistory.append(details);
    }
  }

  function renderAll() {
    if (dashboardError !== "") {
      setStatus(dashboardError, true);
    } else if (!dashboardAvailable) {
      setStatus("Player statistics are not available yet.");
    } else if (dashboard.players.length === 0) {
      setStatus("No player statistics are available yet.");
    } else {
      setStatus("Showing player statistics.");
    }
    renderPlayerCards();
    renderTrendChart();
    renderHeatmaps();
    renderCloseoutPerformance();
    renderLeaderboard();
    renderGameHistory();
  }

  function isValidGameHistory(game) {
    if (!game || typeof game !== "object") {
      return false;
    }
    const validPlayer = (player) => (
      player
      && typeof player.playerKey === "string"
      && typeof player.displayName === "string"
      && typeof player.username === "string"
      && typeof player.isWinner === "boolean"
      && (player.teamNumber === undefined || player.teamNumber === null
        || (Number.isInteger(player.teamNumber) && player.teamNumber > 0))
    );
    const validWinner = game.winner === null
      || (typeof game.winner?.displayName === "string"
        && typeof game.winner?.username === "string");
    const validTurn = (turn) => (
      turn
      && Number.isInteger(turn.turnNumber)
      && typeof turn.playerKey === "string"
      && typeof turn.displayName === "string"
      && typeof turn.username === "string"
      && (turn.scoreBefore === null || Number.isFinite(turn.scoreBefore))
      && (turn.scoreAfter === null || Number.isFinite(turn.scoreAfter))
      && Number.isFinite(turn.creditedScore)
      && typeof turn.isBust === "boolean"
      && Array.isArray(turn.throws)
      && turn.throws.every((dart) => (
        dart
        && Number.isInteger(dart.dartNumber)
        && (dart.segmentNumber === null || Number.isInteger(dart.segmentNumber))
        && typeof dart.ring === "string"
        && Number.isFinite(dart.rawPoints)
      ))
    );
    return game
      && typeof game.key === "string"
      && /^\d{4}-\d{2}$/.test(game.month)
      && typeof game.completedAt === "string"
      && !Number.isNaN(dashboardDate(game.completedAt).getTime())
      && ["x01", "121", "cricket"].includes(game.format)
      && ["practice", "competitive"].includes(game.context)
      && ["submitted", "corrected", "unfinished"].includes(game.status)
      && (game.venue === null || typeof game.venue === "string")
      && (game.startingScore === null || Number.isFinite(game.startingScore))
      && (game.doubleIn === null || typeof game.doubleIn === "boolean")
      && (game.doubleOut === null || typeof game.doubleOut === "boolean")
      && (game.doubleBull === undefined || typeof game.doubleBull === "boolean")
      && (game.singleBull50 === undefined || typeof game.singleBull50 === "boolean")
      && (game.winnerTeamNumber === undefined || game.winnerTeamNumber === null
        || (Number.isInteger(game.winnerTeamNumber) && game.winnerTeamNumber > 0))
      && validWinner
      && Array.isArray(game.players)
      && game.players.length > 0
      && game.players.every(validPlayer)
      && (game.status !== "unfinished"
        || (game.winner === null && game.players.every((player) => !player.isWinner)))
      && Array.isArray(game.turns)
      && game.turns.every(validTurn);
  }

  function renderPlayerFilterPair(playerSelect, comparisonSelect, includeAllPlayers = false) {
    const previousPlayer = playerSelect.value;
    const previousComparison = comparisonSelect ? comparisonSelect.value : "";
    playerSelect.replaceChildren();
    if (comparisonSelect) {
      comparisonSelect.replaceChildren();
    }
    if (includeAllPlayers) {
      const allPlayers = document.createElement("option");
      allPlayers.value = "";
      allPlayers.textContent = "All players";
      playerSelect.append(allPlayers);
    }
    if (dashboard.players.length === 0 && !includeAllPlayers) {
      const noPlayers = document.createElement("option");
      noPlayers.value = "";
      noPlayers.textContent = "No eligible players";
      playerSelect.append(noPlayers);
    }
    for (const player of dashboard.players) {
      const option = document.createElement("option");
      option.value = player.key;
      option.textContent = playerLabel(player);
      playerSelect.append(option);
    }
    const previousPlayerExists = dashboard.players.some((player) => player.key === previousPlayer);
    playerSelect.value = previousPlayerExists
      ? previousPlayer
      : includeAllPlayers ? "" : dashboard.players[0]?.key || "";

    if (comparisonSelect) {
      const noComparison = document.createElement("option");
      noComparison.value = "";
      noComparison.textContent = "No comparison";
      comparisonSelect.append(noComparison);
      for (const player of dashboard.players) {
        if (player.key === playerSelect.value) {
          continue;
        }
        const option = document.createElement("option");
        option.value = player.key;
        option.textContent = playerLabel(player);
        comparisonSelect.append(option);
      }
      comparisonSelect.value = dashboard.players.some((player) => (
        player.key === previousComparison && player.key !== playerSelect.value
      )) ? previousComparison : "";
      comparisonSelect.disabled = dashboard.players.length < 2;
    }
    playerSelect.disabled = dashboard.players.length === 0;
  }

  function renderPlayerOptions() {
    for (const [primary, comparison] of [
      [playerFilter, compareFilter],
      [trendPlayerFilter, trendCompareFilter],
      [heatmapPlayerFilter, heatmapCompareFilter],
      [closeoutPlayerFilter, closeoutCompareFilter],
    ]) {
      renderPlayerFilterPair(primary, comparison);
    }
    renderPlayerFilterPair(historyPlayerFilter, null, true);
    renderHeatmapGameOptions();
  }

  async function loadDashboard() {
    try {
      const response = await fetch("/analytics/darts/api/dashboard", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error("The dashboard returned an unreadable response.");
      }
      if (!response.ok) {
        throw new Error(typeof payload?.error === "string"
          ? payload.error
          : "Dashboard data is temporarily unavailable.");
      }
      if (payload?.available !== true) {
        dashboardAvailable = false;
        dashboardError = "";
        renderPlayerOptions();
        renderAll();
        return;
      }
      if (!Array.isArray(payload.players)
        || !Array.isArray(payload.monthly)
        || !Array.isArray(payload.heatmap)
        || !Array.isArray(payload.games)
        || !payload.games.every(isValidGameHistory)) {
        throw new Error("The dashboard data has an unexpected format.");
      }

      dashboard.players = payload.players.filter((player) => (
        player && typeof player.key === "string" && typeof player.displayName === "string"
        && (player.username === undefined || typeof player.username === "string")
      ));
      dashboard.games = payload.games;

      dashboardAvailable = true;
      dashboardError = "";
      renderPlayerOptions();
      renderAll();
    } catch (error) {
      dashboardAvailable = false;
      dashboardError = error instanceof Error
        ? error.message
        : "Dashboard data is temporarily unavailable.";
      renderPlayerOptions();
      renderAll();
    }
  }

  for (const control of [formatFilter, contextFilter]) {
    control.addEventListener("change", renderAll);
  }
  includeUnfinished.addEventListener("change", () => {
    renderHeatmapGameOptions();
    renderAll();
  });
  playerFilter.addEventListener("change", () => {
    renderPlayerFilterPair(playerFilter, compareFilter);
    renderAll();
  });
  compareFilter.addEventListener("change", renderAll);
  for (const control of [
    trendViewFilter,
    trendContextFilter,
    trendFormatFilter,
    trendMetric,
    trendCompareFilter,
  ]) {
    control.addEventListener("change", renderTrendChart);
  }
  trendPlayerFilter.addEventListener("change", () => {
    renderPlayerFilterPair(trendPlayerFilter, trendCompareFilter);
    renderTrendChart();
  });
  for (const control of [
    heatmapScopeFilter,
    heatmapFormatFilter,
    heatmapContextFilter,
    heatmapGameFilter,
    heatmapCompareFilter,
  ]) {
    control.addEventListener("change", () => {
      renderHeatmapGameOptions();
      renderHeatmaps();
    });
  }
  heatmapPlayerFilter.addEventListener("change", () => {
    renderPlayerFilterPair(heatmapPlayerFilter, heatmapCompareFilter);
    renderHeatmapGameOptions();
    renderHeatmaps();
  });
  heatmapPercentageToggle.addEventListener("click", () => {
    showHeatmapPercentages = !showHeatmapPercentages;
    heatmapPercentageToggle.setAttribute("aria-pressed", String(showHeatmapPercentages));
    heatmapPercentageToggle.textContent = showHeatmapPercentages ? "Hide percentages" : "Show percentages";
    renderHeatmaps();
  });
  for (const control of [
    closeoutContextFilter,
    closeoutCompareFilter,
  ]) {
    control.addEventListener("change", renderCloseoutPerformance);
  }
  closeoutPlayerFilter.addEventListener("change", () => {
    renderPlayerFilterPair(closeoutPlayerFilter, closeoutCompareFilter);
    renderCloseoutPerformance();
  });
  for (const control of [
    historyPeriodFilter,
    historyFormatFilter,
    historyContextFilter,
    historyPlayerFilter,
  ]) {
    control.addEventListener("change", renderGameHistory);
  }
  for (const table of [x01Leaderboard, cricketLeaderboard]) {
    table.addEventListener("click", (event) => {
      const button = event.target.closest("[data-player-select]");
      if (!button) {
        return;
      }
      playerFilter.value = button.dataset.playerSelect;
      renderPlayerFilterPair(playerFilter, compareFilter);
      renderAll();
      playerFilter.focus();
    });
  }

  void loadDashboard();
})();
