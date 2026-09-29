import React, { useRef, useState, useContext } from 'react'
import { Link, useLocation } from 'react-router-dom'
import FinishRide from '../components/FinishRide'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import LiveTracking from '../components/LiveTracking'
import { CaptainDataContext } from '../context/CapatainContext'

const CaptainRiding = () => {

    const [ finishRidePanel, setFinishRidePanel ] = useState(false)
    const finishRidePanelRef = useRef(null)
    const location = useLocation()
    const { captain } = useContext(CaptainDataContext)
    const rideData = location.state?.ride
    // The route (pickup/destination coords + polyline) is computed once on the
    // backend during OTP verification and comes back embedded on the ride
    // object as `route` - no separate /maps/get-route call needed here.
    const routeData = rideData?.route



    useGSAP(function () {
        if (finishRidePanel) {
            gsap.to(finishRidePanelRef.current, {
                transform: 'translateY(0)'
            })
        } else {
            gsap.to(finishRidePanelRef.current, {
                transform: 'translateY(100%)'
            })
        }
    }, [ finishRidePanel ])


    return (
        <div className='h-screen relative overflow-hidden'>

            {/* Map is now a normal, fully-interactive layer (z-0) instead of a
                negative-z-index fixed layer. With z-[-1] the transparent space in
                front of it (the parent div + empty header space) was still sitting
                *above* the map in paint order, so it was swallowing every
                touch/drag before it ever reached Leaflet - that's why the map
                looked stuck and couldn't be panned or zoomed. */}
            <div className='h-screen w-screen relative z-0'>
                <LiveTracking
                    pickupCoords={routeData?.pickupCoords}
                    destinationCoords={routeData?.destinationCoords}
                    routeCoordinates={routeData?.routeCoordinates}
                    vehicleType={captain?.vehicle?.vehicleType}
                />
            </div>

            {/* The header floats over the map. The outer wrapper has
                pointer-events-none so empty space passes touches straight
                through to the map underneath; only the actual icons
                (pointer-events-auto) stay clickable. */}
            <div className='fixed p-6 top-0 z-20 flex items-center justify-between w-screen pointer-events-none'>
                <img className='w-16 pointer-events-auto' src="https://upload.wikimedia.org/wikipedia/commons/c/cc/Uber_logo_2018.png" alt="" />
                <Link to='/captain-home' className='h-10 w-10 bg-white flex items-center justify-center rounded-full pointer-events-auto'>
                    <i className="text-lg font-medium ri-logout-box-r-line"></i>
                </Link>
            </div>

            <div className='absolute bottom-0 w-full z-10 p-6 flex items-center justify-between bg-yellow-400 pt-10'
                onClick={() => {
                    setFinishRidePanel(true)
                }}
            >
                <h5 className='p-1 text-center w-[90%] absolute top-0'><i className="text-3xl text-gray-800 ri-arrow-up-wide-line"></i></h5>
                <h4 className='text-xl font-semibold'>{'4 KM away'}</h4>
                <button className=' bg-green-600 text-white font-semibold p-3 px-10 rounded-lg'>Complete Ride</button>
            </div>

            <div ref={finishRidePanelRef} className='fixed w-full z-[500] bottom-0 translate-y-full bg-white px-3 py-10 pt-12'>
                <FinishRide
                    ride={rideData}
                    setFinishRidePanel={setFinishRidePanel} />
            </div>

        </div>
    )
}

export default CaptainRiding