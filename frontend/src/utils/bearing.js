// Returns compass bearing in degrees (0 = north, 90 = east) from point a to point b
export const getBearing = (a, b) => {
    if (!a || !b) return null

    const toRad = (deg) => (deg * Math.PI) / 180
    const toDeg = (rad) => (rad * 180) / Math.PI

    const lat1 = toRad(a.lat)
    const lat2 = toRad(b.lat)
    const dLon = toRad(b.lng - a.lng)

    const y = Math.sin(dLon) * Math.cos(lat2)
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon)

    const brng = toDeg(Math.atan2(y, x))
    return (brng + 360) % 360
}

// Rough distance in meters, used to ignore GPS jitter that's too small to represent a real heading change
export const getDistanceMeters = (a, b) => {
    if (!a || !b) return 0
    const R = 6371000
    const toRad = (deg) => (deg * Math.PI) / 180
    const dLat = toRad(b.lat - a.lat)
    const dLon = toRad(b.lng - a.lng)
    const lat1 = toRad(a.lat)
    const lat2 = toRad(b.lat)

    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
    return 2 * R * Math.asin(Math.sqrt(h))
}