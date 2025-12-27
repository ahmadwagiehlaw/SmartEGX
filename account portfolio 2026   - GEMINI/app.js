/*
  Smart Portfolio Pro - Logic
  Author: Gemini (Optimized + Backup Fix)
*/

const STORAGE_KEY = "ppl_pro_v1";

// --- State & Config ---
let state = loadState();
let isPrivacyMode = false;
let charts = { equity: null, ret: null, profit: null };

// --- Helpers ---
function fmt(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function pct(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return (Number(n) * 100).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "%";
}

function normalizeDigits(str) {
  if (!str) return str;
  return String(str).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/,/g, "");
}

function toNumber(v) {
  if (v === null || v === "") return NaN;
  let s = normalizeDigits(v);
  if (typeof s === "string") s = s.replace(/[^0-9.\-]/g, ""); 
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}

function safeNum(v) { const n = toNumber(v); return isNaN(n) ? 0 : n; }

// --- Storage Logic ---
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error("No data");
    return JSON.parse(raw);
  } catch {
    const def = {
      activeId: "main",
      accounts: { 
        main: { id: "main", name: "المحفظة الرئيسية", rows: [], settings: { autoStart: "prevEnd" } } 
      }
    };
    saveState(def);
    return def;
  }
}

function saveState(s = state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

function activeAcc() {
  if (!state.accounts[state.activeId]) state.activeId = Object.keys(state.accounts)[0];
  return state.accounts[state.activeId];
}

// --- Financial Core (Dietz & Wealth) ---
function computeData(rows) {
  // Sort by date
  const sorted = [...rows].sort((a, b) => a.month.localeCompare(b.month));
  const out = [];
  
  let prevEnd = null;
  let prevNetFlow = 0;
  let cumIn = 0, cumOut = 0;
  
  // For Forecasting
  let sumWeightedReturn = 0;
  let countReturns = 0;
  let sumFlows = 0;

  sorted.forEach((r, i) => {
    const end = toNumber(r.end);
    const cashIn = safeNum(r.in);
    const cashOut = safeNum(r.out);
    const netFlow = cashIn - cashOut;
    
    // Auto-Start Logic
    let start = toNumber(r.start);
    if (isNaN(start)) {
      if (prevEnd !== null) {
        start = prevEnd; // Simple continuity
      } else {
        start = 0; // First month assumption
      }
    }

    // Calculations
    let profit = null, ret = null, wealth = null;
    
    if (!isNaN(end)) {
      profit = end - start - netFlow;
      
      // Modified Dietz
      const denom = start + (netFlow * 0.5); 
      if (denom !== 0) ret = profit / denom;

      // Wealth Accumulation (adjusting for withdrawals to see pure growth)
      cumIn += cashIn;
      cumOut += cashOut;
      wealth = end + cumOut - cumIn;
      
      // Stats Collection
      if (ret !== null) {
        sumWeightedReturn += Math.log(1 + ret); // Log return for Geom Mean
        countReturns++;
      }
      sumFlows += netFlow;
      
      prevEnd = end;
      prevNetFlow = netFlow;
    }

    out.push({ ...r, start, end, netFlow, profit, ret, wealth });
  });

  // Derived Stats
  const last = out[out.length - 1];
  const cagr = countReturns > 0 ? (Math.exp(sumWeightedReturn) - 1) : 0; // Cumulative
  const avgMoRet = countReturns > 0 ? (Math.exp(sumWeightedReturn / countReturns) - 1) : 0;
  const avgFlow = out.length > 0 ? (sumFlows / out.length) : 0;
  const annualized = countReturns > 0 ? (Math.pow(1 + avgMoRet, 12) - 1) : 0;

  return { rows: out, last, stats: { avgMoRet, avgFlow, annualized, cagr } };
}

// --- Forecasting (Time Machine) ---
function runTimeMachine(currentWealth, avgMoRet, avgMoFlow) {
  if (!currentWealth) return { y1: 0, y5: 0, y10: 0 };
  
  const project = (months) => {
    let fv = currentWealth;
    for(let i=0; i<months; i++) {
      fv = (fv + avgMoFlow) * (1 + avgMoRet);
    }
    return fv;
  };

  return {
    y1: project(12),
    y5: project(60),
    y10: project(120)
  };
}

// --- DOM & UI ---
const els = {
  // Tabs
  btns: document.querySelectorAll('.tabBtn'),
  panels: document.querySelectorAll('.tabPanel'),
  
  // Inputs
  fMonth: document.getElementById('fMonth'),
  fEnd: document.getElementById('fEnd'),
  fIn: document.getElementById('fIn'),
  fOut: document.getElementById('fOut'),
  fStart: document.getElementById('fStart'),
  fNote: document.getElementById('fNote'),
  toggleStart: document.getElementById('toggleStart'),
  startBox: document.getElementById('startBox'),
  startSuggestion: document.getElementById('startSuggestion'),
  previewProfit: document.getElementById('previewProfit'),
  
  // Actions
  saveBtn: document.getElementById('saveBtn'),
  deleteBtn: document.getElementById('deleteBtn'),
  newRowBtn: document.getElementById('newRowBtn'),
  prevMonthBtn: document.getElementById('prevMonthBtn'),
  nextMonthBtn: document.getElementById('nextMonthBtn'),
  
  // Header
  accountSelect: document.getElementById('accountSelect'),
  privacyBtn: document.getElementById('privacyBtn'),
  moreBtn: document.getElementById('moreBtn'),
  moreModal: document.getElementById('moreModal'),
  
  // Stats
  statEnding: document.getElementById('statEnding'),
  statProfit: document.getElementById('statProfit'),
  statCumProfit: document.getElementById('statCumProfit'),
  statTwr: document.getElementById('statTwr'),
  statAnn: document.getElementById('statAnn'),
  statYtd: document.getElementById('statYtd'),
  statDD: document.getElementById('statDD'),
  statVol: document.getElementById('statVol'),
  
  // Forecast
  fc1Year: document.getElementById('fc1Year'),
  fc5Year: document.getElementById('fc5Year'),
  fc10Year: document.getElementById('fc10Year'),
  
  // Ledger
  ledgerCards: document.getElementById('ledgerCards'),
  rowsTbody: document.getElementById('rowsTbody'),
  
  // Charts
  equityChart: document.getElementById('equityChart'),
  returnChart: document.getElementById('returnChart'),
  profitChart: document.getElementById('profitChart'),
  
  // Advanced
  addAccountBtn: document.getElementById('addAccountBtn'),
  backupBtn: document.getElementById('backupBtn'), // FIXED: Added this
  resetAccountBtn: document.getElementById('resetAccountBtn'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  resetBtn: document.getElementById('resetBtn'),
  importFile: document.getElementById('importFile')
};

// --- Initialization ---
function init() {
  renderAccounts();
  setForm(null);
  renderAll();
  
  // Listeners
  els.btns.forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  els.saveBtn.addEventListener('click', saveData);
  els.deleteBtn.addEventListener('click', deleteData);
  els.newRowBtn.addEventListener('click', () => setForm(null));
  
  els.toggleStart.addEventListener('change', e => {
    els.startBox.classList.toggle('hidden', !e.target.checked);
    updatePreview();
  });
  
  [els.fEnd, els.fIn, els.fOut, els.fStart].forEach(el => el.addEventListener('input', updatePreview));
  els.fMonth.addEventListener('change', updateSuggestion);
  
  els.prevMonthBtn.addEventListener('click', () => shiftMonth(-1));
  els.nextMonthBtn.addEventListener('click', () => shiftMonth(1));
  
  els.accountSelect.addEventListener('change', e => {
    state.activeId = e.target.value;
    saveState();
    renderAll();
    setForm(null);
  });
  
  els.privacyBtn.addEventListener('click', togglePrivacy);
  els.moreBtn.addEventListener('click', () => els.moreModal.classList.remove('hidden'));
  els.moreModal.addEventListener('click', e => { if(e.target.dataset.close) els.moreModal.classList.add('hidden'); });

  // Advanced Listeners
  els.addAccountBtn.addEventListener('click', addAccount);
  els.backupBtn.addEventListener('click', exportBackup); // FIXED: Linked function
  els.resetAccountBtn.addEventListener('click', resetCurrentAccount);
  els.exportCsvBtn.addEventListener('click', exportCSV);
  els.resetBtn.addEventListener('click', () => { els.fEnd.value=''; updatePreview(); });
  els.importFile.addEventListener('change', handleImport);
}

// --- Render Logic ---
function renderAll() {
  const acc = activeAcc();
  const data = computeData(acc.rows);
  
  renderStats(data);
  renderLedger(data.rows);
  renderForecast(data);
  renderCharts(data.rows);
  updateSuggestion();
}

function renderStats(data) {
  const last = data.last || {};
  const stats = data.stats;
  
  els.statEnding.textContent = fmt(last.end);
  els.statProfit.textContent = fmt(last.profit);
  els.statTwr.textContent = pct(stats.cagr);
  
  // Colorize Profit
  const pVal = last.profit || 0;
  els.statProfit.className = `text-2xl md:text-3xl font-bold blur-sensitive tracking-tight ${pVal>=0 ? 'text-emerald-600':'text-rose-600'}`;

  // Cumulative Wealth Growth
  const startWealth = data.rows[0]?.wealth ?? 0;
  const currentWealth = last.wealth ?? 0;
  const wealthGrowth = currentWealth - startWealth;
  els.statCumProfit.textContent = fmt(wealthGrowth);
  els.statCumProfit.className = `text-2xl md:text-3xl font-bold blur-sensitive tracking-tight ${wealthGrowth>=0 ? 'text-emerald-600':'text-rose-600'}`;

  // Analytics Tab Stats
  els.statAnn.textContent = pct(stats.annualized);
  els.statVol.textContent = "—"; 
  
  // YTD
  const curYear = new Date().getFullYear();
  const ytdRows = data.rows.filter(r => r.month.startsWith(curYear));
  let ytdProd = 1;
  ytdRows.forEach(r => { if(r.ret) ytdProd *= (1+r.ret); });
  els.statYtd.textContent = pct(ytdProd - 1);
  
  // Drawdown
  let maxW = -Infinity, dd = 0;
  data.rows.forEach(r => {
    if(r.wealth > maxW) maxW = r.wealth;
    const curDD = (r.wealth / maxW) - 1;
    if(curDD < dd) dd = curDD;
  });
  els.statDD.textContent = pct(dd);
}

function renderForecast(data) {
  const lastWealth = data.last?.end;
  const { avgMoRet, avgFlow } = data.stats;
  
  if (!lastWealth) {
    [els.fc1Year, els.fc5Year, els.fc10Year].forEach(e => e.textContent = "—");
    return;
  }
  
  const safeRet = avgMoRet || 0.008; 
  const safeFlow = avgFlow || 0;

  const res = runTimeMachine(lastWealth, safeRet, safeFlow);
  
  els.fc1Year.textContent = fmt(res.y1);
  els.fc5Year.textContent = fmt(res.y5);
  els.fc10Year.textContent = fmt(res.y10);
}

function renderLedger(rows) {
  // Desktop
  els.rowsTbody.innerHTML = rows.slice().reverse().map(r => `
    <tr class="hover:bg-indigo-50/50 transition cursor-pointer" onclick="editRow('${r.month}')">
      <td class="px-6 py-4 font-medium text-slate-800">${r.month}</td>
      <td class="px-6 py-4 text-slate-500">${fmt(r.start)}</td>
      <td class="px-6 py-4 font-bold text-slate-800">${fmt(r.end)}</td>
      <td class="px-6 py-4 text-xs font-mono">${fmt(r.netFlow)}</td>
      <td class="px-6 py-4 font-bold ${r.profit>=0?'text-emerald-600':'text-rose-600'}">${fmt(r.profit)}</td>
      <td class="px-6 py-4 font-medium text-indigo-600">${pct(r.ret)}</td>
      <td class="px-6 py-4 text-xs text-slate-400 truncate max-w-[150px]">${r.note||''}</td>
    </tr>
  `).join('');

  // Mobile Cards
  els.ledgerCards.innerHTML = rows.slice().reverse().map(r => `
    <div class="glass-panel p-4 rounded-2xl active:scale-[0.98] transition cursor-pointer" onclick="editRow('${r.month}')">
      <div class="flex justify-between items-center mb-2">
        <span class="font-bold text-slate-700">${r.month}</span>
        <span class="text-sm font-bold text-slate-900">${fmt(r.end)}</span>
      </div>
      <div class="flex justify-between items-center text-xs">
        <span class="text-slate-500">Net Flow: ${fmt(r.netFlow)}</span>
        <span class="font-bold ${r.profit>=0?'text-emerald-600':'text-rose-600'}">
          ${r.profit>=0?'+':''}${fmt(r.profit)} (${pct(r.ret)})
        </span>
      </div>
    </div>
  `).join('');
}

// --- Charting (Gradient Magic) ---
function getGradient(ctx, colorRGB) {
  const g = ctx.createLinearGradient(0, 0, 0, 400);
  g.addColorStop(0, `rgba(${colorRGB}, 0.5)`);
  g.addColorStop(1, `rgba(${colorRGB}, 0.0)`);
  return g;
}

function renderCharts(rows) {
  if (els.panels[2].classList.contains('hidden')) return;
  
  const lbls = rows.map(r => r.month);
  
  if (charts.equity) charts.equity.destroy();
  const ctxEq = els.equityChart.getContext('2d');
  charts.equity = new Chart(ctxEq, {
    type: 'line',
    data: {
      labels: lbls,
      datasets: [
        {
          label: 'Total Wealth',
          data: rows.map(r => r.wealth),
          borderColor: '#4f46e5',
          backgroundColor: getGradient(ctxEq, '79, 70, 229'),
          borderWidth: 2,
          fill: true,
          tension: 0.4,
          pointRadius: 0
        },
        {
          label: 'Ending Balance',
          data: rows.map(r => r.end),
          borderColor: '#94a3b8',
          borderDash: [5, 5],
          borderWidth: 1,
          fill: false,
          pointRadius: 0
        }
      ]
    },
    options: chartOpts()
  });

  if (charts.ret) charts.ret.destroy();
  charts.ret = new Chart(els.returnChart, {
    type: 'bar',
    data: {
      labels: lbls,
      datasets: [{
        label: 'Return %',
        data: rows.map(r => (r.ret||0)*100),
        backgroundColor: rows.map(r => (r.ret>=0 ? '#10b981' : '#f43f5e')),
        borderRadius: 4
      }]
    },
    options: chartOpts(true)
  });

  if (charts.profit) charts.profit.destroy();
  charts.profit = new Chart(els.profitChart, {
    type: 'bar',
    data: {
      labels: lbls,
      datasets: [{
        label: 'Profit',
        data: rows.map(r => r.profit),
        backgroundColor: rows.map(r => (r.profit>=0 ? '#34d399' : '#fb7185')),
        borderRadius: 4
      }]
    },
    options: chartOpts()
  });
}

function chartOpts(isPct = false) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false } },
      y: { 
        position: 'right',
        grid: { color: 'rgba(0,0,0,0.05)' },
        ticks: { callback: v => isPct ? v+'%' : (v/1000)+'k' } 
      }
    },
    interaction: { mode: 'index', intersect: false }
  };
}

