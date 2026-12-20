const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  form = $("form");
const cats = ["Rent", "Groceries", "Gas", "Other"],
  colors = ["#319172", "#8a80ce", "#ffb758", "#eb7c98"];
const today = new Date(),
  monthKey = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
  now = monthKey(today);
const shift = (m, i) =>
    monthKey(new Date(+m.slice(0, 4), +m.slice(5) - 1 + i, 1)),
  title = (m) =>
    new Date(m + "-01T12:00").toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    });
const cash = (n) =>
    (n / 100).toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: n % 100 ? 2 : 0,
    }),
  cents = (n) => Math.round(Number(n) * 100);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const sum = (a) => a.reduce((x, y) => x + y, 0),
  blank = () => ({ months: {}, goal: null, name: "Budget" });
let month = now,
  data = blank(),
  trends = undefined,
  timer,
  chart;
const page = location.pathname.split("/").pop().replace(".html", "") || "index";
function notify(s) {
  $("#toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 4500);
}
function current() {
  return data.months[month] || { limits: [0, 0, 0, 0], items: [] };
}
async function persist() {
  const result = await readJSON(
    await fetch("/api/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
  data = result.budget;
}
function bar(n, c) {
  return `<div class="track"><div style="width:${Math.min(100, n)}%;background:${c}"></div></div>`;
}
function badge(s, c = "") {
  return `<span class="badge ${c}">${s}</span>`;
}
function goal() {
  const g = data.goal;
  if (!g)
    return `<h2>Savings goal</h2><p>Pick a target and deadline to see how much to save each month.</p><br><button onclick="setGoal()">Set goal</button>`;
  const left = Math.max(0, g.total - g.saved),
    months =
      (+g.end.slice(0, 4) - today.getFullYear()) * 12 +
      Number(g.end.slice(5)) -
      today.getMonth() -
      1,
    need = Math.ceil(left / Math.max(1, months)),
    pct = Math.floor((g.saved * 100) / g.total);
  let status = !left
    ? badge("Reached")
    : months <= 0
      ? badge("Due", "bad")
      : g.plan >= need
        ? badge("On track")
        : g.plan >= need * 0.8
          ? badge("Behind", "warn")
          : badge("At risk", "bad");
  return `<div class="row"><h2>${esc(g.name)}</h2>${status}<button onclick="setGoal()">Edit goal</button></div>
 <div class="row"><div><span class="big">${cash(g.saved)}</span> <small>of ${cash(g.total)}</small></div><b>${pct}%</b></div>
 ${bar(pct, "#146849")}<b>${!left ? "Goal reached!" : months <= 0 ? `${cash(left)} remaining. Update your deadline.` : `Save ${cash(need)}/month through ${title(g.end)}.`}</b>
 <p class="sub">Current plan · ${cash(g.plan)}/month ${left && months > 0 && need > g.plan ? " · " + cash(need - g.plan) + " short per month" : ""}</p>`;
}
function render() {
  chart?.destroy();
  document
    .querySelectorAll("nav a")
    .forEach((a) =>
      a.classList.toggle("active", a.getAttribute("href") === page + ".html"),
    );
  if (page === "about") {
    main.innerHTML = info();
    return;
  }
  if (page === "planner") {
    planner();
    return;
  }
  const { limits, items } = current(),
    spent = cats.map((_, i) =>
      sum(items.filter((x) => x.i === i).map((x) => x.amount)),
    ),
    total = sum(spent),
    budget = sum(limits),
    diff = budget - total,
    pct = budget ? Math.round((total / budget) * 100) : 0;
  const label = (i) =>
    `<span><span class="dot" style="--c:${colors[i]}"></span>${cats[i]}</span>`;
  main.innerHTML = `<div class="row"><div><h1>Monthly overview</h1><div class="month"><button aria-label="Previous month" onclick="move(-1)">‹</button>${title(month)}<button aria-label="Next month" onclick="move(1)">›</button>${data.sample ? '<button class="tiny" style="font-size:13px" onclick="reset()">Sample budget · Start fresh</button>' : ""}</div></div><div class="row"><button onclick="budgetForm()">Edit budget</button><button class="primary" onclick="expense()">+ Add expense</button></div></div>
 <div class="grid"><section class="hero"><p>Total spent</p><div class="row"><div><span class="big">${cash(total)}</span> <small>of ${cash(budget)} budgeted</small></div><b>${cash(Math.abs(diff))} ${diff < 0 ? "over" : "left"}</b></div>${bar(budget ? pct : total ? 100 : 0, diff < 0 ? "#ff91a1" : "#bbed8c")}<div class="row"><small>${budget ? pct + "% of budget used" : "Set a budget to get started"}</small><small>${cats
   .map((s, i) =>
     spent[i] > limits[i]
       ? `${s} is ${cash(spent[i] - limits[i])} over budget`
       : "",
   )
   .filter(Boolean)
   .join(" · ")}</small></div></section>
 <section class="goal">${goal()}</section>
 <section><div class="row"><h2>Category budgets</h2><small>Spent / limit</small></div><br>${cats
   .map((_, i) => {
     const v = spent[i],
       l = limits[i],
       ratio = l ? v / l : v ? 1 : 0;
     return `<div class="cat">${label(i)}${bar(ratio * 100, colors[i])}<span>${cash(v)} / ${cash(l)}</span>${v > l ? badge(cash(v - l) + " over", "bad") : !l ? badge("Unset", "warn") : v === l && i === 0 ? badge("Paid") : ratio >= 0.8 ? badge("Near limit", "warn") : badge("On track")}</div>`;
   })
   .join("")}</section>
 <section><h2>Spending breakdown</h2><div class="chart"><div class="ring"><canvas id="spending" aria-label="Spending by category"></canvas><div class="core"><div>${cash(total)}<br><small>spent</small></div></div></div><div class="legend">${cats.map((_, i) => `<div class="key">${label(i)}<b>${((spent[i] * 100) / (total || 1)).toFixed(1)}%</b></div>`).join("")}</div></div></section></div>
 <div class="prices">${prices()}</div>
 <section class="history"><div class="row"><h2>Expenses</h2><small>${items.length} entries</small></div>${
   items
     .map((x, i) => ({ x, i }))
     .sort((a, b) => b.x.date.localeCompare(a.x.date) || b.i - a.i)
     .map(
       ({ x, i }) =>
         `<div class="row"><div class="clip">${label(x.i)} · ${esc(x.note)}<br><small>${esc(x.date)}</small></div><b>${cash(x.amount)}</b><button class="tiny" onclick="expense(${i})">Edit</button><button class="tiny" onclick="removeItem(${i})">Delete</button></div>`,
     )
     .join("") || "<p>No expenses recorded this month.</p>"
 }</section>`;
  chart = new Chart($("#spending"), {
    type: "doughnut",
    data: {
      labels: total ? cats : ["No spending"],
      datasets: [
        {
          data: total ? spent : [1],
          backgroundColor: total ? colors : ["#eeeef6"],
          borderWidth: 2,
        },
      ],
    },
    options: {
      cutout: "73%",
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: !!total,
          callbacks: { label: (ctx) => cash(ctx.raw) },
        },
      },
    },
  });
}
function prices() {
  if (!trends)
    return (
      "<div><h2>Price trends</h2><p>" +
      (trends === undefined
        ? "Loading FRED data…"
        : "FRED data unavailable. Your budget is still available.") +
      "</p></div>"
    );
  const values = trends,
    limit = current().limits[1] || 40000;
  return (
    `<div><h2>Price trends</h2><small>FRED${trends[0].snapshot ? " snapshot" : ""} · US CPI · Year over year</small><p>At this rate, a ${cash(limit)} grocery basket would cost ${cash(Math.round(limit * (1 + values[0].rate / 100)))}.</p></div>` +
    values
      .map(
        ({ rate, date }, i) =>
          `<div><small>${["Groceries", "Rent", "Gas"][i]}</small><b>${rate > 0 ? "+" : ""}${rate.toFixed(1)}%</b><small>${date || ""}</small></div>`,
      )
      .join("")
  );
}
function move(i) {
  month = shift(month, i);
  render();
}
function field(label, key, value = "", type = "number", attrs = "") {
  return `<label>${label}<input name="${key}" type="${type}" value="${esc(value)}" ${type === "number" ? (attrs.includes("min=") ? "" : 'min="0" ') + 'max="99999999" step=".01"' : ""} ${attrs}></label>`;
}
const money = (label, key, n, positive = false) =>
  field(
    label + " ($)",
    key,
    n == null ? "" : n / 100,
    "number",
    positive ? 'required min="0.01"' : "required",
  );
function modal(title, html, action, save, local = true) {
  form.innerHTML = `<h2>${title}</h2>${html}<p role="alert"></p><div class="actions"><button type="button" onclick="dialog.close()">Cancel</button><button class="primary" type="submit">${action}</button></div>`;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form)),
      before = structuredClone(data);
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    try {
      await save(f);
      if (local) await persist();
      dialog.close();
      render();
      notify("Done");
    } catch (err) {
      data = before;
      form.querySelector("[role=alert]").textContent = err.message;
    } finally {
      button.disabled = false;
    }
  };
  dialog.showModal();
}
function reset() {
  modal(
    "Start fresh?",
    "<p>This removes the sample budget and all changes you made to it on this browser.</p>",
    "Start fresh",
    () => {
      data = blank();
      month = now;
    },
  );
}
function budgetForm() {
  modal(
    "Edit budget",
    `<p>${title(month)}</p>` +
      cats.map((s, i) => money(s, "c" + i, current().limits[i])).join(""),
    "Save budget",
    (f) => {
      data.months[month] = {
        ...current(),
        limits: cats.map((_, i) => cents(f["c" + i])),
      };
    },
  );
}
function expense(id) {
  let x = current().items[id] || {
    date:
      month +
      "-" +
      (month === now ? String(today.getDate()).padStart(2, "0") : "01"),
    note: "",
  };
  modal(
    id == null ? "Add expense" : "Edit expense",
    money("Amount", "amount", x.amount, true) +
      `<label>Category<select name="category">${cats.map((s, i) => `<option value="${i}" ${x.i === i ? "selected" : ""}>${s}</option>`).join("")}</select></label>` +
      field(
        "Date",
        "date",
        x.date,
        "date",
        `required min="${month}-01" max="${month}-${new Date(+month.slice(0, 4), +month.slice(5), 0).getDate()}"`,
      ) +
      field("Note", "note", x.note, "text", "maxlength=70"),
    "Save expense",
    (f) => {
      const entry = {
        amount: cents(f.amount),
        date: f.date,
        note: f.note,
        i: Number(f.category),
      };
      data.months[month] = current();
      current().items[id ?? current().items.length] = entry;
    },
  );
}
function removeItem(i) {
  modal(
    "Delete expense?",
    `<p>${cats[current().items[i].i]} · ${cash(current().items[i].amount)}</p>`,
    "Delete",
    () => current().items.splice(i, 1),
  );
}
function setGoal() {
  const g = data.goal || {};
  modal(
    "Savings goal",
    field("Name", "goal", g.name, "text", "maxlength=32 required") +
      money("Target", "total", g.total, true) +
      money("Already saved", "saved", g.saved || 0) +
      money("Planned monthly deposit", "plan", g.plan || 0) +
      field(
        "Deadline",
        "end",
        g.end || shift(now, 4),
        "month",
        'required pattern="[0-9]{4}-(0[1-9]|1[0-2])"',
      ) +
      "<p>Deposits start next month and include the deadline month. Update your saved balance after each deposit.</p>",
    "Save goal",
    (f) => {
      if (!f.goal.trim()) throw Error("Enter a goal name.");
      data.goal = {
        name: f.goal,
        total: cents(f.total),
        saved: cents(f.saved),
        plan: cents(f.plan),
        end: f.end,
      };
    },
  );
}
async function readJSON(response) {
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error || "Request failed");
  return payload;
}
function info() {
  return `<article><h1>About BudgetBuddy</h1><section>
<h2>Can I afford next semester?</h2>
<p>As a student, I wanted to know how much I could save for tuition after paying rent, buying groceries and filling up my tank. BudgetBuddy brings those numbers together.</p>
<h2>Start with a month</h2><p>Set limits for rent, groceries, gas and other expenses. Add each purchase to see how much you have left. A category can go over its limit even when your total stays under budget.</p>
<h2>Check your savings goal</h2><p>If you have $1,200 saved toward $2,000, four monthly deposits of $200 close the gap. Try a smaller deposit in the planner to see how much you would still need.</p>
<h2>Where the numbers come from</h2><p>FRED publishes national price indexes. They give context for your budget. Your own bills may change differently.</p>
<h2>Where your budget is saved</h2><p>Changes are saved in Supabase and linked to this browser by a cookie. Anyone using this browser profile can see them. Clearing the cookie removes your access. Avoid entering sensitive information.</p>
<a class="primary" href="planner.html">Try the planner</a></section></article>`;
}
function planner() {
  const g = data.goal;
  main.innerHTML = `<div class="row"><h1>Savings planner</h1><a class="primary" href="index.html">View budget</a></div>
 <div class="grid"><section><h2>Try a monthly deposit</h2><p>Explore how your plan changes over time.</p>
 <div class="big" id="deposit"></div><div id="slider"></div><p id="forecast"></p>
 <div style="height:240px;margin:24px 0"><canvas id="projection" aria-label="Projected savings compared with target"></canvas></div>
 <button class="primary" id="apply">${g ? "Use this deposit" : "Set goal"}</button></section>
 <div><section class="goal">${goal()}</section><br><section><h2>How the forecast works</h2><p>Each month adds the deposit you choose. Interest and withdrawals are excluded. The dashed line marks your target.</p><br><p>Adjust the slider to explore options before saving a change.</p></section></div></div>
 <div class="prices">${prices()}</div>`;
  if (!g) {
    $("#forecast").textContent =
      "Set a target and deadline to start your projection.";
    $("#projection").parentNode.remove();
    $("#apply").remove();
    return;
  }
  const n =
    (Number(g.end.slice(0, 4)) - today.getFullYear()) * 12 +
    Number(g.end.slice(5)) -
    today.getMonth() -
    1;
  if (n <= 0) {
    $("#forecast").textContent =
      "Choose a future deadline to project new deposits.";
    $("#projection").parentNode.remove();
    $("#apply").remove();
    return;
  }
  const step = Math.max(1, Math.ceil(n / 24)),
    months = Array.from({ length: Math.ceil(n / step) + 1 }, (_, i) =>
      Math.min(n, i * step),
    );
  chart = new Chart($("#projection"), {
    type: "line",
    data: {
      labels: months.map((i) => title(shift(now, i))),
      datasets: [
        {
          label: "Projected ($)",
          data: [],
          borderColor: colors[0],
          pointRadius: 3,
        },
        {
          label: "Target ($)",
          data: months.map(() => g.total / 100),
          borderColor: "#147956",
          borderDash: [6, 4],
          pointRadius: 0,
        },
      ],
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      scales: { x: { ticks: { maxTicksLimit: 5 } } },
    },
  });
  const slider = $("#slider");
  noUiSlider.create(slider, {
    start: g.plan / 100,
    step: 0.01,
    connect: [true, false],
    range: {
      min: 0,
      max: Math.min(
        99999999,
        Math.ceil(Math.max(500, g.plan / 50, (g.total - g.saved) / 50 / n)),
      ),
    },
    handleAttributes: [{ "aria-label": "Monthly savings amount" }],
  });
  let deposit;
  slider.noUiSlider.on("update", ([s]) => {
    deposit = cents(s);
    $("#deposit").textContent = cash(deposit);
    const end = g.saved + deposit * n,
      delta = end - g.total;
    $("#forecast").textContent =
      cash(end) +
      " by " +
      title(g.end) +
      " · " +
      (delta === 0
        ? "Exactly on target"
        : cash(Math.abs(delta)) + (delta < 0 ? " short" : " above target"));
    chart.data.datasets[0].data = months.map(
      (i) => (g.saved + deposit * i) / 100,
    );
    chart.update();
  });
  $("#apply").onclick = () =>
    modal(
      "Update savings plan",
      "<p>Set your monthly deposit to " + cash(deposit) + "?</p>",
      "Save plan",
      () => {
        data.goal.plan = deposit;
      },
    );
}
async function start() {
  if (page === "about") {
    render();
    return;
  }
  try {
    const result = await readJSON(await fetch("/api/budget"));
    data = result.budget;
    render();
  } catch (error) {
    main.textContent = error.message;
    return;
  }
  try {
    trends = await readJSON(await fetch("/api/prices"));
  } catch {
    trends = null;
  }
  if ($(".prices")) $(".prices").innerHTML = prices();
}
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
start();