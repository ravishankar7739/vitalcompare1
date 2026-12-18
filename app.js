// VitalCompare Application Logic

const state = {
  city: "Delhi NCR",
  category: "all",
  search: "",
  sort: "popular",
  noFastingOnly: false,
  selectedCompareIds: [],
  activePackageForPlatforms: "basic-full-body",
  verifiedPincodeInfo: null,
  backendOnline: false,
  bookings: JSON.parse(localStorage.getItem("vitalcompare_bookings") || "[]")
};

const PAN_INDIA_PLATFORM_IDS = ["tata1mg", "lalpath", "thyrocare", "pharmeasy", "redcliffe"];

function isPlatformAvailableInCity(platform, cityName) {
  const isPresetCity = CITIES.some(c => c.name === cityName);
  return isPresetCity
    ? platform.cities.includes(cityName)
    : PAN_INDIA_PLATFORM_IDS.includes(platform.id);
}

// Utility: Deterministic price calculation per platform + package + city
function getPlatformOffer(pkg, platform, cityName) {
  const available = isPlatformAvailableInCity(platform, cityName);
  // Subtle city factor so switching cities shows realistic regional differences
  const cityOffset = (cityName.length % 4) * 20;
  const rawOffer = Math.round((pkg.basePrice * platform.priceMultiplier + cityOffset) / 10) * 10;
  const offerPrice = Math.max(299, rawOffer);
  const mrp = Math.max(offerPrice + 250, Math.round((pkg.mrp * (0.95 + (platform.priceMultiplier - 0.9) * 0.4)) / 10) * 10);
  const discountPct = Math.round(((mrp - offerPrice) / mrp) * 100);
  return {
    available,
    offerPrice,
    mrp,
    discountPct,
    paramCount: pkg.parameters + (platform.id === "thyrocare" ? 4 : platform.id === "tata1mg" ? 2 : 0)
  };
}

function getBestPriceForPackage(pkg, cityName) {
  const offers = PLATFORMS
    .map(p => getPlatformOffer(pkg, p, cityName))
    .filter(o => o.available);
  if (!offers.length) return pkg.basePrice;
  return Math.min(...offers.map(o => o.offerPrice));
}

