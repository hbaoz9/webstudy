import { apiGet, apiRequest } from "./client";

export type AppNotification = {
  id: string;
  type: "join_requested" | "join_approved" | "join_rejected" | "distribution_assigned";
  title: string;
  body: string;
  targetPath: string;
  createdAt: string;
  readAt: string | null;
};

export const listNotifications = (page = 1) => apiGet<{
  data: AppNotification[];
  meta: { currentPage: number; lastPage: number; total: number };
}>(`/notifications?page=${page}`);

export const unreadNotificationCount = () => apiGet<{ data: { count: number } }>("/notifications/unread-count");
export const markNotificationRead = (id: string) => apiRequest<{ data: AppNotification }>(`/notifications/${encodeURIComponent(id)}/read`, "PATCH");
export const markAllNotificationsRead = () => apiRequest<{ data: { count: number } }>("/notifications/read-all", "POST");
