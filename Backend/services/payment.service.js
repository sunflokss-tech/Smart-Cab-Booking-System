const axios = require('axios');
const crypto = require('crypto');

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

const razorpayAuth = {
    username: RAZORPAY_KEY_ID,
    password: RAZORPAY_KEY_SECRET
};

/**
 * Creates a Razorpay order. Amount must be passed in rupees - we convert to
 * paise here because that's the unit Razorpay's API expects.
 */
module.exports.createOrder = async ({ amount, receipt }) => {
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
        throw new Error('Razorpay keys are not configured on the server (check .env)');
    }

    if (!amount || amount <= 0) {
        throw new Error('A valid amount is required to create a payment order');
    }

    const amountInPaise = Math.round(amount * 100);

    const response = await axios.post('https://api.razorpay.com/v1/orders', {
        amount: amountInPaise,
        currency: 'INR',
        receipt,
        payment_capture: 1
    }, { auth: razorpayAuth });

    return response.data;
};

/**
 * Verifies the signature Razorpay Checkout sends back after a successful
 * payment. This MUST be done on the backend - the key_secret never leaves
 * the server.
 */
module.exports.verifySignature = ({ orderId, paymentId, signature }) => {
    if (!RAZORPAY_KEY_SECRET) {
        throw new Error('Razorpay secret key is not configured on the server (check .env)');
    }

    const generatedSignature = crypto
        .createHmac('sha256', RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

    return generatedSignature === signature;
};

/**
 * Optional lookup to find out which payment method (card/upi/netbanking/wallet)
 * the customer actually used, so we can save it alongside the rest of the
 * payment record.
 */
module.exports.fetchPayment = async (paymentId) => {
    const response = await axios.get(`https://api.razorpay.com/v1/payments/${paymentId}`, {
        auth: razorpayAuth
    });
    return response.data;
};
