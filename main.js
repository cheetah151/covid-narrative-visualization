/* global d3 */

const STORY_WIDTH = 920;
const STORY_HEIGHT = 560;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const transitionDuration = reducedMotion ? 0 : 520;

const palette = new Map([
  ["California", "#c94d36"],
  ["Texas", "#d59a28"],
  ["Florida", "#d86d78"],
  ["New York", "#7a4d7d"],
  ["Pennsylvania", "#3d7d88"],
]);

const parameters = {
  currentScene: 0,
  selectedState: "All five",
  latestDate: null,
  topStates: [],
  topTen: [],
  data: [],
  seriesByState: new Map(),
  latestByState: new Map(),
};

const scenes = [
  {
    kicker: "SCENE 1 OF 3",
    title: "The final count hides three different stories",
    body:
      "<p>By the last day in the dataset, five states stood apart with more than 50,000 reported deaths each.</p><p>But the ranking alone cannot explain <em>when</em> those losses accumulated. Move forward to reveal the different paths behind the totals.</p>",
    chartOverline: "CUMULATIVE REPORTED DEATHS",
    chartTitle: "States with the largest final totals",
    interactionHint: "Hover or focus a bar to inspect its value.",
    axisNote: "Ranked by cumulative deaths on the latest date in the dataset",
    description:
      "A horizontal bar chart ranking the ten states with the largest cumulative reported COVID-19 death totals on March 23, 2023.",
  },
  {
    kicker: "SCENE 2 OF 3",
    title: "New York absorbed the first shock",
    body:
      "<p>In spring 2020, New York's curve separated abruptly from those of the other eventual top-five states.</p><p>This early lead was not permanent, but it shaped the first national picture of the pandemic.</p>",
    chartOverline: "JANUARY–JUNE 2020",
    chartTitle: "The early trajectories diverged sharply",
    interactionHint: "Hover or focus a line to inspect an exact date and value.",
    axisNote: "Cumulative reported deaths during the first six months of U.S. state reporting",
    description:
      "A line chart comparing cumulative reported deaths in the eventual top-five states from January through June 2020, with New York highlighted.",
  },
  {
    kicker: "SCENE 3 OF 3 · EXPLORE",
    title: "Later waves reordered the leaders",
    body:
      "<p>After mid-2020, California, Texas, and Florida accumulated deaths through several later waves and ultimately finished first, second, and third.</p><p>Use the control below to focus on any of the five trajectories while preserving the others as context.</p>",
    chartOverline: "JULY 2020–MARCH 2023",
    chartTitle: "Later growth changed the final ranking",
    interactionHint: "Select a state, then hover or focus a line for details on demand.",
    axisNote: "Cumulative reported deaths; select a state to emphasize its path",
    description:
      "An interactive line chart comparing cumulative reported deaths in California, Texas, Florida, New York, and Pennsylvania from July 2020 through March 2023.",
  },
];

const svg = d3.select("#chart");
const tooltip = d3.select("#tooltip");
const chartWrap = document.querySelector("#chart-wrap");
const stateSelect = document.querySelector("#state-select");
const backButton = document.querySelector("#back-button");
const nextButton = document.querySelector("#next-button");
const sceneTabs = [...document.querySelectorAll(".scene-tab")];

const parseDate = d3.timeParse("%Y-%m-%d");
const formatDate = d3.timeFormat("%B %-d, %Y");
const formatMonth = d3.timeFormat("%b");
const formatYear = d3.timeFormat("%Y");
const formatNumber = d3.format(",");

function stateColor(stateName) {
  return palette.get(stateName) || "#9ba2a3";
}

function ordinal(value) {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  const endings = { 1: "st", 2: "nd", 3: "rd" };
  return `${value}${endings[value % 10] || "th"}`;
}

function showTooltip(event, html) {
  const bounds = chartWrap.getBoundingClientRect();
  const x = Math.max(95, Math.min(bounds.width - 95, event.clientX - bounds.left));
  const y = Math.max(95, event.clientY - bounds.top);

  tooltip
    .html(html)
    .style("left", `${x}px`)
    .style("top", `${y}px`)
    .classed("is-visible", true);
}

