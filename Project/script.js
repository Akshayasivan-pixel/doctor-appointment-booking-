// ==================== DATABASE ====================
class Database {
  constructor() {
    this.dbName = 'MediqaDB';
    this.dbVersion = 5;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, this.dbVersion);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('users')) {
          const us = db.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
          us.createIndex('email', 'email', { unique: true });
          us.createIndex('role', 'role', { unique: false });
        }
        if (!db.objectStoreNames.contains('appointments')) {
          const as = db.createObjectStore('appointments', { keyPath: 'id', autoIncrement: true });
          as.createIndex('patientId', 'patientId', { unique: false });
          as.createIndex('doctorId', 'doctorId', { unique: false });
          as.createIndex('status', 'status', { unique: false });
        }
        if (!db.objectStoreNames.contains('prescriptions')) {
          const ps = db.createObjectStore('prescriptions', { keyPath: 'id', autoIncrement: true });
          ps.createIndex('appointmentId', 'appointmentId', { unique: false });
          ps.createIndex('patientId', 'patientId', { unique: false });
        }
        if (!db.objectStoreNames.contains('payments')) {
          const pys = db.createObjectStore('payments', { keyPath: 'id', autoIncrement: true });
          pys.createIndex('appointmentId', 'appointmentId', { unique: false });
          pys.createIndex('patientId', 'patientId', { unique: false });
          pys.createIndex('status', 'status', { unique: false });
        }
      };
      req.onsuccess = (e) => { this.db = e.target.result; resolve(); };
      req.onerror = (e) => reject(e);
    });
  }

  async add(store, data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, 'readwrite');
      const s = tx.objectStore(store);
      const req = s.add(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async put(store, data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, 'readwrite');
      const s = tx.objectStore(store);
      const req = s.put(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async get(store, id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, 'readonly');
      const s = tx.objectStore(store);
      const req = s.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getAll(store) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, 'readonly');
      const s = tx.objectStore(store);
      const req = s.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async getByIndex(store, indexName, value) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, 'readonly');
      const s = tx.objectStore(store);
      const idx = s.index(indexName);
      const req = idx.getAll(value);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async delete(store, id) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, 'readwrite');
      const s = tx.objectStore(store);
      const req = s.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}

// ==================== APP STATE ====================
const db = new Database();
let currentUser = null;
let currentView = 'login';
let currentSubView = 'dashboard';
let detailPanelData = null;
let videoCallActive = false;
let videoCallAppt = null;

// ==================== SEED DATA ====================
async function seedData() {
  const users = await db.getAll('users');
  if (users.length > 0) return;

  await db.add('users', { email: 'admin@mediqa.com', password: 'admin123', role: 'admin', name: 'System Admin', phone: '', specialty: '', createdAt: new Date().toISOString() });

  const d1 = await db.add('users', { email: 'dr.martin@mediqa.com', password: 'doctor123', role: 'doctor', name: 'Dr. Claire Martin', phone: '+33 6 12 34 56 78', specialty: 'Cardiology', createdAt: new Date().toISOString() });
  const d2 = await db.add('users', { email: 'dr.laurent@mediqa.com', password: 'doctor123', role: 'doctor', name: 'Dr. Thomas Laurent', phone: '+33 6 98 76 54 32', specialty: 'Dermatology', createdAt: new Date().toISOString() });
  const d3 = await db.add('users', { email: 'dr.dubois@mediqa.com', password: 'doctor123', role: 'doctor', name: 'Dr. Sophie Dubois', phone: '+33 6 55 44 33 22', specialty: 'Neurology', createdAt: new Date().toISOString() });

  const p1 = await db.add('users', { email: 'patient@mediqa.com', password: 'patient123', role: 'patient', name: 'Alice Morel', phone: '+33 6 11 22 33 44', specialty: '', dob: '1990-03-15', createdAt: new Date().toISOString() });
  const p2 = await db.add('users', { email: 'jean@mediqa.com', password: 'patient123', role: 'patient', name: 'Jean Petit', phone: '+33 6 55 66 77 88', specialty: '', dob: '1985-08-22', createdAt: new Date().toISOString() });

  const appts = [
    { patientId: p1, doctorId: d1, date: '2026-01-20', time: '09:00', type: 'visit', status: 'completed', reason: 'Annual cardiac checkup', notes: 'Heart rhythm normal, blood pressure 120/80', paymentMethod: 'insurance', paymentAmount: 150, createdAt: new Date().toISOString() },
    { patientId: p2, doctorId: d2, date: '2026-01-22', time: '14:30', type: 'video', status: 'confirmed', reason: 'Skin rash consultation', notes: '', paymentMethod: 'card', paymentAmount: 80, createdAt: new Date().toISOString() },
    { patientId: p1, doctorId: d3, date: '2026-01-25', time: '11:00', type: 'visit', status: 'pending', reason: 'Recurring headaches', notes: '', paymentMethod: 'upi', paymentAmount: 100, createdAt: new Date().toISOString() },
    { patientId: p2, doctorId: d1, date: '2026-01-28', time: '10:00', type: 'video', status: 'pending', reason: 'Follow-up consultation', notes: '', paymentMethod: 'netbanking', paymentAmount: 80, createdAt: new Date().toISOString() },
    { patientId: p1, doctorId: d2, date: '2026-02-01', time: '15:00', type: 'visit', status: 'confirmed', reason: 'Mole examination', notes: '', paymentMethod: 'cash', paymentAmount: 120, createdAt: new Date().toISOString() },
  ];

  for (const a of appts) {
    const aid = await db.add('appointments', a);
    // Add payment record
    await db.add('payments', {
      appointmentId: aid,
      patientId: a.patientId,
      doctorId: a.doctorId,
      method: a.paymentMethod,
      amount: a.paymentAmount,
      status: a.status === 'completed' ? 'paid' : 'pending',
      date: a.date,
      createdAt: new Date().toISOString()
    });

    if (a.status === 'completed') {
      await db.add('prescriptions', {
        appointmentId: aid,
        patientId: a.patientId,
        doctorId: a.doctorId,
        date: a.date,
        diagnosis: 'Mild hypertension observed',
        medications: [
          { name: 'Amlodipine 5mg', dosage: '1 tablet daily', duration: '30 days' },
          { name: 'Aspirin 75mg', dosage: '1 tablet after lunch', duration: '30 days' }
        ],
        notes: 'Follow up in 4 weeks. Reduce sodium intake. Regular exercise recommended.',
        createdAt: new Date().toISOString()
      });
    }
  }
}

// ==================== UTILITY ====================
function toast(msg) {
  const c = document.getElementById('toastContainer');
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

function formatDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getInitials(name) {
  return name ? name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) : '?';
}

function getPaymentMethodLabel(method) {
  const labels = { card: '💳 Card', upi: '📱 UPI', cash: '💵 Cash', insurance: '🏥 Insurance', netbanking: '🏦 Net Banking' };
  return labels[method] || method;
}

function getConsultationFee(type) {
  return type === 'video' ? 80 : 120;
}

