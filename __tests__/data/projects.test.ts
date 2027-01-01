/**
 * @fileoverview Tests for project data structure and helper functions
 */

import {
  ProjectType,
  ProjectStatus,
  type Achievement,
  projectsData,
  getProjectById,
} from "@/data/projects";

describe("Project Type Definitions", () => {
  describe("ProjectType enum", () => {
    it("should have all required project types", () => {
      expect(ProjectType.FULL_STACK_MOBILE).toBe("full-stack-mobile");
      expect(ProjectType.DESKTOP).toBe("desktop");
      expect(ProjectType.INFRASTRUCTURE).toBe("infrastructure");
      expect(ProjectType.CHROME_EXTENSION).toBe("chrome-extension");
      expect(ProjectType.IOS).toBe("ios");
      expect(ProjectType.NPM_PACKAGE).toBe("npm-package");
    });
  });

  describe("ProjectStatus enum", () => {
    it("should have all required status values", () => {
      expect(ProjectStatus.PRODUCTION).toBe("production");
      expect(ProjectStatus.APP_STORE_REVIEW).toBe("app-store-review");
      expect(ProjectStatus.ARCHIVE).toBe("archive");
      expect(ProjectStatus.DEVELOPMENT).toBe("development");
      expect(ProjectStatus.PAUSED).toBe("paused");
    });
  });
});

