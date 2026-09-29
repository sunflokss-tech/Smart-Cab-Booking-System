const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    ride: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ride',
        required: true,
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true,
    },
    orderId: {
        type: String,
        required: true,
    },
    paymentId: {
        type: String,
    },
    signature: {
        type: String,
    },
    amount: {
        type: Number, // stored in rupees (not paise) for readability
        required: true,
    },
    currency: {
        type: String,
        default: 'INR',
    },
    status: {
        type: String,
        enum: [ 'created', 'paid', 'failed', 'cancelled' ],
        default: 'created',
    },
    method: {
        type: String, // card / upi / netbanking / wallet - filled in after Razorpay confirms the payment
    },
    transactionTime: {
        type: Date,
    },
    failureReason: {
        type: String,
    },
}, { timestamps: true });

module.exports = mongoose.model('payment', paymentSchema);