function showTooltipAt(svgX, svgY, html) {
  const bounds = svg.node().getBoundingClientRect();
  const x = Math.max(95, Math.min(bounds.width - 95, (svgX / STORY_WIDTH) * bounds.width));
  const y = Math.max(95, (svgY / STORY_HEIGHT) * bounds.height);

  tooltip
    .html(html)
    .style("left", `${x}px`)
    .style("top", `${y}px`)
    .classed("is-visible", true);
}

function hideTooltip() {
  tooltip.classed("is-visible", false);
  svg.selectAll(".hover-dot").remove();
}

function tooltipHtml(row) {
  return `<strong>${row.state}</strong><span>${formatDate(row.date)}</span><span>${formatNumber(row.deaths)} cumulative deaths</span><span>${formatNumber(row.cases)} cumulative cases</span>`;
}

function clearChart() {
  hideTooltip();
  svg.selectAll("*").interrupt().remove();
}

function addGrid(group, scale, width, tickCount = 6) {
  group
    .append("g")
    .attr("class", "grid")
    .call(d3.axisLeft(scale).ticks(tickCount).tickSize(-width).tickFormat(""));
}

function drawAnnotation({
  anchorX,
  anchorY,
  boxX,
  boxY,
  width = 260,
  title,
  lines,
  color = "#c94d36",
}) {
  const height = 51 + lines.length * 16;
  const boxEdgeX = anchorX < boxX ? boxX : boxX + width;
  const boxEdgeY = Math.max(boxY + 18, Math.min(boxY + height - 18, anchorY));
  const annotation = svg.append("g").attr("class", "annotation").attr("aria-hidden", "true");

  annotation
    .append("path")
    .attr("class", "annotation-leader")
    .attr("stroke", color)
    .attr("d", `M${anchorX},${anchorY} L${boxEdgeX},${boxEdgeY}`);

  annotation
    .append("circle")
    .attr("cx", anchorX)
    .attr("cy", anchorY)
    .attr("r", 5)
    .attr("fill", "#fffdf8")
    .attr("stroke", color)
    .attr("stroke-width", 3);

  annotation
    .append("rect")
    .attr("class", "annotation-box")
    .attr("x", boxX)
    .attr("y", boxY)
    .attr("width", width)
    .attr("height", height)
    .attr("rx", 10)
    .attr("stroke", color);

  annotation
    .append("text")
    .attr("class", "annotation-title")
    .attr("x", boxX + 14)
    .attr("y", boxY + 22)
    .text(title);

  const copy = annotation
    .append("text")
    .attr("class", "annotation-copy")
    .attr("x", boxX + 14)
    .attr("y", boxY + 43);

  lines.forEach((line, index) => {
    copy
      .append("tspan")
      .attr("x", boxX + 14)
      .attr("dy", index === 0 ? 0 : 16)
      .text(line);
  });
}

function renderLegend(states, selectedState = "All five") {
  const legend = d3.select("#legend");
  legend.selectAll("*").remove();

  const items = legend
    .selectAll(".legend-item")
    .data(states)
    .join("div")
    .attr("class", "legend-item")
    .style("opacity", (stateName) =>
      selectedState === "All five" || selectedState === stateName ? 1 : 0.32,
    );

  items
    .append("span")
    .attr("class", "legend-swatch")
    .style("background", (stateName) => stateColor(stateName));

  items.append("span").text((stateName) => stateName);
}

function rowFor(stateName, dateString) {
  const target = parseDate(dateString);
  const values = parameters.seriesByState.get(stateName) || [];
  const index = d3.bisector((row) => row.date).center(values, target);
  return values[index];
}

function seriesFor(states, fromDate, toDate) {
  return states.map((stateName) => ({
    state: stateName,
    values: (parameters.seriesByState.get(stateName) || []).filter(
      (row) => row.date >= fromDate && row.date <= toDate,
    ),
  }));
}