// ==================== RENDER ====================
async function render() {
  const app = document.getElementById('app');
  if (!currentUser) {
    app.innerHTML = renderLogin();
    bindLogin();
  } else if (videoCallActive) {
    app.innerHTML = renderVideoCall();
    bindVideoCall();
  } else {
    app.innerHTML = await renderDashboard();
    bindDashboard();
  }
}

// ==================== LOGIN ====================
let loginTab = 'patient';

function renderLogin() {
  return `
    <div class="login-screen">
      <div class="login-container">
        <div class="login-header">
          <h1>Mediqa</h1>
          <p>Hospital Appointment Management</p>
        </div>
        <div class="login-tabs">
          <div class="login-tab ${loginTab === 'patient' ? 'active' : ''}" onclick="switchLoginTab('patient')">Patient</div>
          <div class="login-tab ${loginTab === 'doctor' ? 'active' : ''}" onclick="switchLoginTab('doctor')">Doctor</div>
          <div class="login-tab ${loginTab === 'admin' ? 'active' : ''}" onclick="switchLoginTab('admin')">Admin</div>
        </div>
        <form id="loginForm">
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="loginEmail" required placeholder="Enter your email" />
          </div>
          <div class="form-group">
            <label>Password</label>
            <input type="password" id="loginPassword" required placeholder="Enter your password" />
          </div>
          <button type="submit" class="login-btn">Sign In</button>
        </form>
       <div class="demo-note" style="margin-top:8px;">
          Don't have an account? <a onclick="showRegister()">Register as Patient</a>
        </div>
      </div>
    </div>
  `;
}

window.switchLoginTab = function(tab) { loginTab = tab; render(); };
window.fillDemo = function(email, pass) {
  document.getElementById('loginEmail').value = email;
  document.getElementById('loginPassword').value = pass;
};

window.showRegister = function() {
  currentView = 'register';
  const app = document.getElementById('app');
  app.innerHTML = renderRegister();
  bindRegister();
};

function renderRegister() {
  return `
    <div class="login-screen">
      <div class="login-container">
        <div class="login-header"><h1>Mediqa</h1><p>Create your patient account</p></div>
        <form id="registerForm">
          <div class="form-group"><label>Full Name</label><input type="text" id="regName" required placeholder="Your full name" /></div>
          <div class="form-group"><label>Email</label><input type="email" id="regEmail" required placeholder="Your email" /></div>
          <div class="form-group"><label>Phone</label><input type="tel" id="regPhone" placeholder="+33 6 XX XX XX XX" /></div>
          <div class="form-group"><label>Date of Birth</label><input type="date" id="regDob" required /></div>
          <div class="form-group"><label>Password</label><input type="password" id="regPassword" required placeholder="Choose a password" /></div>
          <button type="submit" class="login-btn">Create Account</button>
        </form>
        <div class="demo-note" style="margin-top:12px;">Already have an account? <a onclick="backToLogin()">Sign In</a></div>
      </div>
    </div>
  `;
}

window.backToLogin = function() { currentView = 'login'; render(); };

function bindRegister() {
  document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const dob = document.getElementById('regDob').value;
    const password = document.getElementById('regPassword').value;
    try {
      await db.add('users', { email, password, role: 'patient', name, phone, specialty: '', dob, createdAt: new Date().toISOString() });
      toast('Account created! Please sign in.');
      currentView = 'login';
      loginTab = 'patient';
      render();
    } catch (err) { toast('Email already exists. Try another.'); }
  });
}

function bindLogin() {
  const form = document.getElementById('loginForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const users = await db.getByIndex('users', 'email', email);
    const user = users[0];
    if (user && user.password === password && user.role === loginTab) {
      currentUser = user;
      currentSubView = 'dashboard';
      toast(`Welcome, ${user.name}`);
      render();
    } else { toast('Invalid credentials or wrong role'); }
  });
}

// ==================== DASHBOARD ====================
async function renderDashboard() {
  const role = currentUser.role;
  let contentHTML = '';

  if (currentSubView === 'dashboard') contentHTML = await renderDashboardContent();
  else if (currentSubView === 'appointments') contentHTML = await renderAppointments();
  else if (currentSubView === 'prescriptions') contentHTML = await renderPrescriptions();
  else if (currentSubView === 'doctors') contentHTML = await renderDoctorsList();
  else if (currentSubView === 'patients') contentHTML = await renderPatientsList();
  else if (currentSubView === 'users') contentHTML = await renderUsersAdmin();
  else if (currentSubView === 'payments') contentHTML = await renderPaymentsAdmin();

  const sidebarItems = getSidebarItems(role);

  return `
    <div class="app">
      <div class="sidebar">
        <div class="sidebar-logo">
          <h1>Mediqa</h1>
          <span>Hospital System</span>
        </div>
        <div class="sidebar-section">
          <div class="sidebar-section-title">Navigation</div>
          ${sidebarItems.map(item => `
            <div class="sidebar-item ${currentSubView === item.key ? 'active' : ''}" onclick="navigate('${item.key}')">
              ${item.icon}
              <span>${item.label}</span>
              ${item.badge ? `<span class="badge">${item.badge}</span>` : ''}
            </div>
          `).join('')}
        </div>
        <div class="sidebar-user">
          <div class="sidebar-user-info" onclick="logout()">
            <div class="user-avatar">${getInitials(currentUser.name)}</div>
            <div class="user-details">
              <div class="user-name">${currentUser.name}</div>
              <div class="user-role">${currentUser.role}</div>
            </div>
          </div>
        </div>
      </div>
      <div class="main">
        <div class="topbar">
          <div class="topbar-left">
            <div class="topbar-title">${getPageTitle()}</div>
          </div>
          <div class="topbar-right">${getTopbarActions()}</div>
        </div>
        <div class="content" id="contentArea">${contentHTML}</div>
      </div>
      <div class="detail-panel ${detailPanelData ? 'open' : ''}" id="detailPanel">
        ${detailPanelData ? renderDetailPanel() : ''}
      </div>
    </div>
  `;
}

function getSidebarItems(role) {
  const iconDash = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>';
  const iconCal = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
  const iconRx = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 12h6m-3-3v6M4 6h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2z"/></svg>';
  const iconUsers = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>';
  const iconPay = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>';

  const items = [{ key: 'dashboard', label: 'Overview', icon: iconDash }];
  items.push({ key: 'appointments', label: 'Appointments', icon: iconCal });
  if (role !== 'admin') items.push({ key: 'prescriptions', label: 'Prescriptions', icon: iconRx });
  if (role === 'patient') items.push({ key: 'doctors', label: 'Doctors', icon: iconUsers });
  if (role === 'doctor') items.push({ key: 'patients', label: 'My Patients', icon: iconUsers });
  if (role === 'admin') {
    items.push({ key: 'users', label: 'Users', icon: iconUsers });
    items.push({ key: 'payments', label: 'Payments', icon: iconPay });
  }
  return items;
}

