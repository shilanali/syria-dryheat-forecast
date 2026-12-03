(() => {
  "use strict";
  const data = window.HISTORICAL;
  const $ = id => document.getElementById("archive-" + id);
  if (!data) { $("load-error").hidden = false; return; }
  const pretty = new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeZone:"UTC"});
  const formatDay = date => pretty.format(new Date(date+"T00:00:00Z"));
  const value = (x, places=2) => x === null ? "—" : x.toFixed(places);
  const pct = x => value(x*100) + "%";
  const obsMeasures = [
    ["Maximum temperature","°C",1,"#a64e32"],
    ["Daily rainfall","mm",2,"#287764"],
    ["Trailing 30-day rainfall","mm",3,"#287764"],
    ["Relative humidity","%",4,"#415888"],
    ["Surface soil wetness","0–1 index",5,"#86622c"]
  ];
  const scoreColumns = [["rows","Scored"],["events","Events"],["warnings","Warnings"],
    ["accuracy","Accuracy"],["balanced_accuracy","Bal. acc."],["precision","Precision"],
    ["recall","Recall"],["f1","F1"],["f2","F2"],["ap","AP"],["roc_auc","ROC-AUC"],["brier","Brier"],
    ["tp","TP"],["fp","FP"],["fn","FN"],["tn","TN"]];
  const city = () => data.cities[$("city").value];
  const issue = () => $("issue").value;
  const ref = () => $("reference").value;
  let chartSpecs = [];
  for (const name of Object.keys(data.cities).sort()) $("city").add(new Option(name,name));
  $("pair-count").textContent = data.verification.verified_pairs.toLocaleString("en");

  function updateDates(preferred) {
    const dates = city().dates;
    $("issue").replaceChildren(...dates.map(day => new Option(formatDay(day),day)));
    $("issue").value = dates.includes(preferred) ? preferred : dates.at(-1);
  }

  function table(el, heads, rows, cls="") {
    el.innerHTML = `<table class="${cls}"><thead><tr>${heads.map(x=>`<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
  }

  function draw({canvas,rows,index,color}) {
    const W = Math.max(220,canvas.clientWidth), H = 160, scale = window.devicePixelRatio || 1;
    canvas.width = W*scale; canvas.height = H*scale;
    const c = canvas.getContext("2d"); c.scale(scale,scale);
    const values = rows.map(r=>r[index]).filter(x=>x!==null);
    if (!values.length) { c.fillText("No valid values",16,24); return; }
    const min = [2,3].includes(index) ? 0 : Math.min(...values);
    const axisMin = min === Math.max(...values) ? min*.95 : min;
    const axisMax = Math.max(...values,axisMin+.01);
    const x = i => 42+i*(W-58)/Math.max(1,rows.length-1);
    const y = v => H-24-(v-axisMin)/(axisMax-axisMin)*(H-42);
    c.font = "11px system-ui"; c.textAlign="right";
    for (let i=0;i<4;i++) {
      const tick=axisMin+i*(axisMax-axisMin)/3;
      c.beginPath(); c.strokeStyle="#dce3d8"; c.lineWidth=1;
      c.moveTo(42,y(tick)); c.lineTo(W-13,y(tick)); c.stroke();
      c.fillStyle="#52665e"; c.fillText(value(tick,index===5?2:1),37,y(tick)+3);
    }
    c.strokeStyle=color; c.lineWidth=2; c.beginPath();
    let continuous=false;
    rows.forEach((row,i)=>{
      if (row[index]===null) { continuous=false; return; }
      if (continuous) c.lineTo(x(i),y(row[index])); else c.moveTo(x(i),y(row[index]));
      continuous=true;
    });
    c.stroke();
    c.textAlign="left"; c.fillText(formatDay(rows[0][0]),42,H-6);
    c.textAlign="right"; c.fillText(formatDay(rows.at(-1)[0]),W-13,H-6);
  }

  function weather() {
    const period=Number($("window").value);
    const rows=city().observations.filter(x=>x[0]<=issue()).slice(-period);
    $("observation-status").textContent = `${$("city").value} · ${rows.length} days through ${formatDay(issue())}.`;
    $("weather-charts").innerHTML=obsMeasures.map(([name,unit],i)=>`<figure><figcaption><h3>${name}</h3><small>${unit}</small></figcaption><canvas id="archive-chart-${i}" role="img" aria-label="${name}, selected observation window. Exact values are in the observation table."></canvas></figure>`).join("");
    chartSpecs=obsMeasures.map(([, ,index,color],i)=>({canvas:$(`chart-${i}`),rows,index,color}));
    chartSpecs.forEach(draw);
    table($("observation-table"),["Date",...obsMeasures.map(([name,unit])=>`${name} (${unit})`)],
      [...rows].reverse().map(([date,...numbers])=>`<tr><th scope="row">${formatDay(date)}</th>${numbers.map(x=>`<td>${value(x)}</td>`).join("")}</tr>`));
  }

  function forecast() {
    const rows=city().forecasts[issue()];
    const offset=ref()==="fixed"?3:9;
    const decoded=rows.map((r,i)=>{
      const [date,temp,rain]=r;
      const [p,cutoff,warning,event,heat,dry]=r.slice(offset,offset+6);
      return {day:i+1,date,temp,rain,p,cutoff,warning,event,heat,dry};
    });
    const status=decoded.filter(r=>r.event!==null).length;
    const warnings=decoded.filter(r=>r.warning).length;
    const events=decoded.filter(r=>r.event===1).length;
    $("forecast-status").textContent=`${$("city").value} · ${formatDay(decoded[0].date)} to ${formatDay(decoded.at(-1).date)}. ${warnings} predicted warnings across 30 dates. ${events} observed events across ${status} verified dates.`;
    table($("forecast-table"),["Lead","Target date","Probability","Warning cutoff","Prediction","Outcome",
      "Max temp (°C)","Heat cutoff (°C)","30-day rain (mm)","Dry cutoff (mm)"],decoded.map(r=>{
      const cls=r.event===null?"pending":r.event===1?"observed":"";
      const outcome=r.event===null?"Unavailable":r.event===1?"Event":"No event";
      return `<tr class="${r.event===1?"event":""}"><th scope="row">${r.day}</th><td>${formatDay(r.date)}</td><td>${pct(r.p)}</td><td>${pct(r.cutoff)}</td>
        <td><span class="flag ${r.warning?"warned":""}">${r.warning?"Warning":"No warning"}</span></td><td><span class="flag ${cls}">${outcome}</span></td>
        <td>${value(r.temp)}</td><td>${value(r.heat)}</td><td>${value(r.rain)}</td><td>${value(r.dry)}</td></tr>`;
    }),"forecast-table");
  }

  function verification() {
    const label=$("label").value==="own"?ref():$("label").value;
    const group=$("group").value, policy=$("policy").value;
    const rows=data.metrics.filter(m=>m.reference===ref()&&m.label===label&&m.dimension===group&&
      (m.system==="XGBoost"||m.policy===policy));
    rows.sort((a,b)=>a.value.localeCompare(b.value,"en",{numeric:true}) ||
      ["XGBoost","climatology","persistence"].indexOf(a.system)-["XGBoost","climatology","persistence"].indexOf(b.system));
    table($("metric-table"),["Group","System",...scoreColumns.map(([,title])=>title)],
      rows.map(r=>`<tr class="${r.system==="XGBoost"?"model":""}"><th scope="row">${r.value}</th><td>${r.system}</td>
      ${scoreColumns.map(([key],i)=>`<td>${value(r[key],i<3||i>=12?0:4)}</td>`).join("")}</tr>`),"metric-table");
  }

  function refresh() { weather(); forecast(); verification(); }
  $("city").addEventListener("change",()=>{updateDates(issue()); refresh();});
  $("issue").addEventListener("change",refresh);
  $("reference").addEventListener("change",()=>{forecast(); verification();});
  $("window").addEventListener("change",weather);
  for (const id of ["label","group","policy"]) $(id).addEventListener("change",verification);
  for (const [id,date] of [["june","2026-06-30"],["july","2026-07-01"]]) {
    $(id).addEventListener("click",()=>{$("city").value="Aleppo"; updateDates(date); refresh();});
  }
  new ResizeObserver(()=>chartSpecs.forEach(draw)).observe($("weather-charts"));
  $("city").value="Aleppo";
  updateDates("2026-06-30");
  refresh();
})();
