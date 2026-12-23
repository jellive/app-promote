// 빌드할 때 서버에서만 읽는다. 데이터는 lab/floorplan/publish.mjs 가 만든다.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { LabData } from "@/lib/lab";

export function readLabData(): LabData | null {
  const file = join(process.cwd(), "data/lab/floorplan.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}
