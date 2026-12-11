import Buttons from "./Buttons";

export default function TelemetryHome() {
  return (
    <>
      <div className="grid gap-2">
        <div className="mt-5 flex gap-2">
          <div className="w-50 h-50 bg-white">텔레메트리 다운로드</div>
          <div className="h-50 w-[calc(100%-200px)] bg-white">
            텔레메트리 이동
          </div>
        </div>
        <div className="bg-white w-full h-75">최근 주행 그래프</div>
      </div>
    </>
  );
}
