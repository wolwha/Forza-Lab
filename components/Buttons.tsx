import Image, { StaticImageData } from "next/image";
import Link from "next/link";

interface ButtonProp {
  title: string;
  size?: string;
  text?: string;
  comment?: string;
  commposition?: string;
  image?: StaticImageData;
  link?: string;
}

export default function Buttons({
  title,
  size = "w-auto h-auto",
  image,
  text = "",
  comment,
  commposition,
  link = "/",
}: ButtonProp) {
  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();

    e.currentTarget.style.setProperty("--x", `${e.clientX - rect.left}px`);

    e.currentTarget.style.setProperty("--y", `${e.clientY - rect.top}px`);
  };

  console.log(image);

  return (
    <>
      {/* 그라디언트 이펙트 버튼 */}
      <Link
        href={link}
        className={`${size} tiles group relative block overflow-hidden bg-white`}
        onPointerMove={handlePointerMove}
      >
        <div
          className="
                  pointer-events-none
                  absolute inset-0
                  opacity-0 group-hover:opacity-100
                  transition-opacity duration-300 z-10
                  "
          style={{
            background: `
                    radial-gradient(
                      circle 300px at var(--x) var(--y),
                      rgba(200, 200, 200, 0.5),
                      transparent 70%
                    )
                  `,
          }}
        />
        {image && (
          <Image
            src={image}
            fill
            sizes="w-auto h-auto"
            className="object-cover z-0"
            alt="버튼 배경"
            loading="eager"
          />
        )}
        <div className="z-10 flex h-full items-center justify-center">
          <div className="grid">
            <button className="px-6 py-3 font-bold">
              <span className={`${text}`}>{title}</span>
              <span className={`${commposition}`}>{comment}</span>
            </button>
            {/* <span className="px-6 py-3 text-center">🔴 연결되지 않음</span> */}
          </div>
        </div>
      </Link>
    </>
  );
}
