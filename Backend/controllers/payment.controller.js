const { validationResult } = require('express-validator');
const rideModel = require('../models/ride.model');
const paymentModel = require('../models/payment.model');
const paymentService = require('../services/payment.service');

module.exports.createOrder = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { rideId } = req.body;

    try {
        // Only the user who took the ride can pay for it
        const ride = await rideModel.findOne({ _id: rideId, user: req.user._id });

        if (!ride) {
            return res.status(404).json({ message: 'Ride not found' });
        }

        // Payment is only allowed once the ride has actually finished
        if (ride.status !== 'completed') {
            return res.status(400).json({ message: 'Payment is only available after the ride is completed' });
        }

        if (ride.paymentStatus === 'paid') {
            return res.status(400).json({ message: 'This ride has already been paid for' });
        }

        const order = await paymentService.createOrder({
            amount: ride.fare,
            receipt: `ride_${ride._id}`
        });

        await paymentModel.create({
            ride: ride._id,
            user: req.user._id,
            orderId: order.id,
            amount: ride.fare,
            currency: order.currency,
            status: 'created'
        });

        return res.status(200).json({
            orderId: order.id,
            amount: order.amount,     // in paise, exactly what Razorpay Checkout needs
            currency: order.currency,
            key_id: process.env.RAZORPAY_KEY_ID // public key - safe to send to the frontend
        });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: err.message });
    }
};

module.exports.verifyPayment = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { rideId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    try {
        const ride = await rideModel.findOne({ _id: rideId, user: req.user._id });
        if (!ride) {
            return res.status(404).json({ message: 'Ride not found' });
        }

        const payment = await paymentModel.findOne({ ride: ride._id, orderId: razorpay_order_id });
        if (!payment) {
            return res.status(404).json({ message: 'Payment order not found' });
        }

        const isValid = paymentService.verifySignature({
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            signature: razorpay_signature
        });

        if (!isValid) {
            payment.status = 'failed';
            payment.failureReason = 'Signature verification failed';
            await payment.save();

            return res.status(400).json({ message: 'Payment verification failed' });
        }

        // Signature checks out - try to pull the actual payment method used
        let method;
        try {
            const rpPayment = await paymentService.fetchPayment(razorpay_payment_id);
            method = rpPayment.method;
        } catch (fetchErr) {
            console.error('Could not fetch payment method from Razorpay:', fetchErr.message);
        }

        payment.paymentId = razorpay_payment_id;
        payment.signature = razorpay_signature;
        payment.status = 'paid';
        payment.method = method;
        payment.transactionTime = new Date();
        await payment.save();

        ride.paymentStatus = 'paid';
        await ride.save();

        return res.status(200).json({ message: 'Payment verified successfully', payment });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: err.message });
    }
};

module.exports.markFailed = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    const { rideId, razorpay_order_id, reason, cancelled } = req.body;

    try {
        const payment = await paymentModel.findOne({ ride: rideId, orderId: razorpay_order_id, user: req.user._id });
        if (!payment) {
            return res.status(404).json({ message: 'Payment order not found' });
        }

        payment.status = cancelled ? 'cancelled' : 'failed';
        payment.failureReason = reason || (cancelled ? 'Cancelled by user' : 'Payment failed');
        await payment.save();

        return res.status(200).json({ message: 'Payment status updated', payment });
    } catch (err) {
        console.error(err);
        return res.status(500).json({ message: err.message });
    }
};
