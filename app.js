// State Management
let RATES = { single: 70, multi: 90 }; 
const CURRENCY = 'EGP';

/**
 * FIREBASE REALTIME CLOUD CONFIGURATION
 * ------------------------------------
 * Firebase is significantly faster and more reliable than Supabase for this use case.
 * It provides "True Persistence" - data stays in the cloud even if all tabs are closed.
 */
const firebaseConfig = {
  apiKey: "AIzaSyCJoy9SIT4GohrrgpoKieUWzdimQMC32oQ",
  authDomain: "js-ps-7c829.firebaseapp.com",
  databaseURL: "https://js-ps-7c829-default-rtdb.firebaseio.com", 
  projectId: "js-ps-7c829",
  storageBucket: "js-ps-7c829.firebasestorage.app",
  messagingSenderId: "536652997523",
  appId: "1:536652997523:web:2422c5b4436582953a3e66",
  measurementId: "G-KC07GZD5EZ"
};

// Initialize Firebase (Compat Mode for simplicity in Vanilla JS)
let database;
try {
    firebase.initializeApp(firebaseConfig);
    database = firebase.database();
    console.log("🔥 Firebase Cloud Connected");
    updateSyncStatus('🟢 Cloud Synced', 'var(--success)', 'rgba(16, 185, 129, 0.1)');
} catch (e) {
    console.error("Firebase Init Error:", e);
    updateSyncStatus('🔴 Cloud Error: Check Config', 'var(--danger)', 'rgba(239, 68, 68, 0.1)');
}

function updateSyncStatus(text, color, bg) {
    const badge = document.getElementById('sync-status');
    if(badge) {
        badge.innerText = text;
        badge.style.color = color;
        badge.style.backgroundColor = bg;
    }
}

// Global Variables
let devices = [
  { id: '1', name: 'PlayStation 1', type: 'PS5', status: 'available' },
  { id: '2', name: 'PlayStation 2', type: 'PS5', status: 'available' },
  { id: '3', name: 'PlayStation 3', type: 'PS5', status: 'available' },
  { id: '4', name: 'PlayStation 4', type: 'PS5', status: 'available' },
  { id: '5', name: 'PlayStation 5', type: 'PS5', status: 'available' }
];
let sessions = [];

// Initialize Database & Listen for Cloud Updates
function initDB() {
  // 1. Load from LocalStorage first (for instant offline startup)
  const savedDecks = localStorage.getItem('ps_devices_v2');
  const savedSessions = localStorage.getItem('ps_sessions_v2');
  const savedRates = localStorage.getItem('ps_rates_v2');
  
  if (savedDecks) devices = JSON.parse(savedDecks);
  if (savedSessions) sessions = JSON.parse(savedSessions);
  if (savedRates) {
      RATES = JSON.parse(savedRates);
      document.getElementById('rate-single').value = RATES.single;
      document.getElementById('rate-multi').value = RATES.multi;
  }

  // 2. Attach Firebase Realtime Listener
  if (database) {
      database.ref('cafe_state').on('value', (snapshot) => {
          const cloudData = snapshot.val();
          if (cloudData) {
              console.log("☁️ Data synced from Cloud...");
              if (cloudData.devices) devices = cloudData.devices;
              if (cloudData.sessions) sessions = cloudData.sessions || [];
              if (cloudData.rates) RATES = cloudData.rates;
              
              // Refresh UI
              renderDashboard();
              renderHistory();
              renderSettings();
              renderStats();
              // Update LocalStorage backup
              localStorage.setItem('ps_devices_v2', JSON.stringify(devices));
              localStorage.setItem('ps_sessions_v2', JSON.stringify(sessions));
          }
      });
  }
}

function saveDB() {
  // Save to LocalStorage (Instant)
  localStorage.setItem('ps_devices_v2', JSON.stringify(devices));
  localStorage.setItem('ps_sessions_v2', JSON.stringify(sessions));
  localStorage.setItem('ps_rates_v2', JSON.stringify(RATES));
  
  // Save to Firebase Cloud (Persistent & Real-time)
  if (database) {
      database.ref('cafe_state').set({
          devices: devices,
          sessions: sessions,
          rates: RATES,
          lastUpdated: new Date().toISOString()
      }).catch(err => {
          console.error("Firebase Save Error:", err);
          updateSyncStatus('🟡 Offline Mode', 'var(--vintage-orange)', 'rgba(239, 108, 0, 0.1)');
      });
  }
}

// Utils
function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const m = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function calculateCost(ms, mode) {
  const rate = RATES[mode] || 70;
  const hours = ms / (1000 * 60 * 60);
  return (hours * rate).toFixed(2);
}

