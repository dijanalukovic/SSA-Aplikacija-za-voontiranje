// admin-users.js
import { db } from './firebase-config.js';
import {
  collection,
  query,
  orderBy,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

let allUsers = [];
let filteredUsers = [];
let currentUserId = null;

// DOM Elements
const usersTableBody = document.getElementById('usersTableBody');
const searchInput = document.getElementById('searchInput');
const userModal = document.getElementById('userModal');
const deleteUserModal = document.getElementById('deleteUserModal');
const loadingSpinner = document.getElementById('loadingSpinner');
const userForm = document.getElementById('userForm');

// Pomocne
function formatDate(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return date.toLocaleDateString('sr-RS', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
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
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${type === 'success' ? '#10b981' : '#ef4444'};
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    z-index: 10000;
    animation: slideIn 0.3s ease;
  `;

  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// Ucitavanje korisnika
async function loadUsers() {
  try {
    showLoading();
    const q = query(
      collection(db, 'korisnici'),
      orderBy('ime', 'asc')
    );

    const snapshot = await getDocs(q);
    allUsers = [];
    snapshot.forEach(d => {
      allUsers.push({ id: d.id, ...d.data() });
    });

    filteredUsers = [...allUsers];
    renderUsersTable();
    updateStats();
  } catch (error) {
    console.error('Greška pri učitavanju korisnika:', error);
    showToast('Greška pri učitavanju korisnika', 'error');
  } finally {
    hideLoading();
  }
}

// Render tabele (samo 3 kolone + akcije)
function renderUsersTable() {
  const usersCount = document.getElementById('usersCount');

  if (!filteredUsers.length) {
    usersTableBody.innerHTML = `
      <tr>
        <td colspan="4" class="no-data">
          <i class="fas fa-users-slash"></i>
          <p>Nema korisnika za prikaz</p>
        </td>
      </tr>
    `;
    if (usersCount) usersCount.textContent = '0 korisnika';
    return;
  }

  usersTableBody.innerHTML = filteredUsers.map(user => `
    <tr>
      <td class="user-name">
        <div class="user-info">
          <strong>${user.ime || ''} ${user.prezime || ''}</strong>
          ${user.username ? `<small>@${user.username}</small>` : ''}
        </div>
      </td>
      <td>${user.email || 'Nije navedeno'}</td>
      <td>${user.telefon || 'Nije navedeno'}</td>
      <td class="actions">
        <button class="btn-edit" title="Izmeni" data-action="edit" data-id="${user.id}">
          <i class="fas fa-edit"></i>
        </button>
        <button class="btn-delete" title="Obriši" data-action="delete" data-id="${user.id}" data-name="${(user.ime||'') + ' ' + (user.prezime||'')}">
          <i class="fas fa-trash"></i>
        </button>
      </td>
    </tr>
  `).join('');

  if (usersCount) usersCount.textContent = `${filteredUsers.length} ${filteredUsers.length === 1 ? 'korisnik' : 'korisnika'}`;
}

// Statistika (zadržano: ukupno, novi ovog meseca, aktivni ~ svi koji nisu označeni kao banned/inactive ako polje postoji)
async function updateStats() {
  try {
    const totalUsers = allUsers.length;
    const totalEl = document.getElementById('totalUsers');
    if (totalEl) totalEl.textContent = totalUsers;

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const newUsersThisMonth = allUsers.filter(u => {
      if (!u.datum_registracije) return false;
      const regDate = u.datum_registracije.toDate ? u.datum_registracije.toDate() : new Date(u.datum_registracije);
      return regDate >= startOfMonth;
    }).length;
    const newEl = document.getElementById('newUsersThisMonth');
    if (newEl) newEl.textContent = newUsersThisMonth;

    const activeUsers = allUsers.filter(u => !u.status || u.status === 'active').length;
    const activeEl = document.getElementById('activeUsers');
    if (activeEl) activeEl.textContent = activeUsers;
  } catch (error) {
    console.error('Greška pri ažuriranju statistika:', error);
  }
}

// Pretraga (bez filtera po ulozi)
function applyFilters() {
  const searchTerm = (searchInput?.value || '').toLowerCase().trim();

  filteredUsers = allUsers.filter(user => {
    const matchesSearch = !searchTerm ||
      (user.ime && user.ime.toLowerCase().includes(searchTerm)) ||
      (user.prezime && user.prezime.toLowerCase().includes(searchTerm)) ||
      (user.email && user.email.toLowerCase().includes(searchTerm)) ||
      (user.username && user.username.toLowerCase().includes(searchTerm)) ||
      (user.telefon && String(user.telefon).toLowerCase().includes(searchTerm));
    return matchesSearch;
  });

  renderUsersTable();
}

function clearFilters() {
  if (searchInput) searchInput.value = '';
  filteredUsers = [...allUsers];
  renderUsersTable();
}

// Modali
function closeUserModal() {
  if (userModal) userModal.style.display = 'none';
  currentUserId = null;
}

function closeDeleteUserModal() {
  if (deleteUserModal) deleteUserModal.style.display = 'none';
  currentUserId = null;
}

// Edit
window.editUser = async function (userId) {
  const user = allUsers.find(u => u.id === userId);
  if (!user) return;

  currentUserId = userId;

  document.getElementById('userId').value = user.id;
  document.getElementById('userName').value = user.ime || '';
  document.getElementById('userSurname').value = user.prezime || '';
  document.getElementById('userEmail').value = user.email || '';
  document.getElementById('userPhone').value = user.telefon || '';

  userModal.style.display = 'block';
};

// Delete
window.deleteUser = function (userId, userName) {
  currentUserId = userId;
  const delName = document.getElementById('deleteUserName');
  if (delName) delName.textContent = userName || 'Nepoznat korisnik';
  deleteUserModal.style.display = 'block';
};

window.confirmUserDelete = async function () {
  if (!currentUserId) return;

  try {
    showLoading();
    await deleteDoc(doc(db, 'korisnici', currentUserId));
    showToast('Korisnik je uspešno obrisan');
    closeDeleteUserModal();
    loadUsers();
  } catch (error) {
    console.error('Greška pri brisanju korisnika:', error);
    showToast('Greška pri brisanju korisnika', 'error');
  } finally {
    hideLoading();
  }
};

// Aktivnost (bez statusa/uloge)
window.viewUserActivity = function (userId) {
  const user = allUsers.find(u => u.id === userId);
  if (!user) return;
  alert(
    `Aktivnost korisnika ${user.ime || ''} ${user.prezime || ''}:\n` +
    `\nDatum registracije: ${formatDate(user.datum_registracije)}\n` +
    `Email: ${user.email || 'N/A'}\nTelefon: ${user.telefon || 'N/A'}`
  );
};

// Submit forme (bez uloge/statusa)
if (userForm) {
  userForm.addEventListener('submit', async function (e) {
    e.preventDefault();

    const userData = {
      ime: document.getElementById('userName').value.trim(),
      prezime: document.getElementById('userSurname').value.trim(),
      email: document.getElementById('userEmail').value.trim(),
      telefon: document.getElementById('userPhone').value.trim(),
      poslednja_izmena: Timestamp.now()
    };

    try {
      showLoading();
      await updateDoc(doc(db, 'korisnici', currentUserId), userData);
      showToast('Korisnik je uspešno ažuriran');
      closeUserModal();
      loadUsers();
    } catch (error) {
      console.error('Greška pri ažuriranju korisnika:', error);
      showToast('Greška pri ažuriranju korisnika', 'error');
    } finally {
      hideLoading();
    }
  });
}

// Delegacija klikova za akcije (pošto su dugmad dinamička)
usersTableBody?.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  const id = btn.dataset.id;
  if (action === 'edit') {
    window.editUser(id);
  } else if (action === 'delete') {
    window.deleteUser(id, btn.dataset.name || '');
  }
});

// Pretraga
searchInput?.addEventListener('input', applyFilters);

// Zatvaranje modala klikom van sadržaja
window.addEventListener('click', function (e) {
  if (e.target === userModal) closeUserModal();
  if (e.target === deleteUserModal) closeDeleteUserModal();
});

// Globalno
window.closeUserModal = closeUserModal;
window.closeDeleteUserModal = closeDeleteUserModal;
window.applyFilters = applyFilters;
window.clearFilters = clearFilters;

// Funkcije koje su ranije bile inline u HTML-u
window.toggleMobileMenu = function () {
  const hamburger = document.querySelector('.hamburger');
  const mobile = document.querySelector('.mobile');
  if (!hamburger || !mobile) return;
  hamburger.classList.toggle('active');
  mobile.style.display = mobile.style.display === 'block' ? 'none' : 'block';
};

window.logout = function () {
  if (confirm('Da li ste sigurni da se želite odjaviti?')) {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userRole');
    sessionStorage.clear();
    window.location.href = 'login.html';
  }
};

// Init
document.addEventListener('DOMContentLoaded', function () {
  // provera admina (po želji ostavi/ukloni)
  const userRole = localStorage.getItem('userRole');
  // if (userRole !== 'admin') window.location.href = 'index.html';
  loadUsers();
});

// CSS animacija za toast
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from { transform: translateX(100%); opacity: 0; }
    to   { transform: translateX(0);   opacity: 1; }
  }
`;
document.head.appendChild(style);
