import type { Attempt, StudentDistribution, StudentResult } from "../../service/api/attempts";

export function assessmentStatus(item: StudentDistribution, attempt?: Attempt, result?: StudentResult) {
  if (result?.scoreVisible) return "Đã có kết quả";
  if (result?.status === "PENDING_GRADING" || result?.status === "PENDING_REGRADE") return "Chờ chấm";
  if (attempt?.status === "IN_PROGRESS") return "Đang làm";
  if (attempt?.status === "SUBMITTED") return "Đã nộp";
  if (attempt?.status === "TIMED_OUT") return "Hết thời gian làm";
  if (attempt?.status === "REVOKED" || attempt?.status === "CANCELLED") return "Bài làm đã kết thúc";
  if (item.status === "cancelled") return "Đã huỷ";
  if (item.status === "closed") return "Đã đóng";
  return item.attemptAvailable ? "Có thể bắt đầu" : "Chưa thể bắt đầu";
}

// This is a time hint only; attempt permissions always come from the API.
export function deadlineHint(item: StudentDistribution, now = Date.now()) {
  if (item.status === "cancelled") return "Bài đã huỷ";
  if (item.status === "closed") return "Bài đã đóng";
  const deadline = Date.parse(item.deadlineAt);
  if (!Number.isFinite(deadline)) return "Xem hạn nộp trong chi tiết bài";
  return deadline < now ? "Hạn nộp đã qua (theo giờ thiết bị)" : "Còn hạn nộp (theo giờ thiết bị)";
}
