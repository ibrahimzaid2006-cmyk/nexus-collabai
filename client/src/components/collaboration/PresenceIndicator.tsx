export function PresenceIndicator({ online = true, size = 2 }: { online?: boolean; size?: number }) {
  return (
    <span
      className={`inline-block rounded-full ring-2 ring-ink-900 ${online ? "bg-green-500 animate-pulse" : "bg-gray-500"}`}
      style={{ height: `${size * 4}px`, width: `${size * 4}px` }}
      title={online ? "Online" : "Offline"}
    />
  );
}