function renderBars() {
  clearChart();
  renderLegend(parameters.topStates);

  const margin = { top: 100, right: 76, bottom: 48, left: 122 };
  const innerWidth = STORY_WIDTH - margin.left - margin.right;
  const innerHeight = STORY_HEIGHT - margin.top - margin.bottom;
  const chart = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3
    .scaleLinear()
    .domain([0, d3.max(parameters.topTen, (row) => row.deaths) * 1.08])
    .nice()
    .range([0, innerWidth]);

  const y = d3
    .scaleBand()
    .domain(parameters.topTen.map((row) => row.state))
    .range([0, innerHeight])
    .padding(0.26);

  chart
    .append("g")
    .attr("class", "grid")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(6).tickSize(-innerHeight).tickFormat(""));

  chart
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(d3.axisBottom(x).ticks(6).tickFormat(d3.format("~s")));

  chart
    .append("text")
    .attr("class", "axis-label")
    .attr("x", innerWidth / 2)
    .attr("y", innerHeight + 42)
    .attr("text-anchor", "middle")
    .text("Cumulative reported deaths");

  chart
    .selectAll(".bar-label")
    .data(parameters.topTen)
    .join("text")
    .attr("class", "bar-label")
    .attr("x", -12)
    .attr("y", (row) => y(row.state) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", "end")
    .text((row) => row.state);

  const bars = chart
    .selectAll(".bar")
    .data(parameters.topTen)
    .join("rect")
    .attr("class", "bar")
    .attr("x", 0)
    .attr("y", (row) => y(row.state))
    .attr("height", y.bandwidth())
    .attr("width", 0)
    .attr("rx", 3)
    .attr("fill", (row) => stateColor(row.state))
    .attr("opacity", (row) => (parameters.topStates.includes(row.state) ? 0.94 : 0.48))
    .attr("tabindex", 0)
    .attr(
      "aria-label",
      (row) => `${row.state}, ${formatNumber(row.deaths)} cumulative reported deaths`,
    )
    .on("mouseenter", (event, row) => showTooltip(event, tooltipHtml(row)))
    .on("mousemove", (event, row) => showTooltip(event, tooltipHtml(row)))
    .on("mouseleave", hideTooltip)
    .on("focus", (_event, row) =>
      showTooltipAt(
        margin.left + x(row.deaths),
        margin.top + y(row.state),
        tooltipHtml(row),
      ),
    )
    .on("blur", hideTooltip);

  bars
    .transition()
    .duration(transitionDuration)
    .delay((_row, index) => index * 28)
    .attr("width", (row) => x(row.deaths));

  chart
    .selectAll(".bar-value")
    .data(parameters.topTen)
    .join("text")
    .attr("class", "bar-value")
    .attr("x", (row) => x(row.deaths) + 8)
    .attr("y", (row) => y(row.state) + y.bandwidth() / 2 + 4)
    .attr("opacity", 0)
    .text((row) => formatNumber(row.deaths))
    .transition()
    .duration(transitionDuration)
    .delay((_row, index) => 150 + index * 28)
    .attr("opacity", 1);

  const first = parameters.topTen[0];
  drawAnnotation({
    anchorX: margin.left + x(first.deaths),
    anchorY: margin.top + y(first.state) + y.bandwidth() / 2,
    boxX: 492,
    boxY: 18,
    width: 322,
    title: `${first.state} finished first`,
    lines: [
      `${formatNumber(first.deaths)} reported deaths by ${formatDate(parameters.latestDate)}.`,
      "The next scene shows why the final rank",
      "is only part of the story.",
    ],
    color: stateColor(first.state),
  });
}

