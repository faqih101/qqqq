import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInWithCustomToken, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, collection, onSnapshot, doc, addDoc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

/* ─── Default Fallback Data (Akan dimasukkan ke database jika kosong) ─── */
const defaultProducts = [
  { colorId: "gayo", name: "Sumatra Gayo", origin: "Aceh Tengah, Sumatra", description: "Kopi single origin dengan notes rempah, dark chocolate, dan low acidity. Body yang tebal khas Sumatra.", roastLevel: "Medium-Dark", notes: "Dark Chocolate, Rempah, Earthy" },
  { colorId: "flores", name: "Flores Bajawa", origin: "Ngada, Flores", description: "Karakteristik floral, karamel, dan sedikit nutty. Aroma yang sangat wangi dengan acidity medium.", roastLevel: "Medium", notes: "Floral, Karamel, Nutty" },
  { colorId: "temanggung", name: "Robusta Temanggung", origin: "Temanggung, Jawa Tengah", description: "Robusta premium dengan notes tembakau dan dark cocoa. Sangat cocok untuk es kopi susu.", roastLevel: "Dark", notes: "Tembakau, Dark Cocoa, Bold" },
  { colorId: "toraja", name: "Toraja Sapan", origin: "Toraja Utara, Sulawesi", description: "Profil rasa yang kompleks dengan notes dried fruit, dark berry, dan finish yang panjang. Iconic.", roastLevel: "Medium", notes: "Dried Fruit, Dark Berry, Winey" },
  { colorId: "java", name: "Java Preanger", origin: "Pengalengan, Jawa Barat", description: "Arabika Java klasik dengan body sedang, notes caramel, citrus ringan, dan acidity yang cerah.", roastLevel: "Light", notes: "Caramel, Citrus, Clean" },
  { colorId: "bali", name: "Bali Kintamani", origin: "Kintamani, Bali", description: "Ditanam di lereng Gunung Batur. Citrus yang cerah, body ringan, dan aroma bunga yang khas.", roastLevel: "Light", notes: "Citrus, Floral, Bright" }
];

const defaultTestimonials = [
  { name: "Budi Santoso", location: "Bintaro, Tansel", rating: 5, review: "Kopi Gayo-nya luar biasa! Body-nya tebal, aromanya mantap. Sudah langganan sejak 2020 dan nggak pernah kecewa. Roasting-nya konsisten dan selalu fresh.", date: "2 minggu lalu" },
  { name: "Hendra Wijaya", location: "Serpong, Tansel", rating: 5, review: "Beli Flores Bajawa untuk pour over di rumah. Aromanya floral banget, acidity-nya pas. Kedai kopi langganan saya selalu stok Djaloe. Highly recommended!", date: "1 bulan lalu" },
  { name: "Siti Rahayu", location: "Pondok Aren, Tansel", rating: 5, review: "Pesen Toraja Sapan, langsung jatuh cinta. Notes dark berry-nya unik banget. Packaging rapi, pengiriman cepat. Djaloe Coffee memang beda kualitasnya!", date: "3 minggu lalu" }
];

/* ─── Firebase Setup ─── */
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

let user = null;
let products = [];
let testimonials = [];

// Custom Admin Logic (Login Auth Front-End)
window.isAdmin = false;

function checkAuthStatus() {
  const status = sessionStorage.getItem('djaloe_auth');
  if (status === 'admin') {
    window.isAdmin = true;
    closeLogin();
  } else if (status === 'guest') {
    window.isAdmin = false;
    closeLogin();
  }
}

window.handleLogin = function() {
  const userVal = document.getElementById('loginUser').value;
  const passVal = document.getElementById('loginPass').value;
  if (userVal === 'admindjaloe123' && passVal === 'djaloeroastery123') {
    sessionStorage.setItem('djaloe_auth', 'admin');
    window.isAdmin = true;
    closeLogin();
  } else {
    document.getElementById('loginError').innerText = 'Username atau password salah!';
  }
};

window.handleGuest = function() {
  sessionStorage.setItem('djaloe_auth', 'guest');
  window.isAdmin = false;
  closeLogin();
};

