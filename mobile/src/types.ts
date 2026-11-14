export type User = {
  id: string; email: string; display_name: string;
  sharing_enabled: boolean; proximity_alerts_enabled: boolean;
  alert_radius_m: number; allow_chat_requests: boolean;
};
export type NearbyUser = {
  id: string; display_name: string;
  latitude: number; longitude: number; distance_m: number; updated_at: string;
};
export type AlertRecord = {
  id: number; kind: string; other_user_id: string; other_name: string;
  created_at: string; read_at: string | null;
};
export type Chat = {
  id: string; other_user_id: string; other_name: string;
  status: 'pending' | 'accepted' | 'declined'; requested_by: string; created_at: string;
};
export type ChatMessage = { id: number; sender_id: string; body: string; created_at: string };
