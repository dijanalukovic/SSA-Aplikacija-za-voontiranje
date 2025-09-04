// login.js
import { auth } from './firebase-config.js';
import { signInWithEmailAndPassword, signOut, sendPasswordResetEmail, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";

const form = document.getElementById('loginForm');
const forgotLink = document.querySelector('.forgot-password');
const logoutBtn = document.getElementById('logoutBtn');

// LOGIN
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const pass = document.getElementById('lozinka').value;

  // Dodaj loading state
  const submitBtn = e.target.querySelector('.login-btn');
  const originalText = submitBtn.textContent;
  submitBtn.textContent = 'Prijavljivanje...';
  submitBtn.disabled = true;

  try {
    const { user } = await signInWithEmailAndPassword(auth, email, pass);
    console.log('Korisnik uspešno ulogovan:', user.email);
    
    // Proveri da li je admin na osnovu email-a i lozinke
    if (email === 'admin@gmail.com' && pass === '123456') {
      alert('Dobrodošao/la admin: ' + user.email);
      window.location.href = '../htmlcssjs/admin.html';
    } else {
      alert('Dobrodošao/la: ' + user.email);
      window.location.href = '../htmlcssjs/events.html';
    }
    
  } catch (err) {
    console.error('Greška pri prijavi:', err);
    
    // Prikaži lakše razumljivu grešku
    let errorMessage = 'Neispravni podaci za prijavu.';
    
    if (err.code === 'auth/user-not-found') {
      errorMessage = 'Korisnik sa ovim email-om ne postoji.';
    } else if (err.code === 'auth/wrong-password') {
      errorMessage = 'Neispravna lozinka.';
    } else if (err.code === 'auth/invalid-email') {
      errorMessage = 'Neispravna email adresa.';
    } else if (err.code === 'auth/user-disabled') {
      errorMessage = 'Nalog je onemogućen.';
    } else if (err.code === 'auth/too-many-requests') {
      errorMessage = 'Previše neuspešnih pokušaja. Pokušajte kasnije.';
    }
    
    alert('Greška: ' + errorMessage);
  } finally {
    // Vrati dugme u normalno stanje
    submitBtn.textContent = originalText;
    submitBtn.disabled = false;
  }
});

// RESET LOZINKE
forgotLink?.addEventListener('click', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  if (!email) {
    alert('Unesi email pa klikni na "Zaboravili ste lozinku?"');
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    alert('Poslali smo ti email za reset lozinke. Proveri inbox i spam folder.');
  } catch (err) {
    console.error(err);
    let errorMessage = 'Greška pri slanju email-a.';
    
    if (err.code === 'auth/user-not-found') {
      errorMessage = 'Korisnik sa ovim email-om ne postoji.';
    } else if (err.code === 'auth/invalid-email') {
      errorMessage = 'Neispravna email adresa.';
    }
    
    alert('Greška: ' + errorMessage);
  }
});

// LOGOUT (ako imaš dugme negde u navigaciji)
logoutBtn?.addEventListener('click', async () => {
  try {
    await signOut(auth);
    alert('Uspešno ste se odjavili.');
    window.location.href = 'login.html';
  } catch (error) {
    console.error('Greška pri odjavi:', error);
    alert('Greška pri odjavi.');
  }
});

// Pratimo stanje autentifikacije - SAMO za debug
onAuthStateChanged(auth, (user) => {
  if (user) {
    console.log('Auth: ulogovan/a (' + user.email + ')');
  } else {
    console.log('Auth: nije ulogovan/a');
  }
});