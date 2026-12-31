import { ProjectStatus, getProjectById, projectsData } from "@/data/projects";
import { FLOORS, getShop, shops, shopsOnFloor } from "@/data/shops";

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string) {
  const [dark, light] = [luminance(one), luminance(other)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}

const idsOn = (floor: 1 | 2 | 3 | 4) => shopsOnFloor(floor).map(({ id }) => id);

describe("상가의 가게 목록", () => {
  it("모든 프로젝트가 간판이나 창으로 꼭 한 번 나온다", () => {
    expect(shops.map(({ id }) => id).sort()).toEqual(
      projectsData.map(({ id }) => id).sort(),
    );
    expect(FLOORS.flatMap(({ no }) => idsOn(no))).toHaveLength(
      projectsData.length,
    );
  });

  it("1층에는 대표작 셋이 있다", () => {
    expect(idsOn(1)).toEqual(["cookting", "model-lab", "last-boss"]);
  });

  it("3층에는 회사에서 만든 것이, 4층에는 프리랜서와 꺼 둔 것이 있다", () => {
    for (const id of idsOn(3)) {
      expect(getProjectById(id)?.category).toBe("professional");
    }
    expect(idsOn(4).sort()).toEqual([
      "abroad-crawler",
      "threat-crawler",
      "vinjari",
    ]);
  });

  it("꺼 둔 가게는 임대로 걸리고, 열리지 않는 곳으로 보내지 않는다", () => {
    const off = projectsData
      .filter(({ status }) => status === ProjectStatus.PAUSED)
      .map(({ id }) => id);
    expect(off.sort()).toEqual(["abroad-crawler", "threat-crawler"]);
    for (const id of off) {
      expect(getProjectById(id)?.links.live).toBeUndefined();
      expect(getShop(id)?.go).toBeUndefined();
    }
  });

  it("LAST BOSS 에는 바깥 링크가 없다", () => {
    expect(getProjectById("last-boss")?.links).toEqual({});
    expect(getShop("last-boss")?.go).toBeUndefined();
  });

  it("안내문의 바깥 링크는 그 프로젝트에 적힌 링크다", () => {
    for (const { id, go } of shops) {
      if (!go) continue;
      const project = getProjectById(id)!;
      expect(project.links[go.to]).toBeTruthy();
      if (go.to === "github") expect(project.private).not.toBe(true);
    }
  });

  it.each(shops.flatMap((shop) => (shop.kind === "window" ? [] : [shop])))(
    "$name 간판의 글자는 바탕과 4.5:1 이상 차이 난다",
    ({ look }) => {
      expect(contrast(look.bg, look.fg)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