// --- Form & Interaction ---
function switchTab(t) {
  els.btns.forEach(b => {
    const active = b.dataset.tab === t;
    b.classList.toggle('bg-slate-800', active);
    b.classList.toggle('text-white', active);
    b.classList.toggle('text-slate-500', !active);
    b.classList.toggle('hover:bg-white', !active);
  });
  els.panels.forEach(p => p.classList.toggle('hidden', p.id !== `tab_${t}`));
  
  if (t === 'analytics') setTimeout(() => renderAll(), 50);
}

function setForm(month) {
  switchTab('entry');
  els.formHint.textContent = "";
  els.fMonth.value = month || new Date().toISOString().slice(0, 7);
  
  const acc = activeAcc();
  const row = acc.rows.find(r => r.month === els.fMonth.value);
  
  if (row) {
    els.fEnd.value = row.end;
    els.fIn.value = row.in || "";
    els.fOut.value = row.out || "";
    els.fNote.value = row.note || "";
    els.fStart.value = row.start || "";
    els.toggleStart.checked = !!row.start;
    els.saveBtn.textContent = "تحديث البيانات";
  } else {
    els.fEnd.value = "";
    els.fIn.value = "";
    els.fOut.value = "";
    els.fNote.value = "";
    els.fStart.value = "";
    els.toggleStart.checked = false;
    els.saveBtn.textContent = "حفظ جديد";
  }
  
  els.startBox.classList.toggle('hidden', !els.toggleStart.checked);
  updateSuggestion();
  updatePreview();
}

