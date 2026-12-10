import React from 'react'

export default function Dashboard() {
  return (
          <div className='h-full my-5 flex gap-2'>
        <div className='border h-170 w-fit font-bold text-5xl px-20 flex justify-center items-center rounded-2xl'>나의 차량</div>
          <div className='grid w-full gap-2'>
            <div className='border rounded-2xl'>나의 차량 라인업</div>
            <div className='flex w-full gap-2'>
              <div className='border w-full rounded-2xl'>텔레메트리 연동 현황</div>
              <div className='w-full gap-2 grid'>
                <div className='border rounded-2xl'>계정 설정</div>
                <div className='border rounded-2xl'></div>
              </div>
            </div>
          </div>
          <div className='border h-170 w-fit font-bold text-5xl px-20 flex justify-center items-center rounded-2xl'>나의 차량</div>
      </div>
  )
}