// DOM Elements
const els = {
  citySelect: document.getElementById("citySelect"),
  areaStatusBadge: document.getElementById("areaStatusBadge"),
  snapshotCity: document.getElementById("snapshotCity"),
  packagesCityLabel: document.getElementById("packagesCityLabel"),
  platformSectionCity: document.getElementById("platformSectionCity"),
  statPlatforms: document.getElementById("statPlatforms"),
  statStartingPrice: document.getElementById("statStartingPrice"),
  searchInput: document.getElementById("searchInput"),
  pincodeInput: document.getElementById("pincodeInput"),
  checkPincodeBtn: document.getElementById("checkPincodeBtn"),
  pincodeFeedback: document.getElementById("pincodeFeedback"),
  sortSelect: document.getElementById("sortSelect"),
  fastingFilter: document.getElementById("fastingFilter"),
  packagesGrid: document.getElementById("packagesGrid"),
  comparePkgSelect: document.getElementById("comparePkgSelect"),
  platformHighlights: document.getElementById("platformHighlights"),
  platformTableBody: document.getElementById("platformTableBody"),
  compareTray: document.getElementById("compareTray"),
  compareTrayCount: document.getElementById("compareTrayCount"),
  compareTrayPills: document.getElementById("compareTrayPills"),
  clearCompareBtn: document.getElementById("clearCompareBtn"),
  openCompareModalBtn: document.getElementById("openCompareModalBtn"),
  bookingsCount: document.getElementById("bookingsCount"),
  myBookingsBtn: document.getElementById("myBookingsBtn"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  modalTitle: document.getElementById("modalTitle"),
  modalBody: document.getElementById("modalBody"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  backendStatusPill: document.getElementById("backendStatusPill")
};

// Initialize UI
async function init() {
  populatePackageDropdown();
  bindEvents();
  renderAll();
  calculateBMI();
  await checkBackendConnection();
}

async function checkBackendConnection() {
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    if (!res.ok) throw new Error("Health check failed");
    const health = await res.json();
    state.backendOnline = true;
    if (els.backendStatusPill) {
      els.backendStatusPill.textContent = "🟢 Backend API Connected (Java 25)";
    }
    await loadBookingsFromBackend();
    return health;
  } catch {
    state.backendOnline = false;
    if (els.backendStatusPill) {
      els.backendStatusPill.textContent = "⚪ Offline Browser Mode";
    }
    return null;
  }
}

async function loadBookingsFromBackend() {
  try {
    const res = await fetch("/api/bookings", { cache: "no-store" });
    if (!res.ok) return;
    const serverBookings = await res.json();
    if (Array.isArray(serverBookings)) {
      state.bookings = serverBookings;
      localStorage.setItem("vitalcompare_bookings", JSON.stringify(state.bookings));
      updateBookingsBadge();
    }
  } catch {
    // Keep localStorage copy
  }
}

function populatePackageDropdown() {
  els.comparePkgSelect.innerHTML = PACKAGES.map(
    pkg => `<option value="${pkg.id}">${pkg.name} (${pkg.parameters} tests)</option>`
  ).join("");
  els.comparePkgSelect.value = state.activePackageForPlatforms;
}

function renderAll() {
  updateCityStats();
  renderPackages();
  renderPlatformComparison();
  renderCompareTray();
  updateBookingsBadge();
}

function updateCityStats() {
  const activePlatforms = PLATFORMS.filter(p => isPlatformAvailableInCity(p, state.city));
  const fullBodyPkg = PACKAGES[0];
  const lowestPrice = getBestPriceForPackage(fullBodyPkg, state.city);

  els.areaStatusBadge.textContent = `Showing ${activePlatforms.length} verified platforms in ${state.city}`;
  els.snapshotCity.textContent = state.city;
  els.packagesCityLabel.textContent = state.city;
  els.platformSectionCity.textContent = state.city;
  els.statPlatforms.textContent = activePlatforms.length;
  els.statStartingPrice.textContent = `₹${lowestPrice}`;
}

function renderPackages() {
  const query = state.search.trim().toLowerCase();

  let list = PACKAGES.filter(pkg => {
    const matchCategory = state.category === "all" || pkg.category === state.category;
    const matchFasting = !state.noFastingOnly || !pkg.fastingRequired;
    const matchSearch =
      !query ||
      pkg.name.toLowerCase().includes(query) ||
      pkg.categoryLabel.toLowerCase().includes(query) ||
      pkg.idealFor.toLowerCase().includes(query) ||
      pkg.includes.some(item => item.toLowerCase().includes(query));
    return matchCategory && matchFasting && matchSearch;
  });

  // Sorting
  list = [...list].sort((a, b) => {
    const priceA = getBestPriceForPackage(a, state.city);
    const priceB = getBestPriceForPackage(b, state.city);
    if (state.sort === "price-low") return priceA - priceB;
    if (state.sort === "price-high") return priceB - priceA;
    if (state.sort === "params-high") return b.parameters - a.parameters;
    return b.popularity - a.popularity;
  });

  if (!list.length) {
    els.packagesGrid.innerHTML = `
      <div class="tool-form-card" style="grid-column: 1/-1; text-align:center;">
        <h3>No matching packages found</h3>
        <p class="muted">Try clearing your search keyword or turning off the fasting filter.</p>
        <button class="btn btn-outline btn-sm" onclick="resetFilters()">Reset Filters</button>
      </div>
    `;
    return;
  }

  els.packagesGrid.innerHTML = list
    .map(pkg => {
      const bestPrice = getBestPriceForPackage(pkg, state.city);
      const isSelected = state.selectedCompareIds.includes(pkg.id);
      const previewTests = pkg.includes.slice(0, 3).join(" • ");
      return `
        <article class="pkg-card">
          <div>
            <div class="pkg-top">
              <span class="pkg-cat">${pkg.categoryLabel}</span>
              <span class="pkg-tag-fasting">${pkg.fastingText}</span>
            </div>
            <h3>${pkg.name}</h3>
            <p class="pkg-desc">${pkg.idealFor}</p>
            <div class="pkg-meta">
              <span class="meta-pill">🧪 ${pkg.parameters} Parameters</span>
              <span class="meta-pill">🩸 ${pkg.sampleType}</span>
            </div>
            <p class="muted" style="font-size:0.82rem; margin-bottom:0.85rem;">
              <strong>Includes:</strong> ${previewTests}${pkg.includes.length > 3 ? ` +${pkg.includes.length - 3} more` : ""}
            </p>
          </div>
          <div>
            <div class="pkg-price-row">
              <div>
                <span class="price-sub">Lowest in ${state.city}</span>
                <span class="price-main">₹${bestPrice}</span>
                <span class="price-strike">₹${pkg.mrp}</span>
              </div>
              <button class="btn btn-ghost btn-sm" onclick="openPackageDetails('${pkg.id}')">Details</button>
            </div>
            <div class="pkg-actions">
              <button class="btn btn-primary btn-sm" onclick="focusPlatformComparison('${pkg.id}')">
                Compare Platforms
              </button>
              <button class="compare-check-btn ${isSelected ? "selected" : ""}" onclick="toggleComparePackage('${pkg.id}')">
                ${isSelected ? "✓ Added" : "+ Compare"}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderPlatformComparison() {
  const pkg = PACKAGES.find(p => p.id === state.activePackageForPlatforms) || PACKAGES[0];
  const rows = PLATFORMS.map(platform => ({
    platform,
    offer: getPlatformOffer(pkg, platform, state.city)
  })).sort((a, b) => {
    if (a.offer.available !== b.offer.available) return a.offer.available ? -1 : 1;
    return a.offer.offerPrice - b.offer.offerPrice;
  });

  const availableRows = rows.filter(r => r.offer.available);
  if (availableRows.length) {
    const cheapest = availableRows[0];
    const fastest = [...availableRows].sort((a, b) => a.platform.reportHours - b.platform.reportHours)[0];
    const topRated = [...availableRows].sort((a, b) => b.platform.rating - a.platform.rating)[0];

    els.platformHighlights.innerHTML = `
      <div class="highlight-card">
        <span class="highlight-label">💰 Best Value in ${state.city}</span>
        <strong>${cheapest.platform.name} — ₹${cheapest.offer.offerPrice}</strong>
        <span>Saves ${cheapest.offer.discountPct}% off MRP • ${cheapest.platform.homeFeeNote}</span>
      </div>
      <div class="highlight-card">
        <span class="highlight-label">⚡ Fastest Digital Report</span>
        <strong>${fastest.platform.name} — ${fastest.platform.reportHours} hrs</strong>
        <span>Accredited: ${fastest.platform.accreditation.split(" ")[0]} • ₹${fastest.offer.offerPrice}</span>
      </div>
      <div class="highlight-card">
        <span class="highlight-label">⭐ Highest User Rating</span>
        <strong>${topRated.platform.name} — ${topRated.platform.rating} ★</strong>
        <span>Based on ${topRated.platform.reviews} verified reviews</span>
      </div>
    `;
  } else {
    els.platformHighlights.innerHTML = "";
  }

  els.platformTableBody.innerHTML = rows
    .map(({ platform, offer }) => {
      const statusHtml = offer.available
        ? `<span class="status-pill status-ok">Available Today</span>`
        : `<span class="status-pill status-na">Not in ${state.city}</span>`;

      const actionHtml = offer.available
        ? `<button class="btn btn-primary btn-sm" onclick="openBookingModal('${pkg.id}', '${platform.id}')">Book Slot</button>`
        : `<button class="btn btn-ghost btn-sm" disabled>Unavailable</button>`;

      return `
        <tr style="${offer.available ? "" : "opacity:0.55;"}">
          <td>
            <span class="platform-name">${platform.name}</span>
            <span class="platform-cert">${platform.accreditation}</span>
          </td>
          <td>${statusHtml}</td>
          <td>
            <strong>₹${offer.offerPrice}</strong>
            <span class="price-strike">₹${offer.mrp}</span><br/>
            <span class="discount-badge">${offer.discountPct}% OFF</span>
          </td>
          <td><strong>${offer.paramCount}</strong> tests</td>
          <td>${platform.homeFeeNote}</td>
          <td><strong>${platform.reportHours} hrs</strong></td>
          <td>${platform.doctorConsult}</td>
          <td><strong>${platform.rating} ★</strong> <span class="muted">(${platform.reviews})</span></td>
          <td>${actionHtml}</td>
        </tr>
      `;
    })
    .join("");
}

// Actions exposed to inline handlers
window.resetFilters = function () {
  state.category = "all";
  state.search = "";
  state.noFastingOnly = false;
  els.searchInput.value = "";
  els.fastingFilter.checked = false;
  document.querySelectorAll(".chip").forEach(c => c.classList.toggle("active", c.dataset.category === "all"));
  renderPackages();
};

window.focusPlatformComparison = function (pkgId) {
  state.activePackageForPlatforms = pkgId;
  els.comparePkgSelect.value = pkgId;
  renderPlatformComparison();
  document.getElementById("compare-platforms").scrollIntoView({ behavior: "smooth" });
};

window.toggleComparePackage = function (pkgId) {
  const idx = state.selectedCompareIds.indexOf(pkgId);
  if (idx >= 0) {
    state.selectedCompareIds.splice(idx, 1);
  } else {
    if (state.selectedCompareIds.length >= 3) {
      alert("You can compare up to 3 packages side-by-side. Remove one first.");
      return;
    }
    state.selectedCompareIds.push(pkgId);
  }
  renderPackages();
  renderCompareTray();
};

function renderCompareTray() {
  if (!state.selectedCompareIds.length) {
    els.compareTray.classList.add("hidden");
    return;
  }
  els.compareTray.classList.remove("hidden");
  els.compareTrayCount.textContent = `${state.selectedCompareIds.length}/3 selected`;
  els.compareTrayPills.innerHTML = state.selectedCompareIds
    .map(id => {
      const pkg = PACKAGES.find(p => p.id === id);
      return `<span class="tray-pill">${pkg.name} <button onclick="toggleComparePackage('${id}')" aria-label="Remove">✕</button></span>`;
    })
    .join("");
}

window.openPackageDetails = function (pkgId) {
  const pkg = PACKAGES.find(p => p.id === pkgId);
  const bestPrice = getBestPriceForPackage(pkg, state.city);
  openModal(
    pkg.name,
    `
      <div class="booking-summary-box">
        <strong>${pkg.categoryLabel}</strong> • ${pkg.parameters} Parameters • ${pkg.fastingText} • Sample: ${pkg.sampleType}<br/>
        <span class="muted">Ideal for: ${pkg.idealFor} | Best price in ${state.city}: <strong>₹${bestPrice}</strong></span>
      </div>
      <h4>Included Tests &amp; Profiles</h4>
      <ul class="arch-list">
        ${pkg.includes.map(item => `<li>${item}</li>`).join("")}
      </ul>
      <div style="display:flex; gap:0.6rem; justify-content:flex-end; margin-top:1rem;">
        <button class="btn btn-outline" onclick="closeModal()">Close</button>
        <button class="btn btn-primary" onclick="closeModal(); focusPlatformComparison('${pkg.id}')">Compare Across Platforms →</button>
      </div>
    `
  );
};

function openSideBySideCompareModal() {
  const pkgs = state.selectedCompareIds.map(id => PACKAGES.find(p => p.id === id)).filter(Boolean);
  if (pkgs.length < 2) {
    alert("Select at least 2 packages to compare side-by-side.");
    return;
  }
  openModal(
    "Side-by-Side Package Comparison",
    `
      <div class="table-scroll">
        <table class="compare-table" style="min-width:560px;">
          <thead>
            <tr>
              <th>Feature</th>
              ${pkgs.map(p => `<th>${p.name}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Best Price (${state.city})</strong></td>
              ${pkgs.map(p => `<td><strong>₹${getBestPriceForPackage(p, state.city)}</strong> <span class="price-strike">₹${p.mrp}</span></td>`).join("")}
            </tr>
            <tr>
              <td><strong>Total Parameters</strong></td>
              ${pkgs.map(p => `<td>${p.parameters} tests</td>`).join("")}
            </tr>
            <tr>
              <td><strong>Fasting</strong></td>
              ${pkgs.map(p => `<td>${p.fastingText}</td>`).join("")}
            </tr>
            <tr>
              <td><strong>Sample Type</strong></td>
              ${pkgs.map(p => `<td>${p.sampleType}</td>`).join("")}
            </tr>
            <tr>
              <td><strong>Ideal For</strong></td>
              ${pkgs.map(p => `<td>${p.idealFor}</td>`).join("")}
            </tr>
            <tr>
              <td><strong>Key Tests</strong></td>
              ${pkgs.map(p => `<td>${p.includes.slice(0, 4).join(", ")}</td>`).join("")}
            </tr>
            <tr>
              <td><strong>Action</strong></td>
              ${pkgs.map(p => `<td><button class="btn btn-primary btn-sm" onclick="closeModal(); focusPlatformComparison('${p.id}')">Compare Labs</button></td>`).join("")}
            </tr>
          </tbody>
        </table>
      </div>
    `
  );
}

// Booking Simulator Modal
window.openBookingModal = function (pkgId, platformId) {
  const pkg = PACKAGES.find(p => p.id === pkgId);
  const platform = PLATFORMS.find(p => p.id === platformId);
  const offer = getPlatformOffer(pkg, platform, state.city);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];

  openModal(
    "Schedule Home Sample Collection (Demo)",
    `
      <div class="booking-summary-box">
        <strong>${pkg.name}</strong> via <strong>${platform.name}</strong><br/>
        <span class="muted">City: ${state.city} • Offer Price: <strong>₹${offer.offerPrice}</strong> • ${platform.homeFeeNote} • Report in ~${platform.reportHours} hrs</span>
      </div>
      <form id="bookingForm">
        <div class="two-col">
          <div class="form-row">
            <label for="patientName">Patient Full Name</label>
            <input type="text" id="patientName" required placeholder="e.g., Aarav Sharma" />
          </div>
          <div class="form-row">
            <label for="patientAge">Age</label>
            <input type="number" id="patientAge" min="1" max="110" required value="24" />
          </div>
        </div>
        <div class="two-col">
          <div class="form-row">
            <label for="bookingDate">Preferred Date</label>
            <input type="date" id="bookingDate" required value="${tomorrow}" min="${tomorrow}" />
          </div>
          <div class="form-row">
            <label for="bookingSlot">Collection Time Slot</label>
            <select id="bookingSlot">
              <option>06:30 AM – 07:30 AM (Fasting Recommended)</option>
              <option>07:30 AM – 08:30 AM (Morning Slot)</option>
              <option>09:00 AM – 10:00 AM</option>
              <option>05:00 PM – 06:30 PM (Non-fasting)</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <label for="bookingAddress">Home Collection Address &amp; Pincode</label>
          <textarea id="bookingAddress" rows="2" required placeholder="Flat / Street / Area, ${state.city}">${state.verifiedPincodeInfo ? `${state.verifiedPincodeInfo.postOffices[0]}, ${state.verifiedPincodeInfo.district}, ${state.verifiedPincodeInfo.stateName} - ${state.verifiedPincodeInfo.pin}` : ""}</textarea>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.6rem;">
          <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
          <button type="submit" class="btn btn-primary">Confirm Demo Booking</button>
        </div>
      </form>
    `
  );

  document.getElementById("bookingForm").addEventListener("submit", async e => {
    e.preventDefault();
    const payload = {
      packageId: pkg.id,
      platformId: platform.id,
      packageName: pkg.name,
      platformName: platform.name,
      city: state.city,
      price: offer.offerPrice,
      patientName: document.getElementById("patientName").value.trim(),
      age: document.getElementById("patientAge").value,
      date: document.getElementById("bookingDate").value,
      slot: document.getElementById("bookingSlot").value,
      address: document.getElementById("bookingAddress").value.trim()
    };

    let booking = null;
    let persistedVia = "Browser localStorage";

    if (state.backendOnline) {
      try {
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          booking = await res.json();
          persistedVia = "Java Backend (backend/data/bookings.json)";
        }
      } catch {
        // Fallback below
      }
    }

    if (!booking) {
      booking = {
        ...payload,
        id: "VC-" + Math.floor(100000 + Math.random() * 900000),
        createdAt: new Date().toLocaleString()
      };
    }

    state.bookings.unshift(booking);
    localStorage.setItem("vitalcompare_bookings", JSON.stringify(state.bookings));
    updateBookingsBadge();

    els.modalBody.innerHTML = `
      <div class="receipt-card">
        <span class="status-pill status-ok">✓ Booking Confirmed</span>
        <h3 style="margin-top:0.5rem;">Booking ID: ${booking.id}</h3>
        <p><strong>Patient:</strong> ${booking.patientName} (${booking.age} yrs)</p>
        <p><strong>Package:</strong> ${booking.packageName}</p>
        <p><strong>Lab Partner:</strong> ${booking.platformName} (${booking.city})</p>
        <p><strong>Slot:</strong> ${booking.date} | ${booking.slot}</p>
        <p><strong>Address:</strong> ${booking.address}</p>
        <p><strong>Payable at Collection / Online:</strong> ₹${booking.price}</p>
        <hr style="border:none; border-top:1px solid #cbd5e1; margin:0.85rem 0;" />
        <p class="muted" style="font-size:0.82rem;">Saved via: <strong>${persistedVia}</strong></p>
        <div style="display:flex; gap:0.6rem; margin-top:0.8rem;">
          <button class="btn btn-outline btn-sm" onclick="window.print()">🖨️ Print Receipt</button>
          <button class="btn btn-primary btn-sm" onclick="closeModal()">Done</button>
        </div>
      </div>
    `;
  });
};

function updateBookingsBadge() {
  els.bookingsCount.textContent = state.bookings.length;
}

async function openMyBookingsModal() {
  if (state.backendOnline) {
    await loadBookingsFromBackend();
  }

  if (!state.bookings.length) {
    openModal(
      "My Bookings",
      `<div class="empty-state">
        <span class="empty-icon">📅</span>
        <h4>No bookings yet</h4>
        <p>Pick any platform in the comparison table and click <strong>Book Slot</strong> to create a booking.</p>
      </div>`
    );
    return;
  }

  openModal(
    `My Bookings (${state.bookings.length})`,
    state.bookings
      .map(
        (b, idx) => `
        <div class="booking-summary-box" style="display:flex; justify-content:space-between; gap:1rem; align-items:flex-start;">
          <div>
            <strong>${b.id}</strong> — ${b.packageName}<br/>
            <span class="muted">${b.platformName} (${b.city}) • ₹${b.price}</span><br/>
            <span class="muted" style="font-size:0.82rem;">${b.patientName} • ${b.date} • ${b.slot}</span>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="cancelBooking(${idx}, '${b.id}')">Remove</button>
        </div>
      `
      )
      .join("")
  );
}

window.cancelBooking = async function (index, bookingId) {
  if (state.backendOnline && bookingId) {
    try {
      await fetch(`/api/bookings/${encodeURIComponent(bookingId)}`, { method: "DELETE" });
    } catch {
      // Ignore network error and update local state
    }
  }
  state.bookings.splice(index, 1);
  localStorage.setItem("vitalcompare_bookings", JSON.stringify(state.bookings));
  updateBookingsBadge();
  openMyBookingsModal();
};

// Smart Tool 1: Lab Value Checker
function analyzeLabValue() {
  const key = document.getElementById("labMetricSelect").value;
  const val = parseFloat(document.getElementById("labValueInput").value);
  const box = document.getElementById("labResultBox");
  const metric = LAB_REFERENCE_RANGES[key];

  if (Number.isNaN(val)) {
    box.innerHTML = `<div class="empty-state"><h4>Enter a valid number</h4><p>For example, try ${metric.sample} ${metric.unit}.</p></div>`;
    return;
  }

  const res = metric.evaluate(val);
  box.innerHTML = `
    <span class="result-banner ${res.cls}">${res.status}</span>
    <h3>${metric.name}: ${val} ${metric.unit}</h3>
    <p class="muted"><strong>Typical Adult Reference:</strong> ${metric.normalText}</p>
    <p>${res.advice}</p>
    <div class="booking-summary-box" style="margin-top:0.9rem;">
      <strong>Suggested Follow-up:</strong> ${res.followUp}
    </div>
    <p class="muted" style="font-size:0.78rem; margin:0;">Disclaimer: Educational tool only. Lab reference ranges vary slightly by analyzer.</p>
  `;
}

// Smart Tool 2: BMI & Calorie Calculator
function calculateBMI() {
  const h = parseFloat(document.getElementById("bmiHeight").value);
  const w = parseFloat(document.getElementById("bmiWeight").value);
  const age = parseFloat(document.getElementById("bmiAge").value) || 25;
  const gender = document.getElementById("bmiGender").value;
  const box = document.getElementById("bmiResultBox");

  if (!h || !w || h <= 0 || w <= 0) {
    box.innerHTML = `<div class="empty-state"><h4>Enter valid height &amp; weight</h4></div>`;
    return;
  }

  const bmi = +(w / Math.pow(h / 100, 2)).toFixed(1);
  // Mifflin-St Jeor BMR
  const bmr = Math.round(10 * w + 6.25 * h - 5 * age + (gender === "male" ? 5 : -161));
  const dailyMaintenance = Math.round(bmr * 1.45);
  const markerPos = Math.min(96, Math.max(4, ((bmi - 14) / (36 - 14)) * 100));

  let category = "Healthy Weight";
  let cls = "res-normal";
  let tip = "Great balance! Maintain an annual Essential Full Body Checkup.";
  if (bmi < 18.5) {
    category = "Underweight";
    cls = "res-borderline";
    tip = "Consider checking Vitamin D, B12, Iron, and Thyroid levels if unexplained.";
  } else if (bmi >= 23 && bmi < 25) {
    category = "Overweight (Asian-Indian Cut-off)";
    cls = "res-borderline";
    tip = "Consider tracking Lipid Profile & Fasting Sugar alongside regular cardio.";
  } else if (bmi >= 25) {
    category = "Obese Range (Elevated Metabolic Risk)";
    cls = "res-high";
    tip = "A Comprehensive Full Body + HbA1c & Lipid checkup is recommended.";
  }

  box.innerHTML = `
    <span class="result-banner ${cls}">${category}</span>
    <h3>Your BMI: ${bmi} kg/m²</h3>
    <div class="bmi-bar">
      <div class="bmi-marker" style="left:${markerPos}%;"></div>
    </div>
    <p class="muted" style="font-size:0.82rem;">Scale: Underweight (&lt;18.5) • Normal (18.5–22.9) • Overweight (23–24.9) • Obese (25+)</p>
    <p>${tip}</p>
    <div class="stat-grid" style="margin-top:0.9rem; margin-bottom:0;">
      <div class="stat-box"><strong>${bmr} kcal</strong><span>Basal Metabolic Rate</span></div>
      <div class="stat-box"><strong>${dailyMaintenance} kcal</strong><span>Daily Light-Active Need</span></div>
    </div>
  `;
}

// Smart Tool 3: Recommender (uses Java backend API when online)
async function runRecommender() {
  const age = document.getElementById("recAge").value;
  const symptom = document.getElementById("recSymptom").value;
  const budget = document.getElementById("recBudget").value;

  if (state.backendOnline) {
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ age, symptom, budget, city: state.city })
      });
      if (res.ok) {
        const rec = await res.json();
        document.getElementById("recommenderOutput").innerHTML = `
          <div class="rec-card">
            <span class="eyebrow">Recommended Package (Backend API)</span>
            <h4>${rec.packageName} (${rec.parameters} Parameters)</h4>
            <p>${rec.reason}</p>
            <p><strong>Starting at ₹${rec.bestPrice}</strong> in ${state.city} • ${rec.fastingText}</p>
            <button class="btn btn-primary btn-sm" onclick="focusPlatformComparison('${rec.packageId}')">Compare Labs for This Package →</button>
          </div>
        `;
        return;
      }
    } catch {
      // Fall through to local recommender
    }
  }

  let pkgId = "basic-full-body";
  let reason = "Balanced preventive baseline screening covering blood count, liver, kidney, sugar, and thyroid.";

  if (age === "senior") {
    pkgId = "senior-citizen";
    reason = "Designed for 60+ adults with bone, heart, kidney, diabetes, and geriatric wellness markers.";
  } else if (symptom === "sugar") {
    pkgId = "diabetes-advance";
    reason = "Focuses on HbA1c, fasting glucose, and kidney microalbumin to detect or monitor diabetes early.";
  } else if (symptom === "heart") {
    pkgId = "heart-cardiac";
    reason = "Evaluates advanced lipid ratios, hs-CRP inflammation, and homocysteine for cardiac risk.";
  } else if (symptom === "weight") {
    pkgId = "thyroid-hormone";
    reason = "Covers Free T3, Free T4, TSH, and Anti-TPO to rule out thyroid imbalances.";
  } else if (symptom === "fatigue") {
    pkgId = budget === "low" ? "vitamin-immunity" : "comprehensive-full-body";
    reason = "Fatigue and hair fall are commonly linked to Vitamin D, B12, iron, or thyroid deficiencies.";
  } else if (budget === "high" || age === "mid") {
    pkgId = "comprehensive-full-body";
    reason = "Adds Vitamin D, B12, Iron, and HbA1c on top of standard organ function panels.";
  }

  const pkg = PACKAGES.find(p => p.id === pkgId);
  const bestPrice = getBestPriceForPackage(pkg, state.city);

  document.getElementById("recommenderOutput").innerHTML = `
    <div class="rec-card">
      <span class="eyebrow">Recommended Package</span>
      <h4>${pkg.name} (${pkg.parameters} Parameters)</h4>
      <p>${reason}</p>
      <p><strong>Starting at ₹${bestPrice}</strong> in ${state.city} • ${pkg.fastingText}</p>
      <button class="btn btn-primary btn-sm" onclick="focusPlatformComparison('${pkg.id}')">Compare Labs for This Package →</button>
    </div>
  `;
}

