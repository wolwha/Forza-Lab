import Buttons from "./Buttons";

export default function TelemetryHome() {
  return (
    <>
      <div className="grid gap-2">
        <div className="mt-5 flex gap-2">
          <Buttons title="텔레메트리 다운로드" size="w-70" />
          <Buttons title="텔레메트리 이동" size="w-full h-40" />
        </div>
        <div className="bg-white w-full h-75 rounded-2xl">최근 주행 그래프</div>
      </div>
    </>
  );
}
