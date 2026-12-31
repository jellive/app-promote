"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";

const FONT_SIZE = 15;

const DAY = {
  box: "#eef1f2",
  text: "#15191c",
  line: "#4b5359",
  paper: "#ffffff",
};
const NIGHT = {
  box: "#2c343b",
  text: "#f3efe6",
  line: "#b9c0c5",
  paper: "#20262c",
};

function themeVariables({ box, text, line, paper }: typeof DAY) {
  return {
    primaryColor: box,
    primaryTextColor: text,
    primaryBorderColor: line,
    secondaryColor: box,
    secondaryTextColor: text,
    secondaryBorderColor: line,
    tertiaryColor: paper,
    tertiaryTextColor: text,
    tertiaryBorderColor: line,
    lineColor: line,
    background: paper,
    mainBkg: box,
    nodeBorder: line,
    clusterBkg: paper,
    clusterBorder: line,
    titleColor: text,
    edgeLabelBackground: paper,
    fontFamily: getComputedStyle(document.body).fontFamily,
    fontSize: `${FONT_SIZE}px`,
  };
}

export function MermaidDiagram({ source }: { source: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"drawing" | "drawn" | "failed">(
    "drawing",
  );
  const isNight = useTheme().resolvedTheme === "dark";

  useEffect(() => {
    let isStale = false;

    async function draw() {
      try {
        const { default: mermaid } = await import("mermaid");
        // 글자 폭을 재서 상자를 그리므로 글꼴이 온 뒤에 그린다
        await document.fonts?.ready;
        if (isStale) return;
        mermaid.initialize({
          startOnLoad: false,
          theme: "base",
          themeVariables: themeVariables(isNight ? NIGHT : DAY),
          flowchart: { curve: "basis" },
        });
        const id = `mermaid-${Math.random().toString(36).slice(2)}`;
        const { svg } = await mermaid.render(id, source);
        if (isStale || !container.current) return;
        container.current.innerHTML = svg;

        // 글자가 14px 보다 작아지기 전까지만 줄이고, 그래도 넘치면 가운데부터 보여 주고 옆으로 민다
        const drawing = container.current.querySelector("svg");
        const width = drawing?.viewBox?.baseVal?.width;
        if (drawing && width) {
          drawing.removeAttribute("height");
          Object.assign(drawing.style, {
            display: "block",
            width: "100%",
            height: "auto",
            maxWidth: `${Math.ceil(width)}px`,
            minWidth: `${Math.ceil((width * 14) / FONT_SIZE)}px`,
            marginInline: "auto",
          });
        }
        setStatus("drawn");
        const frame = container.current.parentElement;
        if (frame)
          frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
      } catch {
        if (!isStale) setStatus("failed");
      }
    }

    draw();
    return () => {
      isStale = true;
    };
  }, [source, isNight]);

  if (status === "failed") {
    return (
      <pre className="overflow-x-auto bg-tint p-4 font-mono text-sm leading-relaxed">
        {source}
      </pre>
    );
  }

  return (
    <div
      role="group"
      aria-label="구조 그림"
      tabIndex={0}
      className="overflow-x-auto pb-2"
    >
      {status === "drawing" && <div className="h-48 bg-tint" />}
      {/* Mermaid 가 innerHTML 로 채운다. React 는 이 안에 자식을 두지 않는다 */}
      <div ref={container} />
    </div>
  );
}