// Extra Modals: Prescription Upload Demo & Project Architecture Overview
function openRxModal() {
  openModal(
    "Upload Prescription (Smart OCR Concept Demo)",
    `
      <p class="muted">In a full-stack deployment, patients can upload a doctor's prescription image/PDF so OCR extracts test names and finds the cheapest lab bundle automatically.</p>
      <div class="form-row">
        <label for="rxFile">Select Prescription Image or PDF (Local Preview Only)</label>
        <input type="file" id="rxFile" accept="image/*,.pdf" />
      </div>
      <div id="rxPreviewBox" class="booking-summary-box">No file selected yet. Try selecting any image or click "Simulate OCR Extraction" below.</div>
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
        <button class="btn btn-secondary btn-sm" id="simulateOcrBtn">✨ Simulate OCR Test Extraction</button>
        <button class="btn btn-outline btn-sm" onclick="closeModal()">Close</button>
      </div>
    `
  );

  document.getElementById("rxFile").addEventListener("change", e => {
    const file = e.target.files[0];
    if (file) {
      document.getElementById("rxPreviewBox").innerHTML = `<strong>Selected:</strong> ${file.name} (${Math.round(file.size / 1024)} KB) — Ready for OCR parsing.`;
    }
  });

  document.getElementById("simulateOcrBtn").addEventListener("click", async () => {
    const fileInput = document.getElementById("rxFile");
    const fileName = fileInput.files[0] ? fileInput.files[0].name : "prescription.jpg";

    if (state.backendOnline) {
      try {
        const res = await fetch("/api/rx-analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileName })
        });
        if (res.ok) {
          const data = await res.json();
          document.getElementById("rxPreviewBox").innerHTML = `
            <strong>Extracted Tests (${data.engine}):</strong> ${data.extractedTests.join(", ")}<br/>
            <span class="status-pill status-ok" style="margin-top:0.4rem;">Best Bundle Match: ${data.recommendedPackageName}</span><br/>
            <button class="btn btn-primary btn-sm" style="margin-top:0.6rem;" onclick="closeModal(); focusPlatformComparison('${data.recommendedPackageId}')">Compare Prices Across Platforms →</button>
          `;
          return;
        }
      } catch {
        // Fallback below
      }
    }

    document.getElementById("rxPreviewBox").innerHTML = `
      <strong>Simulated Extracted Tests:</strong> CBC, TSH, Lipid Profile, HbA1c, Vitamin D<br/>
      <span class="status-pill status-ok" style="margin-top:0.4rem;">Best Bundle Match: Comprehensive Full Body + Vitamins</span><br/>
      <button class="btn btn-primary btn-sm" style="margin-top:0.6rem;" onclick="closeModal(); focusPlatformComparison('comprehensive-full-body')">Compare Prices Across Platforms →</button>
    `;
  });
}

