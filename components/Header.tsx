import CarInformation from "./CarInformation";
import Navbar from "./Navbar";
import UserInformation from "./UserInformation";

interface pageProp {
  page: string;
}

export default function Header({ page }: pageProp) {
  return (
    <>
      {/* 유저 헤더 */}
      <div className="w-full h-30 flex grid-cols-2 border-b-black border-b-10 mb-1 relative">
        <div className="bg-halftone-dots pointer-events-none absolute inset-0 mask-t-from-10% mask-t-to-90%" />
        {/* 차량 정보 박스 */}
        <CarInformation />
        {/* 유저 정보 박스 */}
        <UserInformation />
      </div>
      {page === "Main" ? (
        <Navbar />
      ) : (
        <div className="bg-white w-fit px-5 py-2 rounded-lg relative">
          홈으로 이동
        </div>
      )}
    </>
  );
}
