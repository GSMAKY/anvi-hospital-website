"use strict";
/* Anvi Hospital — public page + Supabase staff dashboard.
   Config placeholder ho to DEMO mode (localStorage), warna asal Supabase. */
const CFG = window.APP_CONFIG || {};
const CONFIGURED = CFG.SUPABASE_URL && !CFG.SUPABASE_URL.includes("YOUR-PROJECT")
  && CFG.SUPABASE_ANON_KEY && !CFG.SUPABASE_ANON_KEY.includes("YOUR_");
const sb = CONFIGURED && window.supabase
  ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY)
  : null;

const $ = (s, r) => (r || document).querySelector(s);
const esc = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const todayStr = () => new Date().toISOString().slice(0, 10);
const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

const DEMO_DOCTORS = [
  { id: "demo-1", name: "Dr. Pawan Kumar Yadav", department: "Surgery", timing: "", fees: null, is_demo: false },
  { id: "demo-2", name: "DEMO Doctor — General", department: "General", timing: "", fees: null, is_demo: true },
  { id: "demo-3", name: "DEMO Doctor — Mahila", department: "Mahila (Gynecology)", timing: "", fees: null, is_demo: true },
  { id: "demo-4", name: "DEMO Doctor — Bachche", department: "Bachche (Pediatrics)", timing: "", fees: null, is_demo: true }
];
const DEMO_DEPTS = ["Surgery", "General", "Mahila (Gynecology)", "Bachche (Pediatrics)"];

let doctors = DEMO_DOCTORS.slice();
let departments = DEMO_DEPTS.slice();
let session = null;      // supabase session
let profile = null;      // {full_name, role, is_active}
let dashData = { appointments: [], offers: [], wards: [], pharmacy: [], bills: [] };
let activeSection = "dashboard";
let apptFilter = { range: "today", dept: "all" };

/* Role ke hisaab se kaun se page dikhein (asal rok Supabase RLS lagata hai) */
const ROLE_SECTIONS = {
  admin:     ["dashboard", "appointments", "doctors", "offers", "wards", "pharmacy", "billing", "admin"],
  doctor:    ["dashboard", "appointments", "offers"],
  reception: ["dashboard", "appointments", "offers", "wards"],
  nurse:     ["dashboard", "appointments", "offers", "wards"],
  pharmacy:  ["dashboard", "offers", "pharmacy"],
  billing:   ["dashboard", "offers", "billing"]
};
const SECTION_LABEL = {
  dashboard: "Dashboard", appointments: "Appointments", doctors: "Doctors",
  offers: "Offers (Staff)", wards: "Wards & Beds", pharmacy: "Pharmacy",
  billing: "Billing", admin: "Admin — Sab Badlo"
};

function show(view) {
  ["publicView", "loginView", "dashView"].forEach((id) =>
    $("#" + id).classList.toggle("hidden", id !== view));
  $("#navLoginBtn").classList.toggle("hidden", !!session);
  $("#navDashBtn").classList.toggle("hidden", !session);
  $("#navLogoutBtn").classList.toggle("hidden", !session);
  window.scrollTo({ top: 0 });
}

/* ---------- Public data ---------- */
async function loadPublic() {
  if (sb) {
    const [d, dep] = await Promise.all([
      sb.from("doctors").select("*").eq("is_active", true).order("sort_order"),
      sb.from("departments").select("*").eq("is_active", true).order("name")
    ]);
    if (!d.error && d.data && d.data.length) doctors = d.data;
    if (!dep.error && dep.data && dep.data.length) departments = dep.data.map((x) => x.name);
  }
  $("#doctorGrid").innerHTML = doctors.map((doc) => `
    <article class="card doctor-card">
      <span class="chip">${esc(doc.department)}</span>
      ${doc.is_demo ? '<span class="chip demo">DEMO</span>' : ""}
      <h3>${esc(doc.name)}</h3>
      <p class="muted">${doc.timing ? "Timing: " + esc(doc.timing) : "Timing jald update hogi"}</p>
      <p class="muted">${doc.fees != null ? "Fees: " + money(doc.fees) : "Fees jaankari ke liye call karein"}</p>
    </article>`).join("");
  $("#deptSelect").innerHTML = departments.map((d) => `<option>${esc(d)}</option>`).join("");
  $("#doctorSelect").innerHTML = '<option value="">Koi bhi / baad me tay hoga</option>' +
    doctors.map((doc) => `<option value="${esc(doc.id)}">${esc(doc.name)} (${esc(doc.department)})</option>`).join("");
}