function openProjectOverviewModal() {
  openModal(
    "College Project Overview, Full-Stack Architecture & Viva Notes",
    `
      <h4>1. Project Goal</h4>
      <p><strong>VitalCompare</strong> solves diagnostic price transparency by letting patients compare full-body checkups and specialized tests across multiple lab platforms in their city based on price, NABL accreditation, report time, and home collection fees.</p>

      <h4>2. Full-Stack Architecture Implemented</h4>
      <ul class="arch-list">
        <li><strong>Frontend:</strong> Responsive HTML5, CSS3, and modular Vanilla JavaScript (with offline fallback).</li>
        <li><strong>Backend Server:</strong> Zero-dependency <strong>Java 25 HTTP &amp; REST API</strong> (<code>backend/VitalCompareServer.java</code>) using <code>com.sun.net.httpserver.HttpServer</code> and Virtual Threads.</li>
        <li><strong>REST Endpoints:</strong> <code>GET /api/health</code>, <code>GET /api/pincode/{pin}</code>, <code>GET /api/packages</code>, <code>GET /api/platforms</code>, <code>GET/POST/DELETE /api/bookings</code>, <code>POST /api/recommend</code>, and <code>POST /api/rx-analyze</code>.</li>
        <li><strong>Backend Pincode Proxy &amp; Cache:</strong> Calls <code>api.postalpincode.in</code> via <code>java.net.http.HttpClient</code> with in-memory caching and prefix fallback.</li>
        <li><strong>Persistent Storage:</strong> Server-side JSON database at <code>backend/data/bookings.json</code>.</li>
      </ul>

      <h4>3. Future Enhancements (Viva Ready)</h4>
      <ul class="arch-list">
        <li>Upgrade JSON file storage to <strong>PostgreSQL / MySQL</strong> (<code>Users</code>, <code>Cities</code>, <code>Platforms</code>, <code>Packages</code>, <code>Bookings</code>).</li>
        <li>Real OCR integration (Tesseract / Gemini Vision) for uploaded prescription PDFs, Razorpay/UPI checkout, and ABHA Health ID sync.</li>
      </ul>
    `
  );
}

