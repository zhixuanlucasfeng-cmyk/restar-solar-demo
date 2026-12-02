"use strict";

const byId = (id) => document.getElementById(id);
const buttons = [...document.querySelectorAll("[data-scenario]")];
const bars = [...byId("battery-bar").children];
const loopButton = byId("loop");
const channels = ["ac", "usb"];
const interval = 8000;
const scenarios = [
  { name: "光伏优先", pv: 620, grid: 0, ac: 286, usb: 28, soc: 78, temp: 34.3 },
  { name: "市电补充", pv: 142, grid: 426, ac: 342, usb: 28, soc: 80, temp: 34.8 },
  { name: "电池供电", pv: 0, grid: 0, ac: 246, usb: 22, soc: 81, temp: 32.1 },
  { name: "待机", pv: 0, grid: 0, ac: 0, usb: 0, soc: 79, temp: 31.8 }
];

let loop = true;
let scenario = 0;
let phaseStarted = performance.now();
let lastSample = phaseStarted;
const enabled = { ac: true, usb: true };

function reading(index, time) {
  const phase = scenarios[index];
  const wave = (key, amplitude, offset) =>
    phase[key] ? Math.round(phase[key] + Math.sin(time / 900 + offset) * amplitude) : 0;
  const pv = wave("pv", 39, 0);
  const grid = wave("grid", 17, .9);
  const ac = enabled.ac ? wave("ac", 20, 1.4) : 0;
  const usb = enabled.usb ? wave("usb", 3, .5) : 0;
  return { pv, grid, ac, usb, input: pv + grid, output: ac + usb, soc: phase.soc, temp: phase.temp };
}

let history = Array.from({ length: 61 }, (_, position) => {
  const time = (position - 60) * 1000;
  const phase = (Math.floor(time / interval) % 4 + 4) % 4;
  return reading(phase, time);
});

function drawTrend() {
  function path(key) {
    return history.map((sample, index) => {
      const y = (100 - sample[key] / 8).toFixed(1);
      return (index === 0 ? "M" : "L") + index * 4 + " " + y;
    }).join(" ");
  }
  const input = path("input");
  byId("chart-input").setAttribute("d", input);
  byId("chart-output").setAttribute("d", path("output"));
  byId("chart-area").setAttribute("d", input + " V100 H0 Z");
}

function refresh(now = performance.now(), changed = false) {
  if (loop && now - phaseStarted >= interval) {
    const steps = Math.floor((now - phaseStarted) / interval);
    scenario = (scenario + steps) % scenarios.length;
    phaseStarted += steps * interval;
  }
  const values = reading(scenario, now);
  loopButton.setAttribute("aria-checked", loop);
  byId("phase-name").textContent = scenarios[scenario].name;
  byId("cycle-status").textContent = loop ? "每 8 秒切换" : "手动选择";
  buttons.forEach((button, index) => {
    button.setAttribute("aria-pressed", index === scenario);
    button.style.setProperty("--progress", loop && index === scenario ? (now - phaseStarted) / interval : 0);
  });
  for (const key of ["pv", "grid", ...channels]) {
    byId(key).textContent = values[key];
    byId("wire-" + key).classList.toggle("active", values[key] > 0);
  }
  byId("total-in").textContent = values.input;
  byId("total-out").textContent = values.output;
  byId("soc").firstChild.nodeValue = values.soc;
  byId("temp").textContent = values.temp.toFixed(1) + " °C";
  const net = values.input - values.output;
  byId("battery-state").textContent = net > 0 ? "充电中" : net < 0 ? "放电中" : "待机";
  bars.forEach((bar, index) => {
    const fill = Math.max(0, Math.min(100, values.soc * bars.length - index * 100));
    bar.style.setProperty("--fill", fill + "%");
  });
  for (const channel of channels) {
    byId(channel + "-switch").setAttribute("aria-checked", enabled[channel]);
    byId(channel + "-status").textContent = !enabled[channel] ? "已关闭" : values[channel] ? "供电中" : "已开启 · 待机";
  }
  if (now - lastSample >= 1000 || changed) {
    history = now - lastSample >= 1000 ? [...history.slice(1), values] : [...history.slice(0, -1), values];
    lastSample = now;
    drawTrend();
  }
}

loopButton.addEventListener("click", () => {
  loop = !loop;
  phaseStarted = performance.now();
  refresh(phaseStarted, true);
});
buttons.forEach((button, index) => button.addEventListener("click", () => {
  loop = false;
  scenario = index;
  phaseStarted = performance.now();
  refresh(phaseStarted, true);
}));
for (const channel of channels) {
  byId(channel + "-switch").addEventListener("click", () => {
    enabled[channel] = !enabled[channel];
    refresh(performance.now(), true);
  });
}
byId("about-open").addEventListener("click", () => byId("about").showModal());
refresh(phaseStarted, true);
setInterval(refresh, 200);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
