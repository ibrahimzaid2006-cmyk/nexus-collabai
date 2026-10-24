interface AvatarProps {
  name: string;
  src?: string;
  size?: number;
  className?: string;
}

const PALETTE = ["#5B8CFF", "#5FD3A6", "#F2B25C", "#E17E9A", "#9E8CFB"];

function colorFor(name: string) {
  const sum = [...name].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return PALETTE[sum % PALETTE.length];
}

export function Avatar({ name, src, size = 32, className = "" }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        className={`rounded-full object-cover ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      className={`flex items-center justify-center rounded-full font-medium text-ink-950 ${className}`}
      style={{ width: size, height: size, backgroundColor: colorFor(name), fontSize: size * 0.4 }}
    >
      {initials}
    </div>
  );
}
