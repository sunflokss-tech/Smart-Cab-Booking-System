const mongoose = require('mongoose');

const bidSchema = new mongoose.Schema({
    ride: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ride',
        required: true
    },

    captain: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'captain',
        required: true
    },

    offeredFare: {
        type: Number,
        required: true
    },

    eta: {
        type: Number,
        default: 0
    },

    status: {
        type: String,
        enum: ['pending', 'accepted', 'rejected'],
        default: 'pending'
    }

}, {
    timestamps: true
});

module.exports = mongoose.model('bid', bidSchema);