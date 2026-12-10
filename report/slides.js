"use strict";

const select = (query, root = document) => root.querySelector(query);
const selectAll = (query, root = document) => [...root.querySelectorAll(query)];

const slides = selectAll(".slide", select("#deck"));
const overview = select("#overview");
const previous = select("#previous");
const next = select("#next");
const fullscreen = select("#fullscreen-button");
const steps = selectAll(".flow-step");
const flowDetails = selectAll("[data-detail]");
const flowPlay = select("#flow-play");
let index = 0;
let flowStep = 0;
let flowTimer = null;

function counter(number) {
  return String(number).padStart(2, "0");
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

for (const [position, slide] of slides.entries()) {
  const button = element("button", "jump");
  button.type = "button";
  button.append(element("span", "", counter(position + 1)), slide.dataset.title);
  button.addEventListener("click", () => {
    overview.close();
    showSlide(position);
  });
  const entry = element("li");
  entry.append(button);
  select("#overview-list").append(entry);
}
const jumpButtons = selectAll(".jump", overview);

function stopFlow() {
  if (flowTimer !== null) window.clearInterval(flowTimer);
  flowTimer = null;
  flowPlay.setAttribute("aria-pressed", "false");
  select("span", flowPlay).textContent = "播放流程";
}

function setFlowStep(position) {
  flowStep = position;
  for (const [step, button] of steps.entries()) {
    if (step === position) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
    button.classList.toggle("is-complete", step < position);
    flowDetails[step].hidden = step !== position;
    flowDetails[step].classList.toggle("is-revealed", step === position);
  }
  updateNavigation();
}

for (const [position, button] of steps.entries()) {
  button.addEventListener("click", () => {
    stopFlow();
    setFlowStep(position);
  });
}

flowPlay.addEventListener("click", () => {
  if (flowTimer !== null) {
    stopFlow();
    return;
  }
  setFlowStep(0);
  flowPlay.setAttribute("aria-pressed", "true");
  select("span", flowPlay).textContent = "暂停播放";
  flowTimer = window.setInterval(() => {
    setFlowStep(flowStep + 1);
    if (flowStep === steps.length - 1) stopFlow();
  }, 2500);
});

function updateNavigation() {
  const inFlow = slides[index].id === "flow";
  const priorStep = inFlow && flowStep > 0;
  const nextStep = inFlow && flowStep < steps.length - 1;
  previous.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  previous.setAttribute("aria-label", priorStep ? "上一步" : "上一页");
  next.setAttribute("aria-label", nextStep ? "下一步" : "下一页");
  previous.title = previous.getAttribute("aria-label");
  next.title = next.getAttribute("aria-label");
  select("#page-label").textContent = `${counter(index + 1)} / ${counter(slides.length)}`;
  const progress = select("#page-progress");
  progress.max = slides.length;
  progress.value = index + 1;
}

function showSlide(position, updateHash = true) {
  if (position < 0 || position >= slides.length) return;
  stopFlow();
  index = position;
  for (const [i, slide] of slides.entries()) {
    slide.hidden = i !== index;
    slide.classList.toggle("is-current", i === index);
    if (i === index) jumpButtons[i].setAttribute("aria-current", "page");
    else jumpButtons[i].removeAttribute("aria-current");
  }
  const hash = `#${slides[index].id}`;
  if (updateHash && window.location.hash !== hash) window.location.hash = hash;
  window.scrollTo(0, 0);
  updateNavigation();
}

function followHash() {
  const position = slides.findIndex((slide) => `#${slide.id}` === window.location.hash);
  if (position !== index) showSlide(Math.max(position, 0), false);
  else window.scrollTo(0, 0);
}

function move(direction) {
  if (slides[index].id === "flow") {
    const position = flowStep + direction;
    if (position >= 0 && position < steps.length) {
      stopFlow();
      setFlowStep(position);
      return;
    }
  }
  showSlide(index + direction);
}

previous.addEventListener("click", () => move(-1));
next.addEventListener("click", () => move(1));
window.addEventListener("hashchange", followHash);
select("#overview-button").addEventListener("click", () => overview.showModal());

async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
}

function requestFullscreen() {
  toggleFullscreen().catch(() => {
    fullscreen.title = "浏览器未开启页面全屏，可使用浏览器的全屏快捷键";
  });
}

fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener("click", requestFullscreen);
document.addEventListener("fullscreenchange", () => {
  select("#fullscreen-label").textContent = document.fullscreenElement ? "退出全屏" : "全屏";
});

document.addEventListener("keydown", (event) => {
  if (overview.open || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented || event.isComposing) return;
  const key = event.key.toLowerCase();
  if (key === " " && event.target.closest?.("button, a, input, summary")) return;
  if (["arrowright", "pagedown", " "].includes(key)) move(1);
  else if (["arrowleft", "pageup"].includes(key)) move(-1);
  else if (key === "home") showSlide(0);
  else if (key === "end") showSlide(slides.length - 1);
  else if (key === "f") requestFullscreen();
  else if (key === "o") overview.showModal();
  else return;
  event.preventDefault();
});

const bits = [1, 0];
const bitButtons = selectAll("[data-bit]");

