// Firebase imports
import { db } from './firebase-config.js';
import { 
    collection, 
    getDocs, 
    query, 
    orderBy, 
    where,
    deleteDoc,
    doc
} from 'https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js';
import { 
    getAuth, 
    onAuthStateChanged,
    signOut 
} from 'https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js';

const auth = getAuth();

// Globalne promenljive
let allRegistrations = [];
let filteredRegistrations = [];
let allEvents = [];
let currentUser = null;
let selectedRegistration = null;

// Mapiranje kategorija
const categoryIcons = {
    1: '❤️',  // Humanost
    2: '🌱',  // Zivotna okolina
    3: '🎨',  // Kultura
    4: '🔬',  // Nauka
    5: '⚽'   // Sport
};

const categoryNames = {
    1: 'Humanost',
    2: 'Životna okolina', 
    3: 'Kultura',
    4: 'Nauka',
    5: 'Sport'
};

const categoryColors = {
    1: 'category-1',
    2: 'category-2', 
    3: 'category-3',
    4: 'category-4',
    5: 'category-5'
};

// Helper za formatiranje datuma
function formatDate(timestamp) {
    if (!timestamp) return 'Datum nije određen';
    
    try {
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        return date.toLocaleDateString('sr-RS', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    } catch (error) {
        console.error('Greška pri formatiranju datuma:', error);
        return 'Datum nije određen';
    }
}

// Proveri autentifikaciju korisnika
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;
        console.log('Korisnik je ulogovan:', user.email);
        loadUserData();
    } else {
        console.log('Korisnik nije ulogovan, preusmeravam...');
        window.location.href = '../htmlcssjs/login.html';
    }
});

// Učitaj podatke korisnika
async function loadUserData() {
    const loadingElement = document.getElementById('loading');
    
    try {
        if (loadingElement) loadingElement.style.display = 'block';

        // Učitaj događaje i prijave paralelno
        await Promise.all([
            loadEvents(),
            loadUserRegistrations()
        ]);
        
        updateStats();
        filteredRegistrations = [...allRegistrations];
        renderRegistrations();
        
    } catch (error) {
        console.error('Greška pri učitavanju podataka:', error);
        showError('Greška pri učitavanju podataka. Molimo pokušajte ponovo.');
    } finally {
        if (loadingElement) loadingElement.style.display = 'none';
    }
}

// Učitaj sve događaje
async function loadEvents() {
    const eventsRef = collection(db, 'dogadjaji');
    const querySnapshot = await getDocs(eventsRef);
    
    allEvents = [];
    querySnapshot.forEach((doc) => {
        const eventData = doc.data();
        allEvents.push({
            id: doc.id,
            ...eventData
        });
    });
    
    console.log('Učitano događaja:', allEvents.length);
}

// Učitaj prijave korisnika
async function loadUserRegistrations() {
    const registrationsRef = collection(db, 'prijave');
    const q = query(
        registrationsRef, 
        where('korisnik_id', '==', currentUser.uid),
        orderBy('datum_prijave', 'desc')
    );
    const querySnapshot = await getDocs(q);
    
    allRegistrations = [];
    querySnapshot.forEach((doc) => {
        const regData = doc.data();
        // Pronađi povezan događaj
        const relatedEvent = allEvents.find(event => event.id === regData.dogadjaj_id);
        
        allRegistrations.push({
            id: doc.id,
            ...regData,
            event: relatedEvent // Dodaj podatke o događaju
        });
    });
    
    console.log('Učitano prijava korisnika:', allRegistrations.length);
}

