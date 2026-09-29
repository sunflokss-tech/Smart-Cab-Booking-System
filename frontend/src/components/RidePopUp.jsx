import React, { useState } from 'react'

const RidePopUp = (props) => {
    const [ offeredFare, setOfferedFare ] = useState('')
    const [ eta, setEta ] = useState('')

    const handleSubmit = (e) => {
        e.preventDefault()
        if (!offeredFare || Number(offeredFare) <= 0) {
            alert('Please enter a valid fare')
            return
        }
        props.placeBid(Number(offeredFare), Number(eta) || 0)
    }

    return (
        <div>
            <h5 className='p-1 text-center w-[93%] absolute top-0' onClick={() => {
                props.setRidePopupPanel(false)
            }}><i className="text-3xl text-gray-200 ri-arrow-down-wide-line"></i></h5>
            <h3 className='text-2xl font-semibold mb-5'>New Ride Available!</h3>
            <div className='flex items-center justify-between p-3 bg-yellow-400 rounded-lg mt-4'>
                <div className='flex items-center gap-3 '>
                    <img className='h-12 rounded-full object-cover w-12' src="https://i.pinimg.com/236x/af/26/28/af26280b0ca305be47df0b799ed1b12b.jpg" alt="" />
                    <h2 className='text-lg font-medium'>{props.ride?.user.fullname.firstname + " " + props.ride?.user.fullname.lastname}</h2>
                </div>
                <h5 className='text-lg font-semibold capitalize'>{props.ride?.vehicleType}</h5>
            </div>
            <div className='flex gap-2 justify-between flex-col items-center'>
                <div className='w-full mt-5'>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="ri-map-pin-user-fill"></i>
                        <div>
                            <h3 className='text-lg font-medium'>Pickup</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{props.ride?.pickup}</p>
                        </div>
                    </div>
                    <div className='flex items-center gap-5 p-3 border-b-2'>
                        <i className="text-lg ri-map-pin-2-fill"></i>
                        <div>
                            <h3 className='text-lg font-medium'>Destination</h3>
                            <p className='text-sm -mt-1 text-gray-600'>{props.ride?.destination}</p>
                        </div>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className='w-full mt-2'>
                    <label className='text-sm font-medium text-gray-700'>Your offered fare (₹)</label>
                    <input
                        type="number"
                        min="1"
                        value={offeredFare}
                        onChange={(e) => setOfferedFare(e.target.value)}
                        placeholder="e.g. 120"
                        className='bg-[#eee] px-4 py-2 text-lg rounded-lg w-full mt-1'
                        required
                    />

                    <label className='text-sm font-medium text-gray-700 mt-3 block'>Your ETA (minutes)</label>
                    <input
                        type="number"
                        min="0"
                        value={eta}
                        onChange={(e) => setEta(e.target.value)}
                        placeholder="e.g. 5"
                        className='bg-[#eee] px-4 py-2 text-lg rounded-lg w-full mt-1'
                    />

                    <button type="submit" className='mt-5 bg-green-600 w-full text-white font-semibold p-2 px-10 rounded-lg'>
                        Place Bid
                    </button>

                    <button type="button" onClick={() => {
                        props.setRidePopupPanel(false)
                    }} className='mt-2 w-full bg-gray-300 text-gray-700 font-semibold p-2 px-10 rounded-lg'>
                        Ignore
                    </button>
                </form>
            </div>
        </div>
    )
}

export default RidePopUp