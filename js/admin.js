// admin.js (spojena verzija)

import { db } from './firebase-config.js';
import {
  collection,
  query,
  orderBy,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  where,
  Timestamp
} from 'https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js';
import {
  getAuth,
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js';

const auth = getAuth();

// ===== Global state =====
let allEvents = [];
let filteredEvents = [];
let allUsers = [];
let allRegistrations = [];
let currentUser = null;
let currentEventId = null;

// ===== Category map =====
const categoryNames = {
  1: 'Humanost',
  2: 'Životna okolina',
  3: 'Kultura',
  4: 'Nauka',
  5: 'Sport'
};

// ===== DOM refs =====
const eventsTableBody = document.getElementById('eventsTableBody');
const searchInput = document.getElementById('searchInput');
const categoryFilter = document.getElementById('categoryFilter');
const eventModal = document.getElementById('eventModal');
const deleteModal = document.getElementById('deleteModal');
const loadingSpinner = document.getElementById('loadingSpinner');
const eventForm = document.getElementById('eventForm');

// ===== Auth gate =====
onAuthStateChanged(auth, (user) => {
  if (!user) {
    console.log('Admin nije ulogovan, preusmeravam...');
    window.location.href = 'login.html';
    return;
  }
  currentUser = user;
  console.log('Ulogovan:', user.email);

  // jednostavna admin provera
  if (user.email !== 'admin@gmail.com') {
    alert('Nemate administratorske privilegije!');
    window.location.href = 'events.html';
    return;
  }

  // Ako je admin, inicijalizuj UI i učitaj podatke
  initAdminUI();
  loadAdminData();
});

// ===== UI init (event listeneri) =====
function initAdminUI() {
  console.log('Init admin UI');

  // Hamburger meni (opciono)
  const hamburgerToggle = document.getElementById('hamburgerToggle');
  if (hamburgerToggle) {
    hamburgerToggle.addEventListener('click', toggleMobileMenu);
  }

  // Logout linkovi
  const logoutLink = document.getElementById('logoutLink');
  const mobileLogoutLink = document.getElementById('mobileLogoutLink');
  if (logoutLink) {
    logoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }
  if (mobileLogoutLink) {
    mobileLogoutLink.addEventListener('click', (e) => {
      e.preventDefault();
      logout();
    });
  }

  // Add event
  const addEventBtn = document.getElementById('addEventBtn');
  if (addEventBtn) addEventBtn.addEventListener('click', showAddEventModal);

  // Filteri
  const filterBtn = document.getElementById('filterBtn');
  const clearBtn = document.getElementById('clearBtn');
  if (filterBtn) filterBtn.addEventListener('click', applyFilters);
  if (clearBtn) clearBtn.addEventListener('click', clearFilters);

  // Modal close
  const closeEventModalBtn = document.getElementById('closeEventModal');
  const closeDeleteModalBtn = document.getElementById('closeDeleteModal');
  const cancelEventBtn = document.getElementById('cancelEventBtn');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

  if (closeEventModalBtn) closeEventModalBtn.addEventListener('click', closeEventModalFunc);
  if (closeDeleteModalBtn) closeDeleteModalBtn.addEventListener('click', closeDeleteModalFunc);
  if (cancelEventBtn) cancelEventBtn.addEventListener('click', closeEventModalFunc);
  if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', closeDeleteModalFunc);
  if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', confirmDelete);

  // Search & category
  if (searchInput) searchInput.addEventListener('input', applyFilters);
  if (categoryFilter) categoryFilter.addEventListener('change', applyFilters);

  // Submit forme
  if (eventForm) eventForm.addEventListener('submit', handleEventFormSubmit);

  // Klik van modala
  window.addEventListener('click', (e) => {
    if (e.target === eventModal) closeEventModalFunc();
    if (e.target === deleteModal) closeDeleteModalFunc();
  });

  // CSS animacija za toast
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `;
  document.head.appendChild(style);
}

// ===== Admin data load =====
async function loadAdminData() {
  try {
    showLoading();
    await Promise.all([loadEvents(), loadUsers(), loadRegistrations()]);
    // nakon učitavanja, pripremi filtere/tabelu i statistike
    calculateEventRegistrations(); // NOVA FUNKCIJA - izračunaj prijave za svaki događaj
    filteredEvents = [...allEvents];
    renderEventsTable();
    updateStats();
  } catch (err) {
    console.error('Greška pri učitavanju admin podataka:', err);
    showToast('Greška pri učitavanju podataka.', 'error');
  } finally {
    hideLoading();
  }
}

// ===== NOVA FUNKCIJA - Izračunaj broj prijava za svaki događaj =====
function calculateEventRegistrations() {
  console.log('Izračunavam broj prijava za svaki događaj...');
  
  // Za svaki događaj, prebroj koliko ima prijava
  allEvents.forEach(event => {
    const registrationCount = allRegistrations.filter(reg => 
      reg.dogadjaj_id === event.id
    ).length;
    
    event.prijave = registrationCount;
    console.log(`Događaj "${event.naziv}" ima ${registrationCount} prijava`);
  });
}

// ===== Loaders =====
async function loadEvents() {
  // koristi orderBy po datumu (ako postoji polje 'datum') da bi bilo najskorije prvo
  try {
    const qRef = query(collection(db, 'dogadjaji'), orderBy('datum', 'desc'));
    const snapshot = await getDocs(qRef);
    allEvents = [];
    snapshot.forEach((d) => {
      allEvents.push({ id: d.id, ...d.data() });
    });
    console.log('Učitano događaja:', allEvents.length);
  } catch (e) {
    // fallback bez orderBy ako fali indeks/polje
    console.warn('OrderBy(datum) nije uspeo, probam bez sortiranja...', e);
    const ref = collection(db, 'dogadjaji');
    const snap = await getDocs(ref);
    allEvents = [];
    snap.forEach((d) => allEvents.push({ id: d.id, ...d.data() }));
  }
}

async function loadUsers() {
  try {
    const usersRef = collection(db, 'korisnici');
    const snapshot = await getDocs(usersRef);
    allUsers = [];
    snapshot.forEach((d) => allUsers.push({ id: d.id, ...d.data() }));
    console.log('Učitano korisnika:', allUsers.length);
  } catch (e) {
    console.error('Greška pri učitavanju korisnika:', e);
    allUsers = [];
  }
}

async function loadRegistrations() {
  try {
    const registrationsRef = collection(db, 'prijave');
    const qRef = query(registrationsRef, orderBy('datum_prijave', 'desc'));
    const snapshot = await getDocs(qRef);
    allRegistrations = [];
    snapshot.forEach((d) => allRegistrations.push({ id: d.id, ...d.data() }));
    console.log('Učitano prijava:', allRegistrations.length);
  } catch (e) {
    console.error('Greška pri učitavanju prijava:', e);
    // Pokušaj bez orderBy ako ima problema sa indeksom
    try {
      const fallbackRef = collection(db, 'prijave');
      const fallbackSnapshot = await getDocs(fallbackRef);
      allRegistrations = [];
      fallbackSnapshot.forEach((d) => allRegistrations.push({ id: d.id, ...d.data() }));
      console.log('Učitano prijava (fallback):', allRegistrations.length);
    } catch (fallbackError) {
      console.error('Greška i pri fallback učitavanju prijava:', fallbackError);
      allRegistrations = [];
    }
  }
}

// ===== Stats =====
function updateStats() {
  const totalEventsEl = document.getElementById('totalEvents');
  const totalUsersEl = document.getElementById('totalUsers');
  const totalRegsEl = document.getElementById('totalRegistrations');

  if (totalEventsEl) totalEventsEl.textContent = allEvents.length;
  if (totalUsersEl) totalUsersEl.textContent = allUsers.length;
  if (totalRegsEl) totalRegsEl.textContent = allRegistrations.length;
}

// ===== Table/render helpers =====
function getEventDate(event) {
  // preferiraj datum_odrzavanja, fallback na datum
  const ts = event?.datum_odrzavanja || event?.datum;
  if (!ts) return null;
  return ts.toDate ? ts.toDate() : new Date(ts);
}

function formatDateLikeSR(date) {
  if (!date) return '';
  return date.toLocaleDateString('sr-RS', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function formatTime(t) {
  return t || '';
}

function renderEventsTable() {
  const tbody = eventsTableBody;
  const eventsCount = document.getElementById('eventsCount');
  if (!tbody) return;

  if (filteredEvents.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="no-data">
          <i class="fas fa-calendar-times"></i>
          <p>Nema događaja za prikaz</p>
        </td>
      </tr>
    `;
    if (eventsCount) eventsCount.textContent = '0 događaja';
    return;
  }

  tbody.innerHTML = filteredEvents
    .map((event) => {
      const d = getEventDate(event);
      const safeName = (event.naziv || 'Bez naziva').replace(/'/g, "\\'");
      
      // ISPRAVKA: Koristi izračunati broj prijava
      const registrationCount = event.prijave || 0;
      
      return `
        <tr>
          <td class="event-name">${event.naziv || 'Bez naziva'}</td>
          <td class="event-category">
            <span class="category-badge category-${event.oblast_id}">
              ${categoryNames[event.oblast_id] || 'Nepoznato'}
            </span>
          </td>
          <td>${event.lokacija || 'Nije navedeno'}</td>
          <td>${formatDateLikeSR(d)}</td>
          <td>${formatTime(event.vreme_odrzavanja)}</td>
          <td class="registrations-count">
            <span class="count-badge">${registrationCount}</span>
          </td>
          <td class="actions">
            <button class="btn-edit" onclick="editEvent('${event.id}')" title="Izmeni">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn-delete" onclick="deleteEvent('${event.id}', '${safeName}')" title="Obriši">
              <i class="fas fa-trash"></i>
            </button>
            <button class="btn-view" onclick="viewEventDetails('${event.id}')" title="Detalji">
              <i class="fas fa-eye"></i>
            </button>
          </td>
        </tr>
      `;
    })
    .join('');

  if (eventsCount) {
    eventsCount.textContent = `${filteredEvents.length} ${filteredEvents.length === 1 ? 'događaj' : 'događaja'}`;
  }
}

// ===== Filters/search =====
function applyFilters() {
  const term = (searchInput?.value || '').toLowerCase().trim();
  const cat = categoryFilter?.value || '';

  filteredEvents = allEvents.filter((ev) => {
    const matchesSearch =
      !term ||
      (ev.naziv && ev.naziv.toLowerCase().includes(term)) ||
      (ev.opis && ev.opis.toLowerCase().includes(term)) ||
      (ev.lokacija && ev.lokacija.toLowerCase().includes(term));

    const matchesCat = !cat || String(ev.oblast_id) === String(cat);
    return matchesSearch && matchesCat;
  });

  renderEventsTable();
}

function clearFilters() {
  if (searchInput) searchInput.value = '';
  if (categoryFilter) categoryFilter.value = '';
  filteredEvents = [...allEvents];
  renderEventsTable();
}

// ===== Modals / CRUD =====
function showAddEventModal() {
  currentEventId = null;
  const modalTitle = document.getElementById('modalTitle');
  if (modalTitle) modalTitle.textContent = 'Dodaj novi događaj';
  if (eventForm) eventForm.reset();
  const eventIdField = document.getElementById('eventId');
  if (eventIdField) eventIdField.value = '';
  if (eventModal) eventModal.style.display = 'block';
}

function closeEventModalFunc() {
  if (eventModal) eventModal.style.display = 'none';
  currentEventId = null;
}

function closeDeleteModalFunc() {
  if (deleteModal) deleteModal.style.display = 'none';
  currentEventId = null;
}

// Globalno dostupne akcije (za onclick u tabeli)
window.editEvent = async function (eventId) {
  const ev = allEvents.find((e) => e.id === eventId);
  if (!ev) return;

  currentEventId = eventId;
  const modalTitle = document.getElementById('modalTitle');
  if (modalTitle) modalTitle.textContent = 'Izmeni događaj';

  const eventIdField = document.getElementById('eventId');
  const eventNameField = document.getElementById('eventName');
  const eventCategoryField = document.getElementById('eventCategory');
  const eventLocationField = document.getElementById('eventLocation');
  const eventDescriptionField = document.getElementById('eventDescription');
  const eventCapacityField = document.getElementById('eventCapacity');
  const eventContactField = document.getElementById('eventContact');
  const eventDateField = document.getElementById('eventDate');
  const eventTimeField = document.getElementById('eventTime');

  if (eventIdField) eventIdField.value = ev.id;
  if (eventNameField) eventNameField.value = ev.naziv || '';
  if (eventCategoryField) eventCategoryField.value = ev.oblast_id || '';
  if (eventLocationField) eventLocationField.value = ev.lokacija || '';
  if (eventDescriptionField) eventDescriptionField.value = ev.opis || '';
  if (eventCapacityField) eventCapacityField.value = ev.kapacitet || '';
  if (eventContactField) eventContactField.value = ev.kontakt || '';
  if (eventTimeField) eventTimeField.value = ev.vreme_odrzavanja || '';

  const date = getEventDate(ev);
  if (date && eventDateField) eventDateField.value = date.toISOString().split('T')[0];

  if (eventModal) eventModal.style.display = 'block';
};

window.deleteEvent = function (eventId, eventName) {
  currentEventId = eventId;
  const deleteEventNameEl = document.getElementById('deleteEventName');
  if (deleteEventNameEl) deleteEventNameEl.textContent = eventName || '';
  if (deleteModal) deleteModal.style.display = 'block';
};

window.confirmDelete = async function () {
  if (!currentEventId) return;
  try {
    showLoading();
    await deleteDoc(doc(db, 'dogadjaji', currentEventId));
    showToast('Događaj je uspešno obrisan');
    closeDeleteModalFunc();
    await loadEvents();
    await loadRegistrations(); // Ponovo učitaj prijave
    calculateEventRegistrations(); // Ponovo izračunaj brojeve
    filteredEvents = [...allEvents];
    renderEventsTable();
    updateStats();
  } catch (e) {
    console.error('Greška pri brisanju događaja:', e);
    showToast('Greška pri brisanju događaja: ' + e.message, 'error');
  } finally {
    hideLoading();
  }
};

window.viewEventDetails = function (eventId) {
  const ev = allEvents.find((e) => e.id === eventId);
  if (!ev) return;
  const d = getEventDate(ev);
  const registrationCount = ev.prijave || 0;
  alert(
    `Detalji događaja:\n\n` +
      `Naziv: ${ev.naziv || 'N/A'}\n` +
      `Opis: ${ev.opis || 'N/A'}\n` +
      `Lokacija: ${ev.lokacija || 'N/A'}\n` +
      `Datum: ${formatDateLikeSR(d)}\n` +
      `Vreme: ${ev.vreme_odrzavanja || 'N/A'}\n` +
      `Kategorija: ${categoryNames[ev.oblast_id] || 'N/A'}\n` +
      `Broj prijava: ${registrationCount}`
  );
};

async function handleEventFormSubmit(e) {
  e.preventDefault();

  const eventNameField = document.getElementById('eventName');
  const eventCategoryField = document.getElementById('eventCategory');
  const eventLocationField = document.getElementById('eventLocation');
  const eventDescriptionField = document.getElementById('eventDescription');
  const eventCapacityField = document.getElementById('eventCapacity');
  const eventContactField = document.getElementById('eventContact');
  const eventDateField = document.getElementById('eventDate');
  const eventTimeField = document.getElementById('eventTime');

  const chosenDate = eventDateField?.value ? new Date(eventDateField.value) : new Date();

  const eventData = {
    naziv: eventNameField ? eventNameField.value.trim() : '',
    oblast_id: eventCategoryField ? parseInt(eventCategoryField.value) : 1,
    oblast: eventCategoryField ? categoryNames[parseInt(eventCategoryField.value)] : '',
    lokacija: eventLocationField ? eventLocationField.value.trim() : '',
    opis: eventDescriptionField ? eventDescriptionField.value.trim() : '',
    vreme_odrzavanja: eventTimeField ? eventTimeField.value : '',
    kapacitet: eventCapacityField?.value ? parseInt(eventCapacityField.value) : null,
    kontakt: eventContactField ? eventContactField.value.trim() : '',
    datum_odrzavanja: Timestamp.fromDate(chosenDate),
    datum: Timestamp.fromDate(chosenDate), // koristi se i za sortiranje
  };

  // ako se pravi novi događaj, inicijalno 0 prijava
  if (!currentEventId) eventData.prijave = 0;

  try {
    showLoading();

    if (currentEventId) {
      await updateDoc(doc(db, 'dogadjaji', currentEventId), eventData);
      showToast('Događaj je uspešno ažuriran');
    } else {
      eventData.datum_kreiranja = Timestamp.now();
      await addDoc(collection(db, 'dogadjaji'), eventData);
      showToast('Događaj je uspešno dodat');
    }

    closeEventModalFunc();
    await loadEvents();
    await loadRegistrations(); // Ponovo učitaj prijave
    calculateEventRegistrations(); // Ponovo izračunaj brojeve
    filteredEvents = [...allEvents];
    renderEventsTable();
    updateStats();
  } catch (e) {
    console.error('Greška pri čuvanju događaja:', e);
    showToast('Greška pri čuvanju događaja: ' + e.message, 'error');
  } finally {
    hideLoading();
  }
}

// ===== Logout =====
async function logout() {
  try {
    await signOut(auth);
    window.location.href = 'login.html';
  } catch (e) {
    console.error('Greška pri odjavi:', e);
  }
}
window.logout = logout;

// ===== Utils =====
function toggleMobileMenu() {
  const hamburger = document.querySelector('.hamburger');
  const mobile = document.querySelector('.mobile');
  if (hamburger && mobile) {
    hamburger.classList.toggle('active');
    mobile.style.display = mobile.style.display === 'block' ? 'none' : 'block';
  }
}

function showLoading() {
  if (loadingSpinner) loadingSpinner.style.display = 'flex';
}
function hideLoading() {
  if (loadingSpinner) loadingSpinner.style.display = 'none';
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toast.style.cssText = `
    position: fixed; top: 20px; right: 20px;
    background: ${type === 'success' ? '#10b981' : '#ef4444'};
    color: white; padding: 12px 24px; border-radius: 8px;
    z-index: 10000; animation: slideIn 0.3s ease;
    box-shadow: 0 4px 12px rgba(0,0,0,.15);
  `;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}