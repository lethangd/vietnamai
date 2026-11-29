import Image from "next/image";
import { cn } from "@/lib/cn";

// Màu nền khi AI chưa có logo (đủ tương phản với chữ trắng)
const COLORS: Record<string, string> = {
  chatgpt: "#0F766E",
  claude: "#C2410C",
  gemini: "#1D4ED8",
  google: "#1D4ED8",
  midjourney: "#4338CA",
  copilot: "#0369A1",
  grok: "#111827",
  canva: "#0E7490",
  capcut: "#111827"
};

/** Logo AI: ảnh admin tải lên (nên dùng SVG), nếu chưa có thì dùng chữ cái đầu */
export function AiLogo({
  name,
  slug,
  logoUrl,
  size = 40,
  className
}: {
  name: string;
  slug?: string | null;
  logoUrl?: string | null;
  size?: number;
  className?: string;
}) {
  if (logoUrl) {
    // SVG không cần tối ưu; ảnh ngoài Supabase thì next/image không được phép xử lý
    const optimizable = /^https:\/\/[^/]+\.supabase\.co\//.test(logoUrl) && !/\.svg($|\?)/i.test(logoUrl);
    return (
      <Image
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        unoptimized={!optimizable}
        className={cn("shrink-0 rounded-btn object-contain", className)}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn("flex shrink-0 items-center justify-center rounded-btn font-bold text-white", className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.42),
        backgroundColor: COLORS[slug ?? ""] ?? "#475569"
      }}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
