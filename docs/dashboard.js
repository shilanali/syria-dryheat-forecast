(() => {
  "use strict";
  const data = window.DRYHEAT_DATA;
  const $ = id => document.getElementById(id);
  if (!data) {
    $("load-error").hidden = false;
    return;
  }
  const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const fullDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const syriaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Damascus", year: "numeric", month: "2-digit", day: "2-digit" });
  const utc = date => new Date(date + "T00:00:00Z");
  const names = Object.keys(data.cities).sort();
  const labels = { fixed: "Fixed benchmark", rolling: "Rolling candidate" };
  const percent = value => (value * 100).toFixed(1) + "%";
  const exactPercent = value => (value * 100).toFixed(2) + "%";
  const shade = { fixed: "#1d7b64", rolling: "#ac653d", observed: "#25413a" };
  const state = { city: "Aleppo", mode: "fixed", all: false, day: 7 };
  let viewDate;
  let chartSpecs = [];
  const visible = () => state.mode === "compare" ? ["fixed", "rolling"] : [state.mode];
  const arrived = date => date <= viewDate;
  const monthOf = date => utc(date).getUTCMonth() + 1;
  const rollingYears = city => city.rollingYears.join("–");

  for (const name of names) $("city").add(new Option(name, name));
  $("city").value = state.city;

  function cellValue(city, key, index, matrix = false) {
    const model = city[key];
    const label = matrix ? (key === "fixed" ? "F " : "R ") : "";
    const status = model.warning[index] ? "Warning" : "No warning";
    return `<span class="value ${key}${model.warning[index] ? " warn" : ""}" title="${labels[key]} · ${status}">${label}${percent(model.probability[index])}${matrix && model.warning[index] ? " •" : ""}</span>`;
  }

  function detail(city) {
    const date = city.dates[state.day];
    const status = arrived(date) ? "Date arrived · archived forecast" : "Future target · archived forecast";
    const content = visible().map(key => {
      const model = city[key];
      const [hot, dry] = model.reference[monthOf(date)];
      return `<div class="detail-card ${key}"><strong>${labels[key]} · ${exactPercent(model.probability[state.day])}</strong>
        <span>${model.warning[state.day] ? "Warning" : "No warning"} · ${exactPercent(model.cutoff[state.day])} probability cutoff</span>
        <span>Event cutoffs: max temp ≥ ${hot.toFixed(2)} °C and 30-day rain ≤ ${dry.toFixed(2)} mm</span></div>`;
    }).join("");
    $("detail").innerHTML = `<strong>${fullDate.format(utc(date))} · Day ${state.day + 1}</strong><span class="subtle">${status}</span><div class="detail-grid">${content}</div>`;
  }

  function cityCalendar(city) {
    const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const headings = weekdays.map(day => `<span class="weekday" aria-hidden="true">${day}</span>`).join("");
    const offset = (utc(city.dates[0]).getUTCDay() + 6) % 7;
    const blanks = '<span aria-hidden="true"></span>'.repeat(offset);
    const dates = city.dates.map((date, index) => {
      const summary = visible().map(key => `${labels[key]} ${percent(city[key].probability[index])}, ${city[key].warning[index] ? "warning" : "no warning"}`).join("; ");
      const dateLabel = `${fullDate.format(utc(date))}, day ${index + 1}, ${arrived(date) ? "date arrived" : "future target"}; ${summary}`;
      return `<button type="button" class="day${arrived(date) ? " arrived" : ""}${state.day === index ? " selected" : ""}"
        data-day="${index}" aria-pressed="${state.day === index}" aria-label="${dateLabel}">
        <span class="date">${shortDate.format(utc(date))}</span>${visible().map(key => cellValue(city, key, index)).join("")}</button>`;
    }).join("");
    return `<div class="calendar">${headings}${blanks}${dates}</div>`;
  }

  function allCalendar(city) {
    const columns = city.dates.map(date => `<th scope="col" class="${arrived(date) ? "arrived" : ""}">${shortDate.format(utc(date))}${arrived(date) ? '<span class="subtle"> Arrived</span>' : ""}</th>`).join("");
    const rows = names.map(name => {
      const cityData = data.cities[name];
      const values = cityData.dates.map((date, i) => `<td class="${arrived(date) ? "arrived" : ""}">${visible().map(key => cellValue(cityData, key, i, true)).join("")}</td>`).join("");
      return `<tr><th scope="row"><button type="button" data-city="${name}">${name}</button></th>${values}</tr>`;
    }).join("");
    return `<div class="table-wrap" tabindex="0" role="region" aria-label="All cities and all 30 target dates, scroll horizontally">
      <table class="matrix"><thead><tr><th scope="col">City</th>${columns}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function drawChart(spec) {
    const { canvas, observations, series, unit } = spec;
    const width = Math.max(canvas.clientWidth, 240);
    const height = 228;
    const scale = window.devicePixelRatio || 1;
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    const values = series.flatMap(line => line.values);
    const low = unit === "mm" ? 0 : Math.floor(Math.min(...values) / 5) * 5;
    const gap = Math.max((Math.max(...values) - low) / 4, 1);
    const step = Math.ceil(gap / (unit === "mm" ? 5 : 2)) * (unit === "mm" ? 5 : 2);
    const top = 14, left = 44, right = width - 18, bottom = height - 31;
    const x = index => left + index / (observations.length - 1) * (right - left);
    const y = value => bottom - (value - low) / (step * 4) * (bottom - top);
    ctx.font = "11px system-ui";
    for (let i = 0; i <= 4; i++) {
      const tick = low + i * step;
      ctx.strokeStyle = "#dfe7de";
      ctx.beginPath();
      ctx.moveTo(left, y(tick));
      ctx.lineTo(right, y(tick));
      ctx.stroke();
      ctx.fillStyle = "#52665e";
      ctx.textAlign = "right";
      ctx.fillText(String(tick), left - 7, y(tick) + 4);
    }
    const last = observations.length - 1;
    const ticks = width < 375 ? [0, Math.round(last / 2), last] : [0, .25, .5, .75, 1].map(f => Math.round(last * f));
    for (const i of ticks) {
      ctx.textAlign = i === 0 ? "left" : i === last ? "right" : "center";
      ctx.fillText(shortDate.format(utc(observations[i][0])), x(i), bottom + 19);
    }
    for (const line of [...series].reverse()) {
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.dashed ? 1.8 : 2.4;
      ctx.setLineDash(line.dashed ? [5,4] : []);
      ctx.beginPath();
      line.values.forEach((value, i) => {
        if (i === 0) ctx.moveTo(x(i), y(value));
        else {
          if (line.dashed) ctx.lineTo(x(i), y(line.values[i - 1]));
          ctx.lineTo(x(i), y(value));
        }
      });
      ctx.stroke();
    }
  }

  function chart(id, city, index, keyIndex, unit, metric) {
    const element = $(id);
    const observations = city.observations;
    const series = [
      { title: "Observed", color: shade.observed, dashed: false, values: observations.map(row => row[index]) },
      ...visible().map(key => ({ title: labels[key] + " cutoff", color: shade[key], dashed: true,
        values: observations.map(row => city[key].reference[monthOf(row[0])][keyIndex]) }))
    ];
    element.innerHTML = `<canvas role="img" aria-label="${metric} in ${state.city} for ${observations.length} days through the issue date, compared to ${visible().map(k => labels[k]).join(" and ")}. Exact values follow in the observation table."></canvas>
      <div class="chart-key">${series.map(line => `<span><i class="${line.dashed ? "dash" : ""}" style="color:${line.color}"></i>${line.title}</span>`).join("")}</div>`;
    const spec = { canvas: element.querySelector("canvas"), observations, series, unit };
    chartSpecs.push(spec);
    drawChart(spec);
  }

  function weather(city) {
    chartSpecs = [];
    $("weather-note").textContent = `${state.city} · ${city.observations.length} observation days ending ${fullDate.format(utc(city.issue))}. Cutoffs use the issue-year reference and each observation’s calendar month.`;
    chart("heat-chart", city, 1, 0, "°C", "Observed maximum temperature");
    chart("rain-chart", city, 3, 1, "mm", "Observed trailing 30-day rainfall");
    const headings = visible().map(key => `<th>${labels[key]} heat °C</th><th>${labels[key]} dry mm</th>`).join("");
    const values = [...city.observations].reverse().map(([date,temp,daily,rain]) => {
      const cutoffs = visible().map(key => city[key].reference[monthOf(date)].slice(0,2).map(value => `<td>${value.toFixed(2)}</td>`).join("")).join("");
      return `<tr><th scope="row">${shortDate.format(utc(date))}</th><td>${temp.toFixed(2)}</td><td>${daily.toFixed(2)}</td><td>${rain.toFixed(2)}</td>${cutoffs}</tr>`;
    }).join("");
    $("obs-table").innerHTML = `<table><thead><tr><th>Date</th><th>Max temp °C</th><th>Daily rain mm</th><th>30-day rain mm</th>${headings}</tr></thead><tbody>${values}</tbody></table>`;
  }

  function render() {
    const city = data.cities[state.city];
    viewDate = [syriaDate.format(new Date()), syriaDate.format(new Date(data.checked))].sort().at(-1);
    const count = city.dates.filter(arrived).length;
    const lag = Math.round((utc(viewDate) - utc(city.issue)) / 86400000);
    $("hero-issue").textContent = fullDate.format(utc(city.issue));
    $("hero-range").textContent = shortDate.format(utc(city.dates[0])) + " – " + shortDate.format(utc(city.dates.at(-1)));
    $("latency").textContent = `Viewing date ${fullDate.format(utc(viewDate))} in Syria. Last complete observation ${fullDate.format(utc(city.issue))} (${lag} days earlier). ${count} of 30 target dates have arrived. This archived issue does not update, and arrival does not confirm an outcome.`;
    $("calendar-title").textContent = state.all ? "All nine cities" : state.city;
    const notes = { fixed: "Fixed city/month reference · 2000–2005",
      rolling: `Experimental city/month reference · ${rollingYears(city)}`,
      compare: `Fixed 2000–2005 alongside experimental ${rollingYears(city)}` };
    $("reference-note").textContent = notes[state.mode];
    $("calendar-help").textContent = state.all ? "Scroll to see all 30 dates. Select a city to open its forecast calendar." + (state.mode === "compare" ? " F is fixed and R is rolling." : "") : "Select a date to see its thresholds and warning decision.";
    $("all-cities").textContent = state.all ? "Return to city calendar" : "All-city calendar";
    $("all-cities").setAttribute("aria-pressed", state.all);
    $("calendar").innerHTML = state.all ? allCalendar(city) : cityCalendar(city);
    $("detail").hidden = state.all;
    detail(city);
    weather(city);
  }

  $("city").addEventListener("change", event => {
    state.city = event.target.value;
    state.all = false;
    render();
  });
  document.querySelectorAll('input[name="mode"]').forEach(radio => radio.addEventListener("change", () => {
    if (radio.checked) { state.mode = radio.value; render(); }
  }));
  $("all-cities").addEventListener("click", () => { state.all = !state.all; render(); });
  $("calendar").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.city) {
      state.city = button.dataset.city;
      $("city").value = state.city;
      state.all = false;
      render();
      $("calendar").querySelector('[aria-pressed="true"]').focus();
      return;
    }
    state.day = Number(button.dataset.day);
    for (const day of $("calendar").querySelectorAll(".day")) {
      const selected = day === button;
      day.classList.toggle("selected", selected);
      day.setAttribute("aria-pressed", selected);
    }
    detail(data.cities[state.city]);
  });
  new ResizeObserver(() => chartSpecs.forEach(drawChart)).observe($("weather"));
  render();
})();