function getPageTitle() {
  const titles = { dashboard: 'Overview', appointments: 'Appointments', prescriptions: 'Prescriptions', doctors: 'Doctors', patients: 'Patients', users: 'User Management', payments: 'Payment Records' };
  return titles[currentSubView] || 'Overview';
}

function getTopbarActions() {
  if (currentSubView === 'appointments' && currentUser.role === 'patient') {
    return `<button class="btn btn-primary" onclick="openBookModal()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>Book Appointment</button>`;
  }
  if (currentSubView === 'users' && currentUser.role === 'admin') {
    return `<button class="btn btn-primary" onclick="openAddDoctorModal()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>Add Doctor</button>`;
  }
  return '';
}

window.navigate = function(view) { currentSubView = view; detailPanelData = null; render(); };
window.logout = function() { currentUser = null; currentView = 'login'; detailPanelData = null; videoCallActive = false; toast('Signed out'); render(); };

// ==================== DASHBOARD CONTENT ====================
async function renderDashboardContent() {
  const appointments = await db.getAll('appointments');
  const users = await db.getAll('users');
  const role = currentUser.role;

  let myAppts = appointments;
  if (role === 'patient') myAppts = appointments.filter(a => a.patientId === currentUser.id);
  if (role === 'doctor') myAppts = appointments.filter(a => a.doctorId === currentUser.id);

  const total = myAppts.length;
  const pending = myAppts.filter(a => a.status === 'pending').length;
  const confirmed = myAppts.filter(a => a.status === 'confirmed').length;
  const completed = myAppts.filter(a => a.status === 'completed').length;

  let stats = '';
  if (role === 'admin') {
    const payments = await db.getAll('payments');
    const totalRevenue = payments.filter(p => p.status === 'paid').reduce((s, p) => s + (p.amount || 0), 0);
    stats = `
      <div class="stats-row">
        <div class="stat-card"><div class="stat-label">Total Users</div><div class="stat-value">${users.length}</div><div class="stat-change">${users.filter(u=>u.role==='doctor').length} doctors</div></div>
        <div class="stat-card"><div class="stat-label">Appointments</div><div class="stat-value">${total}</div><div class="stat-change">${pending} pending</div></div>
        <div class="stat-card"><div class="stat-label">Completed</div><div class="stat-value">${completed}</div><div class="stat-change">Treated</div></div>
        <div class="stat-card"><div class="stat-label">Revenue</div><div class="stat-value">€${totalRevenue}</div><div class="stat-change">Paid consultations</div></div>
      </div>
    `;
  } else {
    stats = `
      <div class="stats-row">
        <div class="stat-card"><div class="stat-label">Total</div><div class="stat-value">${total}</div></div>
        <div class="stat-card"><div class="stat-label">Pending</div><div class="stat-value">${pending}</div></div>
        <div class="stat-card"><div class="stat-label">Confirmed</div><div class="stat-value">${confirmed}</div></div>
        <div class="stat-card"><div class="stat-label">Completed</div><div class="stat-value">${completed}</div></div>
      </div>
    `;
  }

  const upcoming = myAppts.filter(a => a.status !== 'completed' && a.status !== 'cancelled').sort((a,b) => a.date.localeCompare(b.date)).slice(0, 8);
  const allUsers = await db.getAll('users');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);

  let rows = '';
  for (const a of upcoming) {
    const patient = userMap[a.patientId];
    const doctor = userMap[a.doctorId];
    rows += `
      <tr onclick="openApptDetail(${a.id})">
        <td class="id-col">${String(a.id).padStart(2,'0')}-${String(a.patientId).padStart(2,'0')}</td>
        <td class="name-col">${role === 'doctor' ? (patient?.name||'—') : (doctor?.name||'—')}</td>
        <td><span class="type-tag ${a.type}">${a.type==='video'?'Video Call':'Hospital Visit'}</span></td>
        <td>${a.reason||'—'}</td>
        <td>${formatDate(a.date)}</td>
        <td>${a.time}</td>
        <td><span class="status-tag ${a.status}">${a.status}</span></td>
        ${role !== 'doctor' ? `<td><span class="pay-tag ${a.paymentMethod||''}">${getPaymentMethodLabel(a.paymentMethod)}</span></td>` : ''}
      </tr>
    `;
  }

  const extraHeader = role !== 'doctor' ? '<th>Payment</th>' : '';

  return `
    ${stats}
    <div class="data-table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>${role === 'doctor' ? 'Patient' : 'Doctor'}</th>
            <th>Type</th>
            <th>Reason</th>
            <th>Date</th>
            <th>Time</th>
            <th>Status</th>
            ${extraHeader}
          </tr>
        </thead>
        <tbody>
          ${rows || `<tr><td colspan="8"><div class="empty-state"><p>No upcoming appointments</p></div></td></tr>`}
        </tbody>
      </table>
    </div>
  `;
}

// ==================== APPOINTMENTS ====================
let apptFilter = 'all';
let apptSearch = '';

