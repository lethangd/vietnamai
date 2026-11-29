/**
 * Drum Divider - Họa tiết trống đồng làm divider giữa sections
 * Tinh tế, không lấn át nội dung
 */
export function DrumDivider() {
  return (
    <div className="relative h-16 w-full overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-zinc-900/50 to-transparent" />
      <div className="absolute inset-0 bg-[url('/images/drum-divider.svg')] bg-cover bg-center" />
    </div>
  );
}