describe("Project Data Structure", () => {
  describe("projectsData array", () => {
    it("should contain exactly 34 projects", () => {
      expect(projectsData.length).toBe(34);
    });

    it("should have unique IDs for all projects", () => {
      const ids = projectsData.map((p) => p.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    it("should have all required fields for each project", () => {
      projectsData.forEach((project) => {
        expect(project.id).toBeDefined();
        expect(project.name).toBeDefined();
        expect(project.type).toBeDefined();
        expect(project.status).toBeDefined();
        expect(project.period).toBeDefined();
        expect(project.role).toBeDefined();
        expect(project.shortDescription).toBeDefined();
        expect(project.description).toBeDefined();
        expect(project.features).toBeDefined();
        expect(project.techStack).toBeDefined();
        expect(project.links).toBeDefined();
      });
    });

    it("should have valid TechStack structure for all projects", () => {
      projectsData.forEach((project) => {
        expect(Array.isArray(project.techStack.frontend)).toBe(true);
        expect(Array.isArray(project.techStack.backend)).toBe(true);
        expect(Array.isArray(project.techStack.infrastructure)).toBe(true);
        expect(Array.isArray(project.techStack.desktop)).toBe(true);
      });
    });

    it("should have valid Feature structure for all projects", () => {
      projectsData.forEach((project) => {
        expect(Array.isArray(project.features)).toBe(true);
        project.features.forEach((feature) => {
          expect(typeof feature.title).toBe("string");
          expect(typeof feature.description).toBe("string");
        });
      });
    });
  });

  describe("Individual project data", () => {
    it("should have Cookting project with correct data", () => {
      const cookting = projectsData.find((p) => p.id === "cookting");
      expect(cookting).toBeDefined();
      expect(cookting?.name).toBe("Cookting");
      expect(cookting?.type).toBe(ProjectType.FULL_STACK_MOBILE);
      expect(cookting?.status).toBe(ProjectStatus.PRODUCTION);
    });

    it("should have DevUtilsHub project with correct data", () => {
      const devutils = projectsData.find((p) => p.id === "dev-utils-hub");
      expect(devutils).toBeDefined();
      expect(devutils?.name).toBe("Dev Utils Hub");
      expect(devutils?.type).toBe(ProjectType.DESKTOP);
      expect(devutils?.status).toBe(ProjectStatus.PRODUCTION);
    });

    it("should have CertSyncManager project with correct data", () => {
      const certsync = projectsData.find((p) => p.id === "cert-sync-manager");
      expect(certsync).toBeDefined();
      expect(certsync?.name).toBe("Certificate Sync Manager");
      expect(certsync?.type).toBe(ProjectType.INFRASTRUCTURE);
      expect(certsync?.status).toBe(ProjectStatus.PRODUCTION);
    });

    it("should have ChzzkOBS project with correct data", () => {
      const chzzk = projectsData.find((p) => p.id === "chzzk-obs");
      expect(chzzk).toBeDefined();
      expect(chzzk?.name).toBe("Chzzk OBS Connector");
      expect(chzzk?.type).toBe(ProjectType.DESKTOP);
      expect(chzzk?.status).toBe(ProjectStatus.DEVELOPMENT);
    });

    it("should have NamuArcaLinker project with correct data", () => {
      const namuwiki = projectsData.find((p) => p.id === "namu-arca-linker");
      expect(namuwiki).toBeDefined();
      expect(namuwiki?.name).toContain("나무위키");
      expect(namuwiki?.type).toBe(ProjectType.CHROME_EXTENSION);
      expect(namuwiki?.status).toBe(ProjectStatus.PRODUCTION);
    });

    it("should have Jellmodoro project with correct data", () => {
      const jellmodoro = projectsData.find((p) => p.id === "jellmodoro");
      expect(jellmodoro).toBeDefined();
      expect(jellmodoro?.name).toBe("Jellmodoro");
      expect(jellmodoro?.type).toBe(ProjectType.FULL_STACK_MOBILE);
      expect(jellmodoro?.status).toBe(ProjectStatus.PRODUCTION);
    });

    it("should have Wecanner project with correct data", () => {
      const wecanner = projectsData.find((p) => p.id === "wecanner");
      expect(wecanner).toBeDefined();
      expect(wecanner?.name).toBe("Wecanner");
      expect(wecanner?.type).toBe(ProjectType.FULL_STACK_MOBILE);
      expect(wecanner?.status).toBe(ProjectStatus.PRODUCTION);
    });

    it("should have jell-utils project with correct data", () => {
      const jellutils = projectsData.find((p) => p.id === "jell-utils");
      expect(jellutils).toBeDefined();
      expect(jellutils?.name).toBe("jell-utils.js");
      expect(jellutils?.type).toBe(ProjectType.NPM_PACKAGE);
      expect(jellutils?.status).toBe(ProjectStatus.ARCHIVE);
    });
  });
});

describe("Helper Functions", () => {
  describe("getProjectById", () => {
    it("should return correct project for valid ID", () => {
      const project = getProjectById("cookting");
      expect(project).toBeDefined();
      expect(project?.name).toBe("Cookting");
    });

    it("should return undefined for invalid ID", () => {
      const project = getProjectById("non-existent");
      expect(project).toBeUndefined();
    });

    it("should return undefined for empty string", () => {
      const project = getProjectById("");
      expect(project).toBeUndefined();
    });
  });
});

describe("Achievement Business Metrics", () => {
  it("Achievement interface should support optional metric field", () => {
    // metric 필드를 가진 achievement 객체가 유효한 타입이어야 함
    const achievement: Achievement = {
      title: "Test",
      description: "Test description",
      metric: "MAU 500+",
    };
    expect(achievement.metric).toBe("MAU 500+");
  });

  it("쿡팅 성과는 앱이 없는 App Store 를 말하지 않는다", () => {
    const cookting = projectsData.find((p) => p.id === "cookting");
    expect(cookting?.achievements?.length).toBeGreaterThan(0);
    expect(JSON.stringify(cookting?.achievements)).not.toContain("App Store");
  });

  it("azflow should have achievements with metric values", () => {
    const azflow = getProjectById("azflow");
    expect(azflow?.achievements?.some((a) => a.metric !== undefined)).toBe(
      true,
    );
  });

  it("vinjari should have achievements with metric values", () => {
    const vinjari = getProjectById("vinjari");
    expect(vinjari?.achievements?.some((a) => a.metric !== undefined)).toBe(
      true,
    );
  });

  it("finiroom should have achievements with metric values", () => {
    const finiroom = getProjectById("finiroom");
    expect(finiroom?.achievements?.some((a) => a.metric !== undefined)).toBe(
      true,
    );
  });
});

describe("Project private flag", () => {
  // Verified 2026-06-23 via `gh api repos/jellive/<name>` — repos that returned
  // private:true are the source of truth for this list.
  const expectedPrivateIds = [
    "cookting",
    "time-letter",
    "couple-planner",
    "jellmodoro",
    "wecanner",
    "abroad-crawler",
    "jellhub",
    "jell-short",
    "threat-crawler",
    "jell-arcade",
    "ai-pulse",
    // 2026-09-18 확인: gh repo view jellive/noir-witness → isPrivate true
    "noir-witness",
  ];

  it.each(expectedPrivateIds)("%s should be marked private", (id) => {
    const project = getProjectById(id);
    expect(project).toBeDefined();
    expect(project?.private).toBe(true);
  });

  it("should not mark public personal repos as private", () => {
    const publicIds = ["dev-utils-hub", "namu-arca-linker", "hanwha-score"];
    publicIds.forEach((id) => {
      const project = getProjectById(id);
      expect(project?.private).not.toBe(true);
    });
  });

  it("should expose exactly the expected private projects", () => {
    const actualPrivateIds = projectsData
      .filter((p) => p.private === true)
      .map((p) => p.id)
      .sort();
    expect(actualPrivateIds).toEqual([...expectedPrivateIds].sort());
  });
});
