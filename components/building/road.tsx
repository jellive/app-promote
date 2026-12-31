import Link from "next/link";
import { ContactForm } from "@/components/building/contact-form";
import { BUTTON, TEXT_LINK } from "@/components/building/styles";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "https://github.com/jellive", label: "GitHub" },
  {
    href: "https://www.linkedin.com/in/han-goon-yoo-429980113/",
    label: "LinkedIn",
  },
  {
    href: "https://github.com/jellive/app-promote",
    label: "이 사이트의 저장소",
  },
  { href: "/privacy", label: "개인정보 처리방침" },
];

function RoadLinks({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-6", className)}>
      {LINKS.map(({ href, label }) => (
        <li key={href}>
          <Link href={href} prefetch={false} className={TEXT_LINK}>
            {label}
          </Link>
        </li>
      ))}
      <li className="inline-flex min-h-11 items-center">
        © {new Date().getFullYear()} Jell
      </li>
    </ul>
  );
}

/** 건물 앞길. 첫 화면에서는 연락하는 곳이다 */
export function Road() {
  return (
    <footer id="contact" className="relative asphalt pb-24">
      <div aria-hidden="true" className="h-6.5 kerb" />
      <div className="mx-auto max-w-295 px-3.5 desk:px-6">
        <div aria-hidden="true" className="my-10 h-2 lane desk:mt-13" />
        <div className="grid items-start gap-8 desk:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] desk:gap-12">
          <div>
            <h2 className="font-roof text-[clamp(1.875rem,4vw,3.125rem)] leading-[1.05]">
              찾는 가게가 없다면
            </h2>
            <p className="mt-4 max-w-[34em]">
              1층은 대표작, 2층은 도구와 앱, 3층은 회사에서 만든 것입니다.
              임대가 붙은 곳은 지금 꺼 두었습니다.
            </p>
            <p className="mt-4 max-w-[34em]">
              함께 만들 것이나 궁금한 것이 있으면 적어 주세요. 서울에 있습니다.
            </p>
            <a
              href="mailto:jellive7@gmail.com"
              className="mt-5 inline-block bg-yellow px-6 pt-4 pb-3.5 font-sign text-[1.625rem] leading-none text-coal"
            >
              메일 보내기
            </a>
            <RoadLinks className="mt-5" />
          </div>
          <ContactForm />
        </div>
      </div>
    </footer>
  );
}

/** 안쪽 화면의 앞길 */
export function BackRoad() {
  return (
    <footer className="asphalt mt-auto pb-24 print:hidden">
      <div aria-hidden="true" className="h-6.5 kerb" />
      <div className="mx-auto flex max-w-295 flex-wrap items-center justify-between gap-x-10 gap-y-3 px-3.5 pt-8 desk:px-6">
        <Link href="/#projects" className={cn(BUTTON, "bg-yellow text-coal")}>
          건물로 돌아가기
        </Link>
        <RoadLinks />
      </div>
    </footer>
  );
}