function renderLines({ fromDate, toDate, focusState, sceneNumber }) {
  clearChart();

  const states = parameters.topStates;
  const selected = sceneNumber === 3 ? parameters.selectedState : focusState;
  const series = seriesFor(states, fromDate, toDate);
  renderLegend(states, selected || "All five");

  const margin = { top: 54, right: 34, bottom: 62, left: 70 };
  const innerWidth = STORY_WIDTH - margin.left - margin.right;
  const innerHeight = STORY_HEIGHT - margin.top - margin.bottom;
  const chart = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scaleTime().domain([fromDate, toDate]).range([0, innerWidth]);
  const y = d3
    .scaleLinear()
    .domain([0, d3.max(series, (item) => d3.max(item.values, (row) => row.deaths)) * 1.08])
    .nice()
    .range([innerHeight, 0]);

  addGrid(chart, y, innerWidth, 6);

  const xAxis = sceneNumber === 2
    ? d3.axisBottom(x).ticks(d3.timeMonth.every(1)).tickFormat(formatMonth)
    : d3.axisBottom(x).ticks(d3.timeYear.every(1)).tickFormat(formatYear);

  chart
    .append("g")
    .attr("class", "axis")
    .attr("transform", `translate(0,${innerHeight})`)
    .call(xAxis);

  chart.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(6).tickFormat(d3.format("~s")));

  chart
    .append("text")
    .attr("class", "axis-label")
    .attr("x", innerWidth / 2)
    .attr("y", innerHeight + 51)
    .attr("text-anchor", "middle")
    .text("Date");

  chart
    .append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -innerHeight / 2)
    .attr("y", -52)
    .attr("text-anchor", "middle")
    .text("Cumulative reported deaths");

  if (sceneNumber === 2) {
    const shockStart = parseDate("2020-03-15");
    const shockEnd = parseDate("2020-05-01");
    chart
      .append("rect")
      .attr("x", x(shockStart))
      .attr("y", 0)
      .attr("width", x(shockEnd) - x(shockStart))
      .attr("height", innerHeight)
      .attr("fill", stateColor("New York"))
      .attr("opacity", 0.055)
      .attr("pointer-events", "none");
  }

  const line = d3
    .line()
    .defined((row) => Number.isFinite(row.deaths))
    .x((row) => x(row.date))
    .y((row) => y(row.deaths))
    .curve(d3.curveMonotoneX);

  const orderedSeries = [...series].sort((a, b) => {
    if (selected === "All five") return 0;
    if (a.state === selected) return 1;
    if (b.state === selected) return -1;
    return 0;
  });

  chart
    .selectAll(".state-line")
    .data(orderedSeries)
    .join("path")
    .attr("class", "state-line")
    .attr("d", (item) => line(item.values))
    .attr("stroke", (item) => stateColor(item.state))
    .attr("stroke-width", (item) => {
      if (!selected || selected === "All five") return 3;
      return item.state === selected ? 4.5 : 1.6;
    })
    .attr("opacity", (item) => {
      if (!selected || selected === "All five") return 0.92;
      return item.state === selected ? 1 : 0.2;
    })
    .attr("pathLength", 1)
    .attr("stroke-dasharray", reducedMotion ? null : "1 1")
    .attr("stroke-dashoffset", reducedMotion ? null : 1)
    .transition()
    .duration(transitionDuration + 260)
    .attr("stroke-dashoffset", 0);

  const hitboxes = chart
    .selectAll(".line-hitbox")
    .data(orderedSeries)
    .join("path")
    .attr("class", "line-hitbox")
    .attr("d", (item) => line(item.values))
    .attr("tabindex", 0)
    .attr("aria-label", (item) => `${item.state} cumulative death trajectory`);

  function focusPoint(event, item, keyboard = false) {
    const values = item.values;
    let row;

    if (keyboard) {
      row = values[values.length - 1];
    } else {
      const [pointerX] = d3.pointer(event, chart.node());
      const targetDate = x.invert(pointerX);
      const index = d3.bisector((value) => value.date).center(values, targetDate);
      row = values[Math.max(0, Math.min(values.length - 1, index))];
    }

    svg.selectAll(".hover-dot").remove();
    svg
      .append("circle")
      .attr("class", "hover-dot")
      .attr("cx", margin.left + x(row.date))
      .attr("cy", margin.top + y(row.deaths))
      .attr("r", 5)
      .attr("fill", "#fffdf8")
      .attr("stroke", stateColor(row.state))
      .attr("stroke-width", 3);

    if (keyboard) {
      showTooltipAt(
        margin.left + x(row.date),
        margin.top + y(row.deaths),
        tooltipHtml(row),
      );
    } else {
      showTooltip(event, tooltipHtml(row));
    }
  }

  hitboxes
    .on("mouseenter", (event, item) => focusPoint(event, item))
    .on("mousemove", (event, item) => focusPoint(event, item))
    .on("mouseleave", hideTooltip)
    .on("focus", (event, item) => focusPoint(event, item, true))
    .on("blur", hideTooltip);

  if (sceneNumber === 2) {
    const newYork = rowFor("New York", "2020-04-30");
    const comparisonTotal = parameters.topStates
      .filter((stateName) => stateName !== "New York")
      .map((stateName) => rowFor(stateName, "2020-04-30"))
      .reduce((sum, row) => sum + row.deaths, 0);

    drawAnnotation({
      anchorX: margin.left + x(newYork.date),
      anchorY: margin.top + y(newYork.deaths),
      boxX: 565,
      boxY: 34,
      width: 310,
      title: "New York separated early",
      lines: [
        `${formatNumber(newYork.deaths)} deaths by April 30, 2020.`,
        `The other four eventual leaders totaled`,
        `${formatNumber(comparisonTotal)} combined.`,
      ],
      color: stateColor("New York"),
    });
  }

  if (sceneNumber === 3) {
    const isAll = parameters.selectedState === "All five";
    const annotationState = isAll ? "California" : parameters.selectedState;
    const finalRow = parameters.latestByState.get(annotationState);
    const rank = parameters.topTen.findIndex((row) => row.state === annotationState) + 1;

    drawAnnotation({
      anchorX: margin.left + x(finalRow.date),
      anchorY: margin.top + y(finalRow.deaths),
      boxX: 520,
      boxY: 18,
      width: 340,
      title: isAll ? "Later waves changed the leaders" : `${annotationState}: ${ordinal(rank)} overall`,
      lines: isAll
        ? [
            "California, Texas, and Florida finished",
            "first, second, and third after later waves.",
          ]
        : [
            `${formatNumber(finalRow.deaths)} reported deaths by ${formatDate(finalRow.date)}.`,
            "The annotation updates when the selected-state parameter changes.",
          ],
      color: stateColor(annotationState),
    });
  }
}