window.editRow = (m) => setForm(m);

function saveData() {
  const month = els.fMonth.value;
  if (!month) return alert("اختر الشهر");
  
  const acc = activeAcc();
  const existingIdx = acc.rows.findIndex(r => r.month === month);
  
  const newRow = {
    month,
    end: toNumber(els.fEnd.value),
    in: toNumber(els.fIn.value),
    out: toNumber(els.fOut.value),
    note: els.fNote.value,
    start: els.toggleStart.checked ? toNumber(els.fStart.value) : null
  };
  
  if (existingIdx >= 0) acc.rows[existingIdx] = newRow;
  else acc.rows.push(newRow);
  
  saveState();
  renderAll();
  
  els.saveBtn.textContent = "تم الحفظ ✓";
  setTimeout(() => els.saveBtn.textContent = existingIdx>=0?"تحديث":"حفظ", 1000);
}

function deleteData() {
  const month = els.fMonth.value;
  const acc = activeAcc();
  const idx = acc.rows.findIndex(r => r.month === month);
  
  if (idx === -1) return;
  if (!confirm("حذف هذا الشهر؟")) return;
  
  acc.rows.splice(idx, 1);
  saveState();
  renderAll();
  setForm(null);
}

function updateSuggestion() {
  const acc = activeAcc();
  const m = els.fMonth.value;
  const sorted = [...acc.rows].sort((a,b) => a.month.localeCompare(b.month));
  const prevRow = sorted.filter(r => r.month < m).pop();
  
  if (prevRow) {
    els.startSuggestion.textContent = `بداية مقترحة (من ${prevRow.month}): ${fmt(prevRow.end)}`;
  } else {
    els.startSuggestion.textContent = "بداية مقترحة: 0 (أول شهر)";
  }
}

