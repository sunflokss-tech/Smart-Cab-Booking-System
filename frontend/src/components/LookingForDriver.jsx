import React from 'react'

const LookingForDriver = (props) => {
    const bids = props.bids || []

    return (
        <div>
            <h5 className='p-1 text-center w-[93%] absolute top-0' onClick={() => {
                props.setVehicleFound(false)
            }}><i className="text-3xl text-gray-200 ri-arrow-down-wide-line"></i></h5>

            <h3 className='text-2xl font-semibold mb-5'>
                {bids.length > 0 ? 'Choose Your Captain' : 'Looking for a Driver'}
            </h3>

            <div className='w-full mb-3'>
                <div className='flex items-center gap-5 p-3 border-b-2'>
                    <i className="ri-map-pin-user-fill"></i>
                    <div>
                        <h3 className='text-lg font-medium'>Pickup</h3>
                        <p className='text-sm -mt-1 text-gray-600'>{props.pickup}</p>
                    </div>
                </div>
                <div className='flex items-center gap-5 p-3'>
                    <i className="text-lg ri-map-pin-2-fill"></i>
                    <div>
                        <h3 className='text-lg font-medium'>Destination</h3>
                        <p className='text-sm -mt-1 text-gray-600'>{props.destination}</p>
                    </div>
                </div>
            </div>

            {bids.length === 0 && (
                <div className='flex flex-col gap-2 justify-between items-center py-4'>
                    <span className='h-16 w-16 flex items-center justify-center text-5xl'>🚕</span>
                    <p className='text-gray-600 mt-2 text-sm text-center'>Waiting for nearby captains to place their bids...</p>
                </div>
            )}

            {bids.length > 0 && (
                <div className='w-full max-h-72 overflow-y-auto'>
                    {bids.map(bid => (
                        <div key={bid._id} className='flex items-center justify-between border-2 rounded-xl p-3 mb-2'>
                            <div>
                                <h4 className='font-medium capitalize'>
                                    {bid.captain?.fullname?.firstname} {bid.captain?.fullname?.lastname}
                                </h4>
                                <p className='text-sm text-gray-600 capitalize'>
                                    {bid.eta || 0} min away &middot; {bid.captain?.vehicle?.vehicleType}
                                </p>
                            </div>
                            <div className='flex items-center gap-3'>
                                <h3 className='text-lg font-semibold'>₹{bid.offeredFare}</h3>
                                <button
                                    onClick={() => props.selectBid(bid._id)}
                                    className='bg-black text-white px-4 py-2 rounded-lg text-sm font-medium'>
                                    Select
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default LookingForDriver