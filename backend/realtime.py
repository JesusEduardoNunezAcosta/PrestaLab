from typing import Dict, List, Optional
import uuid
from fastapi import WebSocket


PUBLIC_STUDENT_EVENT_TYPES = {
    "inventory_created",
    "inventory_updated",
    "inventory_deleted",
}


class RealtimeManager:
    """Manages authenticated WebSocket connections, presence tracking, and role-scoped broadcasts."""

    def __init__(self) -> None:
        self.active_connections: Dict[WebSocket, Dict[str, object]] = {}

    async def connect(self, websocket: WebSocket, user_id: int, name: str, role: str) -> str:
        await websocket.accept()
        client_id = f"cli-{uuid.uuid4().hex[:8]}"
        clean_name = (name or "Usuario").strip()[:60] or "Usuario"
        clean_role = "admin" if role == "admin" else "student"
        self.active_connections[websocket] = {
            "clientId": client_id,
            "userId": user_id,
            "name": clean_name,
            "role": clean_role,
        }
        return client_id

    def disconnect(self, websocket: WebSocket) -> None:
        self.active_connections.pop(websocket, None)

    def get_presence(
        self,
        for_role: str = "admin",
        for_user_id: Optional[int] = None,
    ) -> Dict[str, object]:
        all_conns = list(self.active_connections.values())
        if for_role == "admin":
            users: List[Dict[str, str]] = [
                {
                    "clientId": str(c["clientId"]),
                    "name": str(c["name"]),
                    "role": str(c["role"]),
                }
                for c in all_conns
            ]
        else:
            users = []
            for c in all_conns:
                if c["userId"] == for_user_id:
                    users.append({
                        "clientId": str(c["clientId"]),
                        "name": str(c["name"]),
                        "role": str(c["role"]),
                    })
                elif c["role"] == "admin":
                    users.append({
                        "clientId": str(c["clientId"]),
                        "name": "Coordinación de laboratorio",
                        "role": "admin",
                    })
        return {
            "presenceCount": len(all_conns),
            "connectedUsers": users,
        }

    async def broadcast_presence(self) -> None:
        dead_sockets: List[WebSocket] = []
        for ws, info in list(self.active_connections.items()):
            try:
                await ws.send_json({
                    "type": "presence:updated",
                    **self.get_presence(
                        for_role=str(info["role"]),
                        for_user_id=info["userId"],
                    ),
                })
            except Exception:
                dead_sockets.append(ws)
        for ws in dead_sockets:
            self.disconnect(ws)

    async def broadcast_event(
        self,
        event_dict: dict,
        target_user_id: Optional[int] = None,
    ) -> None:
        event_type = str(event_dict.get("event_type", ""))
        dead_sockets: List[WebSocket] = []
        for ws, info in list(self.active_connections.items()):
            role = str(info["role"])
            uid = info["userId"]

            if role != "admin":
                is_public = event_type in PUBLIC_STUDENT_EVENT_TYPES
                is_own = target_user_id is not None and target_user_id == uid
                if not (is_public or is_own):
                    continue

            try:
                await ws.send_json({
                    "type": "state:updated",
                    "event": event_dict,
                    **self.get_presence(for_role=role, for_user_id=uid),
                })
            except Exception:
                dead_sockets.append(ws)
        for ws in dead_sockets:
            self.disconnect(ws)


realtime_manager = RealtimeManager()
