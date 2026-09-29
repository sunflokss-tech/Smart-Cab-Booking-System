// Single source of truth for how a captain's vehicleType should be shown in the UI
// (emoji + label). Same emoji set as VehiclePanel.jsx's ride-type picker, so a bike
// captain shows as a bike everywhere - WaitingForDriver, Riding, etc - not just on the map.
const VEHICLE_DISPLAY = {
    car: { emoji: '🚗', label: 'Car' },
    motorcycle: { emoji: '🏍️', label: 'Bike' },
    auto: { emoji: '🛺', label: 'Auto' },
};

export const getVehicleDisplay = (vehicleType) => VEHICLE_DISPLAY[ vehicleType ] || VEHICLE_DISPLAY.car;
