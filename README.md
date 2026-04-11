# ISS 3D Live Tracker (V3 Professional)

A high-performance, cinematic 3D web application to track the International Space Station in real-time. Features advanced orbital mechanics, high-fidelity PBR rendering, and a robust Python-based TLE proxy.

## Key Features (V3)
- **Cinematic Visuals**: Custom atmospheric scattering shader, high-resolution Milky Way starbox, and dynamic sun flare.
- **Intelligent Labeling**: Spatial-distance filtered city database (~150 cities) to provide global context without HUD crowding.
- **Accurate Orbital Mechanics**: Real-time TLE propagation using `satellite.js`.
- **Advanced Telemetry**: Live altitude, velocity, period, and geocoded ground track.
- **Interactive Modes**: Cinematic "Track ISS" orbit, POV view, and "Parabolic Dive" location flights.
- **Backend Cache**: Built-in Python server for automated TLE data caching (4-hour refresh).

## How to Run Locally

This application requires the backend server for TLE data proxying and CORS management.

1. **Start the Backend**:
   ```bash
   python server.py
   ```
2. **Access the application**: 
   Open `http://localhost:3000` in your web browser.

## Architecture
- `server.py`: Python backend (TLE proxy, health status, and static file server).
- `index.html`: Entry point & HUD structure.
- `js/main.js`: Three.js scene management & cinematic camera logic.
- `js/iss.js`: Satellite propagation and orbital math.
- `js/ui.js`: HUD updates & spatial labeling engine.
- `js/passes.js`: Ground station elevation & pass prediction.

## Attributions
- **Three.js**: 3D Engine.
- **Satellite.js**: TLE Propagation.
- **Celestrak**: Live TLE source.
- **NASA Blue Marble**: Earth textures.

## License
MIT License.