function renderProjection() {
  const expected = 4 * bits[0] + 5 * bits[1];
  const submitted = 4 * bits[0] + 6 * bits[1];
  for (const [position, button] of bitButtons.entries()) {
    button.textContent = bits[position];
    button.setAttribute("aria-pressed", Boolean(bits[position]));
  }
  select("#projection-expected").textContent = expected;
  select("#projection-submitted").textContent = submitted;
  select("#projection-verdict").textContent = expected === submitted
    ? "投影相等。本轮漏检了第二项错误。"
    : "投影不相等。本轮检出了提交结果中的错误。";
}

for (const [position, button] of bitButtons.entries()) {
  button.addEventListener("click", () => {
    bits[position] ^= 1;
    renderProjection();
  });
}
select("#random-challenge").addEventListener("click", () => {
  const random = window.crypto.getRandomValues(new Uint8Array(1))[0];
  bits[0] = random & 1;
  bits[1] = (random >> 1) & 1;
  renderProjection();
});

const percent = (value) => `${(100 * value).toFixed(4)}%`;
const count = (value) => value.toLocaleString("en-US");

function loadTiming(timing) {
  const batches = [...new Set(timing.map((row) => row.batch))];
  const scale = Math.max(...timing.flatMap((row) => [row.exact_us_per_batch, row.projection_us_per_batch]));
  const roundButtons = selectAll("[data-rounds]", select("#timing-rounds"));
  const chart = select("#timing-chart");
  const timingsByRound = new Map(roundButtons.map((button) => {
    const rounds = Number(button.dataset.rounds);
    return [rounds, new Map(timing.filter((row) => row.rounds === rounds).map((row) => [row.batch, row]))];
  }));

  const fields = [["exact_us_per_batch", "exact"], ["projection_us_per_batch", "projected"]];
  const bars = new Map(batches.map((batch) => {
    const row = element("div", "chart-row");
    const pair = element("div", "bar-pair");
    const barsForBatch = fields.map(([key, type]) => {
      const line = element("div", "bar-line");
      const track = element("div", "bar-track");
      const bar = element("div", `bar ${type}`);
      const value = element("span", "bar-value");
      track.append(bar);
      line.append(track, value);
      pair.append(line);
      return { key, bar, value };
    });
    row.append(element("b", "", `${batch} 条 / 批`), pair);
    chart.append(row);
    return [batch, barsForBatch];
  }));

  function render(rounds) {
    const rows = timingsByRound.get(rounds);
    for (const button of roundButtons) button.setAttribute("aria-pressed", Number(button.dataset.rounds) === rounds);
    for (const [batch, barsForBatch] of bars) {
      const timingRow = rows.get(batch);
      for (const { key, value, bar } of barsForBatch) {
        value.textContent = `${timingRow[key].toFixed(2)} μs`;
        bar.style.setProperty("--bar-width", `${(100 * timingRow[key]) / scale}%`);
      }
    }
    const large = rows.get(batches.at(-1));
    const small = rows.get(batches[0]);
    const smallBatchNote = small.reduction_percent < 0
      ? ` ${small.batch} 条一批时，投影耗时为重算的 ${(1 / small.speedup).toFixed(2)} 倍。`
      : "";
    select("#timing-note").textContent = `${large.batch} 条一批、${rounds} 轮时，耗时从 ${large.exact_us_per_batch.toFixed(2)} μs 降至 ${large.projection_us_per_batch.toFixed(2)} μs，减少 ${large.reduction_percent.toFixed(1)}%。${smallBatchNote}`;
  }

  for (const button of roundButtons) button.addEventListener("click", () => render(Number(button.dataset.rounds)));
  render(16);
}

function loadAccuracy(accuracy) {
  const tbody = select("#accuracy-body");
  const buttons = new Map(accuracy.map((data) => {
    const row = element("tr");
    const rounds = element("th");
    rounds.scope = "row";
    const button = element("button", "round-selector", `${data.rounds} 轮`);
    button.type = "button";
    button.addEventListener("click", () => render(data));
    rounds.append(button);
    row.append(rounds, element("td", "", count(data.invalid_accepted)), element("td", "", percent(data.miss_rate)), element("td", "", percent(data.theoretical_max)));
    tbody.append(row);
    return [data.rounds, button];
  }));

  function render(data) {
    for (const [rounds, button] of buttons) {
      button.setAttribute("aria-pressed", data.rounds === rounds);
      button.closest("tr").classList.toggle("selected", data.rounds === rounds);
    }
    select("#accuracy-label").textContent = `${data.rounds} 轮投影`;
    select("#accuracy-rate").textContent = percent(data.miss_rate);
    select("#accuracy-count").textContent = `${count(data.invalid_trials)} 次错误核验中漏检 ${count(data.invalid_accepted)} 次。`;
    select("#accuracy-interval").textContent = `95% 区间 ${percent(data.wilson_95_low)}–${percent(data.wilson_95_high)}`;
  }

  render(accuracy.at(-1));
}

if (window.benchmarkData) {
  loadTiming(window.benchmarkData.timing);
  loadAccuracy(window.benchmarkData.accuracy);
}

document.documentElement.classList.add("js");
setFlowStep(0);
showSlide(Math.max(slides.findIndex((slide) => `#${slide.id}` === window.location.hash), 0), false);
