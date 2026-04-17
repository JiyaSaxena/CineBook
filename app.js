// ============================================================
// DATABASE  (in-memory — resets on page refresh)
// ============================================================
let DB = {
  USERS: [
    { User_Id: 1, Name: "Aisha Khan",   Email: "aisha@gmail.com",  Phone: "9876543210" },
    { User_Id: 2, Name: "Rahul Sharma", Email: "rahul@gmail.com",  Phone: "9876543211" },
    { User_Id: 3, Name: "Sara Ali",     Email: "sara@gmail.com",   Phone: "9876543212" }
  ],

  EVENT: [
    { Event_Id: 101, Event_name: "Avengers Endgame", Event_time: "18:00", Venue: "PVR Cinema",  Event_date: "2026-04-08", Genre: "Action",    Duration: "3h 1m",  Format: ["IMAX","4K"] },
    { Event_Id: 102, Event_name: "Batman",           Event_time: "20:30", Venue: "INOX Mall",   Event_date: "2026-04-09", Genre: "Action",    Duration: "2h 56m", Format: ["Standard","Dolby"] },
    { Event_Id: 103, Event_name: "Spiderman",        Event_time: "17:00", Venue: "Cinepolis",   Event_date: "2026-04-10", Genre: "Superhero", Duration: "2h 28m", Format: ["Standard","3D"] }
  ],

  SEAT: [
    { Seat_ID: 201, Event_Id: 101, Seat_number: "A1", Seat_type: "Premium", Seat_status: "Booked"    },
    { Seat_ID: 202, Event_Id: 101, Seat_number: "A2", Seat_type: "Premium", Seat_status: "Available" },
    { Seat_ID: 203, Event_Id: 102, Seat_number: "B1", Seat_type: "Regular", Seat_status: "Available" },
    { Seat_ID: 204, Event_Id: 103, Seat_number: "C1", Seat_type: "Regular", Seat_status: "Booked"    }
  ],

  BOOKING: [
    { Booking_Id: 301, Booking_date: "2026-03-10", Seats_booked: 2, User_Id: 1, Event_Id: 101 },
    { Booking_Id: 302, Booking_date: "2026-03-11", Seats_booked: 3, User_Id: 2, Event_Id: 102 },
    { Booking_Id: 303, Booking_date: "2026-03-12", Seats_booked: 1, User_Id: 3, Event_Id: 103 }
  ],

  PAYMENT: [
    { Payment_Id: 401, Amount: 500.00, Payment_method: "UPI",  Payment_status: "Success", Booking_Id: 301 },
    { Payment_Id: 402, Amount: 750.00, Payment_method: "Card", Payment_status: "Success", Booking_Id: 302 },
    { Payment_Id: 403, Amount: 250.00, Payment_method: "Cash", Payment_status: "Pending", Booking_Id: 303 }
  ],

  TICKET: [
    { Ticket_Id: 501, Booking_Id: 301, Ticket_status: "Confirmed" },
    { Ticket_Id: 502, Booking_Id: 302, Ticket_status: "Confirmed" },
    { Ticket_Id: 503, Booking_Id: 303, Ticket_status: "Pending"   }
  ]
};

// Track IDs of rows added in this session (highlighted green in DB viewer)
let newRows = { BOOKING: [], PAYMENT: [], TICKET: [], SEAT: [] };

// ============================================================
// SQL-LIKE JOIN QUERIES
// ============================================================
const SQL = {

  // Q1 – Bookings joined with user names
  bookingsWithUsers() {
    return DB.BOOKING.map(b => {
      const u = DB.USERS.find(u => u.User_Id === b.User_Id);
      return { Name: u.Name, Booking_Id: b.Booking_Id, Booking_date: b.Booking_date };
    });
  },

  // Q2 – Available seats for a given event
  availableSeats(eventId) {
    return DB.SEAT.filter(s => s.Seat_status === "Available" && s.Event_Id === eventId);
  },

  // Q3 – Full join: BOOKING + USER + EVENT + PAYMENT + TICKET
  fullBookingDetails() {
    return DB.BOOKING.map(b => {
      const u = DB.USERS.find(u  => u.User_Id    === b.User_Id);
      const e = DB.EVENT.find(e  => e.Event_Id   === b.Event_Id);
      const p = DB.PAYMENT.find(p => p.Booking_Id === b.Booking_Id);
      const t = DB.TICKET.find(t  => t.Booking_Id  === b.Booking_Id);
      return {
        Name:           u ? u.Name            : "-",
        Event_name:     e ? e.Event_name      : "-",
        Booking_Id:     b.Booking_Id,
        Seats_booked:   b.Seats_booked,
        Amount:         p ? p.Amount          : 0,
        Payment_method: p ? p.Payment_method  : "-",
        Payment_status: p ? p.Payment_status  : "-",
        Ticket_status:  t ? t.Ticket_status   : "-"
      };
    });
  }
};

