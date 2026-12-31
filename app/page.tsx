import type { Metadata } from "next";
import { Building } from "@/components/building/building";
import { NightSwitch } from "@/components/building/night-switch";
import { Road } from "@/components/building/road";
import { RoofSign } from "@/components/building/roof-sign";
import { SideSigns } from "@/components/building/side-signs";
import { HomePageJsonLd } from "@/components/seo/json-ld";
import { projectsData } from "@/data/projects";
import { floorsForHome } from "@/lib/building";

export const metadata: Metadata = {
  title: "개발자 Jell - 풀스택 개발자 포트폴리오",
  description: `앱, 웹, 3D, 게임을 만드는 8년+ 경력의 풀스택 개발자. 쿡팅, 모델 시험실, LAST BOSS 등 ${projectsData.length}개 프로젝트.`,
};

export default function HomePage() {
  return (
    <>
      <HomePageJsonLd />
      <div className="relative mx-auto max-w-295 px-3.5 desk:px-6">
        <RoofSign />
        <div className="building-frame relative">
          <SideSigns
            isUpright
            className="bg-(--grout) px-2.5 pt-3.5 [--focus:var(--color-yellow)] desk:px-4 wide:absolute wide:top-6.5 wide:-right-18.5 wide:z-10 wide:grid wide:gap-3 wide:bg-transparent wide:p-0 wide:[--focus:inherit]"
          />
          <Building floors={floorsForHome()} />
        </div>
      </div>
      <Road />
      <NightSwitch className="fixed right-4.5 bottom-4.5 z-20" />
    </>
  );
}
