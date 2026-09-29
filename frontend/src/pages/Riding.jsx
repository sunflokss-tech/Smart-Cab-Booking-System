import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom' // Added useLocation
import { useEffect, useContext } from 'react'
import axios from 'axios'
import { SocketContext } from '../context/SocketContext'
import { UserDataContext } from '../context/UserContext'
import { useNavigate } from 'react-router-dom'
import LiveTracking from '../components/LiveTracking'
import { getVehicleDisplay } from '../utils/vehicleDisplay'

const Riding = () => {
    const location = useLocation()
    const { ride } = location.state || {} // Retrieve ride data
    const { socket } = useContext(SocketContext)
    const { user } = useContext(UserDataContext)
    const navigate = useNavigate()

    // rideCompleted becomes true only once the backend confirms the ride has
    // ended (via the 'ride-ended' socket event) - the payment button is
    // gated on this instead of being shown for the whole ride.
    const [ rideCompleted, setRideCompleted ] = useState(false)
    const [ paymentStatus, setPaymentStatus ] = useState('idle') // idle | processing | success | failed | cancelled
    const [ paymentError, setPaymentError ] = useState('')
    // Route (pickup/destination coords + polyline) is computed once on the backend
    // during OTP verification and comes embedded on the ride object as `route` -
    // no separate /maps/get-route call needed here.
    const routeData = ride?.route
    const [ captainPosition, setCaptainPosition ] = useState(null)
    const vInfo = getVehicleDisplay(ride?.captain?.vehicle?.vehicleType)

    async function handlePayment() {
        setPaymentStatus('processing')
        setPaymentError('')

        try {
            // 1. Ask the backend to create a Razorpay order for this ride's fare.
            //    The backend checks that the ride actually belongs to this user
            //    and is 'completed' before creating the order.
            const orderResponse = await axios.post(`${import.meta.env.VITE_BASE_URL}/payments/create-order`, {
                rideId: ride._id
            }, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`
                }
            })

            const { orderId, amount, currency, key_id } = orderResponse.data

            if (!window.Razorpay) {
                setPaymentStatus('failed')
                setPaymentError('Payment SDK failed to load. Please check your internet connection and try again.')
                return
            }

            // 2. Open Razorpay Checkout using that order. key_id is a PUBLIC key -
            //    the secret key never leaves the backend.
            const options = {
                key: key_id,
                amount,
                currency,
                order_id: orderId,
                name: 'CabAura',
                description: `CabAura ride payment - Rs.${ride?.fare}`,
                prefill: {
                    name: `${user?.fullname?.firstname || ''} ${user?.fullname?.lastname || ''}`.trim(),
                    email: user?.email || ''
                },
                theme: { color: '#0b1120' },
                handler: async function (response) {
                    // 3. Send payment id + signature back to the backend for verification.
                    //    Only after this succeeds do we treat the payment as real.
                    try {
                        await axios.post(`${import.meta.env.VITE_BASE_URL}/payments/verify`, {
                            rideId: ride._id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature
                        }, {
                            headers: {
                                Authorization: `Bearer ${localStorage.getItem('token')}`
                            }
                        })

                        setPaymentStatus('success')
                        setTimeout(() => {
                            navigate('/home')
                        }, 1500)
                    } catch (err) {
                        setPaymentStatus('failed')
                        setPaymentError(err.response?.data?.message || 'Payment verification failed')
                    }
                },
                modal: {
                    // User closed the Razorpay popup without completing payment
                    ondismiss: async function () {
                        setPaymentStatus('cancelled')
                        try {
                            await axios.post(`${import.meta.env.VITE_BASE_URL}/payments/failure`, {
                                rideId: ride._id,
                                razorpay_order_id: orderId,
                                cancelled: true
                            }, {
                                headers: {
                                    Authorization: `Bearer ${localStorage.getItem('token')}`
                                }
                            })
                        } catch (err) {
                            console.error('Could not record cancelled payment:', err)
                        }
                    }
                }
            }

            const rzp = new window.Razorpay(options)

            rzp.on('payment.failed', async function (response) {
                setPaymentStatus('failed')
                setPaymentError(response.error?.description || 'Payment failed')
                try {
                    await axios.post(`${import.meta.env.VITE_BASE_URL}/payments/failure`, {
                        rideId: ride._id,
                        razorpay_order_id: orderId,
                        reason: response.error?.description
                    }, {
                        headers: {
                            Authorization: `Bearer ${localStorage.getItem('token')}`
                        }
                    })
                } catch (err) {
                    console.error('Could not record failed payment:', err)
                }
            })

            rzp.open()
        } catch (err) {
            setPaymentStatus('failed')
            setPaymentError(err.response?.data?.message || 'Could not start payment')
        }
    }

    useEffect(() => {
        // Previously this listener navigated straight to /home the instant the
        // captain finished the ride - which meant the rider was kicked out
        // before they ever got a chance to pay. Now it just reveals the
        // payment button; navigation to /home happens only after payment
        // succeeds (or the user taps the home icon manually).
        const handleRideEnded = () => {
            setRideCompleted(true)
        }

        const handleCaptainLocation = (loc) => {
            setCaptainPosition(loc)
        }

        socket.on('ride-ended', handleRideEnded)
        socket.on('captain-location-update', handleCaptainLocation)

        return () => {
            socket.off('ride-ended', handleRideEnded)
            socket.off('captain-location-update', handleCaptainLocation)
        }
    }, [ socket ])


    return (
        <div className='h-screen'>
            <Link to='/home' className='fixed right-2 top-2 h-10 w-10 bg-white flex items-center justify-center rounded-full'>
                <i className="text-lg font-medium ri-home-5-line"></i>
            </Link>
            <div className='h-1/2'>
                <LiveTracking
                    pickupCoords={routeData?.pickupCoords}
                    destinationCoords={routeData?.destinationCoords}
                    routeCoordinates={routeData?.routeCoordinates}
                    externalPosition={captainPosition}
                    vehicleType={ride?.captain?.vehicle?.vehicleType}
                />

            </div>
            <div className='h-1/2 p-4'>
                <div className='flex items-center justify-between'>
                    <span className='h-12 w-12 flex items-center justify-center text-4xl'>{vInfo.emoji}</span>
                    <div className='text-right'>
                        <h2 className='text-lg font-medium capitalize'>{ride?.captain?.fullname?.firstname}</h2>
                        <h4 className='text-xl font-semibold -mt-1 -mb-1'>{ride?.captain?.vehicle?.plate}</h4>
                        <p className='text-sm text-gray-600 capitalize'>{ride?.captain?.vehicle?.color} {vInfo.label}</p>

                    </div>
                </div>

                <div className='flex gap-2 justify-between flex-col items-center'>
                    <div className='w-full mt-5'>

                        <div className='flex items-center gap-5 p-3 border-b-2'>
                            <i className="text-lg ri-map-pin-2-fill"></i>
                            <div>
                                <h3 className='text-lg font-medium'>562/11-A</h3>
                                <p className='text-sm -mt-1 text-gray-600'>{ride?.destination}</p>
                            </div>
                        </div>
                        <div className='flex items-center gap-5 p-3'>
                            <i className="ri-currency-line"></i>
                            <div>
                                <h3 className='text-lg font-medium'>₹{ride?.fare} </h3>
                                <p className='text-sm -mt-1 text-gray-600'>{rideCompleted ? 'Pay online' : 'Cash Cash'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {!rideCompleted && (
                    <p className='w-full mt-5 text-center text-gray-500 text-sm'>
                        Payment will be available once the ride is completed.
                    </p>
                )}

                {rideCompleted && (
                    <>
                        <button
                            onClick={handlePayment}
                            disabled={paymentStatus === 'processing' || paymentStatus === 'success'}
                            className='w-full mt-5 bg-green-600 text-white font-semibold p-2 rounded-lg disabled:opacity-70'>
                            {paymentStatus === 'idle' && 'Make a Payment'}
                            {paymentStatus === 'processing' && 'Processing...'}
                            {paymentStatus === 'success' && 'Payment Successful ✓'}
                            {paymentStatus === 'failed' && 'Retry Payment'}
                            {paymentStatus === 'cancelled' && 'Retry Payment'}
                        </button>
                        {paymentStatus === 'failed' && paymentError && (
                            <p className='text-red-600 text-sm mt-2 text-center'>{paymentError}</p>
                        )}
                        {paymentStatus === 'cancelled' && (
                            <p className='text-yellow-600 text-sm mt-2 text-center'>Payment was cancelled. You can try again.</p>
                        )}
                    </>
                )}
            </div>
        </div>
    )
}

export default Riding
