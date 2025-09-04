import { auth, db } from './firebase-config.js';
import { createUserWithEmailAndPassword } 
  from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";
import { doc, setDoc, serverTimestamp } 
  from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

const form = document.getElementById('registrationForm');

form?.addEventListener('submit', async (e) => {
  e.preventDefault();

  const ime = document.getElementById('ime').value.trim();
  const prezime = document.getElementById('prezime').value.trim();
  const telefon = document.getElementById('telefon').value.trim();
  const email = document.getElementById('email').value.trim();
  const pass = document.getElementById('lozinka').value;
  const pass2 = document.getElementById('potvrdaLozinke').value;

  if (pass !== pass2) {
    alert('Lozinke se ne poklapaju.');
    return;
  }

  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, pass);

    // upiši profil u Firestore (opciono)
   await setDoc(doc(db, "korisnici", user.uid), {
    uid: user.uid,
    email,
    ime,
    prezime,
    telefon,
    createdAt: serverTimestamp()
    });

    alert('Uspešna registracija: ' + email);
    window.location.href = 'login.html';
  } catch (err) {
    console.error(err);
    alert('Greška: ' + (err.message || err));
  }
});
