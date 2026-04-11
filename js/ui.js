// js/ui.js
import { getUserLocation, getNextPasses } from './passes.js';

let isLocating = false;
let lastGeoFetchTime = 0;
let lastLat = -999;
let lastLon = -999;

// --- Global City Spawner Database ---
const GLOBAL_CITIES = [
    // --- Americas ---
    { name: 'New York, USA', lat: 40.7128, lon: -74.0060 },
    { name: 'Los Angeles, USA', lat: 34.0522, lon: -118.2437 },
    { name: 'Chicago, USA', lat: 41.8781, lon: -87.6298 },
    { name: 'Toronto, Canada', lat: 43.6510, lon: -79.3470 },
    { name: 'Vancouver, Canada', lat: 49.2827, lon: -123.1207 },
    { name: 'Mexico City, Mexico', lat: 19.4326, lon: -99.1332 },
    { name: 'Bogota, Colombia', lat: 4.7110, lon: -74.0721 },
    { name: 'Lima, Peru', lat: -12.0464, lon: -77.0428 },
    { name: 'Sao Paulo, Brazil', lat: -23.5505, lon: -46.6333 },
    { name: 'Rio de Janeiro, Brazil', lat: -22.9068, lon: -43.1729 },
    { name: 'Buenos Aires, Argentina', lat: -34.6037, lon: -58.3816 },
    { name: 'Santiago, Chile', lat: -33.4489, lon: -70.6693 },
    { name: 'Quito, Ecuador', lat: -0.1807, lon: -78.4678 },
    { name: 'Caracas, Venezuela', lat: 10.4806, lon: -66.9036 },
    { name: 'Panama City, Panama', lat: 8.9833, lon: -79.5167 },
    { name: 'Houston, USA', lat: 29.7604, lon: -95.3698 },
    { name: 'Miami, USA', lat: 25.7617, lon: -80.1918 },
    { name: 'Seattle, USA', lat: 47.6062, lon: -122.3321 },

    // --- Europe ---
    { name: 'London, UK', lat: 51.5074, lon: -0.1278 },
    { name: 'Paris, France', lat: 48.8566, lon: 2.3522 },
    { name: 'Berlin, Germany', lat: 52.5200, lon: 13.4050 },
    { name: 'Madrid, Spain', lat: 40.4168, lon: -3.7038 },
    { name: 'Rome, Italy', lat: 41.9028, lon: 12.4964 },
    { name: 'Moscow, Russia', lat: 55.7558, lon: 37.6173 },
    { name: 'Istanbul, Turkey', lat: 41.0082, lon: 28.9784 },
    { name: 'Kyiv, Ukraine', lat: 50.4501, lon: 30.5234 },
    { name: 'Warsaw, Poland', lat: 52.2297, lon: 21.0122 },
    { name: 'Vienna, Austria', lat: 48.2082, lon: 16.3738 },
    { name: 'Amsterdam, Netherlands', lat: 52.3676, lon: 4.9041 },
    { name: 'Brussels, Belgium', lat: 50.8503, lon: 4.3517 },
    { name: 'Stockholm, Sweden', lat: 59.3293, lon: 18.0686 },
    { name: 'Oslo, Norway', lat: 59.9139, lon: 10.7522 },
    { name: 'Helsinki, Finland', lat: 60.1695, lon: 24.9354 },
    { name: 'Athens, Greece', lat: 37.9838, lon: 23.7275 },
    { name: 'Lisbon, Portugal', lat: 38.7223, lon: -9.1393 },
    { name: 'Prague, Czechia', lat: 50.0755, lon: 14.4378 },
    { name: 'Budapest, Hungary', lat: 47.4979, lon: 19.0402 },
    { name: 'Dublin, Ireland', lat: 53.3498, lon: -6.2603 },

    // --- Asia / Oceania ---
    { name: 'Tokyo, Japan', lat: 35.6762, lon: 139.6503 },
    { name: 'Osaka, Japan', lat: 34.6937, lon: 135.5023 },
    { name: 'Beijing, China', lat: 39.9042, lon: 116.4074 },
    { name: 'Shanghai, China', lat: 31.2304, lon: 121.4737 },
    { name: 'Hong Kong', lat: 22.3193, lon: 114.1694 },
    { name: 'Seoul, South Korea', lat: 37.5665, lon: 126.9780 },
    { name: 'Mumbai, India', lat: 19.0760, lon: 72.8777 },
    { name: 'New Delhi, India', lat: 28.6139, lon: 77.2090 },
    { name: 'Bangalore, India', lat: 12.9716, lon: 77.5946 },
    { name: 'Singapore', lat: 1.3521, lon: 103.8198 },
    { name: 'Bangkok, Thailand', lat: 13.7563, lon: 100.5018 },
    { name: 'Jakarta, Indonesia', lat: -6.2088, lon: 106.8456 },
    { name: 'Manila, Philippines', lat: 14.5995, lon: 120.9842 },
    { name: 'Kuala Lumpur, Malaysia', lat: 3.1390, lon: 101.6869 },
    { name: 'Ho Chi Minh City, Vietnam', lat: 10.8231, lon: 106.6297 },
    { name: 'Sydney, Australia', lat: -33.8688, lon: 151.2093 },
    { name: 'Melbourne, Australia', lat: -37.8136, lon: 144.9631 },
    { name: 'Perth, Australia', lat: -31.9505, lon: 115.8605 },
    { name: 'Auckland, New Zealand', lat: -36.8485, lon: 174.7633 },
    { name: 'Taipei, Taiwan', lat: 25.0330, lon: 121.5654 },
    
    // --- Middle East / Africa ---
    { name: 'Dubai, UAE', lat: 25.2048, lon: 55.2708 },
    { name: 'Riyadh, Saudi Arabia', lat: 24.7136, lon: 46.6753 },
    { name: 'Tehran, Iran', lat: 35.6892, lon: 51.3890 },
    { name: 'Cairo, Egypt', lat: 30.0444, lon: 31.2357 },
    { name: 'Lagos, Nigeria', lat: 6.5244, lon: 3.3792 },
    { name: 'Johannesburg, South Africa', lat: -26.2041, lon: 28.0473 },
    { name: 'Cape Town, South Africa', lat: -33.9249, lon: 18.4241 },
    { name: 'Nairobi, Kenya', lat: -1.2921, lon: 36.8219 },
    { name: 'Casablanca, Morocco', lat: 33.5731, lon: -7.5898 },
    { name: 'Tel Aviv, Israel', lat: 32.0853, lon: 34.7818 },
    { name: 'Doha, Qatar', lat: 25.2854, lon: 51.5310 },

    // --- High Latitude / Strategic ---
    { name: 'Reykjavik, Iceland', lat: 64.1265, lon: -21.8174 },
    { name: 'Fairbanks, Alaska', lat: 64.8378, lon: -147.7164 },
    { name: 'Murmansk, Russia', lat: 68.9585, lon: 33.0827 },
    { name: 'Ushuaia, Argentina', lat: -54.8019, lon: -68.3030 },
    { name: 'Tromso, Norway', lat: 69.6492, lon: 18.9553 },
    { name: 'Nuuk, Greenland', lat: 64.1835, lon: -51.7216 }
];


function getHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

function updateSmartContext(data, geo) {
    const aiPanel = document.getElementById('ai-context-text');
    if (!aiPanel) return;
    
    let context = "";
    
    // Time logic based on GMT/UTC
    const hour = data.date.getUTCHours();
    if (hour >= 6 && hour < 21) {
        context += "Crew is active (UTC Daytime). ";
    } else {
        context += "Crew is likely in their sleep period. ";
    }
    
    // Geo Logic
    if (geo && geo.countryName) {
        context += `Trajectory is passing over landmass (${geo.countryName}). Direct Earth observation equipment is likely primed for surface captures.`;
    } else {
        context += `Currently traversing remote ocean regions. The station relies on TDRS satellite constellation for persistent data relay to Houston.`;
    }
    
    aiPanel.textContent = context;
}

export function updateTelemetry(data) {
    if (!data) return;
    
    document.getElementById('tel-lat').textContent = `Lat: ${data.lat.toFixed(4)}°`;
    document.getElementById('tel-lon').textContent = `Lon: ${data.lon.toFixed(4)}°`;
    
    const altEl = document.getElementById('tel-alt'); if(altEl) altEl.textContent = `${data.alt.toFixed(2)} km`;
    const velEl = document.getElementById('tel-vel'); if(velEl) velEl.textContent = `${data.velocity.toFixed(2)} km/s`;
    const perEl = document.getElementById('tel-period'); if(perEl) perEl.textContent = `${data.period.toFixed(2)} min`;
    
    const d = data.date;
    const timeStr = d.toISOString().split('T')[1].split('.')[0];
    document.getElementById('tel-time').textContent = `${timeStr} UTC`;
    
    // Throttled Geocoding (every 5 seconds max if moved)
    const now = Date.now();
    if (now - lastGeoFetchTime > 5000 && (Math.abs(data.lat - lastLat) > 0.5 || Math.abs(data.lon - lastLon) > 0.5)) {
        lastGeoFetchTime = now;
        lastLat = data.lat;
        lastLon = data.lon;
        
        fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${data.lat}&longitude=${data.lon}&localityLanguage=en`)
            .then(res => res.json())
            .then(geo => {
                let locStr = "Scanning Earth surface...";
                const locEl = document.getElementById('tel-human-loc');
                if (locEl) {
                    if (geo.countryName) {
                        locStr = `Currently over: ${geo.countryName}`;
                        if (geo.locality) locStr += ` (${geo.locality})`;
                    } else {
                        locStr = "Currently over: International Waters / Ocean";
                    }
                    locEl.textContent = locStr;
                }
                updateSmartContext(data, geo);
            })
            .catch(e => console.error("Geocoding failed", e));
    }
}

export function hideLoading() {
    const loading = document.getElementById('loading');
    loading.classList.add('fadeOut');
    setTimeout(() => { loading.classList.add('hidden'); }, 500);
}

export function setupUI({ onTimeChange, onGoLive, onSetCameraMode, onResetCamera, onFlyToLocation, onDrawLabels, onClearLabels, onZoomIn, onZoomOut, onTrackISS }) {
    const slider = document.getElementById('time-slider');
    const btnLive = document.getElementById('btn-live');
    const labelTime = document.getElementById('time-offset-label');
    const btnFollow = document.getElementById('btn-follow');
    const btnPov = document.getElementById('btn-pov');
    const btnTrackISS = document.getElementById('btn-track-iss');
    
    // Clear other active mode buttons
    const clearActiveModes = () => {
        btnFollow.classList.remove('active');
        btnPov.classList.remove('active');
        if (btnTrackISS) btnTrackISS.classList.remove('active');
    };

    slider.addEventListener('input', (e) => {
        const offsetMins = parseInt(e.target.value);
        if (offsetMins === 0) {
            btnLive.classList.add('hidden');
            labelTime.textContent = 'Live Time';
        } else {
            btnLive.classList.remove('hidden');
            const hrs = Math.floor(Math.abs(offsetMins) / 60);
            const mins = Math.abs(offsetMins) % 60;
            const sign = offsetMins > 0 ? '+' : '-';
            labelTime.textContent = `${sign}${hrs}h ${mins}m`;
        }
        onTimeChange(offsetMins);
    });
    
    btnLive.addEventListener('click', () => {
        slider.value = 0;
        slider.dispatchEvent(new Event('input'));
        onGoLive();
    });
    
    btnFollow.addEventListener('click', () => {
        clearActiveModes();
        btnFollow.classList.add('active');
        onSetCameraMode('follow');
    });

    btnPov.addEventListener('click', () => {
        clearActiveModes();
        btnPov.classList.add('active');
        onSetCameraMode('pov');
    });

    // Track ISS — cinematic orbit mode
    if (btnTrackISS) {
        btnTrackISS.addEventListener('click', () => {
            clearActiveModes();
            btnTrackISS.classList.add('active');
            if (onTrackISS) onTrackISS();
        });
    }
    
    document.getElementById('btn-reset').addEventListener('click', () => {
        clearActiveModes();
        onResetCamera();
    });

    // Zoom In / Zoom Out
    document.getElementById('btn-zoom-in').addEventListener('click', () => {
        if (onZoomIn) onZoomIn();
    });
    document.getElementById('btn-zoom-out').addEventListener('click', () => {
        if (onZoomOut) onZoomOut();
    });

    // --- Search & Pass Predictor Logic ---
    const btnSearch = document.getElementById('btn-search');
    const searchInput = document.getElementById('loc-search');
    const searchStatus = document.getElementById('search-status');
    const passList = document.getElementById('pass-list');
    const autocompleteList = document.getElementById('autocomplete-results');

    let debounceTimer;
    
    // Typeahead Autocomplete + clear labels on empty
    searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        const query = searchInput.value.trim();

        // When user clears the search box, remove labels from the globe
        if (!query) {
            autocompleteList.classList.add('hidden');
            if (onClearLabels) onClearLabels();
            return;
        }
        
        debounceTimer = setTimeout(async () => {
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`);
                const data = await res.json();
                
                autocompleteList.innerHTML = '';
                if (data && data.length > 0) {
                    data.forEach(item => {
                        const li = document.createElement('li');
                        li.textContent = item.display_name;
                        li.addEventListener('click', () => {
                            searchInput.value = item.display_name.split(',')[0];
                            autocompleteList.classList.add('hidden');
                            executeSearch(item.display_name);
                        });
                        autocompleteList.appendChild(li);
                    });
                    autocompleteList.classList.remove('hidden');
                } else {
                    autocompleteList.classList.add('hidden');
                }
            } catch(e) {}
        }, 400); // 400ms debounce
    });

    // Hide autocomplete when clicking away
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-wrapper')) {
            autocompleteList.classList.add('hidden');
        }
    });

    // Execute Search Logic
    async function executeSearch(query) {
        if (!query) return;
        
        searchStatus.textContent = "Locating coordinates...";
        searchStatus.style.color = "var(--accent-cyan)";
        autocompleteList.classList.add('hidden');
        
        try {
            // Fetch top result (The exact query)
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`);
            const data = await res.json();
            
            if (data && data.length > 0) {
                const primary = data[0];
                const lat = parseFloat(primary.lat);
                const lon = parseFloat(primary.lon);
                
                // Keep name short and readable e.g. "Tokyo, Japan" instead of 5 nested counties
                const parts = primary.display_name.split(',');
                const name = parts.length > 2 ? `${parts[0]}, ${parts[parts.length-1].trim()}` : primary.display_name.split(',')[0];
                
                searchStatus.textContent = `Found ${name}. Calculating passes...`;
                
                // Trigger camera flight
                clearActiveModes();
                onFlyToLocation(lat, lon);
                
                // Spawn interactive Google-Earth style 3D labels
                const primaryCity = { name: name, lat: lat, lon: lon };
                
                // Scan Global Database for distinctly *different* cities within geographical bounds (2000km)
                const nearbyCities = GLOBAL_CITIES
                    .map(c => ({
                        ...c,
                        distance: getHaversineDistance(lat, lon, c.lat, c.lon)
                    }))
                    .filter(c => c.distance > 80 && c.distance < 2000) // Exclude the searched-city if it overlaps heavily
                    .sort((a, b) => a.distance - b.distance)
                    .slice(0, 4); // Keep top 4 distinct places
                    
                if (onDrawLabels) onDrawLabels(primaryCity, nearbyCities);
                
                // Calculate next 3 passes
                const passes = getNextPasses(lat, lon, 0, 3);
                passList.innerHTML = '';
                
                if (passes.length === 0) {
                    passList.innerHTML = '<li class="placeholder">No passes in next 10 days</li>';
                } else {
                    passes.forEach(p => {
                        const li = document.createElement('li');
                        const timeStr = p.start.toLocaleString(undefined, {
                            month: 'short', day: 'numeric',
                            hour: '2-digit', minute: '2-digit'
                        });
                        li.innerHTML = `
                            <span>${timeStr}</span>
                            <span class="pass-detail">Max Elev: ${p.maxElevation.toFixed(1)}°</span>
                        `;
                        passList.appendChild(li);
                    });
                }
                searchStatus.textContent = `Passes for ${name}:`;
                searchStatus.style.color = "#0f0";
            } else {
                searchStatus.textContent = "Location not found.";
                searchStatus.style.color = "var(--accent-orange)";
            }
        } catch(e) {
            searchStatus.textContent = "Network error fetching location.";
            searchStatus.style.color = "var(--accent-orange)";
        }
    }

    btnSearch.addEventListener('click', () => executeSearch(searchInput.value.trim()));

    // Allow Enter key in search box
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') executeSearch(searchInput.value.trim());
    });

    // --- User Friendly V2 Features ---
    const btnTheme = document.getElementById('btn-theme');
    btnTheme.addEventListener('click', () => {
        const isLight = document.body.classList.toggle('light-mode');
        if (isLight) {
            btnTheme.textContent = "🌙 Dark Mode";
        } else {
            btnTheme.textContent = "☀️ Light Mode";
        }
    });

    const btnStart = document.getElementById('btn-start');
    const tutorialModal = document.getElementById('tutorial-modal');
    btnStart.addEventListener('click', () => {
        tutorialModal.classList.remove('active');
    });

    // Fetch Live Crew
    async function fetchCrew() {
        const list = document.getElementById('crew-list');
        try {
            // Open-Notify's astros JSON is famously public and free
            const res = await fetch('http://api.open-notify.org/astros.json');
            const data = await res.json();
            
            list.innerHTML = '';
            // Filter strictly for ISS (sometimes Shenzhou is up there)
            const issCrew = data.people.filter(p => p.craft === "ISS");
            
            if(issCrew.length === 0) {
                list.innerHTML = '<li>No public data available.</li>';
                return;
            }
            
            issCrew.forEach(astro => {
                const li = document.createElement('li');
                li.innerHTML = `<span style="color:var(--accent-cyan)">👤</span> ${astro.name}`;
                list.appendChild(li);
            });
        } catch(e) {
            list.innerHTML = '<li style="color:red">Failed to fetch crew.</li>';
        }
    }
    
    fetchCrew();
    setInterval(fetchCrew, 120000); // Update crew manifest every 2 minutes
}
