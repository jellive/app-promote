// 모델이 낸 scene.js 를 불러 장면을 만든다. 뷰어와 채점기가 모두 이 파일로 부르므로 보이는 방이 곧 채점한 방이다.
// scene.js 는 `export function createScene(THREE)` 로 THREE.Object3D 를 돌려주는 ES 모듈이다.
// 못 만들면 이유가 적힌 오류를 던진다.

export async function loadScene(THREE, url) {
  seedRandom();
  const { createScene } = await import(url).catch(failAs("scene.js 를 읽다"));
  if (typeof createScene !== "function") {
    throw new Error("scene.js 가 createScene 을 export 하지 않았다");
  }
  let scene;
  try {
    scene = createScene(THREE);
  } catch (error) {
    failAs("장면을 만들다")(error);
  }
  if (!(scene instanceof THREE.Object3D)) {
    throw new Error("createScene 이 THREE.Object3D 를 돌려주지 않았다");
  }
  return scene;
}

// 모델 코드에서 난 오류를 한 줄 이유로 바꿔 던진다
export const failAs = (doing) => (error) => {
  let detail;
  try {
    detail = String(error);
  } catch {
    // String() 이 부르는 toString 도 모델 코드일 수 있다
    detail = "읽을 수 없는 값을 던졌다";
  }
  const line = detail.replace(/\s+/g, " ").slice(0, 200);
  throw new Error(`${doing} 실패했다: ${line}`);
};

// 언제 불러도 같은 방이 나오게 한다(mulberry32)
function seedRandom() {
  let state = 20261223;
  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
