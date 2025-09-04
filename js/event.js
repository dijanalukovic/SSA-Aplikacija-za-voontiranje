// Firebase imports
import { db } from './firebase-config.js';
import { 
    collection, 
    getDocs, 
    query, 
    orderBy, 
    where,
    addDoc  // DODANO - ovo je nedostajalo!
} from 'https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js';
import { 
    getAuth, 
    onAuthStateChanged,
    signOut 
} from 'https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js';

const auth = getAuth();

// Globalne promenljive
let allEvents = [];
let filteredEvents = [];
let currentUser = null;
let selectedEvent = null;

// Mapiranje kategorija za ikone
const categoryIcons = {
    1: '❤️',  // Humanost
    2: '🌱',  // Zivotna okolina
    3: '🎨',  // Kultura
    4: '🔬',  // Nauka
    5: '⚽'   // Sport
};

// Mapiranje kategorija za nazive
const categoryNames = {
    1: 'Humanost',
    2: 'Životna okolina', 
    3: 'Kultura',
    4: 'Nauka',
    5: 'Sport'
};

// Mapiranje za boje
const categoryColors = {
    1: 'category-1',
    2: 'category-2', 
    3: 'category-3',
    4: 'category-4',
    5: 'category-5'
};

// Mapiranje za filtere
const filterMapping = {
    'sve': null,
    'humanost': 1,
    'zivotna-okolina': 2,
    'kultura': 3,
    'nauka': 4,
    'sport': 5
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
        loadEvents();
    } else {
        console.log('Korisnik nije ulogovan, preusmeravam...');
        window.location.href = '../htmlcssjs/login.html';
    }
});

// Učitaj događaje iz Firebase-a
async function loadEvents() {
    const loadingElement = document.getElementById('loading');
    const eventsGrid = document.getElementById('eventsGrid');
    const noEventsElement = document.getElementById('noEvents');
    
    try {
        if (loadingElement) loadingElement.style.display = 'block';
        if (eventsGrid) eventsGrid.style.display = 'none';
        if (noEventsElement) noEventsElement.style.display = 'none';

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
        
        updateStats();
        filteredEvents = [...allEvents];
        renderEvents();
        
    } catch (error) {
        console.error('Greška pri učitavanju događaja:', error);
        showError('Greška pri učitavanju događaja. Molimo pokušajte ponovo.');
    } finally {
        if (loadingElement) loadingElement.style.display = 'none';
    }
}

// Ažuriraj statistike
function updateStats() {
    const totalEventsElement = document.getElementById('totalEvents');
    const activeEventsElement = document.getElementById('activeEvents');
    
    if (totalEventsElement) {
        totalEventsElement.textContent = allEvents.length;
    }
    
    if (activeEventsElement) {
        const now = new Date();
        const activeEvents = allEvents.filter(event => {
            if (event.datum && event.datum.toDate) {
                return event.datum.toDate() >= now;
            }
            return true;
        });
        activeEventsElement.textContent = activeEvents.length;
    }
}

// Renderuj događaje
function renderEvents() {
    const eventsGrid = document.getElementById('eventsGrid');
    const noEventsElement = document.getElementById('noEvents');
    
    if (filteredEvents.length === 0) {
        if (eventsGrid) eventsGrid.style.display = 'none';
        if (noEventsElement) noEventsElement.style.display = 'block';
        return;
    }
    
    if (eventsGrid) {
        eventsGrid.style.display = 'block';
        eventsGrid.innerHTML = filteredEvents.map(event => createEventCard(event)).join('');
        
        eventsGrid.querySelectorAll('.event-btn[data-id]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const eventId = e.currentTarget.getAttribute('data-id');
                registerForEvent(eventId);
            });
        });
    }
    
    if (noEventsElement) noEventsElement.style.display = 'none';
}

// Kreiraj karticu događaja
function createEventCard(event) {
    const icon = categoryIcons[event.oblast_id] || '📅';
    const categoryName = categoryNames[event.oblast_id] || event.oblast || 'Ostalo';
    const colorClass = categoryColors[event.oblast_id] || 'category-1';
    
    return `
        <article class="event-card">
            <div class="badge">${event.lokacija || ''} • ${formatDate(event.datum_odrzavanja || event.datum)}</div>
            <h3>${event.naziv || 'Bez naziva'}</h3>
            <p class="muted">${event.opis || 'Nema opisa'}</p>
            <div class="event-meta">
                ${event.vreme_odrzavanja ? `<span>Početak: ${event.vreme_odrzavanja}</span>` : ''}
                <span class="category-badge ${colorClass}">${categoryName}</span>
                ${event.kapacitet ? `<span>Kapacitet: ${event.kapacitet}</span>` : ''}
            </div>
            <button class="event-btn" data-id="${event.id}">Prijavi se</button>
        </article>
    `;
}

