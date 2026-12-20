# BudgetBuddy

BudgetBuddy helps college students keep track of what they spend each month. You can set limits for rent, groceries, gas, and other expenses. If you're saving for something like tuition, the Planner shows how much you'll need to put aside each month.

When you first open the app, you'll see an example budget. You can edit it or click **Start fresh** to make your own.

## Target browsers

I designed BudgetBuddy for Chrome, Edge, Firefox, and Safari.

## Developer manual

### How I built it

I started with the INST 377 Week 13 sample app and kept the Express server, the `Public` folder, and the Vercel routing. I added three pages for BudgetBuddy — Home, About, and Planner. I used Chart.js for the charts and noUiSlider for the savings slider.

### How to run it on your computer

1. Install Node.js 24 with npm and download or clone this repo.
2. Open a terminal in the folder with `index.js` and run `npm ci`.
3. You'll need a Supabase project with a `buddy_budgets` table. The app uses `owner` as the primary key (text) and stores the budget in `budget` (JSONB). Make sure your access policies allow the app to load and save budgets.
4. Create a file called `.env` next to `index.js` and fill in your Supabase details.

```env
SUPABASE_URL=your_project_url
SUPABASE_KEY=your_publishable_key
```

If you have a [FRED API key](https://fred.stlouisfed.org/docs/api/api_key.html), add `FRED_API_KEY=your_key` on a new line. Otherwise, the app uses FRED's public CSV files. Keep `.env` off GitHub and use a publishable Supabase key.

Run `npm start` and open [localhost:4000](http://localhost:4000). If you change your settings, press Ctrl+C and start the server again.

### How to test it

Try these steps with the example budget in a fresh browser profile and a test database.

1. On **Home**, you should see $1,480 spent and $220 left. Add $25 to groceries and refresh. You should have $195 left.
2. Raise the gas limit from $120 to $200. The warning should go away and you should have $275 left.
3. In **Planner**, change the monthly deposit to $0. You should be $800 short of the tuition goal. Save and refresh to check that the change stuck.
4. Open the app in another browser profile. You should see the original example there and your changes in the first profile.
5. Open the Network tab in your browser's developer tools. Reload the page and save an edit to check the three requests below.

To run the automated tests, use `node --test budget.test.ts` after setup. The `npm test` shortcut isn't set up yet.

### What happens when you use the app

The pages use `fetch()` to talk to the Express server in `index.js`.

- `GET /api/budget` loads your budget from Supabase. If you haven't saved one yet, you'll see the example.
- `POST /api/save` checks and saves your whole budget whenever you add, edit, or delete an expense.
- `GET /api/prices` compares grocery, rent, and gas prices with the same month last year. The server keeps the results for an hour. If FRED is unavailable, it uses the backup in `index.json`. You'll see “FRED snapshot” on the page and `snapshot: true` in the response.

If a save fails, check the response code. A 400 means the budget didn't pass validation, a 413 means the request was too large, and a 500 can mean Supabase couldn't load or save the budget.

### What a saved budget looks like

The app stores money in cents, so the $25 grocery trip below shows up as `2500`. The category numbers are 0 for rent, 1 for groceries, 2 for gas, and 3 for other. If you don't have a savings goal, `goal` is `null`.

```json
{
  "name": "Budget",
  "months": {
    "2026-12": {
      "limits": [90000, 40000, 12000, 28000],
      "items": [
        {"i": 1, "amount": 2500, "date": "2026-12-16", "note": "Groceries"}
      ]
    }
  },
  "goal": {"name": "Tuition", "total": 200000, "saved": 120000, "plan": 20000, "end": "2027-04"}
}
```

### How to put it on Vercel

Connect the GitHub repo to Vercel and use the project root. Keep `vercel.json` in place and add the same environment variables you used locally. After you deploy, open the live site and try the steps above.

### Things to keep in mind

- The app uses a cookie called `budget` to find your saved budget. It lasts a year. If you clear it or switch browsers, the app won't recognize your old budget.
- If you edit your budget in two tabs, saving in one can overwrite changes from the other.
- The Planner assumes you'll save the same amount each month, starting next month and ending in your deadline month. Changing the month on Home doesn't change that schedule.

### What I'd like to add

I'd like to make it easier to recover a budget, warn you when another tab has newer changes, and make the example budget easier to spot. I'd also like to test more savings deadlines and rounding cases, check the FRED API key setup, and keep the backup prices up to date.