function makeToken() {
  return "ANVI-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") +
    "-" + Math.floor(100 + Math.random() * 900);
}

async function submitAppointment(ev) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const msg = $("#apptMsg");
  const payload = {
    patient_name: String(f.get("patient_name") || "").trim(),
    age: f.get("age") ? Number(f.get("age")) : null,
    phone: String(f.get("phone") || "").trim(),
    department: String(f.get("department") || "General"),
    doctor_id: f.get("doctor_id") || null,
    preferred_date: String(f.get("preferred_date") || todayStr()),
    preferred_time: String(f.get("preferred_time") || ""),
    problem: String(f.get("problem") || "").trim(),
    source: "website", status: "pending", token_no: makeToken()
  };
  msg.className = "form-msg"; msg.textContent = "Bhej rahe hain...";
  if (sb) {
    const { error } = await sb.from("appointments").insert(payload);
    if (error) {
      msg.className = "form-msg err";
      msg.textContent = "Booking save nahi hui. Kripya call karein: " + CFG.PHONE_1;
      console.error(error); return;
    }
  } else {
    const list = JSON.parse(localStorage.getItem("anvi_demo_appts") || "[]");
    list.push({ ...payload, id: "demo-" + Date.now(), created_at: new Date().toISOString() });
    localStorage.setItem("anvi_demo_appts", JSON.stringify(list));
  }
  msg.className = "form-msg ok";
  msg.textContent = "Appointment mil gayi. Aapka token: " + payload.token_no +
    ". Hospital se call karke samay pakka kiya jayega.";
  ev.target.reset();
  $("[name=preferred_date]", ev.target).value = todayStr();
}

/* ---------- Login / session ---------- */
async function refreshSession() {
  if (!sb) { session = null; profile = null; return; }
  const { data } = await sb.auth.getSession();
  session = data.session || null;
  profile = null;
  if (session) {
    const { data: p } = await sb.from("profiles").select("*").eq("id", session.user.id).single();
    profile = p || null;
  }
}

async function submitLogin(ev) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const msg = $("#loginMsg");
  msg.className = "form-msg";
  if (!sb) {
    msg.className = "form-msg err";
    msg.textContent = "Supabase config abhi nahi dala hai, isliye asal login nahi chalega. README ke steps se config.js bharo.";
    return;
  }
  msg.textContent = "Login ho raha hai...";
  const { error } = await sb.auth.signInWithPassword({
    email: String(f.get("email") || "").trim(),
    password: String(f.get("password") || "")
  });
  if (error) {
    msg.className = "form-msg err";
    msg.textContent = "Login nahi hua: email/password galat hai ya account band hai.";
    return;
  }
  await refreshSession();
  if (!profile || !profile.is_active) {
    msg.className = "form-msg err";
    msg.textContent = "Account abhi chalu nahi hai. Admin se role dekar activate karwao.";
    await sb.auth.signOut(); session = null; profile = null; show("loginView");
    return;
  }
  await openDashboard();
}

async function logout() {
  if (sb) await sb.auth.signOut();
  session = null; profile = null;
  show("publicView");
}

/* ---------- Dashboard data ---------- */
async function loadDashData() {
  if (!sb) {
    dashData.appointments = JSON.parse(localStorage.getItem("anvi_demo_appts") || "[]");
    return;
  }
  const role = profile.role;
  const jobs = [
    sb.from("appointments").select("*").order("created_at", { ascending: false }).limit(500),
    sb.from("offers").select("*").order("created_at", { ascending: false })
  ];
  if (["admin", "nurse", "reception"].includes(role))
    jobs.push(sb.from("wards").select("*").order("name")); else jobs.push(Promise.resolve({ data: [] }));
  if (["admin", "pharmacy"].includes(role))
    jobs.push(sb.from("pharmacy").select("*").order("item_name")); else jobs.push(Promise.resolve({ data: [] }));
  if (["admin", "billing", "reception"].includes(role))
    jobs.push(sb.from("bills").select("*").order("bill_date", { ascending: false }).limit(500));
  else jobs.push(Promise.resolve({ data: [] }));
  const [a, o, w, p, b] = await Promise.all(jobs);
  dashData = {
    appointments: a.data || [], offers: o.data || [], wards: w.data || [],
    pharmacy: p.data || [], bills: b.data || []
  };
}

