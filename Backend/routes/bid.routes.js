const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const bidController = require('../controllers/bid.controller');
const authMiddleware = require('../middlewares/auth.middleware');

router.post('/place',
    authMiddleware.authCaptain,
    body('rideId').isMongoId().withMessage('Invalid ride id'),
    body('offeredFare').isNumeric().withMessage('Offered fare must be a number'),
    body('eta').optional().isNumeric().withMessage('ETA must be a number'),
    bidController.placeBid
)

router.get('/:rideId',
    authMiddleware.authUser,
    bidController.getBidsForRide
)

router.post('/select',
    authMiddleware.authUser,
    body('bidId').isMongoId().withMessage('Invalid bid id'),
    bidController.selectBid
)

module.exports = router;