function updatePreview() {
  const end = toNumber(els.fEnd.value);
  let start = 0;
  
  if (els.toggleStart.checked) {
    start = toNumber(els.fStart.value);
  } else {
    const m = els.fMonth.value;
    const acc = activeAcc();
    const prevRow = acc.rows.filter(r => r.month < m).sort((a,b)=>a.month.localeCompare(b.month)).pop();
    if(prevRow) start = prevRow.end;
  }
  
  const flows = safeNum(els.fIn.value) - safeNum(els.fOut.value);
  const profit = end - start - flows;
  
  els.previewProfit.textContent = fmt(profit);
  els.previewProfit.className = `text-xl font-bold blur-sensitive ${profit>=0?'text-emerald-600':'text-rose-600'}`;
}

function shiftMonth(d) {
  const cur = new Date(els.fMonth.value + "-01");
  cur.setMonth(cur.getMonth() + d);
  els.fMonth.value = cur.toISOString().slice(0, 7);
  setForm(els.fMonth.value);
}

// --- Features ---
function togglePrivacy() {
  isPrivacyMode = !isPrivacyMode;
  document.body.classList.toggle('privacy-active', isPrivacyMode);
  els.privacyBtn.classList.toggle('bg-slate-800', isPrivacyMode);
  els.privacyBtn.classList.toggle('text-white', isPrivacyMode);
}

