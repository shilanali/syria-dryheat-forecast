(async () => {
  let data = window.DRYHEAT_DATA;
  let weather = window.DRYHEAT_SEASONAL_WEATHER;
  let snapshot;
  const $ = id => document.getElementById(id);
  const arabic = {
    skip: "انتقل إلى التوقعات",
    navigation: "أقسام الموقع",
    forecast: "مخاطر الطقس المقبلة",
    weather: "الطقس التاريخي",
    about: "عن المشروع",
    archived: "توقعات مؤرشفة",
    title: "توقعات الحرّ والجفاف في سوريا",
    intro: "استكشف الاحتمال اليومي لاجتماع الحرّ والجفاف في تسع مدن سورية.",
    issue: "تاريخ الإصدار",
    window: "الفترة التي يغطيها التوقع",
    error: "تعذّر تحميل البيانات المؤرشفة. تأكد من وجود ملفات الموقع معًا ثم أعد تحميل الصفحة.",
    outlook: "مخاطر الطقس المقبلة · توقعات ٣٠ يومًا",
    city: "المدينة",
    warning: "تحذير من النموذج",
    noWarning: "دون تحذير",
    uncertainty: "تعرض الأيام ١–٧ التوقع الأقرب. وتبقى توقعات الأيام ٨–٣٠ أكثر عرضة لعدم اليقين.",
    previous: "النسخة السابقة من الموقع",
    calendarHelp: "اختر تاريخًا لعرض التفاصيل.",
    summary: "ملخص التحذيرات",
    warningCount: count => `${count} من ٣٠ يومًا شملها تحذير`,
    probability: "احتمال اجتماع الحرّ والجفاف",
    insights: "مؤشرات زراعية",
    regional: "تقدم NASA POWER تقديرات شبكية إقليمية. قد تختلف عنها القياسات في المزرعة.",
    advanced: "مؤشرات متقدمة",
    values: "القيم اليومية وتغطية البيانات",
    coverage: "التغطية حسب المؤشر",
    coverageNote: "تتبع التواريخ التوقيت الشمسي المحلي لدى NASA POWER. يوفر أرشيف ٢ كانون الأول درجات الحرارة والأمطار ورطوبة التربة السطحية والرطوبة النسبية. وتوفر استجابة منفصلة من NASA POWER المدخلات الأخرى. تظهر فجوات كل سلسلة على حدة.",
    sourceLink: "طلب البيانات الأصلي للمدينة",
    supplementLink: "طلب البيانات التكميلي للمدينة",
    soilGuide: "وحدات NASA POWER ورطوبة التربة",
    fao: "طريقة FAO-56",
    missing: "غير متاح",
    date: "التاريخ",
    meaningTitle: "ما الذي يقدّره النموذج؟",
    meaning: "يجتمع الحرّ والجفاف عندما تتحقق عتبتان محليتان للشهر وفق المرجع المناخي الثابت للفترة ٢٠٠٠–٢٠٠٥. تبلغ درجة الحرارة العظمى المئين التسعين على الأقل، ويكون مجموع الأمطار خلال ٣٠ يومًا عند المئين الخامس والعشرين أو أقل. يسجّل النموذج تحذيرًا عندما يبلغ الاحتمال العتبة المحفوظة لذلك اليوم من التوقع.",
    limitsTitle: "البيانات والقيود",
    limits: "تستخدم هذه المحاكاة البحثية بيانات رصد شبكية من NASA POWER. يمثّل تاريخ الإصدار آخر يوم في بيانات الرصد، ولا يُعرف موعد نشرها الأصلي. لم تُتحقق من صلاحية التوقعات للاستخدام التشغيلي بصورة مستقلة، ولا تصدر تنبيهات مباشرة. يقدّر النموذج الحرّ والجفاف الموسميَّين. ويتطلب تحديد الجفاف الزراعي أدلة إضافية.",
    research: "أرشيف البحث والأدلة (بالإنجليزية)",
    footer: "نموذج بحثي · بيانات مؤرشفة",
  };
  const english = {
    warning: "Model warning",
    noWarning: "No warning",
    warningCount: count => `${count} of 30 days flagged in the archived forecast`,
    probability: "Chance of hot and dry conditions",
    missing: "Missing",
    date: "Date",
  };
  const cityNames = {
    Aleppo: "حلب", Damascus: "دمشق", Daraa: "درعا", "Deir ez-Zor": "دير الزور",
    Hasakah: "الحسكة", Homs: "حمص", Latakia: "اللاذقية", Raqqa: "الرقة", Suwayda: "السويداء",
  };
  const textNodes = [...document.querySelectorAll("[data-copy]")];
  const labelNodes = [...document.querySelectorAll("[data-label]")];
  for (const element of textNodes) english[element.dataset.copy] = element.textContent;
  for (const element of labelNodes) english[element.dataset.label] = element.getAttribute("aria-label");

  let language = "en";
  let copy = english;
  let cityName = "Aleppo";
  let selectedDay = 7;
  let chartSpecs = [];
  let format;

  const utc = date => new Date(date + "T00:00:00Z");
  const modelVersion = "team-fixed-2000-2020-direct-v1";
  const validDate = date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(+utc(date)) && utc(date).toISOString().slice(0, 10) === date;
  const targetDate = (issue, lead) => new Date(+utc(issue) + lead * 86400000).toISOString().slice(0, 10);

  async function loadForecast() {
    try {
      const response = await fetch("latest-forecast.json", { cache: "no-store", signal: AbortSignal.timeout(3000) });
      if (!response.ok) return;
      const clean = await response.json();
      const names = Object.keys(cityNames);
      if (clean.schema_version !== 1 || !["refresh", "fixture"].includes(clean.status) ||
        clean.model_version !== modelVersion || !validDate(clean.issue_date) ||
        clean.freshness?.max_age_days !== 7 || clean.forecasts?.length !== 270 ||
        (clean.status === "refresh" && !Number.isFinite(Date.parse(clean.retrieved_utc)))) return;
      const cities = {};
      for (const city of names) {
        const rows = clean.forecasts.filter(row => row.city === city).sort((a, b) => a.lead_days - b.lead_days);
        if (rows.length !== 30 || rows.some((row, i) => row.lead_days !== i + 1 ||
          row.issue_date !== clean.issue_date || row.target_date !== targetDate(clean.issue_date, i + 1) ||
          row.model_version !== modelVersion || !Number.isFinite(row.probability) ||
          row.probability < 0 || row.probability > 1 || typeof row.warning !== "boolean")) return;
        cities[city] = {
          issue: clean.issue_date, dates: rows.map(row => row.target_date),
          fixed: { probability: rows.map(row => row.probability), warning: rows.map(row => row.warning) },
        };
      }
      if (clean.status === "refresh") {
        const period = clean.weather?.period;
        if (period?.length !== 2 || !period.every(validDate) || period[1] !== clean.issue_date ||
          +utc(period[1]) - +utc(period[0]) > 93 * 86400000 ||
          +utc(period[1]) - +utc(period[0]) < 88 * 86400000 ||
          !names.every(city => clean.weather?.cities?.[city]?.rows)) return;
        weather = clean.weather;
      }
      snapshot = clean;
      data = { cities };
    } catch {
      // The archived assets supply the fallback when the refresh is unavailable.
    }
  }

  function renderSource() {
    if (!snapshot) {
      $("freshness").textContent = weatherText(
        "Archive shown. No verified team forecast refresh is available in this copy.",
        "تُعرض بيانات الأرشيف. لا يتوفر تحديث مُتحقق منه لتوقعات الفريق في هذه النسخة.");
      return;
    }
    $("meaning").textContent = weatherText(
      "A hot-and-dry day meets both local monthly thresholds from the fixed 2000–2020 reference. Maximum temperature reaches at least the 90th percentile and trailing 30-day rainfall is at or below the 25th percentile. A model flag marks a calibrated probability at or above the saved F1 cutoff for that lead.",
      "يجتمع الحرّ والجفاف عند تحقق عتبتين محليتين للشهر وفق مرجع ٢٠٠٠–٢٠٢٠ الثابت. تبلغ الحرارة العظمى المئين التسعين على الأقل، ويكون مجموع أمطار آخر ٣٠ يومًا عند المئين الخامس والعشرين أو أقل. تظهر إشارة النموذج عندما يبلغ الاحتمال المُعاير عتبة F1 المحفوظة لذلك الأفق.");
    $("limits").textContent = weatherText(
      "Research prototype for seasonal heat and dryness. Model flags are research results only. Agricultural drought requires separate evidence. The issue date is the observation cutoff, so some forecast dates may have already passed when observations arrive.",
      "نموذج بحثي للحرّ والجفاف الموسميَّين. إشارات النموذج نتائج بحثية فقط. يتطلب تحديد الجفاف الزراعي أدلة منفصلة. تاريخ الإصدار هو آخر يوم للرصد، لذا قد تنقضي بعض أيام التوقع قبل وصول بيانات الرصد.");
    $("summary-label").textContent = weatherText("Research flags", "إشارات بحثية");
    $("issue-label").textContent = weatherText("Issue / observations through", "الإصدار / آخر يوم للرصد");
    $("warning-label").textContent = weatherText("Research model flag", "إشارة من النموذج البحثي");
    const facts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Damascus", calendar: "gregory" })
      .formatToParts(new Date());
    const datePart = type => facts.find(part => part.type === type).value;
    const today = `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
    const age = Math.round((utc(today) - utc(snapshot.issue_date)) / 86400000);
    const fixture = snapshot.status === "fixture";
    const stale = age > snapshot.freshness.max_age_days || age < 1;
    const status = fixture ? weatherText("Historical fixture preview", "معاينة اختبار تاريخي") : stale
      ? weatherText("Stale · last successful forecast", "قديم · آخر توقع ناجح")
      : weatherText("Latest successful research forecast", "آخر توقع بحثي ناجح");
    $("forecast-status").textContent = status;
    $("freshness").textContent = fixture
      ? weatherText(`Saved 2025 fixture · ${modelVersion}. Weather below is the separately dated archive.`,
        `اختبار محفوظ لعام ٢٠٢٥ · ${modelVersion}. الطقس أدناه من أرشيف مؤرّخ بشكل مستقل.`)
      : weatherText(`${format.count.format(age)} days since observation cutoff · Last successful retrieval ${format.retrieval.format(new Date(snapshot.retrieved_utc))} UTC · ${modelVersion}`,
        `مرّ ${format.count.format(age)} يومًا منذ آخر رصد · آخر جلب ناجح ${format.retrieval.format(new Date(snapshot.retrieved_utc))} UTC · ${modelVersion}`);
    document.title = `${copy.title} | ${status}`;
    $("footer-status").textContent = weatherText("Research prototype · Model flags for research only", "نموذج بحثي · الإشارات لأغراض البحث فقط");
    if (!fixture) {
      $("coverage-note").textContent = weatherText(
        "Dates use NASA POWER local solar time. The three-month window ends at the shared observation cutoff. Gaps are shown for each series.",
        "تتبع التواريخ التوقيت الشمسي المحلي لدى NASA POWER. تنتهي فترة الأشهر الثلاثة عند آخر يوم رصد مشترك. تظهر فجوات كل سلسلة على حدة.");
    }
  }

  const name = city => language === "ar" ? cityNames[city] : city;
  const warningLabel = warning => snapshot
    ? (warning ? weatherText("Research model flag", "إشارة من النموذج البحثي") : weatherText("No model flag", "دون إشارة"))
    : (warning ? copy.warning : copy.noWarning);
  const percentage = (value, digits) => format.percent[digits].format(value);
  const amount = value => format.amount.format(value);

  function setFormat() {
    const locale = language === "ar" ? "ar-SY" : "en-GB";
    const dateFormat = options => new Intl.DateTimeFormat(locale, { timeZone: "UTC", calendar: "gregory", ...options });
    const numberFormat = (digits, options) => new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits, maximumFractionDigits: digits, ...options,
    });
    format = {
      short: dateFormat({ day: "numeric", month: "short" }),
      full: dateFormat({ day: "numeric", month: "short", year: "numeric" }),
      retrieval: dateFormat({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
      weekday: dateFormat({ weekday: "short" }),
      percent: { 1: numberFormat(1, { style: "percent" }), 2: numberFormat(2, { style: "percent" }) },
      amount: numberFormat(2),
      count: numberFormat(0),
      tick: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    };
  }

  function detail(city) {
    const { fixed, dates } = city;
    const date = utc(dates[selectedDay]);
    $("detail").innerHTML = `
      <h3>${format.full.format(date)}</h3>
      <p class="detail-prob">${percentage(fixed.probability[selectedDay], 2)}</p>
      <p class="muted">${copy.probability}</p>
      <p><strong>${warningLabel(fixed.warning[selectedDay])}</strong></p>
      <p class="muted">${selectedDay < 7
        ? weatherText("Days 1–7 · Shorter outlook", "الأيام ١–٧ · التوقع الأقرب")
        : weatherText("Days 8–30 · More tentative outlook", "الأيام ٨–٣٠ · توقع أكثر عرضة لعدم اليقين")}</p>`;
  }

  function renderForecast(city) {
    const { dates, fixed } = city;
    $("issue").textContent = format.full.format(utc(city.issue));
    $("range").textContent = format.full.formatRange(utc(dates[0]), utc(dates.at(-1)));
    $("calendar-title").textContent = name(cityName);

    const warningRanges = [];
    dates.forEach((date, index) => {
      if (!fixed.warning[index]) return;
      if (fixed.warning[index - 1]) warningRanges.at(-1)[1] = date;
      else warningRanges.push([date, date]);
    });
    const warningCount = fixed.warning.filter(Boolean).length;
    const warningDates = warningRanges.map(([start, end]) => format.short.formatRange(utc(start), utc(end)));
    $("summary").innerHTML = `<p class="warning-count">${snapshot ? weatherText(`${format.count.format(warningCount)} of 30 days flagged`, `${format.count.format(warningCount)} من ٣٠ يومًا شملتها إشارة`) : copy.warningCount(format.count.format(warningCount))}</p>
      ${warningDates.length ? `<p class="muted warning-dates">${warningDates.join(language === "ar" ? "، " : ", ")}</p>` : ""}`;

    const headings = Array.from({ length: 7 }, (_, index) =>
      `<span class="weekday" aria-hidden="true">${format.weekday.format(new Date(Date.UTC(2026, 10, 30 + index)))}</span>`).join("");
    const offset = (utc(dates[0]).getUTCDay() + 6) % 7;
    const blanks = '<span aria-hidden="true"></span>'.repeat(offset);
    const buttons = dates.map((date, index) => {
      const warning = fixed.warning[index];
      const chance = percentage(fixed.probability[index], 1);
      const label = `${format.full.format(utc(date))} · ${chance} · ${warningLabel(warning)}`;
      return `<button type="button" class="day${warning ? " warn" : ""}" data-day="${index}" aria-pressed="${index === selectedDay}" aria-label="${label}">
        <span>${format.short.format(utc(date))}</span><strong>${chance}</strong></button>`;
    }).join("");
    $("calendar").innerHTML = headings + blanks + buttons;
    detail(city);
  }

  const keys = ["tmax", "tmin", "rain", "surface", "rh", "root", "wind", "direction", "solar", "dew", "pressure"];
  const metrics = {
    tmax: ["Maximum", "العظمى", "°C", "°C", "#a64c24"],
    tmin: ["Minimum", "الصغرى", "°C", "°C", "#31598a"],
    rain: ["Daily rainfall", "الأمطار اليومية", "mm/day", "مم/يوم", "#36675d"],
    total: ["Cumulative rainfall", "الأمطار التراكمية", "mm", "مم", "#36675d"],
    surface: ["Surface", "السطحية", "0–1", "٠–١", "#6d5636"],
    root: ["Root zone", "منطقة الجذور", "0–1", "٠–١", "#347160"],
    rh: ["Relative humidity", "الرطوبة النسبية", "%", "%", "#31598a"],
    wind: ["Wind speed at 2 m", "سرعة الرياح على ارتفاع مترين", "m/s", "م/ث", "#36675d"],
    direction: ["Wind direction at 10 m", "اتجاه الرياح على ارتفاع ١٠ أمتار", "°", "°", "#36675d"],
    solar: ["Incoming solar radiation", "الإشعاع الشمسي الوارد", "MJ/m²/day", "ميغاجول/م²/يوم", "#a64c24"],
    vpd: ["Daily VPD estimate", "تقدير العجز اليومي في ضغط البخار", "kPa", "كيلوباسكال", "#a64c24"],
    et0: ["Reference evapotranspiration (ET₀)", "التبخر والنتح المرجعي (ET₀)", "mm/day", "مم/يوم", "#31598a"],
  };
  const weatherText = (en, ar) => language === "ar" ? ar : en;
  const metricName = key => weatherText(metrics[key][0], metrics[key][1]);
  const unit = key => weatherText(metrics[key][2], metrics[key][3]);
  const chartColors = key => metrics[key][4];
  const finite = rows => rows.filter(Number.isFinite);
  const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  const saturation = temperature => .6108 * Math.exp(17.27 * temperature / (temperature + 237.3));
  const metricTableName = key => ({
    tmax: weatherText("Maximum temperature", "درجة الحرارة العظمى"),
    tmin: weatherText("Minimum temperature", "درجة الحرارة الصغرى"),
    surface: weatherText("Surface soil wetness", "رطوبة سطح التربة"),
    root: weatherText("Root-zone soil wetness", "رطوبة منطقة الجذور"),
  })[key] ?? metricName(key);

  function waterDemand(day, latitude, elevation) {
    const { tmax, tmin, dew, pressure, wind, solar } = day;
    if (![tmax, tmin, dew].every(Number.isFinite)) return { vpd: null, et0: null };
    // FAO-56 equations 11, 12 and 14. Daily dew point is used to approximate actual vapour pressure.
    const es = (saturation(tmax) + saturation(tmin)) / 2;
    const ea = saturation(dew);
    const vpd = Math.max(0, es - ea);
    if (![latitude, elevation, pressure, wind, solar].every(Number.isFinite)) return { vpd, et0: null };

    // FAO-56 daily Penman–Monteith, equations 6, 8, 13, 21–25, 36, 38–40 and 42.
    const date = utc(day.date);
    const dayOfYear = (date - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000;
    const angle = 2 * Math.PI * dayOfYear / 365;
    const phi = latitude * Math.PI / 180;
    const declination = .409 * Math.sin(angle - 1.39);
    const sunset = Math.acos(-Math.tan(phi) * Math.tan(declination));
    const ra = 24 * 60 / Math.PI * .082 * (1 + .033 * Math.cos(angle)) *
      (sunset * Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.sin(sunset));
    const rso = (.75 + 2e-5 * elevation) * ra;
    const cloud = Math.min(1, solar / rso);
    const longwave = 4.903e-9 * ((tmax + 273.16) ** 4 + (tmin + 273.16) ** 4) / 2 *
      (.34 - .14 * Math.sqrt(ea)) * (1.35 * cloud - .35);
    const netRadiation = .77 * solar - longwave;
    const temperature = (tmax + tmin) / 2;
    const slope = 4098 * saturation(temperature) / (temperature + 237.3) ** 2;
    const gamma = .000665 * pressure;
    const et0 = (.408 * slope * netRadiation + gamma * 900 / (temperature + 273) * wind * vpd) /
      (slope + gamma * (1 + .34 * wind));
    return { vpd, et0: Math.max(0, et0) };
  }

  function drawChart({ canvas, days, series, kind, bounds }) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    const present = finite(series.flatMap(({key}) => days.map(day => day[key])));
    const low = bounds?.[0] ?? (kind === "temperature" ? Math.min(0, Math.floor(Math.min(0, ...present) / 5) * 5) : 0);
    const rawStep = Math.max(.25, (Math.max(low, ...present) - low) / 4);
    const step = bounds ? (bounds[1] - low) / 4 : Math.ceil(rawStep * 4) / 4;
    const top = 14, left = 43, right = width - 20, bottom = height - 31;
    const last = days.length - 1;
    const x = index => left + index / last * (right - left);
    const y = value => bottom - (value - low) / (step * 4) * (bottom - top);
    ctx.direction = document.documentElement.dir;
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
      ctx.fillText(format.tick.format(tick), left - 6, y(tick) + 4);
    }
    const ticks = width < 375 ? [0, Math.round(last / 2), last] : [0, .25, .5, .75, 1].map(f => Math.round(last * f));
    for (const i of ticks) {
      ctx.textAlign = i === 0 ? "left" : i === last ? "right" : "center";
      ctx.fillText(format.short.format(utc(days[i].date)), x(i), bottom + 19);
    }
    const bar = Math.max(1, (right - left) / days.length * .72);
    for (const { key } of series) {
      ctx.fillStyle = ctx.strokeStyle = chartColors(key);
      ctx.lineWidth = 1.7;
      ctx.setLineDash(key === "tmin" || key === "root" ? [4, 3] : []);
      ctx.beginPath();
      days.forEach((day, i) => {
        const value = day[key];
        if (!Number.isFinite(value)) return;
        if (kind === "bar") ctx.fillRect(x(i) - bar / 2, y(value), bar, bottom - y(value));
        else if (kind === "points" || !Number.isFinite(days[i - 1]?.[key])) ctx.moveTo(x(i), y(value));
        else ctx.lineTo(x(i), y(value));
      });
      ctx.stroke();
      if (kind !== "bar") {
        days.forEach((day, i) => {
          if (!Number.isFinite(day[key])) return;
          if (kind !== "points" && (Number.isFinite(days[i - 1]?.[key]) || Number.isFinite(days[i + 1]?.[key]))) return;
          ctx.beginPath();
          ctx.arc(x(i), y(day[key]), 1.7, 0, 2 * Math.PI);
          ctx.fill();
        });
      }
    }
    ctx.strokeStyle = "#77857c";
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    days.forEach((day, i) => {
      if (series.every(({key}) => Number.isFinite(day[key]))) return;
      ctx.moveTo(x(i), top);
      ctx.lineTo(x(i), bottom);
    });
    ctx.stroke();
    if (!present.length) {
      ctx.textAlign = "center";
      ctx.fillText(copy.missing, (left + right) / 2, (top + bottom) / 2);
    }
  }

  function renderCharts(days) {
    const chart = (en, ar, enNote, arNote, series, kind, bounds) =>
      ({ title: weatherText(en, ar), note: weatherText(enNote, arNote), series: series.map(key => ({ key })), kind, bounds });
    const single = (key, enNote, arNote, kind, bounds) =>
      chart(metrics[key][0], metrics[key][1], enNote, arNote, [key], kind, bounds);
    const essentials = [
      chart("Air temperature", "حرارة الهواء", "Daily highs and lows at 2 m (°C)", "العظمى والصغرى يوميًا على ارتفاع مترين (°C)", ["tmax", "tmin"], "temperature"),
      single("rain", "Corrected daily precipitation (mm/day)", "الهطول اليومي المصحح (مم/يوم)", "bar"),
      chart("Soil wetness", "رطوبة التربة", "Relative wetness, 0 (dry) to 1 (saturated)", "رطوبة نسبية من ٠ (جافة) إلى ١ (مشبعة)", ["surface", "root"], "soil", [0, 1]),
    ];
    const advanced = [
      single("total", "Running sum (mm). The series stops at the first missing rainfall day.", "المجموع التراكمي (مم). يتوقف عند أول يوم تغيب فيه بيانات الأمطار."),
      single("rh", "Daily relative humidity at 2 m (%)", "الرطوبة النسبية اليومية على ارتفاع مترين (%)", undefined, [0, 100]),
      single("wind", "Daily wind speed (m/s)", "سرعة الرياح اليومية (م/ث)"),
      single("direction", "Degrees from north. North is 0° or 360°.", "بالدرجات من الشمال. الشمال هو ٠° أو ٣٦٠°.", "points", [0, 360]),
      single("solar", "Daily surface shortwave energy (MJ/m²/day)", "طاقة الإشعاع الشمسي قصير الموجة عند السطح (ميغاجول/م²/يوم)"),
      single("vpd", "Approximation from daily temperature extremes and mean dew point (kPa).", "تقدير تقريبي من الحرارة العظمى والصغرى ومتوسط نقطة الندى (كيلوباسكال)."),
      single("et0", "FAO-56 daily Penman–Monteith for reference grass (mm/day).", "معادلة بنمان–مونتيث اليومية وفق FAO-56 لسطح عشبي مرجعي (مم/يوم)."),
    ];
    chartSpecs = [];
    for (const [id, specs] of [["weather-essentials", essentials], ["weather-advanced", advanced]]) {
      const figures = specs.map(spec => {
        const figure = document.createElement("figure");
        figure.className = "panel";
        const key = spec.series.length > 1 ? '<div class="chart-key muted">' + spec.series.map(({ key }) =>
          `<span><i style="--series:${chartColors(key)}" aria-hidden="true"></i>${metricName(key)}</span>`).join("") + "</div>" : "";
        figure.innerHTML = `<figcaption><h3>${spec.title}</h3><p class="muted">${spec.note}</p>${key}</figcaption>`;
        const canvas = document.createElement("canvas");
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", `${spec.title} · ${$("weather-note").textContent}. ${copy.values}`);
        figure.append(canvas);
        chartSpecs.push({ ...spec, canvas, days });
        return figure;
      });
      $(id).replaceChildren(...figures);
    }
    chartSpecs.forEach(drawChart);
  }

  function renderInsights(days) {
    const rain = finite(days.map(day => day.rain));
    const vpd = finite(days.map(day => day.vpd));
    const et0 = finite(days.map(day => day.et0));
    const observed = (count, total = days.length) =>
      weatherText(`${format.count.format(count)}/${format.count.format(total)} days with data`, `البيانات متاحة في ${format.count.format(count)} من ${format.count.format(total)} يومًا`);
    let streak = 0;
    let longest = 0;
    for (const day of days) {
      streak = Number.isFinite(day.rain) && day.rain < 1 ? streak + 1 : 0;
      longest = Math.max(longest, streak);
    }
    const wet = [...days].reverse().findIndex(day => Number.isFinite(day.surface));
    const end = wet < 0 ? 0 : days.length - wet;
    const latest = days.slice(Math.max(0, end - 7), end);
    const earliest = days.slice(0, 7);
    const wetChange = end >= 14 && [latest, earliest].every(period => period.every(day => Number.isFinite(day.surface)))
      ? mean(latest.map(day => day.surface)) - mean(earliest.map(day => day.surface)) : null;
    const numeric = (value, units = "") => Number.isFinite(value) ? `${amount(value)} ${units}`.trim() : copy.missing;
    const weatherRange = period => format.short.formatRange(utc(period[0].date), utc(period.at(-1).date));
    const cards = [
      [weatherText("Rainfall accumulation", "مجموع الأمطار"), numeric(rain.length ? rain.reduce((a, b) => a + b, 0) : null, unit("total")), observed(rain.length)],
      [weatherText("Longest observed dry spell", "أطول فترة جفاف مرصودة"), rain.length ? format.count.format(longest) : copy.missing,
        weatherText("Consecutive days below 1 mm of rain. Missing days break a spell.", "أيام متتالية يقل فيها المطر عن ١ مم. تنقطع السلسلة عند غياب البيانات.")],
      [weatherText("Surface wetness change", "تغيّر رطوبة سطح التربة"), numeric(wetChange),
        wetChange === null ? weatherText("Two complete seven-day windows required.", "يلزم توفر البيانات لفترتين كاملتين من سبعة أيام.") :
          weatherText("Latest seven-day mean minus first seven-day mean", "متوسط الأيام السبعة الأخيرة مطروحًا منه متوسط الأيام السبعة الأولى") +
          ` · ${weatherRange(latest)} / ${weatherRange(earliest)} · ${unit("surface")}`],
      [weatherText("Atmospheric water demand", "الطلب الجوي على الماء"),
        numeric(vpd.length ? mean(vpd) : null, unit("vpd")),
        weatherText("Mean daily VPD estimate", "متوسط التقدير اليومي لعجز ضغط البخار") + ` · ${observed(vpd.length)}` +
        (et0.length ? ` · ET₀ ${numeric(mean(et0), unit("et0"))} (${observed(et0.length)})` : "")],
    ];
    $("insight-cards").innerHTML = cards.map(([title, value, note]) =>
      `<article class="panel"><h3>${title}</h3><p class="metric-value">${value}</p><p class="muted">${note}</p></article>`).join("");
  }

  function renderWeather() {
    const source = weather?.cities?.[cityName];
    const [start, end] = (weather?.period ?? ["2026-09-01", "2026-11-30"]).map(utc);
    const days = [];
    let accumulation = 0;
    for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
      const iso = date.toISOString().slice(0, 10);
      const day = { date: iso };
      keys.forEach((key, index) => { day[key] = source?.rows[iso]?.[index] ?? null; });
      accumulation = Number.isFinite(day.rain) && accumulation !== null ? accumulation + day.rain : null;
      days.push({ ...day, total: accumulation, ...waterDemand(day, source?.latitude, source?.elevation) });
    }
    const displayed = ["tmax", "tmin", "rain", "total", "surface", "root", "rh", "wind", "direction", "solar", "vpd", "et0"];
    const range = format.full.formatRange(start, end);
    const essentials = days.filter(day => ["tmax", "tmin", "rain", "surface"].every(key => Number.isFinite(day[key])));
    const coverage = essentials.length ? format.full.formatRange(utc(essentials[0].date), utc(essentials.at(-1).date)) : copy.missing;
    const coreDates = new Set(essentials.map(day => day.date));
    const gaps = days.filter(day => !coreDates.has(day.date));
    const gapDates = gaps.length === days.length ? range :
      gaps.map(day => format.short.format(utc(day.date))).join(weatherText(", ", "، "));
    const counts = weatherText(`${format.count.format(essentials.length)}/${format.count.format(days.length)} days`,
      `${format.count.format(essentials.length)} من ${format.count.format(days.length)} يومًا`);
    const coverageLabel = snapshot?.status === "refresh"
      ? weatherText("Core weather coverage", "تغطية بيانات الطقس الأساسية")
      : weatherText("Core archive coverage", "تغطية الأرشيف الأساسي");
    $("weather-note").textContent = `${name(cityName)} · ${range} · ${coverageLabel} ${coverage} (${counts})` +
      (gaps.length ? weatherText(` · Core data missing ${gapDates}`, ` · البيانات الأساسية غير متاحة في ${gapDates}`) : "");
    $("insights-note").textContent = `${name(cityName)} · ${range} · ` +
      weatherText("Summaries use the days with available inputs.", "تستند الملخصات إلى الأيام التي تتوفر بياناتها.");
    for (const [id, url] of [["weather-source", source?.archive?.url], ["supplement-source", source?.supplement?.url]]) {
      const safe = typeof url === "string" && url.startsWith("https://power.larc.nasa.gov/api/");
      $(id).hidden = !safe;
      if (safe) $(id).href = url;
      else $(id).removeAttribute("href");
    }
    const col = label => `<th scope="col">${label}</th>`;
    $("coverage-table").innerHTML = `<table><thead><tr>${[
      weatherText("Indicator", "المؤشر"), weatherText("Days with values", "الأيام ذات القيم"), weatherText("Dates without values", "التواريخ دون قيم")
    ].map(col).join("")}</tr></thead><tbody>${displayed.map(key => {
      const gaps = days.filter(day => !Number.isFinite(day[key]));
      const gapDates = gaps.length === days.length ? range : gaps.map(day => format.short.format(utc(day.date))).join(weatherText(", ", "، "));
      return `<tr><th scope="row">${metricTableName(key)}</th><td>${format.count.format(days.length - gaps.length)}/${format.count.format(days.length)}</td><td>${gapDates || "—"}</td></tr>`;
    }).join("")}</tbody></table>`;
    const rows = [...days].reverse().map(day =>
      `<tr><th scope="row"><time datetime="${day.date}">${format.short.format(utc(day.date))}</time></th>${displayed.map(key =>
        `<td>${Number.isFinite(day[key]) ? amount(day[key]) : copy.missing}</td>`).join("")}</tr>`).join("");
    $("obs-table").innerHTML = `<table><thead><tr>${[copy.date, ...displayed.map(key =>
      `${metricTableName(key)} (${unit(key)})`)].map(col).join("")}</tr></thead><tbody>${rows}</tbody></table>`;
    renderCharts(days);
    renderInsights(days);
  }

  function renderCity() {
    const city = data.cities[cityName];
    for (const id of ["city", "weather-city"]) $(id).value = cityName;
    renderForecast(city);
    renderWeather();
  }

  function renderLanguage() {
    copy = language === "ar" ? arabic : english;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.title = `${copy.title} | ${copy.archived}`;
    $("language").lang = language === "ar" ? "en" : "ar";
    $("language").textContent = language === "ar" ? "English" : "العربية";
    for (const element of textNodes) element.textContent = copy[element.dataset.copy];
    for (const element of labelNodes) element.setAttribute("aria-label", copy[element.dataset.label]);

    if (!data) {
      $("load-error").hidden = false;
      $("forecast").hidden = true;
      $("weather").hidden = true;
      $("insights").hidden = true;
      return;
    }

    setFormat();
    renderSource();
    for (const id of ["city", "weather-city"]) {
      $(id).replaceChildren(...Object.keys(data.cities).sort().map(city => new Option(name(city), city)));
    }
    renderCity();
  }

  $("language").addEventListener("click", () => {
    language = language === "en" ? "ar" : "en";
    renderLanguage();
  });
  for (const id of ["city", "weather-city"]) {
    $(id).addEventListener("change", event => {
      cityName = event.target.value;
      renderCity();
    });
  }
  $("advanced").addEventListener("toggle", () => chartSpecs.forEach(drawChart));
  $("calendar").addEventListener("click", event => {
    const button = event.target.closest("button[data-day]");
    if (!button) return;
    selectedDay = Number(button.dataset.day);
    $("calendar").querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    detail(data.cities[cityName]);
  });
  new ResizeObserver(() => chartSpecs.forEach(drawChart)).observe($("weather"));
  await loadForecast();
  renderLanguage();
})();
