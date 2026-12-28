export default function CarCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl h-70 w-100 relative flex shadow-sm shadow-black/20 bg-white overflow-hidden"
    >
      {/* 제조사 로고 */}
      <div className="absolute left-3 top-3 size-7 rounded-full skeleton-shimmer" />

      {/* 차량명 */}
      <div className="h-4 w-44 rounded-md absolute left-[50%] top-7 -translate-x-1/2 -translate-y-1/2 skeleton-shimmer" />

      {/* 우측 액션 버튼 */}
      <div className="absolute right-5 top-3 flex gap-5">
        <div className="size-5 rounded-full skeleton-shimmer" />
        <div className="size-5 rounded-full skeleton-shimmer" />
      </div>

      {/* 중앙 차량 이미지 */}
      <div className="h-32 w-64 rounded-xl absolute left-[50%] top-[46%] -translate-x-1/2 -translate-y-1/2 skeleton-shimmer" />

      {/* 하단 스펙 바 & PI 배지 */}
      <div className="absolute bottom-2 w-full flex gap-2 px-2">
        <div className="w-full h-10 rounded-2xl skeleton-shimmer" />
        <div className="h-10 w-24 shrink-0 rounded-[4px] skeleton-shimmer" />
      </div>
    </div>
  );
}