function uuid() { return Math.random().toString(36).substring(2, 10); }

// Settings Actions
window.updateRates = function() {
    RATES.single = parseFloat(document.getElementById('rate-single').value) || 70;
    RATES.multi = parseFloat(document.getElementById('rate-multi').value) || 90;
    saveDB();
    alert('Rates updated and synced to cloud!');
    renderDashboard();
}

window.addNewDevice = function() {
    const name = prompt('Enter PlayStation Name (e.g. VIP Room):');
    if (name) {
        devices.push({ id: uuid(), name: name, type: 'PS5', status: 'available' });
        saveDB();
        renderDashboard();
        renderSettings();
    }
}

window.removeDevice = function(id) {
    if (confirm('Are you sure you want to remove this device?')) {
        devices = devices.filter(d => d.id !== id);
        saveDB();
        renderDashboard();
        renderSettings();
    }
}

window.editDevice = function(id) {
    const device = devices.find(d => d.id === id);
    const newName = prompt('Edit Name:', device.name);
    if (newName) {
        device.name = newName;
        saveDB();
        renderDashboard();
        renderSettings();
    }
}

// Session Actions
window.startSession = function(deviceId, mode) {
  const newSession = {
    id: uuid(),
    device_id: deviceId,
    mode: mode,
    start_time: new Date().toISOString(),
    end_time: null,
    total_duration: null,
    cost: null,
    status: 'active'
  };
  
  sessions.push(newSession);
  const device = devices.find(d => d.id === deviceId);
  if (device) device.status = 'in_use';
  
  saveDB();
  fetch('https://ntfy.sh/jus-cafe-secret-alerts-2024', {
    method: 'POST',
    body: `[START] ${device.name} started a ${mode} session.`
  }).catch(console.error);
  renderDashboard();
  renderHistory();
  renderStats();
}

window.stopSession = function(sessionId) {
  const session = sessions.find(s => s.id === sessionId);
  if (!session) return;
  
  session.end_time = new Date().toISOString();
  const elapsedMs = new Date(session.end_time).getTime() - new Date(session.start_time).getTime();
  const durationMinutes = Math.round(elapsedMs / 60000);
  session.total_duration = durationMinutes;
  session.cost = parseFloat(calculateCost(elapsedMs, session.mode));
  session.status = 'finished';

  const device = devices.find(d => d.id === session.device_id);
  if (device) device.status = 'available';

  saveDB();
  fetch('https://ntfy.sh/jus-cafe-secret-alerts-2024', {
    method: 'POST',
    body: `[ENDED] ${device.name} (${session.mode}). Total: ${session.cost} EGP. Duration: ${session.total_duration}m.`
  }).catch(console.error);
  renderDashboard();
  renderHistory();
  renderStats();
}

window.printReceipt = function(sessionId) {
    const s = sessions.find(sess => sess.id === sessionId);
    const d = devices.find(dev => dev.id === s.device_id) || { name: 'Deleted Device' };
    
    const details = document.getElementById('receipt-details');
    details.innerHTML = `
        <div><span>Device:</span> <span>${d.name}</span></div>
        <div><span>Mode:</span> <span style="text-transform: capitalize;">${s.mode}</span></div>
        <div><span>Started:</span> <span>${new Date(s.start_time).toLocaleTimeString()}</span></div>
        <div><span>Ended:</span> <span>${new Date(s.end_time).toLocaleTimeString()}</span></div>
        <div><span>Duration:</span> <span>${s.total_duration} min</span></div>
        <div style="font-size: 1.5rem; font-weight: bold; margin-top: 1rem; border-top: 1px solid #000; padding-top: 10px;">
            <span>TOTAL:</span> <span>${s.cost.toFixed(2)} ${CURRENCY}</span>
        </div>
    `;
    document.getElementById('receipt-date').innerText = new Date().toLocaleString();
    window.print();
}

// Live Timers
let timerInterval;
function startGlobalTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    document.querySelectorAll('.live-timer').forEach(el => {
      const startTime = new Date(el.dataset.start).getTime();
      const mode = el.dataset.mode;
      const elapsed = Date.now() - startTime;
      el.innerText = formatTime(elapsed);
      
      const costEl = document.getElementById(`cost-${el.dataset.session}`);
      if (costEl) costEl.innerText = `${calculateCost(elapsed, mode)} ${CURRENCY}`;
    });
  }, 1000);
}