// ============================================================
// APP STATE
// ============================================================
let state = {
  currentUser:     null,
  selectedEvent:   null,
  selectedSeats:   [],
  selectedPayment: "UPI",
  pendingTotal:    0,
  newBookingId:    null,
  newTicketId:     null
};

// ============================================================
// SHARED HELPERS
// ============================================================

// Build a 5-row × 7-col seat grid for a given event,
// pulling existing statuses from DB.SEAT where available.
function buildSeatLayout(eventId) {
  const rows = ["A","B","C","D","E"];
  return rows.map(row => ({
    row,
    seats: Array.from({ length: 7 }, (_, i) => {
      const sn  = row + (i + 1);
      const db  = DB.SEAT.find(s => s.Event_Id === eventId && s.Seat_number === sn);
      return {
        number: sn,
        type:   row === "A" ? "Premium" : "Regular",
        status: db ? db.Seat_status : "Available"
      };
    })
  }));
}

function badgeHTML(status) {
  const cls = status === "Confirmed" || status === "Success" ? "success"
            : status === "Pending"                          ? "pending"
            : "danger";
  return `<span class="badge ${cls}">${status}</span>`;
}

function priceFor(eventId, type) {
  const base = { 101: 250, 102: 250, 103: 250 };
  return type === "Premium" ? (base[eventId] || 250) * 1.5 : (base[eventId] || 250);
}

