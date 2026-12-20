const express = require("express");
const bodyParser = require("body-parser");
const supabaseClient = require("@supabase/supabase-js");
const { randomBytes } = require("node:crypto");
const { series, snapshot } = require("./index.json");
const dotenv = require('dotenv');

const app = express();
const port = 4000;
dotenv.config();
console.log('Using secret key:', process.env.SUPABASE_KEY?.startsWith('sb_secret_'));
console.log("URL:", !!process.env.SUPABASE_URL);
console.log("SECRET KEY:", !!process.env.SUPABASE_SECRET_KEY);
console.log("KEY:", !!process.env.SUPABASE_KEY);
const supabase = supabaseClient.createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

// Validate Money
function money(amount) {
  return Number.isSafeInteger(amount) &&
    amount >= 0 && amount <= 9999999900;
}

// Validate Month
function validMonth(month) {
  return typeof month === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(month);
}

// Validate Expenses
function validExpense(item, month) {
  if (!item) return false;

  const { i, amount, note, date } = item;

  if (![0, 1, 2, 3].includes(i)) return false;
  if (!money(amount) || amount === 0) return false;
  if (typeof note !== "string" || note.length > 70) return false;
  if (typeof date !== "string" || date.length !== 10) return false;
  if (!date.startsWith(month + "-")) return false;

  return Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().startsWith(date);
}

// Validate Budget
function valid(budget) {
  if (!budget || typeof budget.name !== "string") return false;
  if (budget.name.length > 24) return false;

  const goal = budget.goal;

  if (goal !== null) {
    if (!goal || typeof goal.name !== "string") return false;
    if (goal.name.length > 32 || !validMonth(goal.end)) return false;
    if (!money(goal.total) || goal.total === 0) return false;
    if (!money(goal.saved) || !money(goal.plan)) return false;
  }

  const months = budget.months;

  if (!months || typeof months !== "object" || Array.isArray(months)) {
    return false;
  }

  for (const month of Object.keys(months)) {
    const data = months[month];

    if (!validMonth(month) || !data) return false;
    if (!Array.isArray(data.limits)) return false;
    if (data.limits.length !== 4) return false;
    if (!data.limits.every(money)) return false;
    if (!Array.isArray(data.items)) return false;

    for (const item of data.items) {
      if (!validExpense(item, month)) return false;
    }
  }

  return true;
}

// Sample Budget
function sample() {
  const today = new Date();
  const month = today.toISOString().slice(0, 7);

  today.setUTCMonth(today.getUTCMonth() + 4, 1);

  const deadline = today.toISOString().slice(0, 7);

  const notes = [
    "Monthly rent",
    "Weekly groceries",
    "Fuel",
    "Books"
  ];

  const items = [90000, 32000, 14000, 12000].map((amount, i) => ({
    amount: amount,
    i: i,
    date: month + "-01",
    note: notes[i]
  }));

  return {
    name: "Budget",
    sample: true,
    months: {
      [month]: {
        limits: [90000, 40000, 12000, 28000],
        items: items
      }
    },
    goal: {
      name: "Tuition fund",
      total: 200000,
      saved: 120000,
      plan: 20000,
      end: deadline
    }
  };
}


app.use(bodyParser.json({ limit: "300kb" }));
app.use(express.static(__dirname + "/Public"));

// Load the missing dashboard libraries from the original, pinned release.
const vendor = "https://cdn.jsdelivr.net/gh/Tinsae-code/BudgetBuddy@087fc9bc3f41b82c987cfc2617665ce69c565e70/public/vendor/";
for (const file of ["chart.umd.min.js", "nouislider.min.js", "nouislider.min.css"]) {
  app.get("/vendor/" + file, (req, res) => res.redirect(vendor + file));
}

// Home Page
app.get("/", (req, res) => {
  res.sendFile("Public/index.html", { root: __dirname });
});