// Modal Helpers
function openModal(title, html) {
  els.modalTitle.textContent = title;
  els.modalBody.innerHTML = html;
  els.modalBackdrop.classList.remove("hidden");
}

window.closeModal = function () {
  els.modalBackdrop.classList.add("hidden");
};

// Map India Post district/state/division to preset metro city or dynamic city name
function mapApiLocationToCity(district, stateName, division) {
  const combined = `${district} ${stateName} ${division}`.toLowerCase();
  if (/delhi|new delhi|gurgaon|gurugram|noida|gautam buddha|faridabad|ghaziabad/.test(combined)) return "Delhi NCR";
  if (/mumbai|thane|navi mumbai|raigad/.test(combined)) return "Mumbai";
  if (/bengaluru|bangalore/.test(combined)) return "Bengaluru";
  if (/hyderabad|rangareddy|medchal|secunderabad/.test(combined)) return "Hyderabad";
  if (/pune|pimpri/.test(combined)) return "Pune";
  if (/chennai/.test(combined)) return "Chennai";
  if (/kolkata|howrah/.test(combined)) return "Kolkata";
  if (/jaipur/.test(combined)) return "Jaipur";
  return district || stateName;
}

function ensureCityOptionAndSelect(cityName, stateName) {
  const exists = Array.from(els.citySelect.options).some(opt => opt.value === cityName);
  if (!exists) {
    const opt = document.createElement("option");
    opt.value = cityName;
    opt.textContent = stateName ? `${cityName} (${stateName})` : cityName;
    els.citySelect.appendChild(opt);
  }
  state.city = cityName;
  els.citySelect.value = cityName;
}

