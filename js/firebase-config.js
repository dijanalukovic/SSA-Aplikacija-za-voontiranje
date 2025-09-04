import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.3/firebase-app.js";
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    query, 
    where, 
    orderBy, 
    Timestamp 
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCJz05tu-_rB-a0Y2dMSqHLGsXu2ItMagU",
  authDomain: "volontiranje-332a4.firebaseapp.com",
  projectId: "volontiranje-332a4",
  storageBucket: "volontiranje-332a4.appspot.com",
  messagingSenderId: "271333390354",
  appId: "1:271333390354:web:6e797df7cd43718e2740cb",
  measurementId: "G-55YX7QS1J4"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Database Service klasa
class DatabaseService {
    
    // Registracija korisnika
    static async registerUser(userData) {
        try {
            const userCredential = await createUserWithEmailAndPassword(
                auth, 
                userData.email, 
                userData.lozinka
            );
            
            // Dodaj dodatne podatke u Firestore
            await addDoc(collection(db, 'korisnici'), {
                uid: userCredential.user.uid,
                email: userData.email,
                ime: userData.ime,
                prezime: userData.prezime,
                telefon: userData.telefon,
                datum_registracije: Timestamp.now()
            });
            
            return { success: true, data: userCredential };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    // Prijava korisnika
    static async loginUser(email, password) {
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            return { success: true, data: userCredential };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    // Odjava korisnika
    static async logoutUser() {
        try {
            await signOut(auth);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    // Dobijanje događaja po kategoriji
    static async getEventsByCategory(categoryId) {
        try {
            const q = query(
                collection(db, 'dogadjaji'),
                where('oblast_id', '==', categoryId),
                where('aktivan', '==', true),
                where('datum_odrzavanja', '>=', Timestamp.fromDate(new Date())),
                orderBy('datum_odrzavanja', 'asc')
            );
            
            const querySnapshot = await getDocs(q);
            const events = [];
            
            querySnapshot.forEach((doc) => {
                events.push({ id: doc.id, ...doc.data() });
            });
            
            return { success: true, data: events };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    // Prijava na događaj
    static async registerForEvent(eventId, userId) {
        try {
            // Proverava da li je već prijavljen
            const q = query(
                collection(db, 'prijave'),
                where('korisnik_id', '==', userId),
                where('dogadjaj_id', '==', eventId)
            );
            
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                return { success: false, error: 'Već ste prijavljeni na ovaj događaj' };
            }
            
            // Dodaj prijavu
            await addDoc(collection(db, 'prijave'), {
                korisnik_id: userId,
                dogadjaj_id: eventId,
                datum_prijave: Timestamp.now()
            });
            
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
    
    // Broj prijavljenih za događaj
    static async getEventRegistrationCount(eventId) {
        try {
            const q = query(
                collection(db, 'prijave'),
                where('dogadjaj_id', '==', eventId)
            );
            
            const querySnapshot = await getDocs(q);
            return { success: true, count: querySnapshot.size };
        } catch (error) {
            return { success: false, error: error.message, count: 0 };
        }
    }
    
    // Dobijanje trenutnog korisnika
    static getCurrentUser() {
        return auth.currentUser;
    }
    
    // Listener za auth promene
    static onAuthStateChange(callback) {
        return onAuthStateChanged(auth, callback);
    }
    
    // Test konekcije
    static async testConnection() {
        try {
            const q = query(collection(db, 'oblasti'));
            const querySnapshot = await getDocs(q);
            const oblasti = [];
            
            querySnapshot.forEach((doc) => {
                oblasti.push({ id: doc.id, ...doc.data() });
            });
            
            return { success: true, data: oblasti };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

// Export za korišćenje u drugim fajlovima
window.DatabaseService = DatabaseService;
window.auth = auth;