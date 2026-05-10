// --- SUPABASE CONFIGURATION ---
const SUPABASE_URL = 'https://epmqtfxetstkezbyfdna.supabase.co/rest/v1/';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVwbXF0ZnhldHN0a2V6YnlmZG5hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwODkwMjAsImV4cCI6MjA5MzY2NTAyMH0.UZ0GgFIqEgdK-ifztE9VWRMpnGHLMhyU-G4HKrQ-hkE';

// Initialize Supabase Client
const supabaseClient = window.supabase.createClient(
  'https://epmqtfxetstkezbyfdna.supabase.co', // Use base URL here
  SUPABASE_ANON_KEY
);

// --- GLOBAL STATE ---
let allSpecies = [];
let mapInstance = null;
let markerGroup;

// --- DOM ELEMENTS ---
// Tabs
const navTabs = document.querySelectorAll('.nav-tab');
const tabContents = document.querySelectorAll('.tab-content');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');

// Map & Add Modal
const fabAdd = document.getElementById('fab-add');
const addModal = document.getElementById('add-modal');
const closeModal = document.getElementById('close-modal');
const btnCancel = document.getElementById('btn-cancel');
const addForm = document.getElementById('add-form');
const mapSearch = document.getElementById('map-search');
const mapFilters = document.querySelectorAll('.filter-btn');

// Form elements
const fileUpload = document.getElementById('file-upload');
const imagePreview = document.getElementById('image-preview');
const uploadPlaceholder = document.getElementById('upload-placeholder');
const inputCoords = document.getElementById('coordinates');
const btnPickMap = document.getElementById('btn-pick-map');
const btnGps = document.getElementById('btn-gps');
const mapPickOverlay = document.getElementById('map-pick-overlay');
const btnCancelPick = document.getElementById('btn-cancel-pick');
const submitSpinner = document.getElementById('submit-spinner');

// Details Modal
const detailsModal = document.getElementById('details-modal');
const closeDetails = document.getElementById('close-details');

// Gallery
const galleryGrid = document.getElementById('gallery-grid');
const galleryEmpty = document.getElementById('gallery-empty');
const gallerySearch = document.getElementById('gallery-search');
const galleryFilters = document.querySelectorAll('.g-filter-btn');

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initMap();
  loadSpeciesData();
  setupEventListeners();
});

// --- TAB NAVIGATION ---
function initTabs() {
  navTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      // Remove active from all tabs & contents
      navTabs.forEach(t => {
        t.classList.remove('border-primary', 'text-primary', 'border-l-4', 'bg-teal-50');
        if(!t.classList.contains('block')) { // Desktop tab
          t.classList.add('border-transparent', 'text-gray-500');
        } else { // Mobile tab
           t.classList.add('border-transparent', 'text-gray-500');
        }
      });
      // Add active to clicked tab
      const target = tab.getAttribute('data-target');
      
      if(!tab.classList.contains('block')) {
         tab.classList.remove('border-transparent', 'text-gray-500');
         tab.classList.add('border-b-2', 'border-primary', 'text-primary');
      } else {
         tab.classList.remove('border-transparent', 'text-gray-500');
         tab.classList.add('border-l-4', 'border-primary', 'text-primary', 'bg-teal-50');
      }

      showTab(target);

      // Close mobile menu if open
      mobileMenu.classList.add('hidden');
    });
  });

  mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.toggle('hidden');
  });
}

function showTab(tabName) {
  document.getElementById('map-section').style.display = 
    tabName === 'map-section' ? 'flex' : 'none';
  document.getElementById('gallery-section').style.display = 
    tabName === 'gallery-section' ? 'block' : 'none';
  if (tabName === 'map-section' && mapInstance) {
    mapInstance.invalidateSize();
  }
}

// --- MAP LOGIC ---
function initMap() {
  if (mapInstance !== null) return;
  // Center on Oman
  mapInstance = L.map('map').setView([21.5, 55.9], 6);
  
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    noWrap: true,
    bounds: [[-90, -180], [90, 180]]
  }).addTo(mapInstance);

  markerGroup = L.layerGroup().addTo(mapInstance);
}

