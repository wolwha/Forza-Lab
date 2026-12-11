"use client";
import { useLoginStore } from "@/stores/loginStore";

export default function UserInformation() {
  const { setIsLogin } = useLoginStore();

  return (
    <>
      <div className="text-black absolute right-0 h-full flex justify-center items-center px-5 gap-5">
        <div className="bg-white w-20 h-20 shadow-lg shadow-black/50">
          profile image
        </div>
        <div className="grid justify-start items-start">
          <span className="font-bold text-3xl text-white">username</span>
          <button
            className="w-fit px-5 py-0.5 bg-orange-400/80"
            onClick={() => setIsLogin(false)}
          >
            logout
          </button>
        </div>
      </div>
    </>
  );
}
