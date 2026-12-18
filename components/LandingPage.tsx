import Image from "next/image";
import Logo from "@/public/Logo.webp";
import Background from "@/public/어둠 속 은빛 하이퍼카.webp";
import { useLoginStore } from "@/stores/loginStore";

export default function LandingPage() {
  // 임시 로그인 확인용 로직
  const { setIsLogin } = useLoginStore();

  return (
    <>
      <div className="min-h-screen relative">
        <Image
          src={Background}
          className="w-screen h-screen"
          alt="랜딩페이지 배경"
        />
        <div className="absolute top-5 left-20">
          <Image src={Logo} className="w-80 h-fit" alt="포르자랩 로고" />
        </div>
        <div className="grid gap-3 absolute bottom-20 left-20">
          <button className="btn-Landing">전체 차량 보기</button>
          <button className="btn-Landing" onClick={() => setIsLogin(true)}>
            로그인
          </button>
          <button className="btn-Landing">회원가입</button>
        </div>
      </div>
    </>
  );
}
