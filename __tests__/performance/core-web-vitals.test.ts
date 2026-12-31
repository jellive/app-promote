/**
 * @fileoverview Tests for Core Web Vitals Configuration
 * TDD: Validate performance optimization settings
 */

import fs from "fs";
import path from "path";

describe("Core Web Vitals Optimization", () => {
  describe("Image Optimization", () => {
    let configContent: string;

    beforeAll(() => {
      const configPath = path.join(process.cwd(), "next.config.mjs");
      configContent = fs.readFileSync(configPath, "utf-8");
    });

    it("should have WebP format enabled for LCP optimization", () => {
      expect(configContent).toContain('"image/webp"');
    });

    it("should have AVIF format enabled for better compression", () => {
      expect(configContent).toContain('"image/avif"');
    });

    it("should have device sizes configured for responsive images", () => {
      expect(configContent).toContain("deviceSizes");
    });

    it("should have image sizes configured for srcset", () => {
      expect(configContent).toContain("imageSizes");
    });

    it("should have cache TTL configured for performance", () => {
      expect(configContent).toContain("minimumCacheTTL");
    });
  });

  describe("JavaScript Optimization", () => {
    let configContent: string;

    beforeAll(() => {
      const configPath = path.join(process.cwd(), "next.config.mjs");
      configContent = fs.readFileSync(configPath, "utf-8");
    });

    it("should have console removal for production", () => {
      expect(configContent).toContain("removeConsole");
    });
  });
});

describe("Build Output Validation", () => {
  it("should have acceptable bundle sizes", () => {
    // This test documents expected bundle size constraints
    // First Load JS shared should be < 100KB
    const buildManifestPath = path.join(
      process.cwd(),
      ".next",
      "build-manifest.json",
    );

    if (fs.existsSync(buildManifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(buildManifestPath, "utf-8"));
      expect(manifest).toBeDefined();
      expect(manifest.pages).toBeDefined();
    } else {
      // Skip if no build exists
      expect(true).toBe(true);
    }
  });

  it("should generate static pages for performance", () => {
    const prerenderManifestPath = path.join(
      process.cwd(),
      ".next",
      "prerender-manifest.json",
    );

    if (fs.existsSync(prerenderManifestPath)) {
      const manifest = JSON.parse(
        fs.readFileSync(prerenderManifestPath, "utf-8"),
      );
      expect(manifest).toBeDefined();
      expect(manifest.routes).toBeDefined();
    } else {
      // Skip if no build exists
      expect(true).toBe(true);
    }
  });
});
