let map, markerUser, markerCar, watchId, timeInterval;
let currentPark = JSON.parse(localStorage.getItem('aparcamiento_actual'));

document.addEventListener('DOMContentLoaded', () => {
    initMap();
    if (currentPark) restorePark();
    else startTracking();

    const btnAparcar = document.getElementById('btnAparcar');
    if (btnAparcar) btnAparcar.addEventListener('click', parkCarGPS);

    const btnFinalizar = document.getElementById('btnFinalizar');
    if (btnFinalizar) btnFinalizar.addEventListener('click', finishPark);
});

function initMap() {
    map = L.map('map').setView([36.7213, -4.4216], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

    map.on('click', function(e) {
        if (!currentPark) {
            guardarAparcamiento(e.latlng.lat, e.latlng.lng);
        }
    });
}

function startTracking() {
    if (!navigator.geolocation) return;
    watchId = navigator.geolocation.watchPosition(pos => {
        const { latitude: lat, longitude: lng } = pos.coords;
        if (!markerUser) {
            markerUser = L.marker([lat, lng]).addTo(map).bindPopup('Tu ubicación');
            map.setView([lat, lng], 16);
        } else {
            markerUser.setLatLng([lat, lng]);
        }
        if (currentPark) showDistance(lat, lng, currentPark.lat, currentPark.lng);
    }, err => console.error(err), { enableHighAccuracy: true });
}

// Aparcar usando el botón (Busca el GPS automáticamente)
function parkCarGPS() {
    const btn = document.getElementById('btnAparcar');
    const textoOriginal = btn.innerHTML;
    
    // Feedback visual en el propio botón sin popups
    btn.innerHTML = 'Buscando GPS...';
    btn.disabled = true; 

    navigator.geolocation.getCurrentPosition(pos => {
        const { latitude: lat, longitude: lng } = pos.coords;
        guardarAparcamiento(lat, lng);
        
        // Restaurar botón
        btn.innerHTML = textoOriginal;
        btn.disabled = false;
    }, err => {
        Swal.fire('Error', err.message, 'error');
        btn.innerHTML = textoOriginal;
        btn.disabled = false;
    }, { enableHighAccuracy: true });
}

// Lógica unificada para guardar (usada por el botón y por el click del mapa)
async function guardarAparcamiento(lat, lng) {
    const timestamp = Date.now();
    
    currentPark = { lat, lng, timestamp };
    localStorage.setItem('aparcamiento_actual', JSON.stringify(currentPark));

    try {
        await fetch('/api/aparcamientos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat, lng, timestamp })
        });
    } catch (e) {
        console.error("Modo Offline activado");
    }

    restorePark();
}

function restorePark() {
    document.getElementById('btnAparcar').classList.add('d-none');
    document.getElementById('btnFinalizar').classList.remove('d-none');
    document.getElementById('infoAparcamiento').classList.remove('d-none');

    const carIcon = L.icon({
        iconUrl: 'https://cdn-icons-png.flaticon.com/512/3204/3204121.png',
        iconSize: [38, 38], iconAnchor: [19, 38], popupAnchor: [0, -38]
    });

    if (!markerCar) {
        markerCar = L.marker([currentPark.lat, currentPark.lng], {icon: carIcon}).addTo(map).openPopup();
    } else {
        markerCar.setLatLng([currentPark.lat, currentPark.lng]);
    }

    if(markerUser) map.fitBounds(L.latLngBounds([markerUser.getLatLng(), markerCar.getLatLng()]), {padding: [50, 50]});
    
    updateTime();
    clearInterval(timeInterval);
    timeInterval = setInterval(updateTime, 60000);
    if (!watchId) startTracking();
}

function finishPark() {
    Swal.fire({
        title: '¿Ya estás en el vehículo?',
        showCancelButton: true,
        confirmButtonText: 'Sí, finalizar'
    }).then(res => {
        if (res.isConfirmed) {
            localStorage.removeItem('aparcamiento_actual');
            currentPark = null;
            clearInterval(timeInterval);
            if (markerCar) { map.removeLayer(markerCar); markerCar = null; }
            
            document.getElementById('btnAparcar').classList.remove('d-none');
            document.getElementById('btnFinalizar').classList.add('d-none');
            document.getElementById('infoAparcamiento').classList.add('d-none');
            Swal.fire('Finalizado', '', 'success');
        }
    });
}

function updateTime() {
    if (!currentPark) return;
    const mins = Math.floor((Date.now() - currentPark.timestamp) / 60000);
    document.getElementById('tiempoTexto').textContent = `${mins} min`;
}

function showDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; 
    const p1 = lat1 * Math.PI/180, p2 = lat2 * Math.PI/180;
    const dp = (lat2-lat1) * Math.PI/180, dl = (lon2-lon1) * Math.PI/180;
    const a = Math.sin(dp/2) * Math.sin(dp/2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl/2) * Math.sin(dl/2);
    const d = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    document.getElementById('distanciaTexto').textContent = d > 1000 ? (d/1000).toFixed(2) + ' km' : Math.floor(d) + ' m';
}