// Ažuriraj statistike
function updateStats() {
    const totalElement = document.getElementById('totalUserRegistrations');
    const upcomingElement = document.getElementById('upcomingEvents');
    const pastElement = document.getElementById('pastEvents');
    
    if (totalElement) {
        totalElement.textContent = allRegistrations.length;
    }
    
    const now = new Date();
    const upcoming = allRegistrations.filter(reg => {
        if (reg.event && reg.event.datum_odrzavanja) {
            const eventDate = reg.event.datum_odrzavanja.toDate ? 
                reg.event.datum_odrzavanja.toDate() : 
                new Date(reg.event.datum_odrzavanja);
            return eventDate >= now;
        }
        return false;
    });
    
    const past = allRegistrations.filter(reg => {
        if (reg.event && reg.event.datum_odrzavanja) {
            const eventDate = reg.event.datum_odrzavanja.toDate ? 
                reg.event.datum_odrzavanja.toDate() : 
                new Date(reg.event.datum_odrzavanja);
            return eventDate < now;
        }
        return true; // Ako nema datum, smatra se prošlim
    });
    
    if (upcomingElement) upcomingElement.textContent = upcoming.length;
    if (pastElement) pastElement.textContent = past.length;
}

// Renderuj prijave
function renderRegistrations() {
    const registrationsGrid = document.getElementById('registrationsGrid');
    const noRegistrationsElement = document.getElementById('noRegistrations');
    
    if (filteredRegistrations.length === 0) {
        if (registrationsGrid) registrationsGrid.style.display = 'none';
        if (noRegistrationsElement) noRegistrationsElement.style.display = 'block';
        return;
    }
    
    if (registrationsGrid) {
        registrationsGrid.style.display = 'block';
        registrationsGrid.innerHTML = filteredRegistrations.map(registration => createRegistrationCard(registration)).join('');
        
        // Dodaj event listenere za download dugmad
        document.querySelectorAll('.download-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                const registrationId = this.getAttribute('data-id');
                console.log('Preuzimam potvrdu za prijavu:', registrationId);
                downloadConfirmation(registrationId);
            });
        });
        
        // Dodaj event listenere za cancel dugmad
        document.querySelectorAll('.cancel-btn').forEach(btn => {
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                const registrationId = this.getAttribute('data-id');
                console.log('Otkazujem prijavu:', registrationId);
                openCancelModal(registrationId);
            });
        });
    }
    
    if (noRegistrationsElement) noRegistrationsElement.style.display = 'none';
}

// Kreiraj karticu prijave
function createRegistrationCard(registration) {
    if (!registration.event) {
        return `
            <article class="event-card">
                <div class="badge">Događaj nije pronađen</div>
                <h3>Nepoznat događaj</h3>
                <p class="muted">Podaci o događaju nisu dostupni</p>
                <div class="event-meta">
                    <span class="category-badge category-1">Greška</span>
                </div>
                <div class="event-footer" style="display: flex; gap: 15px; margin-top: 20px;">
                    <button class="btn-large btn-delete cancel-btn" data-id="${registration.id}">
                        🗑️ Ukloni prijavu
                    </button>
                </div>
            </article>
        `;
    }
    
    const event = registration.event;
    const icon = categoryIcons[event.oblast_id] || '📅';
    const categoryName = categoryNames[event.oblast_id] || event.oblast || 'Ostalo';
    const colorClass = categoryColors[event.oblast_id] || 'category-1';
    
    // Proveri da li je događaj prošao
    const now = new Date();
    const eventDate = event.datum_odrzavanja ? 
        (event.datum_odrzavanja.toDate ? event.datum_odrzavanja.toDate() : new Date(event.datum_odrzavanja)) :
        null;
    const isPastEvent = eventDate && eventDate < now;
    
    return `
        <article class="event-card">
            <div class="badge">
                ${event.lokacija || ''} • ${formatDate(event.datum_odrzavanja || event.datum)}
                ${isPastEvent ? ' • ZAVRŠEN' : ''}
            </div>
            <h3>${event.naziv || 'Bez naziva'}</h3>
            <p class="muted">${event.opis || 'Nema opisa'}</p>
            <div class="event-meta">
                ${event.vreme_odrzavanja ? `<span>Početak: ${event.vreme_odrzavanja}</span>` : ''}
                <span class="category-badge ${colorClass}">${categoryName}</span>
                <span>Prijavljeno: ${formatDate(registration.datum_prijave)}</span>
            </div>
            <div class="event-footer" style="display: flex; flex-direction: column; gap: 12px; margin-top: 20px; border-top: 1px solid #f1f5f9; padding-top: 20px;">
                <button class="btn-large btn-primary download-btn" data-id="${registration.id}" style="width: 100%;">
                    📄 Preuzmi potvrdu o prijavi
                </button>
                ${!isPastEvent ? `
                    <button class="btn-large btn-danger cancel-btn" data-id="${registration.id}" style="width: 100%; background-color: #dc2626; color: white; border: none; padding: 12px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; transition: background-color 0.2s;">
                        ❌ Otkaži prijavu za događaj
                    </button>
                ` : `
                    <div style="padding: 12px; background-color: #f1f5f9; border-radius: 8px; text-align: center; color: #64748b; font-size: 14px;">
                        ✅ Događaj je završen
                    </div>
                `}
            </div>
        </article>
    `;
}