function renderAccounts() {
  els.accountSelect.innerHTML = Object.values(state.accounts).map(a => 
    `<option value="${a.id}" ${a.id===state.activeId?'selected':''}>${a.name}</option>`
  ).join('');
}

function addAccount() {
  const name = prompt("اسم المحفظة الجديدة:");
  if(!name) return;
  const id = "acc_" + Date.now();
  state.accounts[id] = { id, name, rows: [] };
  state.activeId = id;
  saveState();
  init();
  els.moreModal.classList.add('hidden');
}

function resetCurrentAccount() {
  if(!confirm("تحذير: سيتم حذف كل بيانات هذه المحفظة.")) return;
  const acc = activeAcc();
  acc.rows = [];
  saveState();
  init();
  els.moreModal.classList.add('hidden');
}

// --- Backup Functions (ADDED) ---
function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `portfolio_backup_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
}

function exportCSV() {
  const rows = activeAcc().rows;
  let csv = "Month,Start,End,In,Out,Note\n";
  rows.forEach(r => {
    csv += `${r.month},${r.start||''},${r.end},${r.in||0},${r.out||0},"${r.note||''}"\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `portfolio_${activeAcc().name}.csv`;
  a.click();
}

async function handleImport(e) {
  const file = e.target.files[0];
  if(!file) return;
  
  if(file.name.endsWith('.json')) {
    const text = await file.text();
    state = JSON.parse(text);
    saveState();
    location.reload();
  } else {
    alert("Excel import pending library integration (simple JSON for now).");
  }
}

// Start
init();