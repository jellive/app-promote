import { getProjectById } from "@/data/projects";
import { getShop } from "@/data/shops";
import { formatPeriod, outsideLinks } from "@/lib/building";

const labels = (id: string) =>
  outsideLinks(getProjectById(id)!, getShop(id)).map(({ label }) => label);

describe("기간 적기", () => {
  it.each([
    ["2024.08 - 현재", "2024.08부터"],
    ["2021.09 - 2024.08", "2021.09 ~ 2024.08"],
    ["2026.04 시작", "2026.04 시작"],
  ])("%s 는 %s", (period, written) => {
    expect(formatPeriod(period)).toBe(written);
  });
});

describe("상세 화면의 바깥 링크", () => {
  it("비공개 저장소의 주소는 내보내지 않는다", () => {
    expect(getProjectById("cookting")!.links.github).toBeTruthy();
    expect(labels("cookting")).not.toContain("GitHub");
  });

  it("지금 404 인 주소는 내보내지 않는다", () => {
    expect(getProjectById("cookting")!.links.appStore).toBeTruthy();
    expect(labels("cookting")).toEqual(["쿡팅 열기", "Google Play"]);
    for (const id of ["time-letter", "jellmodoro", "wecanner"]) {
      expect(labels(id)).not.toContain("App Store");
    }
    for (const id of ["jellscan", "chzzk-obs", "cert-sync-manager"]) {
      expect(getProjectById(id)!.links.github).toBeTruthy();
      expect(labels(id)).toEqual([]);
    }
  });

  it("공개 저장소는 내보낸다", () => {
    expect(labels("dev-utils-hub")).toContain("GitHub");
  });

  it("LAST BOSS 에는 링크가 없다", () => {
    expect(labels("last-boss")).toEqual([]);
  });
});