async function lookupPincode() {
  const pin = els.pincodeInput.value.replace(/\s+/g, "").trim();
  els.pincodeInput.value = pin;
  if (!/^\d{6}$/.test(pin)) {
    els.pincodeFeedback.innerHTML = `<span class="pin-err">Please enter a valid 6-digit Indian pincode (e.g., 110001).</span>`;
    return;
  }

  els.checkPincodeBtn.disabled = true;
  els.checkPincodeBtn.textContent = "Checking...";
  els.pincodeFeedback.innerHTML = `<span class="pin-loading">Looking up pincode ${pin}...</span>`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 14000);

  try {
    // Prefer Java backend pincode proxy + cache when connected
    if (state.backendOnline) {
      const apiRes = await fetch(`/api/pincode/${pin}`, { cache: "no-store", signal: controller.signal });
      clearTimeout(timeoutId);
      const data = await apiRes.json();
      if (!apiRes.ok || data.status !== "Success") {
        state.verifiedPincodeInfo = null;
        els.pincodeFeedback.innerHTML = `<span class="pin-err">${data.message || `No post office found for pincode ${pin}.`}</span>`;
        return;
      }

      const postOffices = Array.isArray(data.postOffices) ? data.postOffices : [data.district];
      state.verifiedPincodeInfo = {
        pin,
        district: data.district,
        stateName: data.state,
        postOffices,
        mappedCity: data.mappedCity,
        source: data.source + (data.cached ? " • Cached" : "")
      };

      ensureCityOptionAndSelect(data.mappedCity, data.state);
      renderAll();

      els.pincodeFeedback.innerHTML = `
        <span class="pin-verified">
          ✓ <strong>${pin}</strong> — ${postOffices.join(", ")} (${data.district}, ${data.state})
          <span class="api-badge">${state.verifiedPincodeInfo.source}</span>
        </span>
      `;
      return;
    }

    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const record = Array.isArray(data) ? data[0] : null;

    if (!record || record.Status !== "Success" || !Array.isArray(record.PostOffice) || !record.PostOffice.length) {
      state.verifiedPincodeInfo = null;
      els.pincodeFeedback.innerHTML = `<span class="pin-err">No post office found for pincode ${pin}. Please check the 6 digits and try again.</span>`;
      return;
    }

    const primary = record.PostOffice[0];
    const postOffices = record.PostOffice.slice(0, 3).map(po => po.Name);
    const mappedCity = mapApiLocationToCity(primary.District, primary.State, primary.Division);

    state.verifiedPincodeInfo = {
      pin,
      district: primary.District,
      stateName: primary.State,
      postOffices,
      mappedCity,
      source: "India Post API"
    };

    ensureCityOptionAndSelect(mappedCity, primary.State);
    renderAll();

    els.pincodeFeedback.innerHTML = `
      <span class="pin-verified">
        ✓ <strong>${pin}</strong> — ${postOffices.join(", ")} (${primary.District}, ${primary.State})
        <span class="api-badge">Live India Post API</span>
      </span>
    `;
  } catch (err) {
    clearTimeout(timeoutId);
    // Offline/timeout fallback using exact 3-digit PIN prefix mapping
    const prefix3 = pin.slice(0, 3);
    const matchedCity = CITIES.find(c => c.pincodePrefixes.includes(prefix3));
    if (matchedCity) {
      state.verifiedPincodeInfo = {
        pin,
        district: matchedCity.name,
        stateName: "India",
        postOffices: [matchedCity.name],
        mappedCity: matchedCity.name,
        source: "Offline Prefix Fallback"
      };
      ensureCityOptionAndSelect(matchedCity.name);
      renderAll();
      els.pincodeFeedback.innerHTML = `<span class="pin-verified">✓ Pincode ${pin} matched ${matchedCity.name} (Offline fallback — live API unreachable).</span>`;
    } else {
      els.pincodeFeedback.innerHTML = `<span class="pin-err">Could not reach live pincode API right now. Showing labs for ${state.city}.</span>`;
    }
  } finally {
    els.checkPincodeBtn.disabled = false;
    els.checkPincodeBtn.textContent = "Check Area";
  }
}