// Prijava za događaj - sa proverom duplikata
async function registerForEvent(eventId) {
    if (!currentUser) {
        alert('Morate biti ulogovani da biste se prijavili za događaj.');
        window.location.href = '../htmlcssjs/login.html';
        return;
    }
    
    // Proverava da li je korisnik već prijavljen za ovaj događaj
    try {
        const existingRegistrationQuery = query(
            collection(db, 'prijave'),
            where('korisnik_id', '==', currentUser.uid),
            where('dogadjaj_id', '==', eventId)
        );
        
        const existingRegistrations = await getDocs(existingRegistrationQuery);
        
        if (!existingRegistrations.empty) {
            alert('Već ste prijavljeni za ovaj događaj!');
            return;
        }
    } catch (error) {
        console.error('Greška pri proveri postojeće prijave:', error);
    }
    
    selectedEvent = allEvents.find(event => event.id === eventId);
    if (!selectedEvent) {
        alert('Događaj nije pronađen.');
        return;
    }
    
    openRegistrationModal();
}

// Otvori modal za potvrdu prijave
function openRegistrationModal() {
    const modal = document.getElementById('registrationModal');
    const eventDetailsDiv = document.getElementById('eventDetails');
    
    if (!modal || !eventDetailsDiv || !selectedEvent) return;
    
    const icon = categoryIcons[selectedEvent.oblast_id] || '📅';
    const categoryName = categoryNames[selectedEvent.oblast_id] || selectedEvent.oblast || 'Ostalo';
    
    eventDetailsDiv.innerHTML = `
        <div style="background: #f8fafc; border-radius: 12px; padding: 20px; margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
                <span style="font-size: 2rem;">${icon}</span>
                <div>
                    <h3 style="margin: 0; color: var(--text);">${selectedEvent.naziv || 'Bez naziva'}</h3>
                    <span class="category-badge ${categoryColors[selectedEvent.oblast_id] || 'category-1'}">${categoryName}</span>
                </div>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 14px; color: var(--muted);">
                <div><strong>Datum:</strong> ${formatDate(selectedEvent.datum_odrzavanja || selectedEvent.datum)}</div>
                <div><strong>Vreme:</strong> ${selectedEvent.vreme_odrzavanja || 'Nije određeno'}</div>
                <div><strong>Lokacija:</strong> ${selectedEvent.lokacija || 'Nije određeno'}</div>
                <div><strong>Kapacitet:</strong> ${selectedEvent.kapacitet || 'Neograničeno'}</div>
            </div>
            ${selectedEvent.opis ? `<p style="margin-top: 12px; color: var(--muted);">${selectedEvent.opis}</p>` : ''}
        </div>
    `;
    
    modal.style.display = 'block';
}

