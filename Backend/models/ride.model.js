const mongoose = require('mongoose');


const rideSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'user',
        required: true
    },
    captain: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'captain',
    },

    selectedCaptain: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'captain',
},
    pickup: {
        type: String,
        required: true,
    },
    destination: {
        type: String,
        required: true,
    },
    fare: {
        type: Number,
        required: true,
    },

    vehicleType: {
    type: String,
    enum: ['car', 'auto', 'moto'],
    required: true,
},

suggestedFare: {
    type: Number,
    default: 0,
},

bidStatus: {
    type: String,
    enum: ['waiting', 'completed'],
    default: 'waiting',
},

    status: {
        type: String,
        enum: [ 'pending', 'accepted', "ongoing", 'completed', 'cancelled' ],
        default: 'pending',
    },

    duration: {
        type: Number,
    }, // in seconds

    distance: {
        type: Number,
    }, // in meters

    paymentID: {
        type: String,
    },
    orderId: {
        type: String,
    },
    signature: {
        type: String,
    },

    // Quick-access payment status for this ride. The full audit trail
    // (order id, payment id, signature, amount, method, transaction time)
    // lives in the separate `payment` collection - see models/payment.model.js
    paymentStatus: {
        type: String,
        enum: [ 'pending', 'paid', 'failed' ],
        default: 'pending',
    },

    otp: {
        type: String,
        select: false,
        required: true,
    },
}, { timestamps: true })

module.exports = mongoose.model('ride', rideSchema);