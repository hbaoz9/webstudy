import { describe, expect, it } from "vitest";
import { assessmentStatus, deadlineHint } from "./studentAssessmentDisplay";
import type { Attempt, StudentDistribution, StudentResult } from "../../service/api/attempts";

const item: StudentDistribution = {
  id: "one", classroomId: "class", classroomName: "Lớp 10A", title: "Bài kiểm tra",
  opensAt: "2026-11-01T00:00:00Z", deadlineAt: "2026-11-20T00:00:00Z", status: "active", attemptAvailable: false,
};

describe("student assessment display", () => {
  it("uses API attempt and result states before distribution availability", () => {
    expect(assessmentStatus(item)).toBe("Chưa thể bắt đầu");
    expect(assessmentStatus(item, { status: "SUBMITTED" } as Attempt)).toBe("Đã nộp");
    expect(assessmentStatus(item, { status: "TIMED_OUT" } as Attempt)).toBe("Hết thời gian làm");
    expect(assessmentStatus(item, { status: "SUBMITTED" } as Attempt, { scoreVisible: true } as StudentResult)).toBe("Đã có kết quả");
    expect(assessmentStatus({ ...item, status: "closed" })).toBe("Đã đóng");
  });

  it("treats the device clock only as a deadline hint", () => {
    expect(deadlineHint(item, Date.parse("2026-11-19T00:00:00Z"))).toContain("Còn hạn");
    expect(deadlineHint(item, Date.parse("2026-11-21T00:00:00Z"))).toContain("Hạn nộp đã qua");
    expect(assessmentStatus(item)).toBe("Chưa thể bắt đầu");
  });
});