function closeLogin() {
  document.body.classList.remove('locked');
  document.getElementById('loginOverlay').classList.remove('active');
  
  // Sembunyikan tombol CMS di footer jika bukan admin
  const adminBtn = document.querySelector('.admin-link');
  if (adminBtn) {
    adminBtn.style.display = window.isAdmin ? 'inline-block' : 'none';
  }
}

// Auth Initialization
async function initAuth() {
  if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
    await signInWithCustomToken(auth, __initial_auth_token);
  } else {
    await signInAnonymously(auth);
  }
}

initAuth();
onAuthStateChanged(auth, (u) => {
  user = u;
  if (user) {
    loadDataFromCMS();
  }
});

/* ─── Data Synchronisation (Real-time CMS) ─── */
function loadDataFromCMS() {
  const prodRef = collection(db, 'artifacts', appId, 'public', 'data', 'products');
  const testiRef = collection(db, 'artifacts', appId, 'public', 'data', 'testimonials');

  // Sync Products
  onSnapshot(prodRef, (snapshot) => {
    if (snapshot.empty && products.length === 0) {
      // Seed initial products data
      defaultProducts.forEach(async (p) => { await addDoc(prodRef, p); });
    } else {
      products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      renderProducts();
      renderCmsProducts(); // Update admin panel if open
    }
  }, (err) => console.error("Firebase Error: ", err));

  // Sync Testimonials
  onSnapshot(testiRef, (snapshot) => {
    if (snapshot.empty && testimonials.length === 0) {
      // Seed initial testimonials data
      defaultTestimonials.forEach(async (t) => { await addDoc(testiRef, t); });
    } else {
      testimonials = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      renderTestimonials();
      renderCmsTestimonials(); // Update admin panel if open
    }
  }, (err) => console.error("Firebase Error: ", err));
}

/* ─── Front-End Rendering Functions ─── */
function getRoastClass(level) {
  const map = { 'Light': 'roast-light', 'Medium': 'roast-medium', 'Medium-Dark': 'roast-medium-dark', 'Dark': 'roast-dark' };
  return map[level] || 'roast-medium';
}