function formatDate(ymd) {
  return new Date(ymd).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// ============================================================
// SCREEN 1 — LOGIN
// ============================================================
function renderLogin() {
  const chipsHTML = DB.USERS.map(u => `
    <div class="user-chip" onclick="quickLogin(${u.User_Id})">
      <div class="avatar">${u.Name.split(" ").map(w => w[0]).join("")}</div>
      <div>
        <div class="uname">${u.Name}</div>
        <div class="uemail">${u.Email}</div>
      </div>
    </div>`).join("");

  document.getElementById("screen-login").innerHTML = `
    <div class="status-bar"><span>9:41</span><span>●●●</span></div>
    <div class="login-wrap">
      <div class="logo-area">
        <div class="logo-circle">
          <svg viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="3" y="7" width="24" height="17" rx="2" stroke="#e8c96d" stroke-width="1.5" fill="rgba(232,201,109,0.15)"/>
            <circle cx="15" cy="15.5" r="4" fill="#e8c96d" opacity="0.7"/>
            <circle cx="15" cy="15.5" r="2" fill="#e8c96d"/>
            <rect x="6" y="5" width="3" height="4" rx="1" fill="#e8c96d"/>
            <rect x="21" y="5" width="3" height="4" rx="1" fill="#e8c96d"/>
          </svg>
        </div>
        <h2>CineBook</h2>
        <p>Your premium movie experience</p>
      </div>

      <div class="form-group">
        <label class="form-label">Email address</label>
        <input class="form-input" id="inp-email" type="email" placeholder="you@example.com"/>
      </div>
      <div class="form-group">
        <label class="form-label">Password</label>
        <input class="form-input" id="inp-pass" type="password" placeholder="••••••••"/>
      </div>
      <p id="login-err" style="color:#b83232;font-size:12px;margin-top:4px;display:none;">
        Invalid email. Try a quick login below.
      </p>
      <button class="btn-primary" onclick="handleLogin()">Sign in</button>

      <div class="divider">— or sign in as —</div>
      <div class="user-chips">${chipsHTML}</div>
    </div>`;
}

function quickLogin(userId) {
  state.currentUser = DB.USERS.find(u => u.User_Id === userId);
  showScreen("movies");
}

function handleLogin() {
  const email = document.getElementById("inp-email").value.trim();
  const user  = DB.USERS.find(u => u.Email === email);
  const err   = document.getElementById("login-err");
  if (!user) { err.style.display = "block"; return; }
  err.style.display = "none";
  state.currentUser = user;
  showScreen("movies");
}

// ============================================================
// SCREEN 2 — MOVIE / EVENT SELECTION
// ============================================================
const genreColors = {
  "Action":    { bg: "#1a1a2e", accent: "#e8c96d" },
  "Superhero": { bg: "#1a2a3a", accent: "#6db3e8" }
};

let calState = {
  viewYear:     new Date().getFullYear(),
  viewMonth:    new Date().getMonth(),
  selectedDate: null
};

function toYMD(d) { return d.toISOString().split("T")[0]; }
function eventDates() { return new Set(DB.EVENT.map(e => e.Event_date)); }

function renderCalendar() {
  const { viewYear, viewMonth, selectedDate } = calState;
  const evDates      = eventDates();
  const today        = toYMD(new Date());
  const firstDay     = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth  = new Date(viewYear, viewMonth + 1, 0).getDate();
  const monthName    = new Date(viewYear, viewMonth).toLocaleString("en-IN", { month: "long", year: "numeric" });

  let cells = "";
  for (let i = 0; i < firstDay; i++) cells += `<div class="cal-cell empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const ymd   = `${viewYear}-${String(viewMonth+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const hasEv = evDates.has(ymd);
    const isSel = ymd === selectedDate;
    const isTod = ymd === today;
    cells += `<div class="cal-cell${hasEv?" has-event":""}${isSel?" sel":""}${isTod?" today":""}"
      onclick="selectCalDate('${ymd}')">${d}${hasEv ? '<span class="ev-dot"></span>' : ""}</div>`;
  }

  return `
    <div class="cal-box">
      <div class="cal-nav">
        <button onclick="calNav(-1)">‹</button>
        <span>${monthName}</span>
        <button onclick="calNav(1)">›</button>
      </div>
      <div class="cal-grid">
        ${["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => `<div class="cal-head">${d}</div>`).join("")}
        ${cells}
      </div>
    </div>`;
}

function calNav(dir) {
  calState.viewMonth += dir;
  if (calState.viewMonth > 11) { calState.viewMonth = 0;  calState.viewYear++; }
  if (calState.viewMonth < 0)  { calState.viewMonth = 11; calState.viewYear--; }
  renderMovies();
}

function selectCalDate(ymd) {
  calState.selectedDate = calState.selectedDate === ymd ? null : ymd;
  renderMovies();
}

function renderMovies() {
  if (!state.currentUser) { showScreen("login"); return; }

  const filtered = calState.selectedDate
    ? DB.EVENT.filter(e => e.Event_date === calState.selectedDate)
    : DB.EVENT;

  const today = new Date();
  const quickDates = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate() + i);
    return { ymd: toYMD(d), label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) };
  });

  const datesHTML = quickDates.map(({ ymd, label }) => {
    const [day, mon] = label.split(" ");
    return `<div class="date-chip ${calState.selectedDate === ymd ? "active" : ""}" onclick="selectCalDate('${ymd}')">
      <span class="day">${day}</span>${mon}
    </div>`;
  }).join("");

  const moviesHTML = filtered.length
    ? filtered.map(ev => {
        const gc = genreColors[ev.Genre] || genreColors["Action"];
        return `
          <div class="movie-card" onclick="selectEvent(${ev.Event_Id})">
            <div class="movie-poster" style="background:${gc.bg}">
              <span class="genre" style="color:${gc.accent}">${ev.Genre}</span>
            </div>
            <div class="movie-info">
              <div class="movie-title">${ev.Event_name}</div>
              <div class="movie-meta">${ev.Duration} &nbsp;·&nbsp; ${ev.Event_time} &nbsp;·&nbsp; ${ev.Venue}</div>
              <div class="tags">
                ${ev.Format.map((f, i) => `<span class="tag ${i === 0 ? "gold" : ""}">${f}</span>`).join("")}
              </div>
              <button class="book-btn" onclick="event.stopPropagation(); selectEvent(${ev.Event_Id})">Book Tickets</button>
            </div>
          </div>`;
      }).join("")
    : `<div style="text-align:center;padding:30px 0;color:var(--text3);font-size:13px;">No shows on this date.</div>`;

  document.getElementById("screen-movies").innerHTML = `
    <div class="status-bar"><span>9:41</span><span>●●●</span></div>
    <div class="cinema-header">
      <div class="subtitle">Welcome, ${state.currentUser.Name}</div>
      <h1>Now Showing</h1>
    </div>
    <div class="content">
      ${renderCalendar()}
      <div class="date-row" style="margin-top:12px">${datesHTML}</div>
      ${moviesHTML}
      <button class="btn-secondary" style="margin-top:8px" onclick="showScreen('history')">📋 My Past Bookings</button>
    </div>`;
}

