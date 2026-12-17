"use client";
import { useLoginStore } from "@/stores/loginStore";
import Image from "next/image";
import profile from "@/public/기본 프로필 이미지.webp";

export default function UserInformation() {
  const { setIsLogin } = useLoginStore();

  return (
    <>
      <div className="text-black absolute right-0 h-full flex justify-center items-center px-5 gap-5">
        <div className="w-20 h-20 shadow-lg shadow-black/50">
          <Image
            src={profile}
            sizes="w-auto h-auto"
            alt="프로필 이미지"
            loading="eager"
          />
        </div>
        <div className="grid justify-start items-start">
          <span className="font-bold text-3xl text-white">username</span>
          <button
            className="w-fit px-5 py-0.5 bg-orange-400/80 hover:cursor-pointer"
            onClick={() => setIsLogin(false)}
          >
            logout
          </button>
        </div>
      </div>
    </>
  );
}
