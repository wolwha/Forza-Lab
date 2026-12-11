export default function CarInformation() {
  return (
    <>
      <div className="text-black flex justify-center items-center px-10 gap-15">
        <div className="border w-50 h-full">차량 이미지</div>
        <div className="w-auto h-full justify-center items-center">
          <div className="w-20.25 h-auto bg-blue-400 flex px-2 gap-2 text-lg">
            <div className="text-white font-bold flex justify-center items-center">
              D
            </div>
            <div className="bg-black px-2 my-1 w-auto text-white font-bold h-full">
              100
            </div>
          </div>
          <div className="font-bold gap-2 flex text-2xl">
            <span className="text-[#f7f165]">1970</span>
            <span className="text-white">Citroen</span>
          </div>
          <span className="text-white font-bold text-4xl">2CV</span>
        </div>
      </div>
    </>
  );
}