function selectEvent(eventId) {
  state.selectedEvent = DB.EVENT.find(e => e.Event_Id === eventId);
  state.selectedSeats = [];
  showScreen("seats");
}

// ============================================================
// SCREEN 3 — SEAT SELECTION
// ============================================================
function renderSeats() {
  if (!state.selectedEvent) return;
  const ev     = state.selectedEvent;
  const layout = buildSeatLayout(ev.Event_Id);

  const gridHTML = layout.map(rowObj => `
    <div class="seat-row">
      <div class="row-label">${rowObj.row}</div>
      ${rowObj.seats.map(s => {
        const sel = state.selectedSeats.includes(s.number);
        const cls = ["seat",
          s.type   === "Premium" ? "premium"  : "",
          s.status === "Booked"  ? "booked"   : "",
          sel                    ? "selected" : ""
        ].filter(Boolean).join(" ");
        return `<div class="${cls}" title="${s.number} · ${s.type}"
                  onclick="toggleSeat('${s.number}','${s.status}')"></div>`;
      }).join("")}
    </div>`).join("");

  const totalPrice = state.selectedSeats.reduce((sum, sn) => {
    return sum + priceFor(ev.Event_Id, sn[0] === "A" ? "Premium" : "Regular");
  }, 0);

  document.getElementById("screen-seats").innerHTML = `
    <div class="status-bar"><span>9:41</span><span>●●●</span></div>
    <div class="cinema-header">
      <button class="back-btn" onclick="showScreen('movies')">← Back</button>
      <div class="subtitle">${ev.Event_name} · ${ev.Event_time}</div>
      <h1>Select Seats</h1>
    </div>
    <div class="content">
      <div class="screen-bar-visual">
        <div class="screen-bar"></div>
        <div class="screen-label">S C R E E N</div>
      </div>
      <div class="seat-grid">${gridHTML}</div>
      <div class="legend">
        <div class="legend-item"><div class="legend-dot"></div> Available</div>
        <div class="legend-item"><div class="legend-dot booked"></div> Booked</div>
        <div class="legend-item"><div class="legend-dot selected"></div> Selected</div>
        <div class="legend-item"><div class="legend-dot premium"></div> Premium</div>
      </div>
      <div class="seat-summary">
        <div>
          <div class="info">${state.selectedSeats.length} seat(s) — ${state.selectedSeats.join(", ") || "None"}</div>
        </div>
        <div class="price">₹${totalPrice}</div>
      </div>
      <button class="btn-primary"
        onclick="proceedToPayment(${totalPrice})"
        ${state.selectedSeats.length === 0 ? "disabled style='opacity:.45;cursor:not-allowed'" : ""}>
        Proceed to Payment
      </button>
    </div>`;
}

function toggleSeat(seatNumber, status) {
  if (status === "Booked") return;
  const idx = state.selectedSeats.indexOf(seatNumber);
  if (idx > -1) state.selectedSeats.splice(idx, 1);
  else          state.selectedSeats.push(seatNumber);
  renderSeats();
}

function proceedToPayment(total) {
  if (state.selectedSeats.length === 0) return;
  state.pendingTotal = total;
  showScreen("payment");
}

// ============================================================
// SCREEN 4 — PAYMENT
// ============================================================
const paymentMethods = [
  { id: "UPI",  label: "UPI",                sub: "GPay · PhonePe · Paytm",    icon: "📱" },
  { id: "Card", label: "Credit / Debit Card", sub: "Visa · Mastercard · RuPay", icon: "💳" },
  { id: "Cash", label: "Net Banking / Cash",  sub: "All major banks",           icon: "🏦" }
];

