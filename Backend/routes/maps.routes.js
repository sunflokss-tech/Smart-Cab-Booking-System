const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/auth.middleware');
const mapController = require('../controllers/map.controller');
const { query } = require('express-validator');

router.get('/get-coordinates',
    query('address').isString().isLength({ min: 3 }),
    authMiddleware.authUserOrCaptain,
    mapController.getCoordinates
);

router.get('/get-distance-time',
    query('origin').isString().isLength({ min: 3 }),
    query('destination').isString().isLength({ min: 3 }),
    authMiddleware.authUserOrCaptain,
    mapController.getDistanceTime
)

router.get('/get-suggestions',
    query('input').isString().isLength({ min: 3 }),
    authMiddleware.authUser,
    mapController.getAutoCompleteSuggestions
)

router.get('/get-route',
    query('pickup').isString().isLength({ min: 3 }),
    query('destination').isString().isLength({ min: 3 }),
    authMiddleware.authUser,
    mapController.getRoute
)

router.get('/captains-in-radius',
    query('lat').isFloat(),
    query('lng').isFloat(),
    query('radius').isFloat(),
    authMiddleware.authUser,
    mapController.getCaptainsInRadius
)

// TEMPORARY DEBUG ROUTE — remove this once nearby-captains issue is fixed
router.get('/debug-captains', mapController.debugAllCaptains)

module.exports = router;