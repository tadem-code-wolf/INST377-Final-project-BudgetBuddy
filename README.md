# BudgetBuddy


BudgetBuddy is a website/app designed to help college students compare monthly spending and save money with some category limits. The app includes features that show whether your savings goal fits your timeline. When you first open the website/app, you'll see an example budget; you can delete or edit it to create your own. 


## Target browsers
The target browsers are Google Chrome, Microsoft Edge, Firefox, and Safari.

## Developer manual

## Starting point and structure

BudgetBuddy used the INST 377 week 13 sample app as a guideline, where we kept the Express entry point, the public folder and a vercel routine. Then I created pages such as index for home, planner, and about page. 


## Install and configure

  1. Install Node.js 24 with npm. Extract the source or clone the repository. Open a terminal in the folder containing index.js.
   
  2. Run npm ci. The lockfile installs Express, body-parser, dotenv and the Supabase JavaScript client. The two browser libraries are included in public/vendor.
   
  3. For a fresh Supabase project, run docs/schema.sql once in the SQL editor. The deployed instance already has this schema. Leave row-level security enabled.
Copy .env.example to .env beside index.js. Supply your project's URL, its publishable key and, if available, your FRED API key. Keep this file out of version control. Do not use a Supabase service-role key.


## Run the server

npm start

Open http://localhost:4000. Run the site through Express so that the relative API URLs resolve. To use a different port, set PORT in the shell before starting the server. Stop it with Ctrl+C. Restart after changing environment variables.

## Testing
To run the automated tests, just type npm test. This spins up a temporary local server without needing any logins or keys. It checks all three pages, compares the same month across different years, and makes sure negative expenses get blocked before saving.

For a quick manual check, open a fresh browser window hooked up to a test database and walk through these steps:

1. Test Home: Open the Home page. You'll start with $1,480 spent and $220 left. Add $25 to groceries, refresh the page, and make sure $195 is left.

2. Test Limits: Change the gas limit from $120 to $200. Check that $275 is now left and the warning goes away.

3. Test Planner: Go to the Planner page and set the deposit to $0. Make sure it shows an $800 shortfall, then hit save and refresh.

4. Test Separate Profiles: Open a different browser profile. It should load a fresh example while your first window keeps all your changes.

5. Check the Network Tab: Open DevTools and make sure GET /api/budget, POST /api/save, and GET /api/prices all return good JSON. Check the snapshot flag before assuming live FRED data is working.

## How the Server Works
Everything runs through the Express server using standard fetch calls. It serves the Home page (/ or /index.html), About (/about.html), and Planner (/planner.html), plus any static files in the public folder.

- GET /api/budget — Pulls your saved budget from Supabase. If you don't have one yet, it just shows an example without saving it.

- POST /api/save — Takes your whole updated budget as JSON, checks it, saves it, and sends it back. Editing or deleting an expense just sends the updated budget here (there are no separate PATCH or DELETE routes).

- GET /api/prices — Grabs yearly price changes from FRED for groceries, rent, and gas (with dates and rates). If it has to use the backup data, it adds snapshot: true.

If something goes wrong, the server returns 400 for bad data, 413 if the JSON is too big, and 503 if storage fails.

## Sample Save Data (in cents)
All dollar amounts are stored as whole cents. Categories are 0 for rent, 1 for groceries, 2 for gas, and 3 for other. The goal can be null.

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

Copy path
The planner counts monthly deposits starting next month up to the deadline and rounds up to the nearest cent. Switching the spending month won't change the start of your savings forecast.

## Storage and Price Data
Privacy & Cookies: Each browser gets a random, HTTP-only cookie named bb. We hash it with SHA-256 to look up your row in public.budgetbuddy_budgets and verify access with Supabase policies. Just don't log the cookie or commit secret keys.
Inflation Data: We pull CPI numbers for food at home, rent, and gas from FRED (or fall back to their CSVs if there's no API key) and calculate the yearly percent change. Results are cached for an hour. If FRED fails, the app shows a November 2026 snapshot instead (pulled on December 17, 2026).

## GitHub and Vercel Setup
Put your code in a public GitHub repo under the owner's account with index.js, package.json, vercel.json, docs, and public right at the root. Leave out .env and node_modules, and make sure everyone pushes from their own account.
To deploy automatically, link the repo root to the budgetbuddy-inst377 project in Vercel and keep the starter vercel.json. Copy over your environment variables, redeploy, and double-check that the live site and all three API routes work.

## Known Limits
1. Browser-tied cookies: The cookie lasts 90 days and only works in that browser—if it's cleared, the data is gone. 

2. Multiple tabs: Having two tabs open can let an older tab overwrite a newer save. 

3. Editable example: The sample budget can be edited until you click Start fresh. 

4. FRED timeouts: If FRED times out, you'll see the backup snapshot.

5. Even deposits: The planner assumes you save the exact same amount every month. (Next: test more deadline and rounding edge cases.)

##  What's Next
1. Look into cookie renewal and retention.
2. Add conflict detection before saving.
3. Make it clearer when you're editing the example.
4. Test the API-key endpoint and keep the backup updated.
5. Test more deadline and rounding edge cases.