function renderMapPins(speciesData) {
  markerGroup.clearLayers();
  
  speciesData.forEach(species => {
    // Determine pin color based on conservation status
    let pinClass = 'pin-threatened';
    if (species.conservation_status === 'Endangered') pinClass = 'pin-endangered';
    if (species.conservation_status === 'Extinct') pinClass = 'pin-extinct';
    if (species.conservation_status === 'Other') pinClass = 'pin-other';

    const customIcon = L.divIcon({
      className: `custom-pin ${pinClass}`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      popupAnchor: [0, -10]
    });

    const marker = L.marker([species.latitude, species.longitude], { icon: customIcon });
    
    const popupContent = `
      <div class="w-full">
        ${species.photo_url ? `<img src="${species.photo_url}" class="popup-img" alt="${species.common_name}">` : ''}
        <div class="popup-details">
          <h3 class="font-bold text-gray-900">${species.common_name}</h3>
          <p class="text-sm italic text-gray-500">${species.scientific_name}</p>
          <div class="mt-2 text-xs text-gray-600">
            <p>📍 ${species.location_name}</p>
            <p>🌿 ${species.habitat}</p>
          </div>
          <button onclick="openDetailsModal('${species.id}')" class="mt-2 w-full bg-teal-50 text-primary py-1 rounded text-xs font-semibold hover:bg-teal-100 transition-colors">View Details</button>
        </div>
      </div>
    `;

    marker.bindPopup(popupContent);
    markerGroup.addLayer(marker);
  });

  document.getElementById('species-counter').innerText = `🌿 ${allSpecies.length} Species Documented`;
}

// --- SUPABASE DATA FETCHING ---
async function loadSpeciesData() {
  document.getElementById('map-loader').style.display = 'flex';
  
  try {
    const { data, error } = await supabaseClient
      .from('species')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    
    allSpecies = data || [];
    renderMapPins(allSpecies);
    renderGallery(allSpecies);
    
  } catch (error) {
    console.error('Error fetching species:', error);
    showToast('Failed to load data. Is the Supabase setup complete?', 'error');
  } finally {
    document.getElementById('map-loader').style.display = 'none';
  }
}

