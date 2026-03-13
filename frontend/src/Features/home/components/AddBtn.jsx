import React from 'react'
import { FiImage, FiFileText } from "react-icons/fi"

function AddBtn() {
  return (
    <div className='absolute left-0 bottom-16 w-48 bg-neutral-800 border border-neutral-700 rounded-2xl p-2 shadow-2xl flex flex-col gap-1 z-50'>
      <button className="flex items-center gap-2 hover:bg-neutral-700 p-2 rounded-xl text-gray-200 text-sm">
        <FiImage /> Upload Image
      </button>
      <button className="flex items-center gap-2 hover:bg-neutral-700 p-2 rounded-xl text-gray-200 text-sm">
        <FiFileText /> Upload Document
      </button>
    </div>
  )
}

export default AddBtn