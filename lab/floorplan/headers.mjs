// 모델이 쓴 코드를 돌리는 문서의 격리 헤더. next.config.mjs(뷰어)와 grade.mjs(채점 페이지)가 같이 쓴다.
// sandbox 때문에 문서의 출처가 "null" 이 되어, 자기 서버의 모듈도 CORS 헤더가 있어야 읽는다.
export const LAB_HEADERS = {
  "Content-Security-Policy":
    "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; frame-ancestors 'self'",
  "Access-Control-Allow-Origin": "*",
  "X-Content-Type-Options": "nosniff",
};
