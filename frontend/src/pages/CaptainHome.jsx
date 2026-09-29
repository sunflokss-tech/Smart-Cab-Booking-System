import React, { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import CaptainDetails from '../components/CaptainDetails'
import LiveTracking from '../components/LiveTracking'
import RidePopUp from '../components/RidePopUp'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import ConfirmRidePopUp from '../components/ConfirmRidePopUp'
import { useEffect, useContext } from 'react'
import { SocketContext } from '../context/SocketContext'
import { CaptainDataContext } from '../context/CapatainContext'
import axios from 'axios'

const CaptainHome = () => {

    const [ ridePopupPanel, setRidePopupPanel ] = useState(false)
    const [ confirmRidePopupPanel, setConfirmRidePopupPanel ] = useState(false)
    const [ biddingStatus, setBiddingStatus ] = useState('idle') // idle | waiting

    const ridePopupPanelRef = useRef(null)
    const confirmRidePopupPanelRef = useRef(null)
    const [ ride, setRide ] = useState(null)

    const { socket } = useContext(SocketContext)
    const { captain } = useContext(CaptainDataContext)

    useEffect(() => {
        socket.emit('join', {
            userId: captain._id,
            userType: 'captain'
        })
        const updateLocation = () => {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(position => {

                    socket.emit('update-location-captain', {
                        userId: captain._id,
                        location: {
                            ltd: position.coords.latitude,
                            lng: position.coords.longitude
                        }
                    })
                }, error => {
                    console.error('Geolocation error:', error.message)
                    
                    socket.emit('update-location-captain', {
                        userId: captain._id,
                        location: {
                            ltd: 19.1136,
                            lng: 72.8697
                        }
                    })
                })
            }
        }

        const locationInterval = setInterval(updateLocation, 10000)
        updateLocation()

        // return () => clearInterval(locationInterval)
    }, [])

   socket.on('new-ride', (data) => {

        setRide(data)
        setRidePopupPanel(true)

    })

    socket.on('bid-selected', (data) => {
        // This captain's bid won - move them into the confirm/pickup flow
        setRide(data)
        setBiddingStatus('idle')
        setRidePopupPanel(false)
        setConfirmRidePopupPanel(true)
    })

    socket.on('bid-rejected', () => {
        // Another captain's bid was chosen for this ride
        setBiddingStatus('idle')
        setRide(null)
    })

    async function placeBid(offeredFare, eta) {
        try {
            await axios.post(`${import.meta.env.VITE_BASE_URL}/bids/place`, {
                rideId: ride._id,
                offeredFare,
                eta
            }, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`
                }
            })
            setRidePopupPanel(false)
            setBiddingStatus('waiting')
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to place bid, please try again')
        }
    }

    async function confirmRide() {

        const response = await axios.post(`${import.meta.env.VITE_BASE_URL}/rides/confirm`, {

            rideId: ride._id,
            captainId: captain._id,


        }, {
            headers: {
                Authorization: `Bearer ${localStorage.getItem('token')}`
            }
        })

        setRidePopupPanel(false)
        setConfirmRidePopupPanel(true)

    }


    useGSAP(function () {
        if (ridePopupPanel) {
            gsap.to(ridePopupPanelRef.current, {
                transform: 'translateY(0)'
            })
        } else {
            gsap.to(ridePopupPanelRef.current, {
                transform: 'translateY(100%)'
            })
        }
    }, [ ridePopupPanel ])

    useGSAP(function () {
        if (confirmRidePopupPanel) {
            gsap.to(confirmRidePopupPanelRef.current, {
                transform: 'translateY(0)'
            })
        } else {
            gsap.to(confirmRidePopupPanelRef.current, {
                transform: 'translateY(100%)'
            })
        }
    }, [ confirmRidePopupPanel ])

    return (
        <div className='h-screen'>
            <div className='fixed p-6 top-0 flex items-center justify-between w-screen'>
                <div className='flex items-center gap-2 mb-3'>
  <i className="ri-taxi-line text-3xl"></i>
  <span className='text-2xl font-bold'>CabAura</span>
</div>
                <Link to='/captain-home' className=' h-10 w-10 bg-white flex items-center justify-center rounded-full'>
                    <i className="text-lg font-medium ri-logout-box-r-line"></i>
                </Link>
            </div>
            <div className='h-3/5'>
                <LiveTracking vehicleType={captain?.vehicle?.vehicleType} />
            </div>
            <div className='h-2/5 p-6'>
                <CaptainDetails />
            </div>
           <div ref={ridePopupPanelRef} className='fixed w-full z-10 bottom-0 translate-y-full bg-white px-3 py-10 pt-12'>
                <RidePopUp
                    ride={ride}
                    setRidePopupPanel={setRidePopupPanel}
                    setConfirmRidePopupPanel={setConfirmRidePopupPanel}
                    placeBid={placeBid}
                />
            </div>
            {biddingStatus === 'waiting' && (
                <div className='fixed w-full z-10 bottom-0 bg-white px-6 py-8 rounded-t-2xl shadow-lg text-center'>
                    <h3 className='text-xl font-semibold mb-2'>Bid Placed!</h3>
                    <p className='text-gray-600'>Waiting for the rider to choose a captain...</p>
                </div>
            )}
            <div ref={confirmRidePopupPanelRef} className='fixed w-full h-screen z-10 bottom-0 translate-y-full bg-white px-3 py-10 pt-12'>
                <ConfirmRidePopUp
                    ride={ride}
                    setConfirmRidePopupPanel={setConfirmRidePopupPanel} setRidePopupPanel={setRidePopupPanel} />
            </div>
        </div>
    )
}

export default CaptainHome