// UI Rendering
function renderDashboard() {
  const grid = document.getElementById('device-grid');
  if (!grid) return;
  
  grid.innerHTML = '';
  let activeCount = 0;
  let revenue = 0;
  let finishedToday = 0;
  const today = new Date().toDateString();

  devices.forEach(device => {
    const isAvailable = device.status === 'available';
    if (!isAvailable) activeCount++;

    const activeSession = sessions.find(s => s.device_id === device.id && s.status === 'active');
    const badgeClass = isAvailable ? 'badge-available' : 'badge-in-use';
    let contentHtml = `<div class="card-content" style="color: var(--text-muted); margin: 2rem 0;">Ready to start session</div>`;
    
    let footerHtml = `
      <div style="display: flex; gap: 0.5rem; width: 100%;">
        <button class="btn primary" onclick="startSession('${device.id}', 'single')" style="flex: 1;">Single<br><small style="font-size:0.75rem; font-weight:normal">${RATES.single} EGP/hr</small></button>
        <button class="btn outline" onclick="startSession('${device.id}', 'multi')" style="flex: 1; border-color: var(--accent); color: var(--accent);">Multi<br><small style="font-size:0.75rem; font-weight:normal">${RATES.multi} EGP/hr</small></button>
      </div>
    `;

    if (activeSession) {
      const initialElapsed = Date.now() - new Date(activeSession.start_time).getTime();
      contentHtml = `
        <div class="card-content">
          <div style="color: var(--text-muted); text-transform: capitalize; margin-bottom: -0.5rem; font-size: 0.875rem;">${activeSession.mode} Player</div>
          <div class="timer-display live-timer" data-start="${activeSession.start_time}" data-session="${activeSession.id}" data-mode="${activeSession.mode}">
            ${formatTime(initialElapsed)}
          </div>
          <div class="cost-display" id="cost-${activeSession.id}">
            ${calculateCost(initialElapsed, activeSession.mode)} ${CURRENCY}
          </div>
        </div>
      `;
      footerHtml = `<button class="btn danger" onclick="stopSession('${activeSession.id}')" style="width: 100%">End Session</button>`;
    }

    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-header">
        <div><h3>${device.name}</h3></div>
        <div><span class="status-badge ${badgeClass}">${isAvailable ? 'Available' : 'In Use'}</span></div>
      </div>
      ${contentHtml}
      <div class="card-footer">${footerHtml}</div>
    `;
    grid.appendChild(card);
  });

  sessions.forEach(s => {
    if (s.status === 'finished' && new Date(s.end_time).toDateString() === today) {
      finishedToday++;
      revenue += s.cost;
    }
  });

  document.getElementById('stat-active').innerText = `${activeCount}/${devices.length}`;
  document.getElementById('stat-sessions').innerText = finishedToday;
  document.getElementById('stat-revenue').innerText = `${revenue.toFixed(2)} ${CURRENCY}`;
}

function renderHistory() {
  const container = document.getElementById('history-table-container');
  if (!container) return;
  
  const finished = sessions.filter(s => s.status === 'finished').reverse();

  if (finished.length === 0) {
    container.innerHTML = '<p style="padding: 2rem; text-align: center; color: var(--text-muted);">No finished sessions yet.</p>';
    return;
  }

  let tableRows = finished.map(s => {
    const device = devices.find(d => d.id === s.device_id) || { name: 'Deleted' };
    return `
      <tr>
        <td>${device.name}</td>
        <td style="text-transform: capitalize;">${s.mode}</td>
        <td>${new Date(s.start_time).toLocaleTimeString()}</td>
        <td>${s.total_duration} min</td>
        <td class="success-text" style="font-weight: bold;">${s.cost.toFixed(2)} ${CURRENCY}</td>
        <td style="text-align: right;"><button class="btn outline sm no-print" onclick="printReceipt('${s.id}')">Print Receipt</button></td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <table>
      <thead>
        <tr><th>Device</th><th>Mode</th><th>Start Time</th><th>Duration</th><th>Cost</th><th style="text-align:right;" class="no-print">Actions</th></tr>
      </thead>
      <tbody>${tableRows}</tbody>
    </table>
  `;
}

function renderSettings() {
    const list = document.getElementById('settings-device-list');
    if (!list) return;
    
    list.innerHTML = '';
    devices.forEach(d => {
        const row = document.createElement('div');
        row.className = 'setting-row'; // you can add this to css or use inline styles below
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.alignItems = 'center';
        row.style.padding = '0.75rem';
        row.style.background = 'rgba(0,0,0,0.1)';
        row.style.borderRadius = '0.5rem';
        row.style.marginBottom = '0.5rem';
        row.innerHTML = `
            <span>${d.name} <small style="color:var(--text-muted)">(${d.type})</small></span>
            <div style="display: flex; gap: 0.5rem;">
                <button class="btn outline sm" onclick="editDevice('${d.id}')">Edit</button>
                <button class="btn outline sm" style="color:var(--danger); border-color:var(--danger);" onclick="removeDevice('${d.id}')">Remove</button>
            </div>
        `;
        list.appendChild(row);
    });
}

// Charting & Intelligence
let revenueChart, modeChart;

function renderStats() {
    const finished = sessions.filter(s => s.status === 'finished');
    if (finished.length === 0) return;

    // 1. Monthly Estimate
    const monthlyTotal = finished.reduce((acc, s) => acc + s.cost, 0);
    document.getElementById('stat-monthly').innerText = `${monthlyTotal.toFixed(2)} ${CURRENCY}`;

    // 2. Top Device
    const deviceRevenue = {};
    finished.forEach(s => {
        deviceRevenue[s.device_id] = (deviceRevenue[s.device_id] || 0) + s.cost;
    });
    let topId = Object.keys(deviceRevenue).sort((a,b) => deviceRevenue[b] - deviceRevenue[a])[0];
    const topDevice = devices.find(d => d.id === topId);
    document.getElementById('stat-top-device').innerText = topDevice ? topDevice.name : '---';

    // 3. Last 7 Days Revenue
    const last7 = [];
    const labels = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayStr = d.toDateString();
        labels.push(d.toLocaleDateString(undefined, {weekday: 'short'}));
        
        const dayRev = finished
            .filter(s => new Date(s.end_time).toDateString() === dayStr)
            .reduce((sum, s) => sum + s.cost, 0);
        last7.push(dayRev);
    }

    // 4. Update Charts
    if (revenueChart) revenueChart.destroy();
    const ctxRev = document.getElementById('chart-revenue').getContext('2d');
    revenueChart = new Chart(ctxRev, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Revenue (EGP)',
                data: last7,
                borderColor: '#2563eb',
                tension: 0.3,
                fill: true,
                backgroundColor: 'rgba(37, 99, 235, 0.1)'
            }]
        },
        options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
    });

    if (modeChart) modeChart.destroy();
    const ctxMode = document.getElementById('chart-modes').getContext('2d');
    const singleCount = finished.filter(s => s.mode === 'single').length;
    const multiCount = finished.filter(s => s.mode === 'multi').length;
    
    modeChart = new Chart(ctxMode, {
        type: 'doughnut',
        data: {
            labels: ['Single', 'Multi'],
            datasets: [{
                data: [singleCount, multiCount],
                backgroundColor: ['#2563eb', '#10b981'],
                borderWidth: 0
            }]
        },
        options: { plugins: { legend: { position: 'bottom' } } }
    });
}

// Navigation View Switcher
function switchView(viewId, navEl) {
  document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
  const targetView = document.getElementById(viewId);
  if (targetView) targetView.style.display = 'block';
  
  document.querySelectorAll('.header-actions .btn').forEach(b => b.classList.remove('active-nav'));
  if (navEl) navEl.classList.add('active-nav');
}

document.getElementById('nav-dashboard')?.addEventListener('click', (e) => switchView('view-dashboard', e.target));
document.getElementById('nav-history')?.addEventListener('click', (e) => switchView('view-history', e.target));
document.getElementById('nav-stats')?.addEventListener('click', (e) => switchView('view-stats', e.target));
document.getElementById('nav-settings')?.addEventListener('click', (e) => switchView('view-settings', e.target));

document.getElementById('btn-clear-history')?.addEventListener('click', () => {
    const password = prompt('Enter Admin Password to clear all history:');
    if (password === '0780') {
        if (confirm('Permanently clear all history? This cannot be undone.')) {
            sessions = sessions.filter(s => s.status === 'active');
            saveDB();
            renderHistory();
            renderDashboard();
        }
    } else {
        alert('Incorrect password. Action cancelled.');
    }
});

// CSV Export
document.getElementById('btn-export-csv')?.addEventListener('click', () => {
  const finished = sessions.filter(s => s.status === 'finished');
  let csv = 'Device,Mode,Start Time,End Time,Duration (min),Cost (EGP)\n';
  finished.forEach(s => {
    const device = devices.find(d => d.id === s.device_id);
    csv += `${device?.name},${s.mode},${new Date(s.start_time).toLocaleString()},${new Date(s.end_time).toLocaleString()},${s.total_duration},${s.cost}\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = window.URL.createObjectURL(blob);
  a.download = `ps-cafe-history-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
});

// Boot App
initDB();
renderDashboard();
renderHistory();
renderSettings();
renderStats();
startGlobalTimer();
