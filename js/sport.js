// sport.js
import { db } from './firebase-config.js';
import {
   collection, query, where, orderBy, getDocs
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

const eventsContainer = document.getElementById('eventsContainer');

// Helper za formatiranje datuma/vremena iz Firestore Timestamp-a
function formatDate(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('sr-RS', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function renderEventCard(ev) {
  return `
    <article class="card">
      <div class="badge">${ev.lokacija || ''} • ${formatDate(ev.datum_odrzavanja)}</div>
      <h3>${ev.naziv || ''}</h3>
      <p class="muted">${ev.opis || ''}</p>
      <div class="card__meta">
        ${ev.vreme_odrzavanja ? `<span>Početak: ${ev.vreme_odrzavanja}</span>` : ''}
        ${ev.oblast ? `<span>${ev.oblast}</span>` : ''}
      </div>
    </article>
  `;
}

async function loadSportEvents() {
  try {
    // Očisti "Učitavamo..." poruku
    eventsContainer.innerHTML = '<div class="loading-message"><p>Učitavamo...</p></div>';
   
    // Napravi upit za sport (oblast_id = 5)
    const q = query(
      collection(db, 'dogadjaji'),
      where('oblast_id', '==', 5),
      orderBy('datum', 'asc')
    );
   
    const snap = await getDocs(q);
    if (snap.empty) {
      eventsContainer.innerHTML = `
        <p class="no-events">Trenutno nema dostupnih događaja u ovoj kategoriji.</p>
        <p class="check-back">Proverite uskoro ponovo.</p>
      `;
      return;
    }
   
    // Render
    const items = [];
    snap.forEach(doc => {
      const data = doc.data();
      items.push({ _id: doc.id, ...data });
    });
   
    eventsContainer.innerHTML = `
      <div class="grid grid--cards">
        ${items.map(renderEventCard).join('')}
      </div>
    `;
   
    // (opciono) veži klik na "Prijavi se"
    eventsContainer.querySelectorAll('.btn[data-id]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.getAttribute('data-id');
        alert('Ovde vežeš funkciju prijave za događaj id=' + id);
        // npr. pozovi DatabaseService.registerForEvent(id, auth.currentUser.uid)
      });
    });
   
  } catch (err) {
    console.error(err);
    eventsContainer.innerHTML = `
      <p class="no-events">Greška pri učitavanju događaja.</p>
      <pre class="muted" style="white-space:pre-wrap">${err.message || err}</pre>
    `;
  }
}

// Hamburger menu funkcionalnost
function initializeHamburgerMenu() {
    const hamburger = document.getElementById('hamburger');
    const mobileMenu = document.getElementById('mobileMenu');
    
    if (!hamburger || !mobileMenu) return;

    hamburger.addEventListener('click', () => {
        const isExpanded = hamburger.getAttribute('aria-expanded') === 'true';
        
        hamburger.setAttribute('aria-expanded', !isExpanded);
        hamburger.classList.toggle('active');
        
        if (isExpanded) {
            mobileMenu.hidden = true;
        } else {
            mobileMenu.hidden = false;
        }
    });

    // Zatvori meni kada se klikne na link
    const mobileLinks = mobileMenu.querySelectorAll('.mobile__link, .mobile__btn');
    mobileLinks.forEach(link => {
        link.addEventListener('click', () => {
            hamburger.setAttribute('aria-expanded', 'false');
            hamburger.classList.remove('active');
            mobileMenu.hidden = true;
        });
    });

    // Zatvori meni kada se klikne van njega
    document.addEventListener('click', (e) => {
        if (!hamburger.contains(e.target) && !mobileMenu.contains(e.target)) {
            hamburger.setAttribute('aria-expanded', 'false');
            hamburger.classList.remove('active');
            mobileMenu.hidden = true;
        }
    });
}

