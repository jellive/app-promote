import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BoardSign } from "@/components/building/big-sign";
import { Inside } from "@/components/building/inside";
import { BUTTON, TEXT_LINK } from "@/components/building/styles";

const DESCRIPTION = "Jell 이 만든 서비스의 개인정보 처리방침";

export const metadata: Metadata = {
  title: "개인정보 처리방침",
  description: DESCRIPTION,
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "Jell Portfolio",
    title: "개인정보 처리방침 | Jell",
    description: DESCRIPTION,
    url: "/privacy",
    // openGraph 를 적으면 상위의 그림이 빠진다
    images: "/opengraph-image",
  },
};

const LIST = "mt-3 list-disc space-y-1.5 pl-5";
const MAIL = `${TEXT_LINK} text-link`;

// 앱 스토어에 이 주소를 냈고, 다른 문서가 번호로 가리킬 수 있어 번호를 둔다
const SECTIONS: { title: string; body: ReactNode }[] = [
  {
    title: "수집하는 개인정보의 항목",
    body: (
      <>
        <p>회사는 서비스 제공을 위해 아래와 같은 개인정보를 수집합니다:</p>
        <ul className={LIST}>
          <li>
            <b>이메일 주소:</b> 사용자 식별 및 서비스 이용을 위한 필수 정보
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "개인정보의 수집 및 이용 목적",
    body: (
      <>
        <p>회사는 수집한 개인정보를 다음과 같은 목적으로 이용합니다:</p>
        <ul className={LIST}>
          <li>
            <b>서비스 제공 및 운영:</b> 사용자의 데이터를 저장하고, 이를
            기반으로 원활한 서비스 제공
          </li>
          <li>
            <b>사용자 식별 및 관리:</b> 이메일 주소를 통해 사용자 계정을
            생성하고 관리
          </li>
          <li>
            <b>고객 지원:</b> 이메일을 통한 문의 및 지원 서비스 제공
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "개인정보의 보관 및 파기",
    body: (
      <>
        <p>
          회사는 사용자의 개인정보를 서비스 이용 기간 동안 보관하며, 사용자가
          서비스 탈퇴를 요청하거나 동의 철회를 요청할 경우 즉시 해당 정보를
          파기합니다.
        </p>
        <p className="mt-3">
          단, 관련 법령에 의해 보관이 요구되는 경우에는 해당 법령에서 정한 기간
          동안 보관합니다.
        </p>
        <h3 className="mt-5 text-[1.25rem]">보관하는 개인정보</h3>
        <p>이메일 주소 및 앱 사용 관련 데이터</p>
        <p>보관 기간: 서비스 이용 기간 동안</p>
        <h3 className="mt-5 text-[1.25rem]">파기 절차 및 방법</h3>
        <p>전자적 파일 형태의 정보는 복구 불가능한 방법으로 삭제</p>
      </>
    ),
  },
  {
    title: "개인정보의 제3자 제공",
    body: (
      <p>
        회사는 <b>원칙적으로 사용자의 개인정보를 외부에 제공하지 않습니다.</b>{" "}
        단, 사용자의 사전 동의가 있거나 법령에 의하여 요구되는 경우에는 예외로
        합니다.
      </p>
    ),
  },
  {
    title: "개인정보의 처리 위탁",
    body: (
      <>
        <p>
          회사는 서비스 제공을 위해 아래와 같은 외부 업체에 개인정보 처리를
          위탁하고 있습니다:
        </p>
        <ul className={LIST}>
          <li>
            <b>위탁업체:</b> Google Firebase
          </li>
          <li>
            <b>위탁 내용:</b> Firebase Firestore를 통한 이메일 주소 및 앱 사용
            관련 데이터 저장
          </li>
        </ul>
        <p className="mt-3">
          회사는 위탁 업체가 개인정보 보호 관련 법령을 준수하도록 관리 및
          감독하고 있습니다.
        </p>
      </>
    ),
  },
  {
    title: "개인정보 보호를 위한 기술적/관리적 조치",
    body: (
      <>
        <p>
          회사는 개인정보의 안전성 확보를 위해 다음과 같은 조치를 취하고
          있습니다:
        </p>
        <ul className={LIST}>
          <li>
            <b>접근 통제:</b> 개인정보에 대한 접근 권한을 최소한의 인원으로 제한
          </li>
          <li>
            <b>보안 시스템:</b> 해킹 및 외부 침입 방지를 위한 보안 시스템 운영
          </li>
        </ul>
      </>
    ),
  },
  {
    title: "사용자의 권리",
    body: (
      <>
        <p>
          사용자는 언제든지 자신의 개인정보 삭제를 요청할 수 있으며, 해당 요청은
          아래의 이메일을 통해 접수하실 수 있습니다. 요청이 접수되면 관련 법령에
          따라 개인정보가 처리됩니다.
        </p>
        <p className="mt-3">
          <b>개인정보 삭제/탈퇴 요청:</b>{" "}
          <a href="mailto:jellive7@gmail.com" className={MAIL}>
            jellive7@gmail.com
          </a>
        </p>
      </>
    ),
  },
  {
    title: "개인정보 보호 책임자 및 연락처",
    body: (
      <>
        <p>
          회사는 개인정보 보호에 대한 책임을 지기 위해 개인정보 보호 책임자를
          지정하고 있으며, 개인정보와 관련한 문의는 아래의 연락처로 문의해주시기
          바랍니다.
        </p>
        <p className="mt-3">
          <b>개인정보 보호 책임자:</b> Jell
        </p>
        <p>
          <b>연락처:</b>{" "}
          <a href="mailto:jellive7@gmail.com" className={MAIL}>
            jellive7@gmail.com
          </a>
        </p>
      </>
    ),
  },
  {
    title: "기타",
    body: (
      <p>
        본 개인정보 처리방침은 관련 법령 및 회사의 내부 방침에 따라 변경될 수
        있으며, 변경 시에는 어플 내 공지사항을 통해 안내드릴 예정입니다.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <Inside
      isQuiet
      sign={
        <BoardSign
          name="개인정보 처리방침"
          look={{ bg: "#ffffff", fg: "#15191c", font: "roof", size: 60 }}
        />
      }
    >
      <div className="mx-auto max-w-[44em]">
        <p>
          Jell(이하 &quot;회사&quot; 또는 &quot;우리&quot;)은 사용자의 개인정보
          보호를 매우 중요하게 생각하며, <b>『개인정보 보호법』</b> 및 관련
          법령을 준수하고 있습니다.
        </p>
        <p className="mt-3">
          본 개인정보 처리방침은 회사에서 제공하는 서비스를 이용하는
          사용자로부터 수집하는 개인정보와 그 처리에 관한 사항을 규정하고
          있습니다.
        </p>
        <p className="mt-5">
          공고일자: <b>2024년 9월 23일</b>
          <br />
          시행일자: <b>2024년 9월 23일</b>
        </p>
        {SECTIONS.map(({ title, body }, i) => (
          <section key={title} className="mt-9 border-t-2 border-line pt-6">
            <h2 className="mb-3 text-[1.5rem] desk:text-[1.625rem]">
              {i + 1}. {title}
            </h2>
            {body}
          </section>
        ))}
        <div className="mt-9 border-t-2 border-line pt-6">
          <p>개인정보 보호에 대한 문의사항이 있으신가요?</p>
          <a
            href="mailto:jellive7@gmail.com"
            className={`${BUTTON} mt-3 bg-red text-white`}
          >
            문의하기
          </a>
        </div>
      </div>
    </Inside>
  );
}
