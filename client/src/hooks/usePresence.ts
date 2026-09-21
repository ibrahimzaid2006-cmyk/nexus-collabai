import { useState, useEffect } from "react";
import { getSocket } from "@/services/socket";

export function usePresence(workspaceId?: string) {
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  
  useEffect(() => {
    if (!workspaceId) return;
    const socket = getSocket();
    socket.emit("workspace:join", workspaceId);
    socket.emit("presence:list", workspaceId);
    
    const handler = (data: { workspaceId: string; onlineUserIds: string[] }) => {
      if (data.workspaceId === workspaceId) setOnlineUserIds(data.onlineUserIds);
    };
    socket.on("presence:update", handler);
    
    return () => {
      socket.emit("workspace:leave", workspaceId);
      socket.off("presence:update", handler);
    };
  }, [workspaceId]);
  
  return { onlineUserIds, isOnline: (userId: string) => onlineUserIds.includes(userId) };
}