function renderPayment() {
  const ev    = state.selectedEvent;
  const total = state.pendingTotal || 0;

  const methodsHTML = paymentMethods.map(m => `
    <div class="payment-option ${state.selectedPayment === m.id ? "selected" : ""}"
         onclick="selectPayment('${m.id}')">
      <div class="icon">${m.icon}</div>
      <div>
        <div class="name">${m.label}</div>
        <div class="sub">${m.sub}</div>
      </div>
      <div class="radio">
        ${state.selectedPayment === m.id ? '<div class="radio-inner"></div>' : ""}
      </div>
    </div>`).join("");

  document.getElementById("screen-payment").innerHTML = `
    <div class="status-bar"><span>9:41</span><span>●●●</span></div>
    <div class="cinema-header">
      <button class="back-btn" onclick="showScreen('seats')">← Back</button>
      <h1>Payment</h1>
    </div>
    <div class="content">
      <div class="booking-summary-card">
        <div class="movie-nm">${ev ? ev.Event_name : ""}</div>
        <div class="det">
          ${ev ? ev.Event_date : ""} · ${ev ? ev.Event_time : ""}<br>
          Seats: ${state.selectedSeats.join(", ")} · ${ev ? ev.Venue : ""}
        </div>
        <div class="total">₹${total}.00</div>
      </div>
      <div class="section-label">Choose payment method</div>
      ${methodsHTML}
      <button class="btn-primary" style="margin-top:16px" onclick="confirmPayment(${total})">
        Pay ₹${total}
      </button>
    </div>`;
}

function selectPayment(method) {
  state.selectedPayment = method;
  renderPayment();
}

function confirmPayment(total) {
  // Generate new IDs
  const newBId = 300 + DB.BOOKING.length + 1;
  const newTId = 500 + DB.TICKET.length  + 1;
  const newPId = 400 + DB.PAYMENT.length + 1;
  const today  = new Date().toISOString().split("T")[0];

  // INSERT INTO BOOKING
  DB.BOOKING.push({
    Booking_Id:   newBId,
    Booking_date: today,
    Seats_booked: state.selectedSeats.length,
    User_Id:      state.currentUser.User_Id,
    Event_Id:     state.selectedEvent.Event_Id
  });

  // INSERT INTO PAYMENT
  DB.PAYMENT.push({
    Payment_Id:     newPId,
    Amount:         total,
    Payment_method: state.selectedPayment,
    Payment_status: "Success",
    Booking_Id:     newBId
  });

  // INSERT INTO TICKET
  DB.TICKET.push({
    Ticket_Id:     newTId,
    Booking_Id:    newBId,
    Ticket_status: "Confirmed"
  });

  // Track new rows for DB viewer highlight
  newRows.BOOKING.push(newBId);
  newRows.PAYMENT.push(newPId);
  newRows.TICKET.push(newTId);

  // UPDATE SEAT statuses
  state.selectedSeats.forEach(sn => {
    const existing = DB.SEAT.find(s => s.Event_Id === state.selectedEvent.Event_Id && s.Seat_number === sn);
    if (existing) {
      existing.Seat_status = "Booked";
    } else {
      const newSId = 200 + DB.SEAT.length + 1;
      DB.SEAT.push({
        Seat_ID:     newSId,
        Event_Id:    state.selectedEvent.Event_Id,
        Seat_number: sn,
        Seat_type:   sn[0] === "A" ? "Premium" : "Regular",
        Seat_status: "Booked"
      });
      newRows.SEAT.push(newSId);
    }
  });

  state.newBookingId = newBId;
  state.newTicketId  = newTId;
  showScreen("confirm");
}

