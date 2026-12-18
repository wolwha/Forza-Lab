import Buttons from "./Buttons";
import image from "@/public/포르자 튜닝 차량 리스트용 이미지.webp";

export default function MyGarageHome() {
  return (
    <>
      <div className="h-full my-5 flex gap-2">
        <Buttons
          title="튜닝 차량 목록"
          size="large-Tiles min-w-[304.66px]"
          image={image}
          text="absolute text-white top-12 left-7 text-3xl"
        />
        <div className="grid w-full gap-2">
          <Buttons title="즐겨찾기 차량" />
          <Buttons title="최근 튜닝" />
        </div>
        <Buttons title="등록된 차량" size="large-Tiles min-w-[304.66px]" />
      </div>
    </>
  );
}
