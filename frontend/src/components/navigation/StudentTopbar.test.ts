import { describe, expect, it } from "vitest";
import { isImmersiveStudentPath, studentSection } from "./StudentTopbar";

describe("student primary navigation", () => {
  it("keeps existing deep links inside one of four destinations", () => {
    expect(studentSection("/student/dashboard")).toBe("/student/dashboard");
    expect(studentSection("/student/classes/one")).toBe("/student/classes");
    expect(studentSection("/student/lessons")).toBe("/student/classes");
    expect(studentSection("/student/assessments/dist-1")).toBe("/student/assessments");
    expect(studentSection("/student/practical-lab/interactive-map")).toBe("/student/explore");
    expect(studentSection("/student/3d-lab/earth-rotation")).toBe("/student/explore");
  });

  it("only collapses secondary navigation for immersive experiences", () => {
    expect(isImmersiveStudentPath("/student/practical-lab/interactive-map")).toBe(true);
    expect(isImmersiveStudentPath("/student/3d-lab/earth-rotation")).toBe(true);
    expect(isImmersiveStudentPath("/student/games")).toBe(false);
    expect(isImmersiveStudentPath("/student/lessons")).toBe(false);
  });
});