async function renderAppointments() {
  const appointments = await db.getAll('appointments');
  const allUsers = await db.getAll('users');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);
  const role = currentUser.role;

  let myAppts = appointments;
  if (role === 'patient') myAppts = myAppts.filter(a => a.patientId === currentUser.id);
  if (role === 'doctor') myAppts = myAppts.filter(a => a.doctorId === currentUser.id);

  if (apptFilter !== 'all') myAppts = myAppts.filter(a => a.status === apptFilter);
  if (apptSearch) {
    const s = apptSearch.toLowerCase();
    myAppts = myAppts.filter(a => {
      const p = userMap[a.patientId]; const d = userMap[a.doctorId];
      return (p?.name||'').toLowerCase().includes(s) || (d?.name||'').toLowerCase().includes(s) || (a.reason||'').toLowerCase().includes(s);
    });
  }

  myAppts.sort((a,b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));

  let rows = '';
  for (const a of myAppts) {
    const patient = userMap[a.patientId];
    const doctor = userMap[a.doctorId];
    rows += `
      <tr onclick="openApptDetail(${a.id})">
        <td class="id-col">${String(a.id).padStart(2,'0')}-${String(a.patientId).padStart(2,'0')}</td>
        <td class="name-col">${patient?.name||'—'}</td>
        <td>${doctor?.name||'—'}</td>
        <td><span class="type-tag ${a.type}">${a.type==='video'?'Video Call':'Hospital Visit'}</span></td>
        <td>${a.reason||'—'}</td>
        <td>${formatDate(a.date)}</td>
        <td>${a.time}</td>
        <td><span class="status-tag ${a.status}">${a.status}</span></td>
        <td><span class="pay-tag ${a.paymentMethod||''}">${getPaymentMethodLabel(a.paymentMethod)}</span></td>
      </tr>
    `;
  }

  return `
    <div class="filter-bar">
      <input type="text" placeholder="Search appointments..." value="${apptSearch}" oninput="filterAppts(this.value)" />
      <div class="filter-chip ${apptFilter==='all'?'active':''}" onclick="setApptFilter('all')">All</div>
      <div class="filter-chip ${apptFilter==='pending'?'active':''}" onclick="setApptFilter('pending')">Pending</div>
      <div class="filter-chip ${apptFilter==='confirmed'?'active':''}" onclick="setApptFilter('confirmed')">Confirmed</div>
      <div class="filter-chip ${apptFilter==='completed'?'active':''}" onclick="setApptFilter('completed')">Completed</div>
      <div class="filter-chip ${apptFilter==='cancelled'?'active':''}" onclick="setApptFilter('cancelled')">Cancelled</div>
    </div>
    <div class="data-table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th><th>Patient</th><th>Doctor</th><th>Type</th><th>Reason</th><th>Date</th><th>Time</th><th>Status</th><th>Payment</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="9"><div class="empty-state"><p>No appointments found</p></div></td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

window.filterAppts = function(val) { apptSearch = val; render(); };
window.setApptFilter = function(f) { apptFilter = f; render(); };

// ==================== APPOINTMENT DETAIL ====================
window.openApptDetail = async function(id) {
  const appt = await db.get('appointments', id);
  if (!appt) return;
  const allUsers = await db.getAll('users');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);
  const prescriptions = await db.getByIndex('prescriptions', 'appointmentId', id);
  const paymentRecords = await db.getByIndex('payments', 'appointmentId', id);
  detailPanelData = { appt, patient: userMap[appt.patientId], doctor: userMap[appt.doctorId], prescriptions, payment: paymentRecords[0] };
  render();
};

window.closeDetailPanel = function() { detailPanelData = null; render(); };

function renderDetailPanel() {
  if (!detailPanelData) return '';
  const { appt, patient, doctor, prescriptions, payment } = detailPanelData;
  const role = currentUser.role;

  let actions = '';
  if (role === 'doctor') {
    if (appt.status === 'pending') actions += `<button class="btn btn-success" onclick="updateApptStatus(${appt.id},'confirmed')">Confirm</button>`;
    if (appt.status === 'confirmed') {
      actions += `<button class="btn btn-success" onclick="updateApptStatus(${appt.id},'completed')">Mark Complete</button>`;
      if (appt.type === 'video') actions += `<button class="btn btn-info" onclick="startVideoCall(${appt.id})">Start Video Call</button>`;
    }
    if (appt.status !== 'completed' && appt.status !== 'cancelled') actions += `<button class="btn btn-danger" onclick="updateApptStatus(${appt.id},'cancelled')">Cancel</button>`;
    if (appt.status === 'completed' && prescriptions.length === 0) actions += `<button class="btn btn-primary" onclick="openPrescriptionModal(${appt.id})">Write Prescription</button>`;
  }
  if (role === 'patient') {
    if (appt.status === 'confirmed' && appt.type === 'video') actions += `<button class="btn btn-info" onclick="startVideoCall(${appt.id})">Join Video Call</button>`;
    if (appt.status === 'pending') actions += `<button class="btn btn-danger" onclick="updateApptStatus(${appt.id},'cancelled')">Cancel</button>`;
  }
  if (role === 'admin') {
    if (appt.status !== 'completed' && appt.status !== 'cancelled') {
      actions += `<button class="btn btn-success" onclick="updateApptStatus(${appt.id},'confirmed')">Confirm</button>`;
      actions += `<button class="btn btn-danger" onclick="updateApptStatus(${appt.id},'cancelled')">Cancel</button>`;
    }
    if (payment && payment.status === 'pending') {
      actions += `<button class="btn btn-primary" onclick="markPaymentPaid(${payment.id})">Mark Paid</button>`;
    }
  }

  // Prescription section
  let rxHTML = '';
  if (prescriptions.length > 0) {
    const rx = prescriptions[0];
    rxHTML = `
      <div class="rx-section">
        <div class="rx-section-title">Prescription</div>
        <div class="detail-field"><div class="label">Diagnosis</div><div class="value">${rx.diagnosis}</div></div>
        <div class="detail-field"><div class="label">Medications</div></div>
        ${rx.medications.map(m => `
          <div style="padding:6px 0; border-bottom:1px solid var(--border);">
            <div style="font-weight:500; font-size:13px;">${m.name}</div>
            <div style="font-size:12px; color:var(--text-secondary);">${m.dosage} — ${m.duration}</div>
          </div>
        `).join('')}
        ${rx.notes ? `<div class="detail-field" style="margin-top:10px;"><div class="label">Doctor Notes</div><div class="value">${rx.notes}</div></div>` : ''}
        <button class="btn" style="margin-top:10px; font-size:11px;" onclick="viewPrescription(${rx.id})">View Full Prescription</button>
      </div>
    `;
  } else if (role === 'patient' && appt.status === 'completed') {
    rxHTML = `<div class="rx-section"><div style="color:var(--text-muted); font-size:12px; text-align:center; padding:10px 0;">No prescription issued yet</div></div>`;
  }

  // Payment section
  const payHTML = `
    <div class="rx-section" style="margin-top:12px;">
      <div class="rx-section-title">Payment Details</div>
      <div class="detail-field">
        <div class="label">Method</div>
        <div class="value"><span class="pay-tag ${appt.paymentMethod||''}">${getPaymentMethodLabel(appt.paymentMethod)}</span></div>
      </div>
      <div class="detail-field">
        <div class="label">Amount</div>
        <div class="value" style="font-weight:600;">€${appt.paymentAmount || getConsultationFee(appt.type)}</div>
      </div>
      <div class="detail-field">
        <div class="label">Status</div>
        <div class="value"><span class="status-tag ${payment ? payment.status : 'pending'}">${payment ? payment.status : 'pending'}</span></div>
      </div>
    </div>
  `;

  return `
    <div class="detail-panel-header">
      <h3>Appointment #${String(appt.id).padStart(3,'0')}</h3>
      <button class="modal-close" onclick="closeDetailPanel()">✕</button>
    </div>
    <div class="detail-panel-body">
      <div class="detail-field"><div class="label">Status</div><div class="value"><span class="status-tag ${appt.status}">${appt.status}</span></div></div>
      <div class="detail-field"><div class="label">Type</div><div class="value"><span class="type-tag ${appt.type}">${appt.type==='video'?'Video Call':'Hospital Visit'}</span></div></div>
      <div class="detail-field"><div class="label">Patient</div><div class="value">${patient?.name||'—'}</div></div>
      <div class="detail-field"><div class="label">Doctor</div><div class="value">${doctor?.name||'—'} ${doctor?.specialty ? '— '+doctor.specialty : ''}</div></div>
      <div class="detail-field"><div class="label">Date &amp; Time</div><div class="value">${formatDate(appt.date)} at ${appt.time}</div></div>
      <div class="detail-field"><div class="label">Reason</div><div class="value">${appt.reason||'—'}</div></div>
      <div class="detail-field"><div class="label">Notes</div><div class="value">${appt.notes||'No notes yet'}</div></div>
      ${payHTML}
      ${rxHTML}
      ${actions ? `<div class="detail-actions">${actions}</div>` : ''}
    </div>
  `;
}

window.updateApptStatus = async function(id, status) {
  const appt = await db.get('appointments', id);
  if (appt) {
    appt.status = status;
    await db.put('appointments', appt);
    // Update payment status if completed
    if (status === 'completed') {
      const payments = await db.getByIndex('payments', 'appointmentId', id);
      if (payments[0]) {
        payments[0].status = 'paid';
        await db.put('payments', payments[0]);
      }
    }
    if (status === 'cancelled') {
      const payments = await db.getByIndex('payments', 'appointmentId', id);
      if (payments[0]) {
        payments[0].status = 'refunded';
        await db.put('payments', payments[0]);
      }
    }
    toast(`Appointment ${status}`);
    detailPanelData = null;
    render();
  }
};

window.markPaymentPaid = async function(paymentId) {
  const payment = await db.get('payments', paymentId);
  if (payment) {
    payment.status = 'paid';
    await db.put('payments', payment);
    toast('Payment marked as paid');
    detailPanelData = null;
    render();
  }
};

// ==================== BOOK APPOINTMENT MODAL ====================
window.openBookModal = async function(preselectedDoctorId) {
  const doctors = await db.getByIndex('users', 'role', 'doctor');
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay active';
  overlay.id = 'bookModal';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3>Book Appointment</h3>
        <button class="modal-close" onclick="closeModal('bookModal')">✕</button>
      </div>
      <div class="modal-body">
        <form id="bookForm">
          <div class="form-group">
            <label>Doctor</label>
            <select id="bookDoctor" required>
              <option value="">Select a doctor</option>
              ${doctors.map(d => `<option value="${d.id}" ${preselectedDoctorId==d.id?'selected':''}>${d.name} — ${d.specialty}</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Date</label>
              <input type="date" id="bookDate" required min="${new Date().toISOString().split('T')[0]}" />
            </div>
            <div class="form-group">
              <label>Time</label>
              <select id="bookTime" required>
                ${['09:00','09:30','10:00','10:30','11:00','11:30','14:00','14:30','15:00','15:30','16:00','16:30'].map(t => `<option value="${t}">${t}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Appointment Type</label>
            <select id="bookType" required onchange="updateFeeDisplay()">
              <option value="visit">Hospital Visit — €120</option>
              <option value="video">Video Call — €80</option>
            </select>
          </div>
          <div class="form-group">
            <label>Reason</label>
            <textarea id="bookReason" placeholder="Describe your symptoms or reason for visit" required></textarea>
          </div>
          <div class="form-group">
            <label>Payment Method</label>
            <div class="payment-methods" id="paymentMethods">
              <label class="payment-method-option selected" id="pm-card">
                <input type="radio" name="paymentMethod" value="card" checked onchange="selectPayMethod(this)" />
                <span class="pm-icon">💳</span>
                <span class="pm-label">Credit / Debit Card</span>
              </label>
              <label class="payment-method-option" id="pm-upi">
                <input type="radio" name="paymentMethod" value="upi" onchange="selectPayMethod(this)" />
                <span class="pm-icon">📱</span>
                <span class="pm-label">UPI</span>
              </label>
              <label class="payment-method-option" id="pm-netbanking">
                <input type="radio" name="paymentMethod" value="netbanking" onchange="selectPayMethod(this)" />
                <span class="pm-icon">🏦</span>
                <span class="pm-label">Net Banking</span>
              </label>
              <label class="payment-method-option" id="pm-insurance">
                <input type="radio" name="paymentMethod" value="insurance" onchange="selectPayMethod(this)" />
                <span class="pm-icon">🏥</span>
                <span class="pm-label">Insurance</span>
              </label>
              <label class="payment-method-option" id="pm-cash">
                <input type="radio" name="paymentMethod" value="cash" onchange="selectPayMethod(this)" />
                <span class="pm-icon">💵</span>
                <span class="pm-label">Cash at Counter</span>
              </label>
            </div>
          </div>
          <div style="background:var(--bg); border:1px solid var(--border); border-radius:5px; padding:10px 14px; margin-top:4px; display:flex; justify-content:space-between; align-items:center;">
            <span style="font-size:12px; color:var(--text-secondary);">Consultation Fee</span>
            <span style="font-weight:600; font-size:14px;" id="feeDisplay">€120</span>
          </div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn" onclick="closeModal('bookModal')">Cancel</button>
        <button class="btn btn-primary" onclick="submitBooking()">Confirm &amp; Book</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
};

window.selectPayMethod = function(radio) {
  document.querySelectorAll('.payment-method-option').forEach(el => el.classList.remove('selected'));
  radio.closest('.payment-method-option').classList.add('selected');
};

window.updateFeeDisplay = function() {
  const type = document.getElementById('bookType').value;
  const fee = getConsultationFee(type);
  const el = document.getElementById('feeDisplay');
  if (el) el.textContent = `€${fee}`;
};

window.submitBooking = async function() {
  const doctorId = parseInt(document.getElementById('bookDoctor').value);
  const date = document.getElementById('bookDate').value;
  const time = document.getElementById('bookTime').value;
  const type = document.getElementById('bookType').value;
  const reason = document.getElementById('bookReason').value.trim();
  const paymentMethodEl = document.querySelector('input[name="paymentMethod"]:checked');
  const paymentMethod = paymentMethodEl ? paymentMethodEl.value : 'card';
  const paymentAmount = getConsultationFee(type);

  if (!doctorId || !date || !time || !reason) { toast('Please fill all fields'); return; }

  const aid = await db.add('appointments', {
    patientId: currentUser.id,
    doctorId,
    date,
    time,
    type,
    status: 'pending',
    reason,
    notes: '',
    paymentMethod,
    paymentAmount,
    createdAt: new Date().toISOString()
  });

  await db.add('payments', {
    appointmentId: aid,
    patientId: currentUser.id,
    doctorId,
    method: paymentMethod,
    amount: paymentAmount,
    status: 'pending',
    date,
    createdAt: new Date().toISOString()
  });

  closeModal('bookModal');
  toast('Appointment booked successfully');
  render();
};

window.closeModal = function(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
};

// ==================== PRESCRIPTION MODAL ====================
window.openPrescriptionModal = async function(apptId) {
  const appt = await db.get('appointments', apptId);
  const patient = await db.get('users', appt.patientId);

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay active';
  overlay.id = 'rxModal';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3>Write Prescription</h3>
        <button class="modal-close" onclick="closeModal('rxModal')">✕</button>
      </div>
      <div class="modal-body">
        <div style="font-size:12px; color:var(--text-muted); margin-bottom:16px; background:var(--bg); padding:8px 12px; border-radius:4px; border:1px solid var(--border);">
          <strong>Patient:</strong> ${patient?.name||'—'} &nbsp;|&nbsp; <strong>Date:</strong> ${formatDate(appt.date)} &nbsp;|&nbsp; <strong>Consultation:</strong> ${appt.type==='video'?'Video Call':'Hospital Visit'}
        </div>
        <form id="rxForm">
          <div class="form-group">
            <label>Diagnosis</label>
            <textarea id="rxDiagnosis" required placeholder="Enter diagnosis"></textarea>
          </div>
          <div id="medicationFields">
            <div class="form-group"><label>Medications</label></div>
            <div class="med-entry" style="margin-bottom:12px; padding:12px; background:var(--bg); border-radius:4px; border:1px solid var(--border);">
              <div class="form-group"><label>Medication Name</label><input type="text" class="med-name" required placeholder="e.g. Amoxicillin 500mg" /></div>
              <div class="form-row">
                <div class="form-group"><label>Dosage</label><input type="text" class="med-dosage" required placeholder="e.g. 1 tablet 3x daily" /></div>
                <div class="form-group"><label>Duration</label><input type="text" class="med-duration" required placeholder="e.g. 7 days" /></div>
              </div>
            </div>
          </div>
          <button type="button" class="btn" onclick="addMedField()" style="margin-bottom:16px;">+ Add Medication</button>
          <div class="form-group">
            <label>Additional Notes</label>
            <textarea id="rxNotes" placeholder="Diet, follow-up, lifestyle recommendations"></textarea>
          </div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn" onclick="closeModal('rxModal')">Cancel</button>
        <button class="btn btn-primary" onclick="submitPrescription(${apptId})">Save Prescription</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
};

window.addMedField = function() {
  const container = document.getElementById('medicationFields');
  const entry = document.createElement('div');
  entry.className = 'med-entry';
  entry.style.cssText = 'margin-bottom:12px; padding:12px; background:var(--bg); border-radius:4px; border:1px solid var(--border);';
  entry.innerHTML = `
    <div class="form-group"><label>Medication Name</label><input type="text" class="med-name" required placeholder="e.g. Ibuprofen 200mg" /></div>
    <div class="form-row">
      <div class="form-group"><label>Dosage</label><input type="text" class="med-dosage" required placeholder="e.g. 1 tablet after meals" /></div>
      <div class="form-group"><label>Duration</label><input type="text" class="med-duration" required placeholder="e.g. 5 days" /></div>
    </div>
  `;
  container.appendChild(entry);
};

window.submitPrescription = async function(apptId) {
  const diagnosis = document.getElementById('rxDiagnosis').value.trim();
  const notes = document.getElementById('rxNotes').value.trim();
  const names = document.querySelectorAll('.med-name');
  const dosages = document.querySelectorAll('.med-dosage');
  const durations = document.querySelectorAll('.med-duration');

  if (!diagnosis) { toast('Please enter a diagnosis'); return; }

  const medications = [];
  for (let i = 0; i < names.length; i++) {
    if (names[i].value.trim()) {
      medications.push({ name: names[i].value.trim(), dosage: dosages[i].value.trim(), duration: durations[i].value.trim() });
    }
  }

  if (medications.length === 0) { toast('Add at least one medication'); return; }

  const appt = await db.get('appointments', apptId);
  await db.add('prescriptions', {
    appointmentId: apptId,
    patientId: appt.patientId,
    doctorId: currentUser.id,
    date: appt.date,
    diagnosis,
    medications,
    notes,
    createdAt: new Date().toISOString()
  });

  closeModal('rxModal');
  detailPanelData = null;
  toast('Prescription saved');
  render();
};

// ==================== PRESCRIPTIONS LIST ====================
async function renderPrescriptions() {
  const allRx = await db.getAll('prescriptions');
  const allUsers = await db.getAll('users');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);
  const role = currentUser.role;

  let myRx = allRx;
  if (role === 'patient') myRx = allRx.filter(r => r.patientId === currentUser.id);
  if (role === 'doctor') myRx = allRx.filter(r => r.doctorId === currentUser.id);

  if (myRx.length === 0) {
    return `<div class="empty-state" style="padding:80px 20px;">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 12h6m-3-3v6M4 6h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2z"/></svg>
      <p>No prescriptions found</p>
      ${role === 'patient' ? '<p style="font-size:12px; margin-top:6px;">Prescriptions will appear here after your doctor issues one</p>' : ''}
    </div>`;
  }

  let rows = '';
  for (const rx of myRx) {
    const patient = userMap[rx.patientId];
    const doctor = userMap[rx.doctorId];
    rows += `
      <tr onclick="viewPrescription(${rx.id})" style="cursor:pointer;">
        <td class="id-col">RX-${String(rx.id).padStart(3,'0')}</td>
        <td class="name-col">${patient?.name||'—'}</td>
        <td>${doctor?.name||'—'}</td>
        <td>${rx.diagnosis}</td>
        <td>${rx.medications.length} medication${rx.medications.length>1?'s':''}</td>
        <td>${formatDate(rx.date)}</td>
        <td><span style="font-size:11px; color:var(--info); cursor:pointer; text-decoration:underline;">View →</span></td>
      </tr>
    `;
  }

  return `
    <div class="data-table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th><th>Patient</th><th>Doctor</th><th>Diagnosis</th><th>Medications</th><th>Date</th><th>Action</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

window.viewPrescription = async function(id) {
  const rx = await db.get('prescriptions', id);
  if (!rx) return;
  const allUsers = await db.getAll('users');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);
  const patient = userMap[rx.patientId];
  const doctor = userMap[rx.doctorId];

  detailPanelData = null;
  await render();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay active';
  overlay.id = 'viewRxModal';
  overlay.innerHTML = `
    <div class="modal" style="max-width:600px;">
      <div class="modal-header">
        <h3>Prescription RX-${String(rx.id).padStart(3,'0')}</h3>
        <button class="modal-close" onclick="closeModal('viewRxModal')">✕</button>
      </div>
      <div class="modal-body">
        <div style="background:var(--bg); border:1px solid var(--border); border-radius:6px; padding:16px 20px; margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
            <div>
              <div style="font-size:10px; text-transform:uppercase; letter-spacing:1px; color:var(--text-muted); margin-bottom:2px;">Patient</div>
              <div style="font-weight:500;">${patient?.name||'—'}</div>
            </div>
            <div>
              <div style="font-size:10px; text-transform:uppercase; letter-spacing:1px; color:var(--text-muted); margin-bottom:2px;">Doctor</div>
              <div style="font-weight:500;">${doctor?.name||'—'}</div>
            </div>
            <div>
              <div style="font-size:10px; text-transform:uppercase; letter-spacing:1px; color:var(--text-muted); margin-bottom:2px;">Date</div>
              <div style="font-weight:500;">${formatDate(rx.date)}</div>
            </div>
          </div>
          <div style="padding-top:10px; border-top:1px solid var(--border);">
            <div style="font-size:10px; text-transform:uppercase; letter-spacing:1px; color:var(--text-muted); margin-bottom:4px;">Diagnosis</div>
            <div style="font-size:13px;">${rx.diagnosis}</div>
          </div>
        </div>
        <div>
          <div style="font-size:10px; text-transform:uppercase; letter-spacing:1px; color:var(--text-muted); margin-bottom:10px; font-weight:600;">Medications Prescribed</div>
          ${rx.medications.map((m, i) => `
            <div style="display:flex; align-items:flex-start; gap:12px; padding:12px; background:var(--surface); border:1px solid var(--border); border-radius:5px; margin-bottom:8px;">
              <div style="width:22px; height:22px; border-radius:50%; background:var(--accent); color:white; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:600; flex-shrink:0;">${i+1}</div>
              <div>
                <div style="font-weight:600; font-size:13px; margin-bottom:2px;">${m.name}</div>
                <div style="font-size:12px; color:var(--text-secondary);">Dosage: ${m.dosage}</div>
                <div style="font-size:12px; color:var(--text-secondary);">Duration: ${m.duration}</div>
              </div>
            </div>
          `).join('')}
        </div>
        ${rx.notes ? `
          <div style="margin-top:16px; padding:12px; background:#FFFDE7; border:1px solid #F9A825; border-radius:5px;">
            <div style="font-size:10px; text-transform:uppercase; letter-spacing:1px; color:#F57F17; font-weight:600; margin-bottom:6px;">Doctor's Notes</div>
            <div style="font-size:13px; color:#5D4037;">${rx.notes}</div>
          </div>
        ` : ''}
      </div>
      <div class="modal-footer">
        <button class="btn" onclick="closeModal('viewRxModal')">Close</button>
        <button class="btn btn-primary" onclick="printRx(${rx.id})">🖨 Print</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
};

window.printRx = function(id) { toast('Prescription sent to printer'); };

// ==================== PAYMENTS ADMIN ====================
let payFilter = 'all';

async function renderPaymentsAdmin() {
  const allPayments = await db.getAll('payments');
  const allUsers = await db.getAll('users');
  const allAppts = await db.getAll('appointments');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);
  const apptMap = {};
  allAppts.forEach(a => apptMap[a.id] = a);

  let filtered = allPayments;
  if (payFilter !== 'all') filtered = filtered.filter(p => p.status === payFilter);

  filtered.sort((a,b) => (b.date||'').localeCompare(a.date||''));

  const totalRevenue = allPayments.filter(p => p.status === 'paid').reduce((s,p) => s+(p.amount||0), 0);
  const pendingRevenue = allPayments.filter(p => p.status === 'pending').reduce((s,p) => s+(p.amount||0), 0);
  const totalTx = allPayments.length;
  const paidCount = allPayments.filter(p => p.status === 'paid').length;

  const stats = `
    <div class="stats-row">
      <div class="stat-card"><div class="stat-label">Total Transactions</div><div class="stat-value">${totalTx}</div></div>
      <div class="stat-card"><div class="stat-label">Total Revenue</div><div class="stat-value">€${totalRevenue}</div><div class="stat-change">${paidCount} paid</div></div>
      <div class="stat-card"><div class="stat-label">Pending Amount</div><div class="stat-value" style="color:var(--warning);">€${pendingRevenue}</div></div>
      <div class="stat-card"><div class="stat-label">Avg. per Visit</div><div class="stat-value">€${totalTx > 0 ? Math.round(totalRevenue / Math.max(paidCount, 1)) : 0}</div></div>
    </div>
  `;

  let rows = '';
  for (const p of filtered) {
    const patient = userMap[p.patientId];
    const doctor = userMap[p.doctorId];
    const appt = apptMap[p.appointmentId];
    rows += `
      <tr>
        <td class="id-col">PAY-${String(p.id).padStart(3,'0')}</td>
        <td class="name-col">${patient?.name||'—'}</td>
        <td>${doctor?.name||'—'}</td>
        <td><span class="pay-tag ${p.method}">${getPaymentMethodLabel(p.method)}</span></td>
        <td style="font-weight:600;">€${p.amount||0}</td>
        <td><span class="type-tag ${appt?.type||''}">${appt?.type==='video'?'Video Call':'Hospital Visit'}</span></td>
        <td>${formatDate(p.date)}</td>
        <td><span class="status-tag ${p.status}">${p.status}</span></td>
        <td>
          ${p.status === 'pending' ? `<button class="btn btn-success" onclick="adminMarkPaid(${p.id})" style="font-size:11px; padding:3px 8px;">Mark Paid</button>` : ''}
          ${p.status === 'paid' ? `<button class="btn" onclick="adminRefundPayment(${p.id})" style="font-size:11px; padding:3px 8px;">Refund</button>` : ''}
        </td>
      </tr>
    `;
  }

  return `
    ${stats}
    <div class="filter-bar">
      <div class="filter-chip ${payFilter==='all'?'active':''}" onclick="setPayFilter('all')">All</div>
      <div class="filter-chip ${payFilter==='pending'?'active':''}" onclick="setPayFilter('pending')">Pending</div>
      <div class="filter-chip ${payFilter==='paid'?'active':''}" onclick="setPayFilter('paid')">Paid</div>
      <div class="filter-chip ${payFilter==='refunded'?'active':''}" onclick="setPayFilter('refunded')">Refunded</div>
    </div>
    <div class="data-table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th><th>Patient</th><th>Doctor</th><th>Method</th><th>Amount</th><th>Type</th><th>Date</th><th>Status</th><th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${rows || '<tr><td colspan="9"><div class="empty-state"><p>No payment records</p></div></td></tr>'}
        </tbody>
      </table>
    </div>
  `;
}

window.setPayFilter = function(f) { payFilter = f; render(); };

window.adminMarkPaid = async function(payId) {
  const pay = await db.get('payments', payId);
  if (pay) {
    pay.status = 'paid';
    await db.put('payments', pay);
    toast('Payment marked as paid');
    render();
  }
};

window.adminRefundPayment = async function(payId) {
  const pay = await db.get('payments', payId);
  if (pay) {
    pay.status = 'refunded';
    await db.put('payments', pay);
    toast('Payment refunded');
    render();
  }
};

// ==================== DOCTORS LIST ====================
async function renderDoctorsList() {
  const doctors = await db.getByIndex('users', 'role', 'doctor');
  let rows = '';
  for (const d of doctors) {
    rows += `
      <tr>
        <td class="id-col">${String(d.id).padStart(2,'0')}</td>
        <td class="name-col">${d.name}</td>
        <td>${d.specialty||'—'}</td>
        <td>${d.email}</td>
        <td>${d.phone||'—'}</td>
        <td><button class="btn btn-primary" onclick="bookWithDoctor(${d.id})" style="font-size:11px; padding:4px 10px;">Book</button></td>
      </tr>
    `;
  }

  return `
    <div class="data-table-wrapper">
      <table class="data-table">
        <thead>
          <tr><th>ID</th><th>Name</th><th>Specialty</th><th>Email</th><th>Phone</th><th>Action</th></tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="6"><div class="empty-state"><p>No doctors available</p></div></td></tr>'}</tbody>
      </table>
    </div>
  `;
}

window.bookWithDoctor = async function(docId) {
  await openBookModal(docId);
};

// ==================== PATIENTS LIST ====================
async function renderPatientsList() {
  const myAppts = await db.getByIndex('appointments', 'doctorId', currentUser.id);
  const patientIds = [...new Set(myAppts.map(a => a.patientId))];
  const allUsers = await db.getAll('users');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);

  let rows = '';
  for (const pid of patientIds) {
    const p = userMap[pid];
    if (!p) continue;
    const patientAppts = myAppts.filter(a => a.patientId === pid);
    const lastAppt = patientAppts.sort((a,b) => b.date.localeCompare(a.date))[0];
    rows += `
      <tr>
        <td class="id-col">${String(p.id).padStart(2,'0')}</td>
        <td class="name-col">${p.name}</td>
        <td>${p.email}</td>
        <td>${p.phone||'—'}</td>
        <td>${patientAppts.length}</td>
        <td>${lastAppt ? formatDate(lastAppt.date) : '—'}</td>
      </tr>
    `;
  }

  return `
    <div class="data-table-wrapper">
      <table class="data-table">
        <thead>
          <tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Visits</th><th>Last Visit</th></tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="6"><div class="empty-state"><p>No patients yet</p></div></td></tr>'}</tbody>
      </table>
    </div>
  `;
}

// ==================== USERS ADMIN ====================
async function renderUsersAdmin() {
  const allUsers = await db.getAll('users');
  let rows = '';
  for (const u of allUsers) {
    rows += `
      <tr>
        <td class="id-col">${String(u.id).padStart(2,'0')}</td>
        <td class="name-col">${u.name}</td>
        <td>${u.email}</td>
        <td><span class="status-tag ${u.role==='doctor'?'confirmed':u.role==='admin'?'in-progress':'pending'}">${u.role}</span></td>
        <td>${u.specialty||'—'}</td>
        <td>${u.phone||'—'}</td>
        <td>${formatDate(u.createdAt)}</td>
      </tr>
    `;
  }

  return `
    <div class="data-table-wrapper">
      <table class="data-table">
        <thead>
          <tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Specialty</th><th>Phone</th><th>Created</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

window.openAddDoctorModal = function() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay active';
  overlay.id = 'addDocModal';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3>Add New Doctor</h3>
        <button class="modal-close" onclick="closeModal('addDocModal')">✕</button>
      </div>
      <div class="modal-body">
        <form id="addDocForm">
          <div class="form-group"><label>Full Name</label><input type="text" id="docName" required placeholder="Dr. Full Name" /></div>
          <div class="form-group"><label>Email</label><input type="email" id="docEmail" required placeholder="doctor@mediqa.com" /></div>
          <div class="form-group"><label>Password</label><input type="password" id="docPassword" required placeholder="Password" /></div>
          <div class="form-group"><label>Specialty</label>
            <select id="docSpecialty" required>
              <option value="">Select specialty</option>
              <option>Cardiology</option><option>Dermatology</option><option>Neurology</option>
              <option>Orthopedics</option><option>Pediatrics</option><option>Psychiatry</option>
              <option>General Practice</option><option>Ophthalmology</option><option>ENT</option>
            </select>
          </div>
          <div class="form-group"><label>Phone</label><input type="tel" id="docPhone" placeholder="+33 6 XX XX XX XX" /></div>
        </form>
      </div>
      <div class="modal-footer">
        <button class="btn" onclick="closeModal('addDocModal')">Cancel</button>
        <button class="btn btn-primary" onclick="submitAddDoctor()">Add Doctor</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
};

window.submitAddDoctor = async function() {
  const name = document.getElementById('docName').value.trim();
  const email = document.getElementById('docEmail').value.trim();
  const password = document.getElementById('docPassword').value;
  const specialty = document.getElementById('docSpecialty').value;
  const phone = document.getElementById('docPhone').value.trim();
  if (!name || !email || !password || !specialty) { toast('Please fill all required fields'); return; }
  try {
    await db.add('users', { email, password, role: 'doctor', name, phone, specialty, createdAt: new Date().toISOString() });
    closeModal('addDocModal');
    toast('Doctor added successfully');
    render();
  } catch (err) { toast('Email already exists'); }
};

// ==================== VIDEO CALL ====================
window.startVideoCall = async function(apptId) {
  const appt = await db.get('appointments', apptId);
  const allUsers = await db.getAll('users');
  const userMap = {};
  allUsers.forEach(u => userMap[u.id] = u);
  videoCallAppt = { appt, patient: userMap[appt.patientId], doctor: userMap[appt.doctorId] };
  videoCallActive = true;
  detailPanelData = null;
  render();
};

function renderVideoCall() {
  const { patient, doctor } = videoCallAppt;
  const otherPerson = currentUser.role === 'doctor' ? patient : doctor;
  return `
    <div class="app" style="flex-direction:column;">
      <div class="video-call-container">
        <div style="padding:12px 16px; background:#111; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #222;">
          <div style="color:rgba(255,255,255,0.8); font-size:13px; font-weight:500;">Video Consultation — ${otherPerson?.name||'Unknown'}</div>
          <div style="color:rgba(255,255,255,0.4); font-size:12px;" id="callTimer">00:00</div>
        </div>
        <div class="video-grid">
          <div class="video-feed">
            <div class="feed-avatar">${getInitials(currentUser.name)}</div>
            <div class="feed-name">${currentUser.name} (You)</div>
            <div style="position:absolute; bottom:8px; left:8px; background:rgba(0,0,0,0.5); color:white; padding:2px 8px; border-radius:3px; font-size:10px;">Camera On</div>
          </div>
          <div class="video-feed">
            <div class="feed-avatar">${getInitials(otherPerson?.name||'?')}</div>
            <div class="feed-name">${otherPerson?.name||'Unknown'}</div>
            <div style="position:absolute; bottom:8px; left:8px; background:rgba(0,0,0,0.5); color:white; padding:2px 8px; border-radius:3px; font-size:10px;">Connected</div>
          </div>
        </div>
        <div class="video-controls">
          <button class="video-control-btn" title="Toggle Microphone" onclick="toast('Microphone toggled')">🎤</button>
          <button class="video-control-btn" title="Toggle Camera" onclick="toast('Camera toggled')">📷</button>
          <button class="video-control-btn" title="Share Screen" onclick="toast('Screen sharing started')">🖥️</button>
          <button class="video-control-btn" title="Chat" onclick="toast('Chat opened')">💬</button>
          <button class="video-control-btn end-call" title="End Call" onclick="endVideoCall()">📞</button>
        </div>
      </div>
    </div>
  `;
}

function bindVideoCall() {
  let seconds = 0;
  const timer = setInterval(() => {
    if (!videoCallActive) { clearInterval(timer); return; }
    seconds++;
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    const el = document.getElementById('callTimer');
    if (el) el.textContent = `${m}:${s}`;
  }, 1000);
}

window.endVideoCall = function() { videoCallActive = false; videoCallAppt = null; toast('Call ended'); render(); };

function bindDashboard() {}

// ==================== INIT ====================
async function init() {
  await db.init();
  await seedData();
  render();
}

init();