// --- MODAL & FORM LOGIC ---
function setupEventListeners() {
  // Modals
  fabAdd.addEventListener('click', () => {
    addModal.classList.remove('hidden');
    addModal.classList.add('flex');
    // Change map z-index so it doesn't overlap modal backdrop
    document.getElementById('map').style.zIndex = "1";
  });
  
  const closeAddForm = () => {
    addModal.classList.add('hidden');
    addModal.classList.remove('flex');
    addForm.reset();
    imagePreview.src = "";
    imagePreview.classList.add('hidden');
    uploadPlaceholder.classList.remove('hidden');
  };

  closeModal.addEventListener('click', closeAddForm);
  btnCancel.addEventListener('click', closeAddForm);
  
  closeDetails.addEventListener('click', () => {
    detailsModal.classList.add('hidden');
    detailsModal.classList.remove('flex');
  });

  // Photo Preview
  fileUpload.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = function(e) {
        imagePreview.src = e.target.result;
        imagePreview.classList.remove('hidden');
        uploadPlaceholder.classList.add('hidden');
      }
      reader.readAsDataURL(file);
    }
  });

  // Map Picking & GPS Logic
  let isPickingLocation = false;

  btnPickMap.addEventListener('click', () => {
    isPickingLocation = true;
    addModal.classList.add('hidden');
    addModal.classList.remove('flex');
    mapPickOverlay.classList.remove('hidden');
    mapInstance.getContainer().style.cursor = 'crosshair';
  });

  btnCancelPick.addEventListener('click', () => {
    isPickingLocation = false;
    mapPickOverlay.classList.add('hidden');
    addModal.classList.remove('hidden');
    addModal.classList.add('flex');
    mapInstance.getContainer().style.cursor = '';
  });

  mapInstance.on('click', function(e) {
    if (isPickingLocation) {
      inputCoords.value = `${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}`;
      showToast('Location selected from map!', 'success');
      
      isPickingLocation = false;
      mapPickOverlay.classList.add('hidden');
      addModal.classList.remove('hidden');
      addModal.classList.add('flex');
      mapInstance.getContainer().style.cursor = '';
    }
  });

  btnGps.addEventListener('click', () => {
    if (navigator.geolocation) {
      btnGps.innerHTML = `<div class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>`;
      navigator.geolocation.getCurrentPosition(
        (position) => {
          inputCoords.value = `${position.coords.latitude.toFixed(6)}, ${position.coords.longitude.toFixed(6)}`;
          btnGps.innerHTML = `Use GPS`;
          mapInstance.setView([position.coords.latitude, position.coords.longitude], 12);
          showToast('GPS location acquired!', 'success');
        },
        (error) => {
          console.error(error);
          showToast('Failed to get GPS location. Please check permissions.', 'error');
          btnGps.innerHTML = `Use GPS`;
        }
      );
    } else {
      showToast('Geolocation is not supported by your browser.', 'error');
    }
  });

  // Form Submit
  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitSpinner.classList.remove('hidden');
    document.getElementById('btn-submit').disabled = true;

    try {
      const file = fileUpload.files[0];
      let photoUrl = '';

      if (file) {
        // Upload to bucket
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random()}.${fileExt}`;
        const filePath = `public/${fileName}`;

        const { data: uploadData, error: uploadError } = await supabaseClient.storage
          .from('species-photos')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Get public URL
        const { data: urlData } = supabaseClient.storage
          .from('species-photos')
          .getPublicUrl(filePath);
        
        photoUrl = urlData.publicUrl;
      }

      // Parse Coordinates
      if (!inputCoords.value) {
        showToast('Please pick a location on the map or use GPS.', 'error');
        submitSpinner.classList.add('hidden');
        document.getElementById('btn-submit').disabled = false;
        return;
      }
      
      const coordsParts = inputCoords.value.split(',');
      const lat = parseFloat(coordsParts[0]);
      const lng = parseFloat(coordsParts[1]);
      
      const newSpecies = {
        photo_url: photoUrl,
        common_name: document.getElementById('common-name').value,
        scientific_name: document.getElementById('scientific-name').value,
        conservation_status: document.getElementById('conservation-status').value,
        domain: document.getElementById('domain').value,
        kingdom: document.getElementById('kingdom').value,
        phylum: document.getElementById('phylum').value,
        class_name: document.getElementById('class-name').value,
        order_name: document.getElementById('order-name').value,
        family: document.getElementById('family').value,
        genus: document.getElementById('genus').value,
        species: document.getElementById('species').value,
        habitat: document.getElementById('habitat').value,
        location_name: document.getElementById('location-name').value,
        latitude: lat,
        longitude: lng,
        added_by: document.getElementById('added-by').value || 'Anonymous'
      };

      // Insert into table
      const { data, error } = await supabaseClient
        .from('species')
        .insert([newSpecies])
        .select();

      if (error) throw error;

      showToast('Species added successfully!', 'success');
      closeAddForm();
      
      // Refresh Data
      loadSpeciesData();

    } catch (error) {
      console.error(error);
      showToast(`Error: ${error.message}`, 'error');
    } finally {
      submitSpinner.classList.add('hidden');
      document.getElementById('btn-submit').disabled = false;
    }
  });

  // Map Searching & Filtering
  const filterMapData = () => {
    const query = mapSearch.value.toLowerCase();
    const activeFilter = document.querySelector('.filter-btn.active').getAttribute('data-filter');
    
    const filtered = allSpecies.filter(s => {
      const matchesSearch = s.common_name.toLowerCase().includes(query) || s.scientific_name.toLowerCase().includes(query);
      const matchesFilter = activeFilter === 'all' || s.conservation_status === activeFilter;
      return matchesSearch && matchesFilter;
    });
    
    renderMapPins(filtered);
  };

  mapSearch.addEventListener('input', filterMapData);
  
  mapFilters.forEach(btn => {
    btn.addEventListener('click', (e) => {
      mapFilters.forEach(f => f.classList.remove('active', 'ring-2', 'ring-offset-1', 'ring-primary'));
      e.target.classList.add('active', 'ring-2', 'ring-offset-1', 'ring-primary');
      filterMapData();
    });
  });

  // Gallery Searching & Filtering
  const filterGalleryData = () => {
    const query = gallerySearch.value.toLowerCase();
    const activeFilter = document.querySelector('.g-filter-btn.active').getAttribute('data-filter');
    
    const filtered = allSpecies.filter(s => {
      const matchesSearch = s.common_name.toLowerCase().includes(query) || s.scientific_name.toLowerCase().includes(query);
      const matchesFilter = activeFilter === 'all' || s.conservation_status === activeFilter;
      return matchesSearch && matchesFilter;
    });
    
    renderGallery(filtered);
  };

  gallerySearch.addEventListener('input', filterGalleryData);
  
  galleryFilters.forEach(btn => {
    btn.addEventListener('click', (e) => {
      galleryFilters.forEach(f => f.classList.remove('active', 'ring-2', 'ring-offset-1', 'ring-primary'));
      e.target.classList.add('active', 'ring-2', 'ring-offset-1', 'ring-primary');
      filterGalleryData();
    });
  });

}

// --- GALLERY LOGIC ---
function renderGallery(speciesData) {
  galleryGrid.innerHTML = '';
  
  if (speciesData.length === 0) {
    galleryEmpty.classList.remove('hidden');
  } else {
    galleryEmpty.classList.add('hidden');
    
    speciesData.forEach(species => {
      let badgeColor = 'bg-yellow-100 text-yellow-800';
      if (species.conservation_status === 'Endangered') badgeColor = 'bg-orange-100 text-orange-800';
      if (species.conservation_status === 'Extinct') badgeColor = 'bg-red-100 text-red-800';
      if (species.conservation_status === 'Other') badgeColor = 'bg-blue-100 text-blue-800';

      const card = document.createElement('div');
      card.className = 'species-card bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col h-full';
      card.innerHTML = `
        <div class="h-48 w-full bg-gray-200 relative">
          <img src="${species.photo_url || 'https://via.placeholder.com/400x300?text=No+Photo'}" alt="${species.common_name}" class="w-full h-full object-cover">
          <span class="absolute top-3 right-3 px-2 py-1 rounded text-xs font-bold shadow ${badgeColor}">${species.conservation_status}</span>
        </div>
        <div class="p-5 flex-grow flex flex-col">
          <h3 class="font-bold text-xl text-gray-900">${species.common_name}</h3>
          <p class="text-sm italic text-gray-500 mb-4">${species.scientific_name}</p>
          
          <div class="mt-auto space-y-2">
            <div class="flex items-center text-sm text-gray-600 gap-2">
              <span class="bg-gray-100 px-2 py-1 rounded">🌿 ${species.habitat}</span>
            </div>
            <div class="flex items-center text-sm text-gray-600 gap-2">
              <span class="bg-gray-100 px-2 py-1 rounded truncate">📍 ${species.location_name}</span>
            </div>
          </div>
          
          <button onclick="openDetailsModal('${species.id}')" class="mt-5 w-full bg-white border border-primary text-primary hover:bg-teal-50 py-2 rounded-lg font-semibold transition-colors">
            View Details
          </button>
        </div>
      `;
      galleryGrid.appendChild(card);
    });
  }
}

// Global function to open details
window.openDetailsModal = function(id) {
  const species = allSpecies.find(s => s.id === id);
  if (!species) return;

  document.getElementById('detail-img').src = species.photo_url || 'https://via.placeholder.com/800x600?text=No+Photo';
  document.getElementById('detail-common').textContent = species.common_name;
  document.getElementById('detail-scientific').textContent = species.scientific_name;
  
  const catEl = document.getElementById('detail-category');
  catEl.textContent = species.conservation_status;
  if(species.conservation_status === 'Threatened') catEl.className = 'px-3 py-1 rounded-full text-sm font-bold shadow-sm bg-yellow-100 text-yellow-800';
  if(species.conservation_status === 'Endangered') catEl.className = 'px-3 py-1 rounded-full text-sm font-bold shadow-sm bg-orange-100 text-orange-800';
  if(species.conservation_status === 'Extinct') catEl.className = 'px-3 py-1 rounded-full text-sm font-bold shadow-sm bg-red-100 text-red-800';
  if(species.conservation_status === 'Other') catEl.className = 'px-3 py-1 rounded-full text-sm font-bold shadow-sm bg-blue-100 text-blue-800';

  document.getElementById('d-domain').textContent = species.domain || 'N/A';
  document.getElementById('d-kingdom').textContent = species.kingdom;
  document.getElementById('d-phylum').textContent = species.phylum;
  document.getElementById('d-class').textContent = species.class_name;
  document.getElementById('d-order').textContent = species.order_name;
  document.getElementById('d-family').textContent = species.family;
  document.getElementById('d-genus').textContent = species.genus;
  document.getElementById('d-species').textContent = species.species;

  document.getElementById('detail-habitat').textContent = species.habitat;
  document.getElementById('detail-location').textContent = species.location_name;
  
  const author = species.added_by || 'Anonymous';
  document.getElementById('detail-author').textContent = author;
  document.getElementById('detail-avatar').textContent = author.charAt(0).toUpperCase();
  document.getElementById('detail-date').textContent = new Date(species.created_at).toLocaleDateString();

  detailsModal.classList.remove('hidden');
  detailsModal.classList.add('flex');
}



// --- UTILITIES ---
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const msg = document.getElementById('toast-message');
  msg.textContent = message;
  
  toast.classList.remove('translate-y-10', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');
  
  if (type === 'error') {
    toast.classList.replace('bg-gray-800', 'bg-red-600');
  } else {
    toast.classList.replace('bg-red-600', 'bg-gray-800');
  }

  setTimeout(() => {
    toast.classList.add('translate-y-10', 'opacity-0');
    toast.classList.remove('translate-y-0', 'opacity-100');
  }, 3000);
}