// Otvori modal za otkazivanje
function openCancelModal(registrationId) {
    selectedRegistration = allRegistrations.find(reg => reg.id === registrationId);
    if (!selectedRegistration) return;
    
    const modal = document.getElementById('cancelModal');
    const detailsDiv = document.getElementById('cancelEventDetails');
    
    if (!modal || !detailsDiv || !selectedRegistration.event) return;
    
    const event = selectedRegistration.event;
    const icon = categoryIcons[event.oblast_id] || '📅';
    const categoryName = categoryNames[event.oblast_id] || event.oblast || 'Ostalo';
    
    detailsDiv.innerHTML = `
        <div style="background: #f8fafc; border-radius: 12px; padding: 20px; margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
                <span style="font-size: 2rem;">${icon}</span>
                <div>
                    <h3 style="margin: 0; color: var(--text);">${event.naziv || 'Bez naziva'}</h3>
                    <span class="category-badge ${categoryColors[event.oblast_id] || 'category-1'}">${categoryName}</span>
                </div>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 14px; color: var(--muted);">
                <div><strong>Datum:</strong> ${formatDate(event.datum_odrzavanja || event.datum)}</div>
                <div><strong>Vreme:</strong> ${event.vreme_odrzavanja || 'Nije određeno'}</div>
                <div><strong>Lokacija:</strong> ${event.lokacija || 'Nije određeno'}</div>
                <div><strong>Prijavljeno:</strong> ${formatDate(selectedRegistration.datum_prijave)}</div>
            </div>
        </div>
        
    `;
    
    // Povećaj dugmad u modal-u
    const modalButtons = modal.querySelectorAll('button');
    modalButtons.forEach(button => {
        if (button.id === 'confirmCancelAction') {
            button.style.cssText = `
                background-color: #dc2626;
                color: white;
                border: none;
                padding: 16px 32px;
                border-radius: 8px;
                font-size: 16px;
                font-weight: 600;
                cursor: pointer;
                min-width: 140px;
                transition: background-color 0.2s;
            `;
        } else if (button.id === 'cancelCancelAction') {
            button.style.cssText = `
                background-color: #6b7280;
                color: white;
                border: none;
                padding: 16px 32px;
                border-radius: 8px;
                font-size: 16px;
                font-weight: 600;
                cursor: pointer;
                min-width: 140px;
                transition: background-color 0.2s;
            `;
        }
    });
    
    modal.style.display = 'block';
}

// Otkaži prijavu
async function confirmCancelRegistration() {
    if (!selectedRegistration) return;
    
    try {
        console.log('Otkazujem prijavu:', selectedRegistration.id);
        
        await deleteDoc(doc(db, 'prijave', selectedRegistration.id));
        
        console.log('Prijava uspešno otkazana');
        
        // Ukloni iz lokalne liste
        allRegistrations = allRegistrations.filter(reg => reg.id !== selectedRegistration.id);
        filteredRegistrations = filteredRegistrations.filter(reg => reg.id !== selectedRegistration.id);
        
        // Zatvori modal za otkazivanje
        closeCancelModal();
        
        // Prikaži success modal
        openCancelSuccessModal();
        
        // Ažuriraj prikaz
        updateStats();
        renderRegistrations();
        
    } catch (error) {
        console.error('Greška pri otkazivanju prijave:', error);
        alert('Greška pri otkazivanju prijave: ' + error.message);
    }
}

