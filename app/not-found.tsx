import type { Metadata } from "next";
import Link from "next/link";
import { BoardSign } from "@/components/building/big-sign";
import { Inside } from "@/components/building/inside";
import { SameFloor } from "@/components/building/same-floor";

export const metadata: Metadata = { title: "빈 가게" };

export default function NotFound() {
  return (
    <Inside
      sign={
        <BoardSign
          name="빈 가게"
          tagline="이 주소에는 가게가 없습니다"
          look={{ bg: "#8f9396", fg: "#1f2427", font: "sign", size: 84 }}
          isOff
        />
      }
      after={<SameFloor floor={1} title="1층 대표작" />}
    >
      <p className="max-w-[40em]">
        주소가 바뀌었거나 처음부터 없던 곳입니다.{" "}
        <Link
          href="/#projects"
          className="font-bold text-link underline underline-offset-4"
        >
          건물 앞
        </Link>
        에서 간판을 보고 다시 골라 주세요.
      </p>
    </Inside>
  );
}