// ============================================================
// SCREEN 5 — CONFIRMATION
// ============================================================
function renderConfirmation() {
  const ev    = state.selectedEvent;
  const total = state.pendingTotal;
  const bId   = state.newBookingId;
  const today = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

  document.getElementById("screen-confirm").innerHTML = `
    <div class="status-bar"><span>9:41</span><span>●●●</span></div>
    <div class="confirm-wrap">
      <div class="check-circle">
        <svg viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="17" cy="17" r="15" stroke="#e8c96d" stroke-width="2"/>
          <path d="M10 17l5 5 9-9" stroke="#e8c96d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <h2>Booking Confirmed!</h2>
      <p>Your e-ticket has been generated.<br>Enjoy the movie, ${state.currentUser ? state.currentUser.Name.split(" ")[0] : ""}!</p>

      <div class="e-ticket">
        <div class="top">
          <div class="title">${ev ? ev.Event_name : ""}</div>
          <div class="venue-text">${ev ? ev.Venue : ""} · Hall A</div>
        </div>
        <hr class="ticket-dashes"/>
        <div class="ticket-body">
          <div class="ticket-row"><span class="t-label">Date</span>       <span class="t-value">${today}</span></div>
          <div class="ticket-row"><span class="t-label">Show time</span>  <span class="t-value">${ev ? ev.Event_time : ""}</span></div>
          <div class="ticket-row"><span class="t-label">Seats</span>      <span class="t-value">${state.selectedSeats.join(", ")}</span></div>
          <div class="ticket-row"><span class="t-label">Payment</span>    <span class="t-value">₹${total} via ${state.selectedPayment}</span></div>
          <div class="ticket-row"><span class="t-label">Booking ID</span> <span class="t-value gold">#BK${bId}</span></div>
          <div class="ticket-row"><span class="t-label">Status</span>     <span class="t-value">${badgeHTML("Confirmed")}</span></div>
        </div>
        <div class="ticket-footer">CINEBOOK · E-TICKET · 2026</div>
      </div>

      <button class="btn-secondary" onclick="showScreen('history')" style="margin-bottom:8px">📋 View All My Bookings</button>
      <button class="btn-primary" onclick="showScreen('movies')">Book Another Ticket</button>
    </div>`;
}

// ============================================================
// SCREEN 6 — BOOKING HISTORY
// ============================================================
function renderHistory() {
  if (!state.currentUser) { showScreen("login"); return; }

  // Filter bookings for logged-in user, sort latest first
  const myBookings = [...DB.BOOKING]
    .filter(b => b.User_Id === state.currentUser.User_Id)
    .sort((a, b) => b.Booking_Id - a.Booking_Id);

  const ticketsHTML = myBookings.length
    ? myBookings.map(b => {
        const ev   = DB.EVENT.find(e   => e.Event_Id    === b.Event_Id);
        const pay  = DB.PAYMENT.find(p  => p.Booking_Id  === b.Booking_Id);
        const tick = DB.TICKET.find(t   => t.Booking_Id  === b.Booking_Id);
        const isNew = newRows.BOOKING.includes(b.Booking_Id);
        return `
          <div class="txn-ticket">
            <div class="top">
              <div>
                <div class="title">${ev ? ev.Event_name : "Unknown Event"}</div>
                <div class="venue-text">${ev ? ev.Venue : ""} · ${ev ? ev.Event_time : ""}</div>
              </div>
              <div class="bid">#BK${b.Booking_Id}${isNew ? " ✦" : ""}</div>
            </div>
            <hr class="ticket-dashes"/>
            <div class="tbody">
              <div class="txn-row"><span class="txn-label">Booking Date</span>    <span class="txn-value">${formatDate(b.Booking_date)}</span></div>
              <div class="txn-row"><span class="txn-label">Show Date</span>       <span class="txn-value">${ev ? formatDate(ev.Event_date) : "-"}</span></div>
              <div class="txn-row"><span class="txn-label">Seats Booked</span>    <span class="txn-value">${b.Seats_booked} seat(s)</span></div>
              <div class="txn-row"><span class="txn-label">Amount Paid</span>     <span class="txn-value">₹${pay ? pay.Amount : "-"}</span></div>
              <div class="txn-row"><span class="txn-label">Payment Method</span>  <span class="txn-value">${pay ? pay.Payment_method : "-"}</span></div>
              <div class="txn-row"><span class="txn-label">Payment Status</span>  <span class="txn-value">${pay ? badgeHTML(pay.Payment_status) : "-"}</span></div>
              <div class="txn-row"><span class="txn-label">Ticket Status</span>   <span class="txn-value">${tick ? badgeHTML(tick.Ticket_status) : "-"}</span></div>
            </div>
            <div class="txn-footer">CINEBOOK · ${isNew ? "NEW BOOKING ✦" : "PAST BOOKING"} · 2026</div>
          </div>`;
      }).join("")
    : `<div class="no-txn">No bookings found for ${state.currentUser.Name}.<br><br>Go book a movie! 🎬</div>`;

  document.getElementById("screen-history").innerHTML = `
    <div class="status-bar"><span>9:41</span><span>●●●</span></div>
    <div class="cinema-header">
      <button class="back-btn" onclick="showScreen('movies')">← Back</button>
      <div class="subtitle">${state.currentUser.Name} · ${myBookings.length} booking(s)</div>
      <h1>My Bookings</h1>
    </div>
    <div class="txn-list">${ticketsHTML}</div>`;
}

