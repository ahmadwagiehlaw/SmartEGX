# Portfolio Performance Ledger (Netlify-ready)

## What it does
A simple monthly ledger to measure your **true profit**:
**Profit = Ending - Starting - (Cash In - Cash Out)**

Works offline in the browser. Data is stored locally.

## How to use
1) Open `index.html` locally OR deploy the folder to Netlify (drag & drop).
2) Pick the month, enter `Ending`.
3) If you added money, fill `Cash In`. If you withdrew money, fill `Cash Out`.
4) Leave `Starting` empty if you want it to auto-fill.

## Import
- JSON: use the app's Backup export then import later.
- Excel: the app tries to read a table that contains columns like:
  Month / Starting / Ending / IN / OUT
from a sheet similar to "Rate of Return".

## Deploy on Netlify
- Create a new site -> Deploy manually -> drop the folder contents.
