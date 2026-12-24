import { useState, useEffect } from "react";
import { getSocket, joinWorkspaceRoom, leaveWorkspaceRoom } from "@/services/socket";

export function usePresence(workspaceId?: string) {
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  useEffect(() => {
    setOnlineUserIds([]);
    if (!workspaceId) return;
    const socket = getSocket();

    const handler = (data: { workspaceId: string; onlineUserIds: string[] }) => {
      if (data.workspaceId === workspaceId) setOnlineUserIds(data.onlineUserIds);
    };

    const requestList = () => {
      socket.emit("presence:list", workspaceId);
    };

    const onConnect = () => {
      requestList();
    };

    socket.on("presence:update", handler);
    socket.on("connect", onConnect);
    joinWorkspaceRoom(workspaceId);
    if (socket.connected) {
      requestList();
    }

    return () => {
      socket.off("presence:update", handler);
      socket.off("connect", onConnect);
      leaveWorkspaceRoom(workspaceId);
    };
  }, [workspaceId]);

  return { onlineUserIds, isOnline: (userId: string) => onlineUserIds.includes(userId) };
}