function updateSceneText(sceneIndex) {
  const scene = scenes[sceneIndex];
  document.querySelector("#scene-kicker").textContent = scene.kicker;
  document.querySelector("#scene-title").textContent = scene.title;
  document.querySelector("#scene-body").innerHTML = scene.body;
  document.querySelector("#chart-overline").textContent = scene.chartOverline;
  document.querySelector("#chart-title").textContent = scene.chartTitle;
  document.querySelector("#interaction-hint").textContent = scene.interactionHint;
  document.querySelector("#axis-note").textContent = scene.axisNote;
  document.querySelector("#chart-description").textContent = scene.description;

  const newYorkApril = rowFor("New York", "2020-04-30");
  const stat = document.querySelector("#scene-stat");

  if (sceneIndex === 0) {
    stat.innerHTML = "<strong>5 states</strong><span>finished above 50,000 cumulative deaths</span>";
  } else if (sceneIndex === 1) {
    stat.innerHTML = `<strong>${formatNumber(newYorkApril.deaths)}</strong><span>New York deaths by April 30, 2020</span>`;
  } else {
    stat.innerHTML = "<strong>1st · 2nd · 3rd</strong><span>California, Texas, and Florida in the final ranking</span>";
  }
}

function renderScene() {
  const sceneIndex = parameters.currentScene;
  updateSceneText(sceneIndex);

  sceneTabs.forEach((tab, index) => {
    const isActive = index === sceneIndex;
    tab.classList.toggle("is-active", isActive);
    if (isActive) tab.setAttribute("aria-current", "step");
    else tab.removeAttribute("aria-current");
  });

  document.querySelector("#scene-position").textContent = `${sceneIndex + 1} / 3`;
  backButton.disabled = sceneIndex === 0;
  nextButton.disabled = sceneIndex === scenes.length - 1;
  if (sceneIndex === scenes.length - 1) {
    nextButton.innerHTML = 'End of story <span aria-hidden="true">✓</span>';
  } else if (sceneIndex === scenes.length - 2) {
    nextButton.innerHTML = 'Explore the final scene <span aria-hidden="true">→</span>';
  } else {
    nextButton.innerHTML = 'Next scene <span aria-hidden="true">→</span>';
  }

  document.querySelector("#explore-controls").hidden = sceneIndex !== 2;

  if (sceneIndex === 0) {
    renderBars();
  } else if (sceneIndex === 1) {
    renderLines({
      fromDate: parseDate("2020-01-21"),
      toDate: parseDate("2020-06-30"),
      focusState: "New York",
      sceneNumber: 2,
    });
  } else {
    renderLines({
      fromDate: parseDate("2020-07-01"),
      toDate: parameters.latestDate,
      focusState: parameters.selectedState,
      sceneNumber: 3,
    });
  }
}

