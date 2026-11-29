import Image from "next/image";
import { cn } from "@/lib/cn";

/** Dùng chung để mọi nơi tải lại đúng một file ảnh */
export const DRUM_IMAGE = {
  src: "/images/drum-bg.webp",
  sizes: "(max-width: 767px) 150vw, 100vw",
  quality: 65
};

/** Nền trống đồng Đông Sơn cố định phía sau trang. `subtle` cho trang nhiều chữ. */
export function HomeBackground({ subtle = false }: { subtle?: boolean }) {
  return (
    <div aria-hidden="true" data-testid="drum-background" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <Image
        {...DRUM_IMAGE}
        alt=""
        fill
        loading="eager"
        fetchPriority="low"
        className={cn("object-cover", subtle ? "opacity-25" : "opacity-[0.52]")}
      />
      {/* Gộp ba lớp phủ (ánh vàng bên phải, tối mép, đỏ → đen) vào một phần tử cho nhẹ */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_32%,rgba(255,215,0,0.06)_0%,transparent_42%),radial-gradient(ellipse_at_center,transparent_0%,transparent_65%,rgba(0,0,0,0.3)_92%),linear-gradient(to_bottom,rgba(76,5,25,0.25),rgba(0,0,0,0.4),rgba(0,0,0,0.7))]" />
    </div>
  );
}
