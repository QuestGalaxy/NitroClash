import * as T from "three";

// Optional Ultra pass. Sample the resolved canvas after tone mapping, leaving
// the HUD and centre of the road sharp. Keep Auto free of framebuffer copies.
export function speedLens(renderer) {
  const size = new T.Vector2();
  const uniforms = { frame: { value: null }, amount: { value: 0 } };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `varying vec2 vUv;
  void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv;
    uniform sampler2D frame;
    uniform float amount;
    void main(){
      vec2 dir=vUv-vec2(.5,.57);
      float edge=smoothstep(.31,.53,length(dir*vec2(1.,.62)));
      vec2 delta=dir*amount*edge*.008;
      vec3 base=texture2D(frame,vUv).rgb;
      vec3 col=base;
      if(edge>.002) {
        col=base*.32;
        col+=texture2D(frame,vUv-delta).rgb*.25;
        col+=texture2D(frame,vUv-delta*2.).rgb*.2;
        col+=texture2D(frame,vUv-delta*3.).rgb*.14;
        col+=texture2D(frame,vUv-delta*4.).rgb*.09;
      }
      gl_FragColor=vec4(col,1.);
    }`,
  });
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  screen.frustumCulled = false;
  return (enabled, amount) => {
    let texture = uniforms.frame.value;
    if (!enabled) {
      if (texture) {
        texture.dispose();
        uniforms.frame.value = null;
      }
      return;
    }
    if (amount <= 0) return;
    renderer.getDrawingBufferSize(size);
    if (
      !texture ||
      texture.image.width !== size.x ||
      texture.image.height !== size.y
    ) {
      texture?.dispose();
      texture = uniforms.frame.value = new T.FramebufferTexture(size.x, size.y);
      texture.magFilter = texture.minFilter = T.LinearFilter;
    }
    uniforms.amount.value = amount;
    renderer.copyFramebufferToTexture(texture);
    renderer.render(screen, camera);
  };
}
