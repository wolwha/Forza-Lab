export default function CarCard() {
  return (
    <>
      <div className="border bg-white rounded-2xl h-70 w-100 relative flex">
        <div className="bg-green-950/50 w-fit h-fit p-2 absolute left-1 top-1 rounded-2xl">
          제조사
        </div>
        <div className="border h-5 w-20 absolute left-[50%] top-7 transform translate-[-50%]">
          차량명
        </div>
        <div className="absolute right-5 top-3 flex gap-5">
          <div>추</div>
          <div>즐</div>
        </div>
        <div className="border h-20 w-20 absolute left-[50%] top-[50%] transform translate-[-50%]">
          차량 이미지
        </div>
        <div className="absolute bottom-2 w-full flex gap-2 px-2">
          <div className="border w-full h-10 bottom-0">차량 스펙</div>
          <div className="border w-20">차량등급</div>
        </div>
      </div>
    </>
  );
}
