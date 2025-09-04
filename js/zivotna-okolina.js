// zivotna-okolina.js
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

async function loadZivotnaOkolinaEvents() {
  try {
    // Očisti "Učitavamo..." poruku
    eventsContainer.innerHTML = '<div class="loading-message"><p>Učitavamo...</p></div>';
   
    // Napravi upit za životnu okolinu (oblast_id = 2)
    const q = query(
      collection(db, 'dogadjaji'),
      where('oblast_id', '==', 2),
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

// Slider funkcionalnost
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

    // Kreiraj indikatore
    function createIndicators() {
        indicatorsContainer.innerHTML = '';
        for (let i = 0; i < totalSlides; i++) {
            const indicator = document.createElement('button');
            indicator.className = `indicator ${i === 0 ? 'active' : ''}`;
            indicator.setAttribute('data-slide', i);
            indicator.setAttribute('aria-label', `Idi na sliku ${i + 1}`);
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
        if (currentSlide < totalSlides - 1) {
            currentSlide++;
            updateSlider();
        }
    }

    // Idi na prethodnu sliku
    function prevSlide() {
        if (currentSlide > 0) {
            currentSlide--;
            updateSlider();
        }
    }

    // Idi na specifičnu sliku
    function goToSlide(slideIndex) {
        if (slideIndex >= 0 && slideIndex < totalSlides) {
            currentSlide = slideIndex;
            updateSlider();
        }
    }

    // Event listeneri
    nextBtn.addEventListener('click', nextSlide);
    prevBtn.addEventListener('click', prevSlide);

    // Event listener za indikatore
    indicatorsContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('indicator')) {
            const slideIndex = parseInt(e.target.getAttribute('data-slide'));
            goToSlide(slideIndex);
        }
    });

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            prevSlide();
        } else if (e.key === 'ArrowRight') {
            nextSlide();
        }
    });

    // Auto-play (opcionalno - aktiviraj po potrebi)
    let autoplayInterval;
    
    function startAutoplay() {
        autoplayInterval = setInterval(() => {
            if (currentSlide < totalSlides - 1) {
                nextSlide();
            } else {
                currentSlide = 0;
                updateSlider();
            }
        }, 5000); // Menja sliku svakih 5 sekundi
    }

    function stopAutoplay() {
        if (autoplayInterval) {
            clearInterval(autoplayInterval);
            autoplayInterval = null;
        }
    }

    // Pauzira auto-play kada korisnik interaguje
    galleryTrack.addEventListener('mouseenter', stopAutoplay);
    galleryTrack.addEventListener('mouseleave', startAutoplay);
    
    prevBtn.addEventListener('click', stopAutoplay);
    nextBtn.addEventListener('click', stopAutoplay);

    // Inicijalizuj slider
    createIndicators();
    updateSlider();
    
    // Pokreni auto-play (ukloni ovu liniju ako ne želiš automatsko prebacivanje)
    // startAutoplay();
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

// Touch/swipe support za slider na mobilnim uređajima
function addTouchSupport() {
    const galleryTrack = document.getElementById('galleryTrack');
    if (!galleryTrack) return;

    let touchStartX = 0;
    let touchEndX = 0;

    galleryTrack.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
    });

    galleryTrack.addEventListener('touchend', (e) => {
        touchEndX = e.changedTouches[0].screenX;
        handleSwipe();
    });

    function handleSwipe() {
        const swipeThreshold = 50; // minimalna distanca za swipe
        const diff = touchStartX - touchEndX;

        if (Math.abs(diff) > swipeThreshold) {
            if (diff > 0) {
                // Swipe left - next slide
                document.getElementById('nextBtn')?.click();
            } else {
                // Swipe right - previous slide
                document.getElementById('prevBtn')?.click();
            }
        }
    }
}

// Inicijalizacija kada se DOM učita
document.addEventListener('DOMContentLoaded', () => {
    loadZivotnaOkolinaEvents();
    initializeSlider();
    initializeHamburgerMenu();
    addTouchSupport();
});

// Izvezi funkcije ako je potrebno
window.loadZivotnaOkolinaEvents = loadZivotnaOkolinaEvents;