// Galerija/Slider funkcionalnost
function initializeSlider() {
    const galleryTrack = document.getElementById('galleryTrack');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const indicatorsContainer = document.getElementById('galleryIndicators');
    
    if (!galleryTrack || !prevBtn || !nextBtn || !indicatorsContainer) {
        console.error('Slider elementi nisu pronađeni');
        return;
    }

    const slides = galleryTrack.querySelectorAll('.gallery-slide');
    const totalSlides = slides.length;
    let currentSlide = 0;

    // Debug - proverava da li su slike učitane
    const images = galleryTrack.querySelectorAll('.gallery-slide img');
    images.forEach((img, index) => {
        img.onload = () => console.log(`Sport slika ${index + 1} uspešno učitana: ${img.src}`);
        img.onerror = () => console.error(`GREŠKA pri učitavanju sport slike ${index + 1}: ${img.src}`);
    });

    // Kreiraj indikatore
    function createIndicators() {
        indicatorsContainer.innerHTML = '';
        for (let i = 0; i < totalSlides; i++) {
            const indicator = document.createElement('button');
            indicator.className = `indicator ${i === 0 ? 'active' : ''}`;
            indicator.setAttribute('data-slide', i);
            indicator.setAttribute('aria-label', `Idi na sliku ${i + 1}`);
            indicator.addEventListener('click', () => goToSlide(i));
            indicatorsContainer.appendChild(indicator);
        }
    }

    // Ažuriraj slider poziciju
    function updateSlider() {
        const translateX = -currentSlide * 100;
        galleryTrack.style.transform = `translateX(${translateX}%)`;
        
        // Ažuriraj indikatore
        const indicators = indicatorsContainer.querySelectorAll('.indicator');
        indicators.forEach((indicator, index) => {
            indicator.classList.toggle('active', index === currentSlide);
        });

        // Ažuriraj dugmad
        prevBtn.disabled = currentSlide === 0;
        nextBtn.disabled = currentSlide === totalSlides - 1;
    }

    // Idi na sledeću sliku
    function nextSlide() {
        currentSlide = (currentSlide + 1) % totalSlides;
        updateSlider();
    }

    // Idi na prethodnu sliku
    function prevSlide() {
        currentSlide = (currentSlide - 1 + totalSlides) % totalSlides;
        updateSlider();
    }

    // Idi na specifičnu sliku
    function goToSlide(index) {
        currentSlide = index;
        updateSlider();
    }

    // Event listeneri
    nextBtn.addEventListener('click', nextSlide);
    prevBtn.addEventListener('click', prevSlide);

    // Auto-play
    let autoplayInterval = setInterval(nextSlide, 5000);

    // Pauzira auto-play kada korisnik interaguje
    galleryTrack.addEventListener('mouseenter', () => {
        clearInterval(autoplayInterval);
    });

    galleryTrack.addEventListener('mouseleave', () => {
        autoplayInterval = setInterval(nextSlide, 5000);
    });

    // Touch/swipe podrška
    let startX = 0;
    let endX = 0;

    galleryTrack.addEventListener('touchstart', (e) => {
        startX = e.touches[0].clientX;
        clearInterval(autoplayInterval); // Pauzira auto-play na touch
    });

    galleryTrack.addEventListener('touchend', (e) => {
        endX = e.changedTouches[0].clientX;
        handleSwipe();
        autoplayInterval = setInterval(nextSlide, 5000); // Ponovno pokreni auto-play
    });

    function handleSwipe() {
        const swipeThreshold = 50;
        const diff = startX - endX;
        
        if (Math.abs(diff) > swipeThreshold) {
            if (diff > 0) {
                nextSlide();
            } else {
                prevSlide();
            }
        }
    }

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            prevSlide();
        } else if (e.key === 'ArrowRight') {
            nextSlide();
        }
    });

    // Inicijalizuj slider
    createIndicators();
    updateSlider();
}

// Inicijalizacija kada se DOM učita
document.addEventListener('DOMContentLoaded', () => {
    loadSportEvents();
    initializeSlider();
    initializeHamburgerMenu();
});

// Izvezi funkcije ako je potrebno
window.loadSportEvents = loadSportEvents;