// Preuzmi potvrdu
function downloadConfirmation(registrationId) {
    console.log('Pozvan downloadConfirmation za ID:', registrationId);
    
    const registration = allRegistrations.find(reg => reg.id === registrationId);
    if (!registration || !registration.event) {
        console.error('Prijava ili događaj nije pronađen');
        alert('Greška: Podaci o prijavi nisu pronađeni');
        return;
    }
    
    const event = registration.event;
    const registrationDate = formatDate(registration.datum_prijave);
    const eventDate = formatDate(event.datum_odrzavanja || event.datum);
    
    const pdfContent = `
POTVRDA O PRIJAVI ZA DOGAĐAJ

================================================

👤 PODACI O KORISNIKU:
Korisnik: ${currentUser.email}

🎯 PODACI O DOGAĐAJU:
Naziv: ${event.naziv}
Kategorija: ${categoryNames[event.oblast_id] || 'Ostalo'}
Lokacija: ${event.lokacija}
Datum događaja: ${eventDate}
Vreme: ${event.vreme_odrzavanja || 'Nije određeno'}

📝 PODACI O PRIJAVI:
Datum prijave: ${registrationDate}
ID prijave: ${registrationId}

================================================

⚠️ VAŽNO OBAVEŠTENJE:
Molimo vas da dođete 30 minuta pre zakazanog 
vremena događaja. Ovo će vam omogućiti da se 
registrujete i pripremite za događaj.

📱 KONTAKT:
Za dodatne informacije kontaktirajte:
${event.kontakt || 'info@events.com'}

================================================

✅ Ova potvrda služi kao dokaz vaše prijave.
Molimo sačuvajte je i ponesete na događaj.

Datum izdavanja: ${new Date().toLocaleDateString('sr-RS')}
    `;
    
    try {
        const blob = new Blob([pdfContent], { type: 'text/plain;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        // Kreiraj naziv fajla koji je siguran za file sistem
        const safeName = event.naziv.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '_');
        const safeDate = registrationDate.replace(/\./g, '-');
        
        link.href = url;
        link.download = `Potvrda_${safeName}_${safeDate}.txt`;
        link.style.display = 'none';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        console.log('Potvrda uspešno preuzeta');
        
        // Prikaži poruku o uspešnom preuzimanju
        showSuccessMessage('Potvrda je uspešno preuzeta!');
        
    } catch (error) {
        console.error('Greška pri preuzimanju potvrde:', error);
        alert('Greška pri preuzimanju potvrde: ' + error.message);
    }
}

// Funkcija za prikaz success poruke
function showSuccessMessage(message) {
    // Kreiraj toast notifikaciju
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background-color: #10b981;
        color: white;
        padding: 16px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        font-size: 14px;
        font-weight: 500;
        max-width: 400px;
        animation: slideIn 0.3s ease-out;
    `;
    
    toast.textContent = `✅ ${message}`;
    document.body.appendChild(toast);
    
    // Ukloni toast nakon 3 sekunde
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease-in';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }, 3000);
}

// Filtriranje prijava
function filterRegistrations(status) {
    const filterButtons = document.querySelectorAll('.btn-filter');
    
    filterButtons.forEach(btn => btn.classList.remove('active'));
    
    const clickedButton = document.querySelector(`[data-status="${status}"]`);
    if (clickedButton) {
        clickedButton.classList.add('active');
    }
    
    const now = new Date();
    
    if (status === 'sve') {
        filteredRegistrations = [...allRegistrations];
    } else if (status === 'upcoming') {
        filteredRegistrations = allRegistrations.filter(reg => {
            if (reg.event && reg.event.datum_odrzavanja) {
                const eventDate = reg.event.datum_odrzavanja.toDate ? 
                    reg.event.datum_odrzavanja.toDate() : 
                    new Date(reg.event.datum_odrzavanja);
                return eventDate >= now;
            }
            return false;
        });
    } else if (status === 'past') {
        filteredRegistrations = allRegistrations.filter(reg => {
            if (reg.event && reg.event.datum_odrzavanja) {
                const eventDate = reg.event.datum_odrzavanja.toDate ? 
                    reg.event.datum_odrzavanja.toDate() : 
                    new Date(reg.event.datum_odrzavanja);
                return eventDate < now;
            }
            return true;
        });
    }
    
    renderRegistrations();
}

// Pretraga
function searchRegistrations() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    
    if (!searchTerm) {
        // Ako nema pretrage, primeni trenutni filter
        const activeFilter = document.querySelector('.btn-filter.active');
        const status = activeFilter ? activeFilter.dataset.status : 'sve';
        filterRegistrations(status);
        return;
    }
    
    filteredRegistrations = allRegistrations.filter(reg => {
        if (!reg.event) return false;
        
        const event = reg.event;
        return (
            (event.naziv && event.naziv.toLowerCase().includes(searchTerm)) ||
            (event.lokacija && event.lokacija.toLowerCase().includes(searchTerm)) ||
            (event.opis && event.opis.toLowerCase().includes(searchTerm)) ||
            (categoryNames[event.oblast_id] && categoryNames[event.oblast_id].toLowerCase().includes(searchTerm))
        );
    });
    
    renderRegistrations();
}

// Modal funkcije
function closeCancelModal() {
    const modal = document.getElementById('cancelModal');
    if (modal) modal.style.display = 'none';
    selectedRegistration = null;
}

function openCancelSuccessModal() {
    const modal = document.getElementById('cancelSuccessModal');
    if (modal) modal.style.display = 'block';
}

function closeCancelSuccessModal() {
    const modal = document.getElementById('cancelSuccessModal');
    if (modal) modal.style.display = 'none';
}

// Prikaži grešku
function showError(message) {
    const registrationsGrid = document.getElementById('registrationsGrid');
    if (registrationsGrid) {
        registrationsGrid.innerHTML = `
            <div class="error-message">
                <h3>Ups! Nešto je pošlo po zlu</h3>
                <p>${message}</p>
                <button onclick="loadUserData()" class="event-btn">Pokušaj ponovo</button>
            </div>
        `;
    }
}

// Event listeneri
document.addEventListener('DOMContentLoaded', () => {
    // Filter dugmići
    const filterButtons = document.querySelectorAll('.btn-filter');
    filterButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const status = e.target.dataset.status;
            filterRegistrations(status);
        });
    });

    // Pretraga
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', searchRegistrations);
    }

    // Cancel modal event listeneri
    const closeCancelModalBtn = document.getElementById('closeCancelModal');
    const cancelCancelBtn = document.getElementById('cancelCancelAction');
    const confirmCancelBtn = document.getElementById('confirmCancelAction');
    
    if (closeCancelModalBtn) closeCancelModalBtn.addEventListener('click', closeCancelModal);
    if (cancelCancelBtn) cancelCancelBtn.addEventListener('click', closeCancelModal);
    if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', confirmCancelRegistration);

    // Cancel success modal event listeneri
    const closeCancelSuccessModalBtn = document.getElementById('closeCancelSuccessModal');
    const closeCancelSuccessBtnBtn = document.getElementById('closeCancelSuccessBtn');
    
    if (closeCancelSuccessModalBtn) closeCancelSuccessModalBtn.addEventListener('click', closeCancelSuccessModal);
    if (closeCancelSuccessBtnBtn) closeCancelSuccessBtnBtn.addEventListener('click', closeCancelSuccessModal);

    // Zatvori modal klikom van njega
    window.addEventListener('click', (e) => {
        const cancelModal = document.getElementById('cancelModal');
        const cancelSuccessModal = document.getElementById('cancelSuccessModal');
        
        if (e.target === cancelModal) closeCancelModal();
        if (e.target === cancelSuccessModal) closeCancelSuccessModal();
    });
});

// Globalne funkcije
window.loadUserData = loadUserData;

// Logout funkcionalnost
window.logout = async function() {
    try {
        await signOut(auth);
        window.location.href = '../htmlcssjs/login.html';
    } catch (error) {
        console.error('Greška pri odjavi:', error);
    }
};