// Event Bindings
function bindEvents() {
  els.citySelect.addEventListener("change", e => {
    state.city = e.target.value;
    state.verifiedPincodeInfo = null;
    els.pincodeFeedback.textContent = "";
    renderAll();
  });

  els.checkPincodeBtn.addEventListener("click", lookupPincode);
  els.pincodeInput.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      lookupPincode();
    }
  });

  els.searchInput.addEventListener("input", e => {
    state.search = e.target.value;
    renderPackages();
  });

  document.querySelectorAll(".chip").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      state.category = btn.dataset.category;
      renderPackages();
    });
  });

  els.sortSelect.addEventListener("change", e => {
    state.sort = e.target.value;
    renderPackages();
  });

  els.fastingFilter.addEventListener("change", e => {
    state.noFastingOnly = e.target.checked;
    renderPackages();
  });

  els.comparePkgSelect.addEventListener("change", e => {
    state.activePackageForPlatforms = e.target.value;
    renderPlatformComparison();
  });

  els.clearCompareBtn.addEventListener("click", () => {
    state.selectedCompareIds = [];
    renderPackages();
    renderCompareTray();
  });

  els.openCompareModalBtn.addEventListener("click", openSideBySideCompareModal);
  els.myBookingsBtn.addEventListener("click", openMyBookingsModal);

  // Tool tabs
  document.querySelectorAll(".tool-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tool-tab").forEach(t => t.classList.remove("active"));
      document.querySelectorAll(".tool-panel").forEach(p => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tool-${tab.dataset.tool}`).classList.add("active");
    });
  });

  // Lab Checker
  document.getElementById("analyzeLabBtn").addEventListener("click", analyzeLabValue);
  document.getElementById("fillSampleLabBtn").addEventListener("click", () => {
    const key = document.getElementById("labMetricSelect").value;
    document.getElementById("labValueInput").value = LAB_REFERENCE_RANGES[key].sample;
    analyzeLabValue();
  });

  // BMI Calculator
  document.getElementById("calcBmiBtn").addEventListener("click", calculateBMI);

  // Recommender
  document.getElementById("runRecommenderBtn").addEventListener("click", runRecommender);

  // Quiz button scrolls to recommender tab
  document.getElementById("openQuizBtn").addEventListener("click", () => {
    document.querySelector('[data-tool="test-finder"]').click();
    document.getElementById("smart-tools").scrollIntoView({ behavior: "smooth" });
  });

  // Modals
  document.getElementById("openRxModalBtn").addEventListener("click", openRxModal);
  document.getElementById("openProjectOverviewBtn").addEventListener("click", openProjectOverviewModal);
  els.closeModalBtn.addEventListener("click", closeModal);
  els.modalBackdrop.addEventListener("click", e => {
    if (e.target === els.modalBackdrop) closeModal();
  });
}

document.addEventListener("DOMContentLoaded", init);
