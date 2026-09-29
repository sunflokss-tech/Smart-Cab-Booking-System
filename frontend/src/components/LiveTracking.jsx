import React, { useState, useEffect, useRef, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import carLayer from '../utils/CarLayer'
import bikeLayer from '../utils/BikeLayer'
import { getBearing, getDistanceMeters } from '../utils/bearing'

// ---------- Custom cab marker icons (built with divIcon so we get full CSS control) ----------

// Green circular pin with white dot - used for pickup point
const pickupIcon = new L.DivIcon({
    className: 'pickup-pin-icon',
    html: `
        <div class="pickup-pin-wrap">
            <div class="pickup-pin-ring">
                <div class="pickup-pin-dot"></div>
            </div>
            <div class="pin-shadow"></div>
        </div>
    `,
    iconSize: [ 28, 34 ],
    iconAnchor: [ 14, 30 ],
});

// Dark/black pin with white square center - classic pin-style destination marker
const destinationIcon = new L.DivIcon({
    className: 'destination-pin-icon',
    html: `
        <div class="destination-pin-wrap">
            <svg width="30" height="40" viewBox="0 0 30 40">
                <path d="M15 0C6.7 0 0 6.7 0 15c0 10.5 15 25 15 25s15-14.5 15-25C30 6.7 23.3 0 15 0z" fill="#1a1a1a"/>
            </svg>
            <div class="destination-pin-square"></div>
        </div>
    `,
    iconSize: [ 30, 40 ],
    iconAnchor: [ 15, 38 ],
});

// Blue dot - used for the user's OWN current location (not a vehicle), e.g. on the Home screen
const selfLocationIcon = new L.DivIcon({
    className: 'self-location-icon',
    html: `
        <div class="self-loc-wrap">
            <div class="self-loc-pulse"></div>
            <div class="self-loc-dot"></div>
        </div>
    `,
    iconSize: [ 40, 40 ],
    iconAnchor: [ 20, 20 ],
});

const markerStyles = `
    .self-loc-wrap {
        position: relative;
        width: 40px;
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .self-loc-pulse {
        position: absolute;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: rgba(28, 122, 255, 0.35);
        animation: self-loc-pulse-anim 1.8s ease-out infinite;
    }
    .self-loc-dot {
        position: relative;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #1c7aff;
        border: 3px solid #ffffff;
        box-shadow: 0 2px 6px rgba(0,0,0,0.4);
        z-index: 2;
    }
    @keyframes self-loc-pulse-anim {
        0% { transform: scale(0.6); opacity: 0.8; }
        70% { transform: scale(1.6); opacity: 0; }
        100% { transform: scale(1.6); opacity: 0; }
    }

    .pickup-pin-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
    }
    .pickup-pin-ring {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: #1fb855;
        border: 3px solid #ffffff;
        box-shadow: 0 2px 5px rgba(0,0,0,0.4);
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .pickup-pin-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #ffffff;
    }
    .pin-shadow {
        width: 10px;
        height: 4px;
        margin-top: 1px;
        border-radius: 50%;
        background: rgba(0,0,0,0.3);
        filter: blur(1px);
    }

    .destination-pin-wrap {
        position: relative;
        width: 30px;
        height: 40px;
    }
    .destination-pin-square {
        position: absolute;
        top: 8px;
        left: 11px;
        width: 8px;
        height: 8px;
        background: #ffffff;
        border-radius: 2px;
    }
`;

const containerStyle = {
    width: '100%',
    height: '100%',
};

const center = {
    lat: 19.0760,   // Mumbai
    lng: 72.8777
};

// Normalizes different coordinate shapes ({lat,lng} or the backend's {ltd,lng}) into {lat, lng}
const normalizeCoord = (coord) => {
    if (!coord) return null;
    const lat = coord.lat ?? coord.ltd;
    const lng = coord.lng ?? coord.lon ?? coord.long;
    if (typeof lat !== 'number' || typeof lng !== 'number') return null;
    return { lat, lng };
};

// Picks which separate 3D layer (car vs bike) to mount for a given vehicleType.
// Car and bike are two completely independent L.Layer classes/files (CarLayer.js,
// BikeLayer.js) with their own model cache each - nothing shared between them, so
// there's no risk of the two models mixing or clashing.
const vehicleLayerFactories = {
    motorcycle: bikeLayer,
    bike: bikeLayer,
    car: carLayer,
    auto: carLayer, // no dedicated auto model yet - falls back to the car model
};

// Renders the 3D GLB vehicle (car OR bike, based on vehicleType) on the map at the given
// position, rotated to face the given heading. This isn't a react-leaflet <Marker> — it
// mounts our custom L.Layer (CarLayer / BikeLayer) imperatively, since react-leaflet
// doesn't know how to render a three.js canvas by itself.
const CarMarker3D = ({ position, heading, vehicleType = 'car' }) => {
    const map = useMap();
    const layerRef = useRef(null);
    const layerTypeRef = useRef(null);

    // Effect A: mount the layer once, and swap car<->bike ONLY when vehicleType actually
    // changes. This deliberately does NOT depend on position - a live GPS position updates
    // many times a second, and if this effect re-ran on every one of those ticks it would
    // repeatedly call map.on/off inside CarLayer/BikeLayer's onAdd/onRemove, which can make
    // the map feel unresponsive to drag/zoom. Separating this from the position effect below
    // guarantees the layer is only ever created/destroyed when the vehicle type changes.
    useEffect(() => {
        if (!position) return;
        const makeLayer = vehicleLayerFactories[ vehicleType ] || carLayer;

        if (layerRef.current && layerTypeRef.current !== vehicleType) {
            map.removeLayer(layerRef.current);
            layerRef.current = null;
        }

        if (!layerRef.current) {
            layerRef.current = makeLayer([ position.lat, position.lng ], { heading: heading ?? 0 });
            layerRef.current.addTo(map);
            layerTypeRef.current = vehicleType;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ vehicleType, map ]);

    // Effect B: just moves the already-mounted layer. Fires on every GPS tick, but only
    // does a cheap setLatLng - never touches map.on/off, so it can't interfere with dragging.
    useEffect(() => {
        if (position && layerRef.current) {
            layerRef.current.setLatLng([ position.lat, position.lng ]);
        }
    }, [ position?.lat, position?.lng ]);

    useEffect(() => {
        if (layerRef.current && heading != null) {
            layerRef.current.setHeading(heading);
        }
    }, [ heading ]);

    useEffect(() => {
        return () => {
            if (layerRef.current) {
                map.removeLayer(layerRef.current);
                layerRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ map ]);

    return null;
};

// Keeps the map view in sync with the markers currently on screen (fits to route/pickup/destination,
// or gently pans to follow the live position when there's nothing else to fit to)
const MapUpdater = ({ pickup, destination, route, livePosition }) => {
    const map = useMap();
    const hasFitOnce = useRef(false);

    useEffect(() => {
        if (route && route.length > 1) {
            map.fitBounds(L.latLngBounds(route), { padding: [ 50, 50 ] });
            hasFitOnce.current = true;
        } else if (pickup && destination) {
            map.fitBounds(L.latLngBounds([ [ pickup.lat, pickup.lng ], [ destination.lat, destination.lng ] ]), { padding: [ 60, 60 ] });
            hasFitOnce.current = true;
        } else if (livePosition && !hasFitOnce.current) {
            map.setView([ livePosition.lat, livePosition.lng ], map.getZoom() || 15);
        } else if (livePosition && !pickup && !destination) {
            map.panTo([ livePosition.lat, livePosition.lng ], { animate: true });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ pickup?.lat, pickup?.lng, destination?.lat, destination?.lng, route, livePosition?.lat, livePosition?.lng ]);

    return null;
};

const LiveTracking = ({ pickupCoords, destinationCoords, routeCoordinates, externalPosition, showCar = true, vehicleType = 'car', nearbyCaptains = [] } = {}) => {
    const [ currentPosition, setCurrentPosition ] = useState(center);
    const [ heading, setHeading ] = useState(0);
    const prevPositionRef = useRef(null);

    useEffect(() => {
        if (!navigator.geolocation) {
            console.warn('Geolocation is not supported by this browser');
            return;
        }

        navigator.geolocation.getCurrentPosition((position) => {
            const { latitude, longitude } = position.coords;
            setCurrentPosition({ lat: latitude, lng: longitude });
        }, (err) => {
            console.warn('Geolocation error:', err.message);
        });

        const watchId = navigator.geolocation.watchPosition((position) => {
            const { latitude, longitude } = position.coords;
            setCurrentPosition({ lat: latitude, lng: longitude });
        }, (err) => {
            console.warn('Geolocation watch error:', err.message);
        });

        return () => navigator.geolocation.clearWatch(watchId);
    }, []);

    useEffect(() => {
        const livePos = normalizeCoord(externalPosition) || currentPosition;
        if (!livePos) return;

        const prev = prevPositionRef.current;
        if (prev) {
            if (getDistanceMeters(prev, livePos) > 1.5) {
                const brng = getBearing(prev, livePos);
                if (brng != null) setHeading(brng);
                prevPositionRef.current = livePos;
            }
        } else {
            prevPositionRef.current = livePos;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ externalPosition?.lat, externalPosition?.lng, currentPosition.lat, currentPosition.lng ]);

    const pickup = normalizeCoord(pickupCoords);
    const destination = normalizeCoord(destinationCoords);
    const livePosition = normalizeCoord(externalPosition) || currentPosition;

    // IMPORTANT: memoized on the raw `routeCoordinates` prop. Without this, `.map()` below
    // built a brand-new array *every render* (even when the underlying route hadn't changed),
    // which made MapUpdater's fitBounds effect re-fire on every geolocation tick - constantly
    // snapping the map back to the route bounds and making it feel "stuck" / impossible to pan.
    const route = useMemo(() => (
        Array.isArray(routeCoordinates)
            ? routeCoordinates.map((point) => {
                const c = normalizeCoord(Array.isArray(point) ? { lat: point[0], lng: point[1] } : point);
                return c ? [ c.lat, c.lng ] : null;
            }).filter(Boolean)
            : null
    ), [ routeCoordinates ]);

    return (
        <MapContainer
            center={[ livePosition.lat, livePosition.lng ]}
            zoom={15}
            style={containerStyle}
        >
            <style>{markerStyles}</style>
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {route && route.length > 1 && (
                <Polyline positions={route} pathOptions={{ color: '#1c7aff', weight: 5, opacity: 0.85 }} />
            )}

            {pickup && <Marker position={[ pickup.lat, pickup.lng ]} icon={pickupIcon} />}
            {destination && <Marker position={[ destination.lat, destination.lng ]} icon={destinationIcon} />}

            {showCar
                ? <CarMarker3D position={livePosition} heading={heading} vehicleType={vehicleType} />
                : <Marker position={[ livePosition.lat, livePosition.lng ]} icon={selfLocationIcon} />
            }
            {nearbyCaptains.map((captain) => {
    const pos = normalizeCoord(captain.location);
    if (!pos) return null;
    return (
        <CarMarker3D key={captain._id} position={pos} heading={0} vehicleType={captain.vehicle?.vehicleType} />
    );
})}

            <MapUpdater pickup={pickup} destination={destination} route={route} livePosition={livePosition} />
        </MapContainer>
    )
}

export default LiveTracking