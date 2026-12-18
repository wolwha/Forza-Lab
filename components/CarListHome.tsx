import Buttons from "./Buttons";

export default function CarListHome() {
  return (
    <>
      <div className="h-full my-5 flex gap-2">
        {/* <div className="border h-170 w-full font-bold text-5xl px-20 flex justify-center items-center tiles">
          전체 차량
        </div> */}
        <Buttons title="전체 차량" size="large-Tiles w-full" />
        {/* <div className="border h-170 w-full font-bold text-5xl px-20 flex justify-center items-center tiles">
          나의 차량
        </div> */}
        <Buttons title="나의 차량" size="large-Tiles w-full" />
      </div>
    </>
  );
}
