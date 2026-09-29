const { validationResult } = require('express-validator');
const bidModel = require('../models/bid.model');
const rideModel = require('../models/ride.model');
const { sendMessageToSocketId } = require('../socket');

const BID_WINDOW_MS = 100 * 1000; // 100 seconds - how long captains can keep bidding on a ride

// Captain places a bid on a ride
module.exports.placeBid = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { rideId, offeredFare, eta } = req.body;

    try {
        const ride = await rideModel.findById(rideId).populate('user');

        if (!ride) {
            return res.status(404).json({ message: 'Ride not found' });
        }

        if (ride.status !== 'pending' || ride.bidStatus !== 'waiting') {
            return res.status(400).json({ message: 'This ride is no longer accepting bids' });
        }

        // Check if the bidding window (100 seconds from ride creation) has closed
        const windowEndsAt = new Date(ride.createdAt).getTime() + BID_WINDOW_MS;
        if (Date.now() > windowEndsAt) {
            return res.status(400).json({ message: 'Bidding window has closed for this ride' });
        }

        // Prevent the same captain from placing more than one bid on the same ride
        const existingBid = await bidModel.findOne({ ride: rideId, captain: req.captain._id });
        if (existingBid) {
            return res.status(400).json({ message: 'You have already placed a bid on this ride' });
        }

        const bid = await bidModel.create({
            ride: rideId,
            captain: req.captain._id,
            offeredFare,
            eta: eta || 0
        });

        const bidWithCaptain = await bidModel.findById(bid._id).populate('captain');

        // Notify the user in real time so their bids list updates
        if (ride.user && ride.user.socketId) {
            sendMessageToSocketId(ride.user.socketId, {
                event: 'new-bid',
                data: bidWithCaptain
            });
        }

        return res.status(201).json(bidWithCaptain);

    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: err.message });
    }
};

// Get all pending bids for a ride (used on page load / reconnect)
module.exports.getBidsForRide = async (req, res) => {
    const { rideId } = req.params;

    try {
        const bids = await bidModel.find({ ride: rideId, status: 'pending' }).populate('captain');
        return res.status(200).json(bids);
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: err.message });
    }
};

// User selects a captain's bid
module.exports.selectBid = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { bidId } = req.body;

    try {
        const selectedBid = await bidModel.findById(bidId).populate('captain');

        if (!selectedBid) {
            return res.status(404).json({ message: 'Bid not found' });
        }

        const ride = await rideModel.findById(selectedBid.ride);

        if (!ride) {
            return res.status(404).json({ message: 'Ride not found' });
        }

        if (ride.bidStatus === 'completed') {
            return res.status(400).json({ message: 'A captain has already been selected for this ride' });
        }

        // Update the ride: assign the chosen captain and lock in their fare
        ride.captain = selectedBid.captain._id;
        ride.selectedCaptain = selectedBid.captain._id;
        ride.fare = selectedBid.offeredFare;
        ride.bidStatus = 'completed';
        ride.status = 'accepted';
        await ride.save();

        // Mark the winning bid accepted, all other bids on this ride rejected
        selectedBid.status = 'accepted';
        await selectedBid.save();

        const otherBids = await bidModel.find({ ride: ride._id, _id: { $ne: selectedBid._id } }).populate('captain');
        await bidModel.updateMany(
            { ride: ride._id, _id: { $ne: selectedBid._id } },
            { status: 'rejected' }
        );

        const rideWithDetails = await rideModel.findById(ride._id).populate('user').populate('captain').select('+otp');

        // Tell the winning captain they got the ride (they can now proceed to pickup/OTP)
        if (selectedBid.captain.socketId) {
            sendMessageToSocketId(selectedBid.captain.socketId, {
                event: 'bid-selected',
                data: rideWithDetails
            });
        }

        // Tell every other captain who bid that the ride went to someone else
        otherBids.forEach(bid => {
            if (bid.captain && bid.captain.socketId) {
                sendMessageToSocketId(bid.captain.socketId, {
                    event: 'bid-rejected',
                    data: { rideId: ride._id }
                });
            }
        });

        return res.status(200).json(rideWithDetails);

    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: err.message });
    }
};