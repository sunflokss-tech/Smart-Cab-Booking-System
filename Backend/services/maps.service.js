const axios = require('axios');
const captainModel = require('../models/captain.model');

const NOMINATIM_HEADERS = {
    'User-Agent': 'cabaura-app (educational project)'
};

module.exports.getAddressCoordinate = async (address) => {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`;

    try {
        const response = await axios.get(url, { headers: NOMINATIM_HEADERS });
        if (response.data && response.data.length > 0) {
            const location = response.data[0];
            return {
                ltd: parseFloat(location.lat),
                lng: parseFloat(location.lon)
            };
        } else {
            throw new Error('Unable to fetch coordinates');
        }
    } catch (error) {
        console.error(error);
        throw error;
    }
}

module.exports.getDistanceTime = async (origin, destination) => {
    if (!origin || !destination) {
        throw new Error('Origin and destination are required');
    }

    try {
        const originCoords = await module.exports.getAddressCoordinate(origin);
        const destinationCoords = await module.exports.getAddressCoordinate(destination);

        const url = `https://router.project-osrm.org/route/v1/driving/${originCoords.lng},${originCoords.ltd};${destinationCoords.lng},${destinationCoords.ltd}?overview=false`;
        const response = await axios.get(url);

        if (response.data && response.data.code === 'Ok' && response.data.routes.length > 0) {
            const route = response.data.routes[0];
            return {
                distance: { value: route.distance, text: `${(route.distance / 1000).toFixed(1)} km` },
                duration: { value: route.duration, text: `${Math.round(route.duration / 60)} mins` }
            };
        } else {
            throw new Error('No routes found');
        }
    } catch (err) {
        console.error(err);
        throw err;
    }
}

module.exports.getAutoCompleteSuggestions = async (input) => {
    if (!input) {
        throw new Error('query is required');
    }

    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(input)}&format=json&addressdetails=1&limit=5`;

    try {
        const response = await axios.get(url, { headers: NOMINATIM_HEADERS });
        if (response.data) {
            return response.data.map(place => place.display_name).filter(value => value);
        } else {
            throw new Error('Unable to fetch suggestions');
        }
    } catch (err) {
        console.error(err);
        throw err;
    }
}

module.exports.getCaptainsInTheRadius = async (ltd, lng, radius) => {
    const captains = await captainModel.find({
        location: {
            $geoWithin: {
                $centerSphere: [[ltd, lng], radius / 6371]
            }
        }
    });
    return captains;
}

module.exports.getRoute = async (pickup, destination) => {
    if (!pickup || !destination) {
        throw new Error('Pickup and destination are required');
    }

    const pickupCoords = await module.exports.getAddressCoordinate(pickup);
    const destinationCoords = await module.exports.getAddressCoordinate(destination);

    const url = `https://router.project-osrm.org/route/v1/driving/${pickupCoords.lng},${pickupCoords.ltd};${destinationCoords.lng},${destinationCoords.ltd}?overview=full&geometries=geojson`;
    const response = await axios.get(url);

    if (response.data && response.data.code === 'Ok' && response.data.routes.length > 0) {
        const route = response.data.routes[0];
        const routeCoordinates = route.geometry.coordinates.map(([ lng, ltd ]) => ({ ltd, lng }));

        return {
            pickupCoords,
            destinationCoords,
            routeCoordinates,
            distance: { value: route.distance, text: `${(route.distance / 1000).toFixed(1)} km` },
            duration: { value: route.duration, text: `${Math.round(route.duration / 60)} mins` }
        };
    } else {
        throw new Error('No route found');
    }
}