function renderProducts() {
  const grid = document.getElementById('productsGrid');
  if (!grid) return;
  if (products.length === 0) {
    grid.innerHTML = '<div id="loadingMsg">Memuat data...</div>';
    return;
  }

  grid.innerHTML = products.map((p, idx) => {
    const bgClass = p.colorId ? `bg-${p.colorId}` : 'bg-default';
    const notesArray = p.notes ? p.notes.split(',').map(n => n.trim()) : [];
    return `
      <div class="product-card scroll-card visible" style="opacity: 1; transform: none;" data-delay="${idx * 0.1}">
        <div class="product-img ${bgClass}">
          <div class="product-vignette"></div>
          <div class="product-number">No.${String(idx + 1).padStart(2, '0')}</div>
          <div class="product-roast-badge ${getRoastClass(p.roastLevel)}">${p.roastLevel}</div>
          <span class="product-icon">☕</span>
          <div class="product-origin-label">${p.origin}</div>
        </div>
        <div class="product-info">
          <div class="product-origin-tag">${p.origin}</div>
          <h4 class="product-name">${p.name}</h4>
          <p class="product-desc">${p.description}</p>
          <div class="product-notes">
            ${notesArray.map(n => `<span class="product-note">${n}</span>`).join('')}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function renderStars(n) {
  return Array.from({ length: 5 }, (_, i) => `
    <svg class="${i < n ? 'star-filled' : 'star-empty'}" width="14" height="14" viewBox="0 0 24 24">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
    </svg>
  `).join('');
}

function renderTestimonials() {
  const grid = document.getElementById('testimonialsGrid');
  if (!grid) return;
  grid.innerHTML = testimonials.map((t, i) => {
    const initial = t.name ? t.name.charAt(0).toUpperCase() : '?';
    return `
      <div class="testimonial-card vintage-frame scroll-card visible" style="opacity: 1; transform: none;" data-delay="${i * 0.07}">
        <div class="testimonial-quote">"</div>
        <p class="testimonial-text">${t.review}</p>
        <div class="testimonial-footer">
          <div class="testimonial-author">
            <div class="author-avatar">${initial}</div>
            <div>
              <div class="author-name">${t.name}</div>
              <div class="author-loc">${t.location}</div>
            </div>
          </div>
          <div class="testimonial-stars">${renderStars(t.rating)}</div>
        </div>
        <div class="testimonial-date">${t.date} · Google Maps</div>
      </div>
    `;
  }).join('');
}

/* ─── UI Interactivity Functions ─── */
window.scrollToSection = function(id) {
  const mobileMenu = document.getElementById('mobileMenu');
  if (mobileMenu) mobileMenu.classList.remove('open');
  if (id === 'top') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }
};

let isDark = false;
window.toggleTheme = function() {
  isDark = !isDark;
  document.documentElement.classList.toggle('dark', isDark);
  const moon = document.getElementById('iconMoon');
  const sun = document.getElementById('iconSun');
  if (moon) moon.style.display = isDark ? 'none' : 'block';
  if (sun)  sun.style.display  = isDark ? 'block' : 'none';
};

window.toggleMobileMenu = function() {
  const menu = document.getElementById('mobileMenu');
  if(menu) menu.classList.toggle('open');
};

window.addEventListener('scroll', () => {
  const navbar = document.getElementById('navbar');
  if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 60);
});

function setYear() {
  const el = document.getElementById('year');
  if (el) el.textContent = new Date().getFullYear();
}

document.addEventListener('DOMContentLoaded', () => {
  checkAuthStatus(); // Cek status login saat pertama kali halaman di-load
  setYear();
  // Scroll observer
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        setTimeout(() => { entry.target.classList.add('visible'); }, parseFloat(entry.target.dataset.delay || 0) * 1000);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '-50px 0px' });
  document.querySelectorAll('.scroll-fade, .scroll-fade-alt, .fade-up').forEach(el => observer.observe(el));
});

/* ═══════════════════════════════════════════════
   CMS / PANEL ADMIN LOGIC
   ═══════════════════════════════════════════════ */
window.openCms = function() { 
  if (!window.isAdmin) return; // Cegah guest yang mencoba membuka lewat console
  document.getElementById('cmsOverlay').classList.add('active'); 
  renderCmsProducts(); 
};
window.closeCms = function() { document.getElementById('cmsOverlay').classList.remove('active'); };

window.switchTab = function(tab) {
  document.getElementById('tabProducts').classList.remove('active');
  document.getElementById('tabTestimonials').classList.remove('active');
  document.getElementById('cmsProductsView').style.display = 'none';
  document.getElementById('cmsTestimonialsView').style.display = 'none';
  
  if(tab === 'products') {
    document.getElementById('tabProducts').classList.add('active');
    document.getElementById('cmsProductsView').style.display = 'block';
    renderCmsProducts();
  } else {
    document.getElementById('tabTestimonials').classList.add('active');
    document.getElementById('cmsTestimonialsView').style.display = 'block';
    renderCmsTestimonials();
  }
};

/* --- CMS Products --- */
function renderCmsProducts() {
  const list = document.getElementById('cmsProductsList');
  if(!list) return;
  list.innerHTML = products.map(p => `
    <div class="cms-item">
      <div class="cms-item-info">
        <strong>${p.name}</strong>
        <span>${p.origin} • ${p.roastLevel}</span>
      </div>
      <div class="cms-actions">
        <button class="cms-btn btn-edit" onclick="window.editProduct('${p.id}')">Edit</button>
        <button class="cms-btn btn-delete" onclick="window.deleteProduct('${p.id}')">Hapus</button>
      </div>
    </div>
  `).join('');
}

window.showProductForm = function() {
  document.getElementById('cmsProductsList').style.display = 'none';
  document.getElementById('cmsProductForm').classList.add('active');
  document.querySelector('#cmsProductsView .btn-add').style.display = 'none';
  
  // Clear form
  document.getElementById('prodFormTitle').innerText = "Tambah Produk Baru";
  document.getElementById('prodId').value = "";
  document.getElementById('prodName').value = "";
  document.getElementById('prodOrigin').value = "";
  document.getElementById('prodRoast').value = "Medium";
  document.getElementById('prodDesc').value = "";
  document.getElementById('prodNotes').value = "";
};

window.hideProductForm = function() {
  document.getElementById('cmsProductsList').style.display = 'flex';
  document.getElementById('cmsProductForm').classList.remove('active');
  document.querySelector('#cmsProductsView .btn-add').style.display = 'block';
};

window.editProduct = function(id) {
  const p = products.find(x => x.id === id);
  if(!p) return;
  window.showProductForm();
  document.getElementById('prodFormTitle').innerText = "Edit Produk";
  document.getElementById('prodId').value = p.id;
  document.getElementById('prodName').value = p.name || '';
  document.getElementById('prodOrigin').value = p.origin || '';
  document.getElementById('prodRoast').value = p.roastLevel || 'Medium';
  document.getElementById('prodDesc').value = p.description || '';
  document.getElementById('prodNotes').value = p.notes || '';
};

window.saveProduct = async function() {
  if(!user || !window.isAdmin) return;
  const id = document.getElementById('prodId').value;
  const data = {
    name: document.getElementById('prodName').value,
    origin: document.getElementById('prodOrigin').value,
    roastLevel: document.getElementById('prodRoast').value,
    description: document.getElementById('prodDesc').value,
    notes: document.getElementById('prodNotes').value,
    colorId: id ? (products.find(x=>x.id===id).colorId || 'default') : 'default' 
  };

  try {
    if(id) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', id), data);
    } else {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'products'), data);
    }
    window.hideProductForm();
  } catch (e) { console.error("Error saving product: ", e); }
};

window.deleteProduct = async function(id) {
  if(!user || !window.isAdmin) return;
  // In a real app we would use confirm(), but skipping to respect environment rules
  try {
    await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'products', id));
  } catch (e) { console.error("Error deleting product", e); }
};

/* --- CMS Testimonials --- */
function renderCmsTestimonials() {
  const list = document.getElementById('cmsTestimonialsList');
  if(!list) return;
  list.innerHTML = testimonials.map(t => `
    <div class="cms-item">
      <div class="cms-item-info">
        <strong>${t.name} ⭐${t.rating}</strong>
        <span>"${t.review.substring(0, 40)}..."</span>
      </div>
      <div class="cms-actions">
        <button class="cms-btn btn-edit" onclick="window.editTesti('${t.id}')">Edit</button>
        <button class="cms-btn btn-delete" onclick="window.deleteTesti('${t.id}')">Hapus</button>
      </div>
    </div>
  `).join('');
}

window.showTestiForm = function() {
  document.getElementById('cmsTestimonialsList').style.display = 'none';
  document.getElementById('cmsTestiForm').classList.add('active');
  document.querySelector('#cmsTestimonialsView .btn-add').style.display = 'none';
  
  document.getElementById('testiFormTitle').innerText = "Tambah Review";
  document.getElementById('testiId').value = "";
  document.getElementById('testiName').value = "";
  document.getElementById('testiLocation').value = "";
  document.getElementById('testiRating').value = "5";
  document.getElementById('testiDate').value = "";
  document.getElementById('testiReview').value = "";
};

window.hideTestiForm = function() {
  document.getElementById('cmsTestimonialsList').style.display = 'flex';
  document.getElementById('cmsTestiForm').classList.remove('active');
  document.querySelector('#cmsTestimonialsView .btn-add').style.display = 'block';
};

window.editTesti = function(id) {
  const t = testimonials.find(x => x.id === id);
  if(!t) return;
  window.showTestiForm();
  document.getElementById('testiFormTitle').innerText = "Edit Review";
  document.getElementById('testiId').value = t.id;
  document.getElementById('testiName').value = t.name || '';
  document.getElementById('testiLocation').value = t.location || '';
  document.getElementById('testiRating').value = t.rating || 5;
  document.getElementById('testiDate').value = t.date || '';
  document.getElementById('testiReview').value = t.review || '';
};

window.saveTesti = async function() {
  if(!user || !window.isAdmin) return;
  const id = document.getElementById('testiId').value;
  const data = {
    name: document.getElementById('testiName').value,
    location: document.getElementById('testiLocation').value,
    rating: parseInt(document.getElementById('testiRating').value) || 5,
    date: document.getElementById('testiDate').value,
    review: document.getElementById('testiReview').value
  };

  try {
    if(id) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'testimonials', id), data);
    } else {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'testimonials'), data);
    }
    window.hideTestiForm();
  } catch (e) { console.error("Error saving testimonial: ", e); }
};

window.deleteTesti = async function(id) {
  if(!user || !window.isAdmin) return;
  try {
    await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'testimonials', id));
  } catch (e) { console.error("Error deleting testimonial", e); }
};