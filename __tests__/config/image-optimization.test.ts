/**
 * @fileoverview Tests for Image Optimization Configuration
 * TDD: Validate Next.js image optimization settings
 */

import fs from "fs";
import path from "path";

describe("Image Optimization Configuration", () => {
  let configContent: string;

  beforeAll(() => {
    const configPath = path.join(process.cwd(), "next.config.mjs");
    configContent = fs.readFileSync(configPath, "utf-8");
  });

  describe("Image Formats", () => {
    it("should enable WebP format", () => {
      expect(configContent).toContain('"image/webp"');
    });

    it("should enable AVIF format", () => {
      expect(configContent).toContain('"image/avif"');
    });

    it("should have formats array configured", () => {
      expect(configContent).toContain("formats:");
    });
  });

  describe("Responsive Breakpoints", () => {
    it("should have device sizes configured", () => {
      expect(configContent).toContain("deviceSizes:");
    });

    it("should include mobile viewport (640)", () => {
      expect(configContent).toMatch(/640/);
    });

    it("should include desktop viewport (1080)", () => {
      expect(configContent).toMatch(/1080/);
    });

    it("should include large desktop viewport (1920)", () => {
      expect(configContent).toMatch(/1920/);
    });

    it("should have image sizes for smaller images", () => {
      expect(configContent).toContain("imageSizes:");
    });
  });

  describe("Caching", () => {
    it("should have minimum cache TTL configured", () => {
      expect(configContent).toContain("minimumCacheTTL:");
    });
  });

  describe("Security", () => {
    it("should have content security policy", () => {
      expect(configContent).toContain("contentSecurityPolicy");
    });
  });
});