// ============================================================
// LIVE DB VIEWER
// ============================================================
const DB_TABLES  = ["USERS","EVENT","SEAT","BOOKING","PAYMENT","TICKET"];
let activeDBTab  = "BOOKING";

function openDB() {
  document.getElementById("db-overlay").classList.add("open");
  renderDBPanel();
}
function closeDB() {
  document.getElementById("db-overlay").classList.remove("open");
}
function closeDBOutside(e) {
  if (e.target === document.getElementById("db-overlay")) closeDB();
}
function setDBTab(t) {
  activeDBTab = t;
  renderDBPanel();
}

function renderDBPanel() {
  // Render tab bar with live row counts
  document.getElementById("db-tabs").innerHTML = DB_TABLES.map(t => `
    <div class="db-tab ${activeDBTab === t ? "active" : ""}" onclick="setDBTab('${t}')">
      ${t} (${DB[t].length})
    </div>`).join("");

  const rows = DB[activeDBTab];
  if (!rows || rows.length === 0) {
    document.getElementById("db-body").innerHTML = `<div style="color:rgba(255,255,255,.3);font-size:12px;padding:16px">No records.</div>`;
    return;
  }

  const cols      = Object.keys(rows[0]);
  const newIdKey  = activeDBTab === "BOOKING" ? "Booking_Id"
                  : activeDBTab === "PAYMENT" ? "Payment_Id"
                  : activeDBTab === "TICKET"  ? "Ticket_Id"
                  : activeDBTab === "SEAT"    ? "Seat_ID"
                  : null;
  const newIdSet  = newIdKey ? new Set(newRows[activeDBTab] || []) : new Set();

  // Show newest rows at top
  const tbodyHTML = [...rows].reverse().map(row => {
    const isNew  = newIdKey && newIdSet.has(row[newIdKey]);
    const cells  = cols.map(c => {
      let val = row[c];
      if (Array.isArray(val)) val = val.join(", ");
      if (c.toLowerCase().includes("status")) {
        const cls = val === "Success" || val === "Confirmed" || val === "Available" ? "s"
                  : val === "Pending" ? "p" : "d";
        val = `<span class="db-pill ${cls}">${val}</span>`;
      }
      return `<td>${val}</td>`;
    }).join("");
    return `<tr ${isNew ? 'class="new-row"' : ""}>${cells}</tr>`;
  }).join("");

  const note = activeDBTab === "BOOKING"
    ? `<div class="db-count">Latest first · <span style="color:#6ef59e">Green = new this session</span></div>`
    : activeDBTab === "PAYMENT"
    ? `<div class="db-count">Linked to BOOKING via Booking_Id · <span style="color:#6ef59e">Green = new</span></div>`
    : activeDBTab === "TICKET"
    ? `<div class="db-count">Generated after payment · <span style="color:#6ef59e">Green = new</span></div>`
    : `<div class="db-count">${rows.length} record(s)</div>`;

  document.getElementById("db-body").innerHTML = `
    ${note}
    <div style="overflow-x:auto">
      <table class="db-table">
        <thead><tr>${cols.map(c => `<th>${c}</th>`).join("")}</tr></thead>
        <tbody>${tbodyHTML}</tbody>
      </table>
    </div>`;
}

// ============================================================
// SCREEN ROUTER
// ============================================================
const screenRenderers = {
  login:   renderLogin,
  movies:  renderMovies,
  seats:   renderSeats,
  payment: renderPayment,
  confirm: renderConfirmation,
  history: renderHistory
};
const screenOrder = ["login","movies","seats","payment","confirm","history"];

function showScreen(id) {
  screenOrder.forEach(s => {
    document.getElementById("screen-" + s).classList.toggle("active", s === id);
    const btn = document.querySelector(`.tab-btn[data-screen="${s}"]`);
    if (btn) btn.classList.toggle("active", s === id);
  });
  if (screenRenderers[id]) screenRenderers[id]();
  // Auto-refresh DB panel if it's open
  if (document.getElementById("db-overlay").classList.contains("open")) renderDBPanel();
}

// ============================================================
// INIT
// ============================================================
document.addEventListener("DOMContentLoaded", () => showScreen("login"));