function changeScene(nextScene) {
  const boundedScene = Math.max(0, Math.min(scenes.length - 1, nextScene));
  if (boundedScene === parameters.currentScene) return;
  parameters.currentScene = boundedScene;
  renderScene();
  document.querySelector("#story").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
}

function attachTriggers() {
  backButton.addEventListener("click", () => changeScene(parameters.currentScene - 1));
  nextButton.addEventListener("click", () => changeScene(parameters.currentScene + 1));

  sceneTabs.forEach((tab) => {
    tab.addEventListener("click", () => changeScene(Number(tab.dataset.scene)));
  });

  stateSelect.addEventListener("change", (event) => {
    parameters.selectedState = event.target.value;
    if (parameters.currentScene === 2) renderScene();
  });

  document.addEventListener("keydown", (event) => {
    if (["SELECT", "BUTTON"].includes(document.activeElement.tagName)) return;
    if (event.key === "ArrowRight") changeScene(parameters.currentScene + 1);
    if (event.key === "ArrowLeft") changeScene(parameters.currentScene - 1);
  });
}

function showLoadError(error) {
  console.error(error);
  document.querySelector("#chart-wrap").innerHTML = `
    <div class="error-card">
      <div>
        <h3>The data could not be loaded.</h3>
        <p>Run this project from a local web server or GitHub Pages rather than opening the HTML file directly.</p>
      </div>
    </div>`;
}

async function initialize() {
  try {
    const data = await d3.csv("data/us-states.csv", (row) => ({
      date: parseDate(row.date),
      state: row.state,
      fips: row.fips,
      cases: +row.cases,
      deaths: +row.deaths,
    }));

    parameters.data = data.filter(
      (row) => row.date && Number.isFinite(row.cases) && Number.isFinite(row.deaths),
    );
    parameters.latestDate = d3.max(parameters.data, (row) => row.date);
    parameters.seriesByState = d3.group(parameters.data, (row) => row.state);
    parameters.seriesByState.forEach((values) => values.sort((a, b) => a.date - b.date));

    const latestTimestamp = +parameters.latestDate;
    const latestRows = parameters.data
      .filter((row) => +row.date === latestTimestamp)
      .sort((a, b) => d3.descending(a.deaths, b.deaths));

    parameters.latestByState = new Map(latestRows.map((row) => [row.state, row]));
    parameters.topTen = latestRows.slice(0, 10);
    parameters.topStates = latestRows.slice(0, 5).map((row) => row.state);

    document.querySelector("#dataset-period").textContent =
      `${formatDate(d3.min(parameters.data, (row) => row.date))} – ${formatDate(parameters.latestDate)}`;

    stateSelect.insertAdjacentHTML(
      "beforeend",
      parameters.topStates
        .map((stateName) => `<option value="${stateName}">${stateName}</option>`)
        .join(""),
    );

    attachTriggers();
    renderScene();
  } catch (error) {
    showLoadError(error);
  }
}

initialize();
