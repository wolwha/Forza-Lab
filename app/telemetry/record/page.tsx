import Header from "@/components/Header";

export default function page() {
  return (
    <>
      <div className="grid gap-2">
        <Header page="telemetry" />
        <div>
          <button className="w-fit h-fit bg-white px-3 py-2 rounded-2xl">
            홈으로 가기
          </button>
        </div>
        <div className="flex gap-3">
          <div className="bg-white w-full h-15 rounded-2xl">기록 모드</div>
          <div className="bg-white w-full h-15 rounded-2xl">차량 정보</div>
          <div className="bg-white w-full h-15 rounded-2xl">
            차량 성능 그래프
          </div>
        </div>
        <div className="bg-white h-screen w-full rounded-2xl">기록 정보</div>
      </div>
    </>
  );
}