// Zatvori modal za potvrdu
function closeRegistrationModal() {
    const modal = document.getElementById('registrationModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Potvrdi prijavu i sačuvaj u bazu - ISPRAVLJENA VERZIJA
async function confirmRegistration() {
    if (!selectedEvent || !currentUser) return;
    
    try {
        console.log('Prijavljujem korisnika', currentUser.email, 'za događaj', selectedEvent.id);
        
        // SAČUVAJ PRIJAVU U FIREBASE
        const docRef = await addDoc(collection(db, 'prijave'), {
            korisnik_id: currentUser.uid,
            korisnik_email: currentUser.email,
            dogadjaj_id: selectedEvent.id,
            dogadjaj_naziv: selectedEvent.naziv,
            datum_prijave: new Date(),
            status: 'potvrdjena'
        });
        
        console.log('Prijava uspešno sačuvana sa ID:', docRef.id);
        
        // Zatvori modal za potvrdu
        closeRegistrationModal();
        
        // Generiši i preuzmi potvrdu
        generateAndDownloadPDF();
        
        // Otvori modal sa uspešnom porukom
        openSuccessModal();
        
    } catch (error) {
        console.error('Greška pri prijavi za događaj:', error);
        console.error('Error details:', error);
        alert('Greška pri prijavi za događaj: ' + error.message);
    }
}

// Generiši i preuzmi potvrdu
function generateAndDownloadPDF() {
    if (!selectedEvent || !currentUser) return;
    
    const registrationDate = new Date().toLocaleDateString('sr-RS');
    const eventDate = formatDate(selectedEvent.datum_odrzavanja || selectedEvent.datum);
    
    const pdfContent = `
POTVRDA O PRIJAVI ZA DOGAĐAJ

================================================

Korisnik: ${currentUser.email}
Događaj: ${selectedEvent.naziv}
Kategorija: ${categoryNames[selectedEvent.oblast_id] || 'Ostalo'}
Lokacija: ${selectedEvent.lokacija}
Datum događaja: ${eventDate}
Vreme: ${selectedEvent.vreme_odrzavanja || 'Nije određeno'}
Datum prijave: ${registrationDate}

================================================

VAŽNO OBAVEŠTENJE:
Molimo vas da dođete 30 minuta pre zakazanog 
vremena događaja. Ovo će vam omogućiti da se 
registrujete i pripremite za događaj.

================================================

Ova potvrda služi kao dokaz vaše prijave.
Molimo sačuvajte je i ponesete na događaj.

Kontakt za dodatne informacije:
${selectedEvent.kontakt || 'rukasolidarnosti@gmail.com'}
    `;
    
    const blob = new Blob([pdfContent], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Potvrda_${selectedEvent.naziv.replace(/\s+/g, '_')}_${registrationDate.replace(/\./g, '-')}.txt`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    
    console.log('Potvrda generisana i preuzeta');
}

// Otvori modal sa uspešnom porukom
function openSuccessModal() {
    const modal = document.getElementById('successModal');
    const eventDetailsDiv = document.getElementById('successEventDetails');
    
    if (!modal || !eventDetailsDiv || !selectedEvent) return;
    
    const icon = categoryIcons[selectedEvent.oblast_id] || '📅';
    const categoryName = categoryNames[selectedEvent.oblast_id] || selectedEvent.oblast || 'Ostalo';
    
    eventDetailsDiv.innerHTML = `
        <div style="background: #f0f9ff; border: 1px solid #0ea5e9; border-radius: 12px; padding: 20px; margin-bottom: 20px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 15px;">
                <span style="font-size: 2rem;">${icon}</span>
                <div>
                    <h3 style="margin: 0; color: var(--text);">${selectedEvent.naziv || 'Bez naziva'}</h3>
                    <span class="category-badge ${categoryColors[selectedEvent.oblast_id] || 'category-1'}">${categoryName}</span>
                </div>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 14px; color: var(--text); margin-bottom: 15px;">
                <div><strong>Datum:</strong> ${formatDate(selectedEvent.datum_odrzavanja || selectedEvent.datum)}</div>
                <div><strong>Vreme:</strong> ${selectedEvent.vreme_odrzavanja || 'Nije određeno'}</div>
                <div><strong>Lokacija:</strong> ${selectedEvent.lokacija || 'Nije određeno'}</div>
            </div>
        </div>
    `;
    
    // Podesavanja za modal da se vidi ceo
    modal.style.display = 'block';
    modal.style.paddingBottom = '60px';
    
    // Dodaj scroll mogućnost ako je potrebno
    const modalContent = modal.querySelector('.modal-content');
    if (modalContent) {
        modalContent.style.maxHeight = '90vh';
        modalContent.style.overflowY = 'auto';
        modalContent.style.margin = '2% auto 60px auto';
    }
    
    // Skroluj na vrh modal-a
    modal.scrollTop = 0;
}

// Zatvori modal sa uspešnom porukom
function closeSuccessModal() {
    const modal = document.getElementById('successModal');
    if (modal) {
        modal.style.display = 'none';
    }
    selectedEvent = null;
}

// Filtriranje događaja
function filterEvents(category) {
    const filterButtons = document.querySelectorAll('.btn-filter');
    
    filterButtons.forEach(btn => btn.classList.remove('active'));
    
    const clickedButton = document.querySelector(`[data-category="${category}"]`);
    if (clickedButton) {
        clickedButton.classList.add('active');
    }
    
    if (category === 'sve') {
        filteredEvents = [...allEvents];
    } else {
        const oblastId = filterMapping[category];
        if (oblastId) {
            filteredEvents = allEvents.filter(event => event.oblast_id === oblastId);
        } else {
            filteredEvents = [...allEvents];
        }
    }
    
    renderEvents();
}

// Prikaži grešku
function showError(message) {
    const eventsGrid = document.getElementById('eventsGrid');
    if (eventsGrid) {
        eventsGrid.innerHTML = `
            <div class="error-message">
                <h3>Ups! Nešto je pošlo po zlu</h3>
                <p>${message}</p>
                <button onclick="loadEvents()" class="event-btn">Pokušaj ponovo</button>
            </div>
        `;
    }
}

// Event listeneri
document.addEventListener('DOMContentLoaded', () => {
    const filterButtons = document.querySelectorAll('.btn-filter');
    filterButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            const category = e.target.dataset.category;
            filterEvents(category);
        });
    });

    const registrationModal = document.getElementById('registrationModal');
    const successModal = document.getElementById('successModal');
    
    const closeModalBtn = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelRegistration');
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeRegistrationModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeRegistrationModal);
    
    const confirmBtn = document.getElementById('confirmRegistration');
    if (confirmBtn) confirmBtn.addEventListener('click', confirmRegistration);
    
    const closeSuccessModalBtn = document.getElementById('closeSuccessModal');
    const closeSuccessBtnBtn = document.getElementById('closeSuccessBtn');
    if (closeSuccessModalBtn) closeSuccessModalBtn.addEventListener('click', closeSuccessModal);
    if (closeSuccessBtnBtn) closeSuccessBtnBtn.addEventListener('click', closeSuccessModal);
    
    window.addEventListener('click', (e) => {
        if (e.target === registrationModal) {
            closeRegistrationModal();
        }
        if (e.target === successModal) {
            closeSuccessModal();
        }
    });
});

// Globalne funkcije
window.registerForEvent = registerForEvent;
window.filterEvents = filterEvents;

// Logout funkcionalnost
window.logout = async function() {
    try {
        await signOut(auth);
        window.location.href = '../htmlcssjs/login.html';
    } catch (error) {
        console.error('Greška pri odjavi:', error);
    }
};