async function openDashboard() {
  $("#sideName").textContent = (profile && profile.full_name) || "Staff";
  $("#sideRole").textContent = profile ? profile.role : "";
  const sections = ROLE_SECTIONS[profile.role] || ["dashboard"];
  if (!sections.includes(activeSection)) activeSection = "dashboard";
  $("#sideNav").innerHTML = sections.map((s) =>
    `<button type="button" data-section="${s}" class="${s === activeSection ? "active" : ""}">${SECTION_LABEL[s]}</button>`).join("");
  await loadDashData();
  renderSection();
  show("dashView");
}

function filteredAppts() {
  const now = new Date(); const t = todayStr();
  return dashData.appointments.filter((a) => {
    if (apptFilter.dept !== "all" && a.department !== apptFilter.dept) return false;
    if (apptFilter.range === "today") return a.preferred_date === t;
    if (apptFilter.range === "7days") {
      const d = new Date(a.preferred_date);
      return d >= new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    }
    if (apptFilter.range === "month")
      return String(a.preferred_date).slice(0, 7) === t.slice(0, 7);
    return true;
  });
}

function renderSection() {
  document.querySelectorAll("#sideNav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.section === activeSection));
  const el = $("#dashContent");
  const fn = {
    dashboard: viewDashboard, appointments: viewAppointments, doctors: viewDoctors,
    offers: viewOffers, wards: viewWards, pharmacy: viewPharmacy,
    billing: viewBilling, admin: viewAdmin
  }[activeSection] || viewDashboard;
  el.innerHTML = fn();
  if (activeSection === "dashboard") drawCharts();
}

/* ---------- Dashboard views ---------- */
function kpis() {
  const t = todayStr();
  const todayAppts = dashData.appointments.filter((a) => a.preferred_date === t);
  const bedsTotal = dashData.wards.reduce((s, w) => s + (w.total_beds || 0), 0);
  const bedsFree = dashData.wards.reduce((s, w) => s + Math.max(0, (w.total_beds || 0) - (w.occupied_beds || 0)), 0);
  const revenue = dashData.bills.filter((b) => b.bill_date === t)
    .reduce((s, b) => s + Number(b.paid_amount || 0), 0);
  const pending = dashData.appointments.filter((a) => a.status === "pending").length;
  return { todayAppts: todayAppts.length, bedsFree, bedsTotal, revenue, pending };
}

function viewDashboard() {
  const k = kpis();
  const icu = dashData.wards.find((w) => /icu/i.test(w.name + w.ward_type));
  const lowStock = dashData.pharmacy.filter((p) => p.stock_qty <= p.low_stock_at);
  let alerts = "";
  if (icu && icu.total_beds > 0 && icu.occupied_beds >= icu.total_beds)
    alerts += '<div class="alert-red">ICU beds full hain.</div>';
  if (k.pending > 0)
    alerts += `<div class="alert-yellow">${k.pending} appointment pending hain — confirm karo.</div>`;
  if (lowStock.length)
    alerts += `<div class="alert-yellow">Pharmacy me ${lowStock.length} item kam stock par hain.</div>`;
  return `
    <h2>Admin Report Dashboard</h2>
    <p class="muted">${esc(CFG.HOSPITAL_NAME)}, ${esc(CFG.HOSPITAL_PLACE)} · ${todayStr()}</p>
    ${alerts}
    <div class="kpis">
      <div class="kpi"><div class="num">${k.todayAppts}</div><div class="lbl">Aaj ke Patients / Appointments</div></div>
      <div class="kpi"><div class="num">${k.bedsFree} / ${k.bedsTotal}</div><div class="lbl">Khali Beds (kul)</div></div>
      <div class="kpi"><div class="num">${money(k.revenue)}</div><div class="lbl">Aaj ka Revenue (mila hua)</div></div>
      <div class="kpi"><div class="num">${doctors.length}</div><div class="lbl">Doctors (list me)</div></div>
      <div class="kpi"><div class="num">${k.pending}</div><div class="lbl">Pending Appointments</div></div>
    </div>
    <div class="charts">
      <div class="chart-card"><h3>Pichhle 7 din — Appointments</h3><canvas class="chart" id="chartTrend"></canvas></div>
      <div class="chart-card"><h3>Department ke hisaab se</h3><canvas class="chart" id="chartDept"></canvas></div>
      <div class="chart-card"><h3>Ward-wise Bed Occupancy</h3><canvas class="chart" id="chartBeds"></canvas></div>
    </div>
    ${apptTable(dashData.appointments.slice(0, 10), "Haal ki Appointments")}`;
}

function apptTable(list, title) {
  if (!list.length) return `<h3>${esc(title)}</h3><p class="muted">Abhi koi appointment nahi hai.</p>`;
  const canEdit = profile && ["admin", "reception", "doctor", "nurse"].includes(profile.role);
  return `<h3>${esc(title)}</h3><div class="table-wrap"><table>
    <tr><th>Token</th><th>Patient</th><th>Mobile</th><th>Department</th><th>Tareekh</th><th>Status</th>${canEdit ? "<th>Badlo</th>" : ""}</tr>
    ${list.map((a) => `<tr>
      <td>${esc(a.token_no || "-")}</td>
      <td>${esc(a.patient_name)}${a.age ? " (" + esc(a.age) + ")" : ""}<br><span class="muted">${esc(a.problem || "")}</span></td>
      <td><a href="tel:${esc(a.phone)}">${esc(a.phone)}</a></td>
      <td>${esc(a.department)}</td>
      <td>${esc(a.preferred_date)} ${esc(a.preferred_time || "")}</td>
      <td class="status ${esc(a.status)}">${esc(a.status)}</td>
      ${canEdit ? `<td><select data-appt-status="${esc(a.id)}">
        ${["pending", "confirmed", "done", "cancelled"].map((s) =>
          `<option ${s === a.status ? "selected" : ""}>${s}</option>`).join("")}
      </select></td>` : ""}
    </tr>`).join("")}
  </table></div>`;
}

function viewAppointments() {
  const list = filteredAppts();
  return `<h2>Appointments</h2>
    <div class="toolbar">
      <select id="rangeSel">
        <option value="today" ${apptFilter.range === "today" ? "selected" : ""}>Today</option>
        <option value="7days" ${apptFilter.range === "7days" ? "selected" : ""}>Last 7 Days</option>
        <option value="month" ${apptFilter.range === "month" ? "selected" : ""}>Monthly</option>
        <option value="all" ${apptFilter.range === "all" ? "selected" : ""}>Sab</option>
      </select>
      <select id="deptSel">
        <option value="all">Sab Department</option>
        ${departments.map((d) => `<option ${apptFilter.dept === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
      </select>
      <button class="btn btn-small" id="csvBtn" type="button">CSV Export</button>
      <button class="btn btn-small" onclick="window.print()" type="button">Print / PDF</button>
    </div>
    ${["admin", "reception"].includes(profile.role) ? `
    <h3>Naya Patient (Walk-in) Jodo</h3>
    <form id="walkinForm" class="inline-form">
      <input name="patient_name" required placeholder="Patient naam">
      <input name="phone" required minlength="10" placeholder="Mobile">
      <select name="department">${departments.map((d) => `<option>${esc(d)}</option>`).join("")}</select>
      <input name="problem" placeholder="Dikkat">
      <button class="btn btn-primary btn-small" type="submit">Token Do</button>
    </form>` : ""}
    ${apptTable(list, "List (" + list.length + ")")}`;
}

function viewDoctors() {
  return `<h2>Doctors</h2><div class="table-wrap"><table>
    <tr><th>Naam</th><th>Department</th><th>Timing</th><th>Fees</th></tr>
    ${doctors.map((d) => `<tr><td>${esc(d.name)} ${d.is_demo ? '<span class="chip demo">DEMO</span>' : ""}</td>
      <td>${esc(d.department)}</td><td>${esc(d.timing || "-")}</td>
      <td>${d.fees != null ? money(d.fees) : "-"}</td></tr>`).join("")}
  </table></div>
  <p class="muted">Doctor jodna/badla Admin page se hota hai.</p>`;
}

function viewOffers() {
  const isAdmin = profile.role === "admin";
  return `<h2>Offers — Sirf Staff Ke Liye</h2>
    <p class="muted">Ye offers public website par nahi dikhte.</p>
    ${isAdmin ? `<form id="offerForm" class="inline-form">
      <input name="title" required placeholder="Offer ka naam">
      <input name="discount_text" placeholder="Discount, jaise 20% off">
      <input name="description" placeholder="Detail">
      <button class="btn btn-primary btn-small" type="submit">Offer Jodo</button>
    </form>` : ""}
    <div class="grid cards">
    ${dashData.offers.length ? dashData.offers.map((o) => `
      <article class="card">
        ${o.is_demo ? '<span class="chip demo">DEMO</span>' : ""}
        <span class="chip">${o.is_active ? "Chalu" : "Band"}</span>
        <h3>${esc(o.title)}</h3>
        <p>${esc(o.discount_text || "")}</p>
        <p class="muted">${esc(o.description || "")}</p>
        ${isAdmin ? `<button class="btn btn-danger btn-small" data-offer-del="${esc(o.id)}" type="button">Delete</button>` : ""}
      </article>`).join("") : '<p class="muted">Abhi koi offer nahi hai.</p>'}
    </div>`;
}

function viewWards() {
  const canEdit = ["admin", "nurse"].includes(profile.role);
  return `<h2>Wards &amp; Beds</h2><div class="table-wrap"><table>
    <tr><th>Ward</th><th>Kul Beds</th><th>Bhare</th><th>Khali</th>${canEdit ? "<th>Bhare badlo</th>" : ""}</tr>
    ${dashData.wards.map((w) => {
      const free = Math.max(0, w.total_beds - w.occupied_beds);
      const color = free === 0 ? "var(--red)" : free <= 2 ? "var(--yellow)" : "var(--green)";
      return `<tr><td>${esc(w.name)}</td><td>${w.total_beds}</td><td>${w.occupied_beds}</td>
        <td style="color:${color};font-weight:800">${free}</td>
        ${canEdit ? `<td><input type="number" min="0" max="${w.total_beds}" value="${w.occupied_beds}"
          data-ward-occ="${esc(w.id)}" style="width:80px;padding:7px;border:1px solid var(--line);border-radius:8px"></td>` : ""}
      </tr>`;
    }).join("")}
  </table></div>`;
}

function viewPharmacy() {
  const canEdit = ["admin", "pharmacy"].includes(profile.role);
  return `<h2>Pharmacy Stock</h2>
    ${canEdit ? `<form id="pharmaForm" class="inline-form">
      <input name="item_name" required placeholder="Dawa / item naam">
      <input name="stock_qty" type="number" min="0" value="0" placeholder="Stock">
      <button class="btn btn-primary btn-small" type="submit">Item Jodo</button>
    </form>` : ""}
    <div class="table-wrap"><table>
    <tr><th>Item</th><th>Stock</th><th>Halat</th></tr>
    ${dashData.pharmacy.length ? dashData.pharmacy.map((p) => `<tr>
      <td>${esc(p.item_name)}</td><td>${p.stock_qty} ${esc(p.unit || "")}</td>
      <td style="font-weight:800;color:${p.stock_qty <= p.low_stock_at ? "var(--red)" : "var(--green)"}">
        ${p.stock_qty <= p.low_stock_at ? "Kam stock" : "Theek hai"}</td></tr>`).join("")
      : '<tr><td colspan="3" class="muted">Abhi koi item nahi hai.</td></tr>'}
    </table></div>`;
}

function viewBilling() {
  const canEdit = ["admin", "billing"].includes(profile.role);
  return `<h2>Billing</h2>
    ${canEdit ? `<form id="billForm" class="inline-form">
      <input name="patient_name" required placeholder="Patient naam">
      <input name="amount" type="number" min="0" required placeholder="Bill rakam">
      <input name="paid_amount" type="number" min="0" value="0" placeholder="Mila hua">
      <button class="btn btn-primary btn-small" type="submit">Bill Banao</button>
    </form>` : ""}
    <div class="table-wrap"><table>
    <tr><th>Tareekh</th><th>Patient</th><th>Bill</th><th>Mila</th><th>Baaki</th><th>Status</th></tr>
    ${dashData.bills.length ? dashData.bills.map((b) => `<tr>
      <td>${esc(b.bill_date)}</td><td>${esc(b.patient_name)}</td>
      <td>${money(b.amount)}</td><td>${money(b.paid_amount)}</td>
      <td>${money(Math.max(0, Number(b.amount) - Number(b.paid_amount)))}</td>
      <td class="status ${esc(b.status)}">${esc(b.status)}</td></tr>`).join("")
      : '<tr><td colspan="6" class="muted">Abhi koi bill nahi hai.</td></tr>'}
    </table></div>`;
}

function viewAdmin() {
  return `<h2>Admin — Sab Kuch Badlo</h2>
    <p class="muted">Yahan se doctors aur offers jodo/hatao. Hospital naam, number aur
    Instagram <code>config.js</code> se badalte hain. Staff account/role Supabase
    Authentication + profiles table se bante hain (README dekho).</p>
    <h3>Naya Doctor Jodo</h3>
    <form id="doctorForm" class="inline-form">
      <input name="name" required placeholder="Doctor naam">
      <input name="department" required placeholder="Department">
      <input name="timing" placeholder="Timing, jaise 10AM-2PM">
      <input name="fees" type="number" min="0" placeholder="Fees">
      <button class="btn btn-primary btn-small" type="submit">Doctor Jodo</button>
    </form>
    <div class="table-wrap"><table>
      <tr><th>Naam</th><th>Department</th><th>Timing</th><th>Fees</th><th></th></tr>
      ${doctors.map((d) => `<tr><td>${esc(d.name)} ${d.is_demo ? '<span class="chip demo">DEMO</span>' : ""}</td>
        <td>${esc(d.department)}</td><td>${esc(d.timing || "-")}</td>
        <td>${d.fees != null ? money(d.fees) : "-"}</td>
        <td><button class="btn btn-danger btn-small" data-doctor-del="${esc(d.id)}" type="button">Delete</button></td></tr>`).join("")}
    </table></div>
    <p class="muted">Offers Admin ke Offers page se bante hain. Wards/Pharmacy/Billing
    unke apne page se badalte hain.</p>`;
}

/* ---------- Charts (canvas, bina library) ---------- */
function drawBar(canvas, labels, values, color) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width = canvas.offsetWidth * 2, H = canvas.height = 400;
  ctx.clearRect(0, 0, W, H);
  const max = Math.max(1, ...values);
  const bw = W / Math.max(1, values.length);
  ctx.font = "24px system-ui"; ctx.textAlign = "center";
  values.forEach((v, i) => {
    const h = (H - 70) * (v / max);
    ctx.fillStyle = color;
    ctx.fillRect(i * bw + bw * 0.2, H - 40 - h, bw * 0.6, h);
    ctx.fillStyle = "#17242e";
    ctx.fillText(String(v), i * bw + bw / 2, H - 50 - h);
    ctx.fillStyle = "#5b6b78";
    ctx.fillText(String(labels[i]).slice(0, 10), i * bw + bw / 2, H - 12);
  });
}
function drawCharts() {
  const days = [], counts = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const s = d.toISOString().slice(0, 10);
    days.push(s.slice(5));
    counts.push(dashData.appointments.filter((a) => a.preferred_date === s).length);
  }
  drawBar($("#chartTrend"), days, counts, "#0b5fa5");
  const byDept = {};
  dashData.appointments.forEach((a) => { byDept[a.department] = (byDept[a.department] || 0) + 1; });
  const dl = Object.keys(byDept);
  drawBar($("#chartDept"), dl.length ? dl : ["—"], dl.length ? dl.map((d) => byDept[d]) : [0], "#0e9594");
  drawBar($("#chartBeds"),
    dashData.wards.map((w) => w.name),
    dashData.wards.map((w) => w.occupied_beds), "#b54708");
}

/* ---------- Actions ---------- */
async function logActivity(action, detail) {
  if (!sb || !session) return;
  await sb.from("activity_log").insert({
    actor_id: session.user.id,
    actor_name: profile ? profile.full_name : "",
    actor_role: profile ? profile.role : "",
    action, detail: detail || ""
  });
}
async function reloadDash() { await loadPublic(); await loadDashData(); renderSection(); }

document.addEventListener("change", async (ev) => {
  const t = ev.target;
  if (t.id === "rangeSel") { apptFilter.range = t.value; renderSection(); }
  if (t.id === "deptSel") { apptFilter.dept = t.value; renderSection(); }
  if (t.dataset.apptStatus && sb) {
    await sb.from("appointments").update({ status: t.value }).eq("id", t.dataset.apptStatus);
    await logActivity("appointment_status", t.value);
    await reloadDash();
  }
  if (t.dataset.wardOcc && sb) {
    await sb.from("wards").update({ occupied_beds: Number(t.value) }).eq("id", t.dataset.wardOcc);
    await logActivity("ward_update", t.value);
    await reloadDash();
  }
});

document.addEventListener("click", async (ev) => {
  const t = ev.target.closest("button");
  if (!t) return;
  if (t.dataset.section) { activeSection = t.dataset.section; renderSection(); }
  if (t.id === "csvBtn") exportCsv();
  if (t.dataset.offerDel && sb && confirm("Ye offer delete kar dein?")) {
    await sb.from("offers").delete().eq("id", t.dataset.offerDel);
    await logActivity("offer_delete", t.dataset.offerDel);
    await reloadDash();
  }
  if (t.dataset.doctorDel && sb && confirm("Ye doctor list se hata dein?")) {
    await sb.from("doctors").delete().eq("id", t.dataset.doctorDel);
    await logActivity("doctor_delete", t.dataset.doctorDel);
    await reloadDash();
  }
});

document.addEventListener("submit", async (ev) => {
  const id = ev.target.id;
  if (!["walkinForm", "offerForm", "doctorForm", "pharmaForm", "billForm"].includes(id)) return;
  ev.preventDefault();
  if (!sb) { alert("Demo mode hai — Supabase config dalne ke baad ye save hoga."); return; }
  const f = new FormData(ev.target);
  let res;
  if (id === "walkinForm") {
    res = await sb.from("appointments").insert({
      patient_name: String(f.get("patient_name")).trim(),
      phone: String(f.get("phone")).trim(),
      department: String(f.get("department")),
      problem: String(f.get("problem") || ""),
      preferred_date: todayStr(), source: "walkin",
      status: "confirmed", token_no: makeToken(), created_by: session.user.id
    });
  } else if (id === "offerForm") {
    res = await sb.from("offers").insert({
      title: String(f.get("title")).trim(),
      discount_text: String(f.get("discount_text") || ""),
      description: String(f.get("description") || ""), audience: "staff"
    });
  } else if (id === "doctorForm") {
    res = await sb.from("doctors").insert({
      name: String(f.get("name")).trim(),
      department: String(f.get("department")).trim(),
      timing: String(f.get("timing") || ""),
      fees: f.get("fees") ? Number(f.get("fees")) : null
    });
  } else if (id === "pharmaForm") {
    res = await sb.from("pharmacy").insert({
      item_name: String(f.get("item_name")).trim(),
      stock_qty: Number(f.get("stock_qty") || 0)
    });
  } else if (id === "billForm") {
    const amount = Number(f.get("amount") || 0), paid = Number(f.get("paid_amount") || 0);
    res = await sb.from("bills").insert({
      patient_name: String(f.get("patient_name")).trim(),
      amount, paid_amount: paid,
      status: paid >= amount && amount > 0 ? "paid" : paid > 0 ? "partial" : "pending",
      created_by: session.user.id
    });
  }
  if (res && res.error) { alert("Save nahi hua: " + res.error.message); return; }
  await logActivity(id, "");
  await reloadDash();
});

function exportCsv() {
  const rows = [["Token", "Patient", "Mobile", "Department", "Tareekh", "Status"]];
  filteredAppts().forEach((a) => rows.push(
    [a.token_no || "", a.patient_name, a.phone, a.department, a.preferred_date, a.status]));
  const csv = rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
  a.download = "anvi-appointments-" + todayStr() + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Start ---------- */
async function init() {
  if (!CONFIGURED) $("#demoBanner").classList.remove("hidden");
  $("[name=preferred_date]", $("#apptForm")).value = todayStr();
  $("#apptForm").addEventListener("submit", submitAppointment);
  $("#loginForm").addEventListener("submit", submitLogin);
  $("#navLoginBtn").addEventListener("click", () => show("loginView"));
  $("#backHomeBtn").addEventListener("click", () => show("publicView"));
  $("#navDashBtn").addEventListener("click", openDashboard);
  $("#navLogoutBtn").addEventListener("click", logout);
  await loadPublic();
  await refreshSession();
  if (session && profile && profile.is_active) await openDashboard();
  else show("publicView");
}
init();