// Identify User's Browser
app.use(["/api/budget", "/api/save"], (req, res, next) => {
  res.set("Cache-Control", "private, no-store");

  const cookie = req.headers.cookie || "";
  const match = cookie.match(/(?:^|; *)budget=([a-f0-9]{64})(?:;|$)/);

  if (match) {
    req.owner = match[1];
  } else {
    if (req.method !== "GET") {
      return res.sendStatus(401);
    }

    req.owner = randomBytes(32).toString("hex");

    res.cookie("budget", req.owner, {
      httpOnly: true,
      sameSite: "strict",
      secure: !!process.env.VERCEL,
      maxAge: 31536000000
    });
  }

  next();
});


// Get Budget
app.get("/api/budget", async (req, res) => {
  const { data, error } = await supabase
    .from("buddy_budgets")
    .select("budget")
    .eq("owner", req.owner)
    .maybeSingle();

  if (error) {console.error(error.code, error.message);
    res.status(500).json({
      message: "Unable to retrieve budget"
    });
  } else if (data) {
    res.json({ budget: data.budget });
  } else {
    res.json({ budget: sample() });
  }
});


// Save Budget
app.post(["/api/budget", "/api/save"], async (req, res) => {
  const budget = req.body;

  if (!valid(budget)) {
    return res.status(400).json({
      message: "Invalid budget information"
    });
  }

  const { error } = await supabase
    .from("buddy_budgets")
    .upsert({
      owner: req.owner,
      budget: budget
    });

  if (error) {
    res.status(500).json({
      message: "Unable to save budget"
    });
  } else {
    res.json({
      message: "Budget saved successfully",
      saved: true,
      budget
    });
  }
});


// Calculate Annual Price Change
function annual(rows) {
  const values = rows.filter(row => Number(row.value) > 0);

  values.sort((a, b) => b.date.localeCompare(a.date));

  const latest = values[0];

  if (!latest) {
    throw new Error("No price information");
  }

  const year = Number(latest.date.slice(0, 4));
  const lastYear = (year - 1) + latest.date.slice(4);

  const previous = values.find(row => row.date === lastYear);

  if (!previous) {
    throw new Error("Previous year unavailable");
  }

  const rate = ((latest.value / previous.value) - 1) * 100;

  return {
    date: latest.date,
    rate: Number(rate.toFixed(2))
  };
}


// Get FRED API Data
async function fred(id) {
  const key = process.env.FRED_API_KEY;

  let url = "https://fred.stlouisfed.org/graph/fredgraph.csv?id="
    + encodeURIComponent(id);

  if (key) {
    const params = new URLSearchParams({
      series_id: id,
      api_key: key,
      file_type: "json",
      sort_order: "desc",
      limit: 26
    });

    url = "https://api.stlouisfed.org/fred/series/observations?" + params;
  }

  const response = await fetch(url, {
    signal: AbortSignal.timeout(6000)
  });

  if (!response.ok) {
    throw new Error("FRED unavailable");
  }

  if (key) {
    const data = await response.json();
    return annual(data.observations);
  }

  const data = await response.text();
  const lines = data.trim().split(/\r?\n/).slice(1);

  const rows = lines.map(line => {
    const [date, value] = line.split(",");
    return { date, value };
  });

  return annual(rows);
}


// Store Prices for One Hour
let cached;

async function getPrices(series, snapshot) {
  try {
    if (!cached || Date.now() - cached.time > 3600000) {
      cached = {
        time: Date.now(),
        rates: await Promise.all(series.map(fred))
      };
    }

    return cached.rates;
  } catch (error) {
    return series.map(id => ({
      ...annual(snapshot[id]),
      snapshot: true
    }));
  }
}


// Get Price Information
app.get("/api/prices", async (req, res) => {
  try {
    const prices = await getPrices(series, snapshot);
    res.json(prices);
  } catch (error) {
    res.status(500).json({
      message: "Unable to retrieve price information"
    });
  }
});


// Handle Errors
app.use((err, req, res, next) => {
  const status = [400, 413].includes(err.status)
    ? err.status
    : 500;

  res.status(status).json({
    message: "Unable to process request"
  });
});


// Start Server
if (require.main === module) {
  app.listen(port, () => {
    console.log("BudgetBuddy running on port " + port);
  });
}

module.exports = app;
module.exports.annual = annual;
