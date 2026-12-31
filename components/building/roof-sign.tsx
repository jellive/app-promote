import Link from "next/link";

/** 첫 화면의 옥상 간판 */
export function RoofSign() {
  return (
    <header>
      <div className="flex justify-center pt-6.5 desk:pt-11.5">
        <div className="roof-board border-7 border-[#d4d8da] bg-white px-4.5 pt-2.5 pb-3 text-center desk:border-10 desk:px-10 desk:pt-3.5 desk:pb-4">
          <h1 className="font-roof text-[clamp(3.625rem,10vw,8.625rem)] leading-[.95] tracking-[-.01em] text-red">
            Jell
          </h1>
          <p className="mt-1.5 font-sign text-[clamp(1.25rem,2.7vw,2.125rem)] leading-[1.1] text-navy">
            앱, 웹, 3D, 게임 만드는 풀스택 개발자
          </p>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="roof-legs mx-auto h-10 w-[min(620px,74%)]"
      />
    </header>
  );
}

/** 안쪽 화면의 작은 옥상 간판. 건물로 돌아간다 */
export function RoofLink() {
  return (
    <Link
      href="/"
      className="roof-board inline-grid min-h-11 place-items-center border-5 border-[#d4d8da] bg-white px-4 pt-1.5 pb-1 font-roof text-[1.875rem] leading-none text-red"
    >
      Jell
      <span className="sr-only">, 건물로 돌아가기</span>
    </Link>
  );
}
