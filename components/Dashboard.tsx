import Buttons from "./Buttons";
import telemetry from "@/public/텔레메트리 배경.webp";
import setting from "@/public/설정 배경.webp";
import tunning from "@/public/튜닝 버튼 배경.webp";

export default function Dashboard() {
  return (
    <div className="h-full mt-5 flex gap-2">
      <Buttons title="나의 차량" size="large-Tiles" link="/garage" />
      <div className="grid w-full gap-2">
        <Buttons
          title="최근 차량"
          size="bg-linear-to-bl from-skyblue-600 to-blue-400"
          text="absolute top-10 left-10 text-3xl"
        />
        <div className="flex w-full gap-2">
          <Buttons
            title="최근 튜닝"
            image={tunning}
            size="w-full"
            text="absolute top-5 left-5 text-2xl"
          />
          <div className="w-full gap-2 grid">
            <Buttons
              title="텔레메트리"
              image={telemetry}
              text="absolute text-white left-5 top-5 text-2xl"
              comment="차량 데이터 기록하러 가기"
              commposition="absolute text-white bottom-5 left-5 text-xs"
              link="/telemetry"
            />
            <Buttons
              title="계정 설정"
              image={setting}
              text="text-black absolute text-2xl left-5 top-5"
            />
          </div>
        </div>
      </div>
      <Buttons title="나의 차량" size="large-Tiles" />
    </div>
  );
}
