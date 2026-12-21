import * as T from "three";
import { angle, clamp } from "./sim.js";

// Use object-space coordinates so scratches stay on each panel, including on LOD swaps.
export function finish(source, detail, panorama) {
  const mat = source.clone();
  if (!detail) return mat;
  if (mat.name === "Carbon") {
    // Sub-pixel weaves fade to the averaged finish instead of shimmering at speed.
    mat.metalness = 0.46;
    mat.roughness = 0.38;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 carbonP;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncarbonP=position;",
        );
      shader.fragmentShader =
        "varying vec3 carbonP;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec2 braid=vec2(carbonP.x+carbonP.z,carbonP.y-carbonP.z*.7)*68.;
        float detailScale=1.-smoothstep(.3,1.,length(fwidth(braid)));
        float weave=sin((braid.x+braid.y)*3.14159)*sin((braid.x-braid.y)*3.14159);
        diffuseColor.rgb*=1.1+.43*detailScale*weave;
      `,
        );
    };
    return mat;
  }
  const painted = ["Tangerine", "Acid", "Pulse"].includes(mat.name);
  if (
    !painted &&
    !["Steel", "Titanium", "Aluminium", "Smoked"].includes(mat.name)
  )
    return mat;
  const m = new T.MeshPhysicalMaterial();
  T.MeshStandardMaterial.prototype.copy.call(m, mat);
  m.clearcoat = painted ? 0.78 : 0.34;
  m.clearcoatRoughness = 0.16;
  m.envMapIntensity = painted ? 1.4 : 1.67;
  if (painted) {
    m.metalness = 0.39;
    m.roughness = 0.29;
  }
  if (mat.name === "Smoked") {
    m.transparent = true;
    m.opacity = 0.43;
    m.depthWrite = false;
    m.side = T.FrontSide;
    m.metalness = 0.45;
    m.roughness = 0.16;
    m.userData.damage = { value: 0 };
    m.onBeforeCompile = (shader) => {
      shader.uniforms.fracture = m.userData.damage;
      shader.vertexShader =
        "varying vec3 panel;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\npanel=position;",
        );
      shader.fragmentShader =
        "varying vec3 panel;uniform float fracture;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        if(fracture>.35){
            vec2 q=fract(vec2(panel.x+panel.z,panel.y-panel.z*.36)*2.2)-.5;
            float r=length(q);
            if(r<.06*fracture)discard;
            if(r<.46*fracture && abs(sin(atan(q.y,q.x)*5.+sin(r*16.)*.26))*r<.013)diffuseColor=vec4(.73,.9,1.,.94);
        }`,
        );
    };
    return m;
  }
  m.userData.dust = { value: 0 };
  m.customProgramCacheKey = () => (painted ? "paint-coat" : "bare-metal");
  m.userData.damage = { value: 0 };
  m.onBeforeCompile = (shader) => {
    if (painted) {
      shader.uniforms.landscapeMap = panorama;
      shader.fragmentShader =
        "uniform sampler2D landscapeMap;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        vec3 coatRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        vec2 coatUV=vec2(fract(atan(coatRay.z,coatRay.x)*.159155+.5),clamp(.46+coatRay.y*.43,.06,.96));
        float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
        vec3 horizon=textureLod(landscapeMap,coatUV,1.6).rgb;
        float rimLight=1.-smoothstep(.015,.085,abs(coatRay.y-.33));
        outgoingLight+=(horizon*(.17+.57*grazing)+vec3(.46,.33,.22)*rimLight)*(1.-damage*.65)*(1.-sand*.75);
        #include <opaque_fragment>
      `,
        );
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.43*sand+.31*charred+.22*scuff-.075*flake,.12,.94);`,
    );
    shader.uniforms.damage = m.userData.damage;
    shader.uniforms.roadDust = m.userData.dust;
    shader.vertexShader =
      "uniform float damage; varying vec3 localP;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalP = position; transformed.x -= damage * sign(position.x) * smoothstep(1.82,2.54,abs(position.x)) * (.085+.043*sin(position.z*15.));",
      );
    shader.fragmentShader =
      `
 uniform float damage,roadDust; varying vec3 localP;
 float hashChip(vec2 p){return fract(sin(dot(p,vec2(19.81,79.37)))*3171.41);}
 ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 uvChip=vec2(localP.x+localP.z*.62,localP.y+localP.x*.17-localP.z*.12);
 vec2 cell=uvChip*vec2(12.,105.);
 float h=hashChip(floor(cell));
 float scuff=step(.951,h)*smoothstep(.38,.5,.5-abs(fract(cell.y)-.5))*(1.-smoothstep(.13,.45,abs(fract(cell.x)-.5)));
 float dirt=hashChip(floor(uvChip*490.));
 float grit = hashChip(floor(uvChip*160.));
 float flake = smoothstep(.965,1.,grit) * (1.-smoothstep(.003,.012,fwidth(uvChip.x)));
 float charred = smoothstep(.6,1.,damage*(.4+grit)+.27*sin(localP.x*9.+localP.y*18.));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.063,.044,.035),charred*.86);
 diffuseColor.rgb*=.86+.18*dirt+flake*.42;
 float sand = (1.-smoothstep(.28,.98,localP.y+.09*grit)) * (.06+.2*dirt+.55*roadDust);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.28,.114,.048),sand*.64);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.057,.04),scuff*.83);
 diffuseColor.rgb*=mix(.65,1.,smoothstep(.27,1.28,localP.y));
 `,
      );
  };
  return m;
}

export function rig(body, wheels, turret, jets, shadow) {
  const start = turret.position.x;
  // Independent wheel travel compensates sprung mass pitch and roll.
  const rest = wheels.map((w) => w.position.clone());
  let pitch = 0,
    roll = 0,
    drop = 0,
    pv = 0,
    rv = 0,
    dv = 0,
    lastV = 0,
    vz = 0,
    kick = 0,
    lastShot = -1;
  const barrels = jets.children.filter((o) => o.isMesh);
  return (c, g, dt, reduce, yaw) => {
    if (!c) return;
    const accel = clamp((c.v - lastV) / Math.max(dt, 0.016), -42, 35);
    lastV = c.v;
    if (c.vz === 0 && vz < -4) dv = Math.max(-1.45, vz * 0.13);
    vz = c.vz;
    if (g.t < 0)
      ((pitch = roll = drop = pv = rv = dv = kick = lastV = 0),
        (lastShot = -1));
    const goalRoll =
      c.steer * Math.min(1, Math.abs(c.v) / 25) * (c.drift ? 0.092 : 0.052);
    const goalPitch = clamp(
      (c.travel
        ? (c.travel[2] + c.travel[3] - c.travel[0] - c.travel[1]) * 0.12
        : 0) +
        accel * 0.0016 +
        c.vz * 0.015,
      -0.14,
      0.14,
    );
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      pv += ((goalPitch - pitch) * 152 - 18 * pv) * h;
      rv += ((goalRoll - roll) * 118 - 14 * rv) * h;
      dv += (-drop * 208 - 15 * dv) * h;
      pitch += pv * h;
      roll += rv * h;
      drop += dv * h;
    }
    const scale = reduce ? 0.28 : 1;
    body.rotation.set(roll * scale, 0, pitch * scale);
    body.position.y = c.lift + drop * scale;
    for (let i = 0; i < wheels.length; i++) {
      const v = rest[i];
      wheels[i].position.y =
        v.y +
        (c.travel?.[i] || 0) * scale +
        clamp((roll * v.z - pitch * v.x - drop) * scale, -0.093, 0.112);
    }
    shadow.material.opacity = 0.91 / (1 + c.lift * 0.55);
    // Jets are children of the sprung chassis. Keep their transforms local.
    for (const b of barrels) {
      b.material.color.setHex(
        c.kick && !c.boost
          ? 0xff8629
          : c.stage === 3
            ? 0xecbbff
            : c.stage === 2
              ? 0x70eaff
              : 0x429aff,
      );
      b.scale.y = reduce
        ? 1
        : 0.43 +
          0.17 * c.stage +
          0.19 * Math.sin(49 * g.t + b.position.z * 13) +
          0.12 * Math.sin(g.t * 72);
      b.position.x = -2.48 - b.scale.y * 1.3;
    }
    const goal = -(c.gun || 0) + yaw;
    turret.rotation.y +=
      angle(goal - turret.rotation.y) * (1 - Math.exp(-dt * 16));
    if (
      g.events.some((e) => e.id === c.id && e.type === "shot" && e.t > lastShot)
    ) {
      lastShot = g.t;
      kick = 0.14;
    }
    turret.position.x = start - kick * scale;
    kick *= Math.exp(-dt * 17);
  };
}

export function tireFx(scene, map) {
  const count = 144,
    quad = new T.PlaneGeometry(1, 1);
  const marks = new T.InstancedMesh(
    quad,
    new T.MeshBasicMaterial({
      color: 0x100d16,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
    count,
  );
  const smoke = new T.InstancedMesh(
    quad,
    new T.MeshBasicMaterial({
      map,
      color: 0xf2d5bb,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
    count,
  );
  for (const m of [marks, smoke]) {
    scene.add(m);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  const obj = new T.Object3D(),
    history = Array.from({ length: count }, () => ({ t: -100 }));
  let cursor = 0,
    prev = null,
    clock = -1;
  return (g, c, cam, reduce) => {
    marks.visible = smoke.visible = !!c && !reduce;
    if (!marks.visible) {
      clock = Infinity;
      return;
    }
    if (g.t < clock) {
      history.forEach((o) => (o.t = -100));
      prev = null;
    }
    clock = g.t;
    if (
      !c.dead &&
      c.lift < 0.12 &&
      Math.abs(c.v) > 7 &&
      (c.drift || Math.abs(c.slide) > 7)
    ) {
      const span = prev ? Math.hypot(c.x - prev.x, c.z - prev.z) : 1;
      if (span > 0.37) {
        const dx = Math.cos(c.h),
          dz = Math.sin(c.h);
        const next = { x: c.x, z: c.z };
        for (const s of [-1, 1]) {
          const x = c.x - dx * 1.43 - s * dz,
            z = c.z - dz * 1.43 + s * dx;
          next[s] = { x, z };
          if (!prev || span > 5) continue;
          const a = prev[s];
          Object.assign(history[cursor++ % count], {
            t: g.t,
            h: Math.atan2(z - a.z, x - a.x),
            s,
            x: (x + a.x) / 2,
            z: (z + a.z) / 2,
            len: Math.hypot(x - a.x, z - a.z) + 0.012,
          });
        }
        prev = next;
      }
    } else prev = null;
    let n = 0,
      k = 0;
    for (const p of history) {
      const age = g.t - p.t;
      if (age > 3.5) continue;
      obj.position.set(p.x, 0.064, p.z);
      obj.rotation.set(-Math.PI / 2, -p.h, 0, "YXZ");
      obj.scale.set(p.len, 0.33 * Math.min(1, 3.5 - age), 1);
      obj.updateMatrix();
      marks.setMatrixAt(n++, obj.matrix);
      if (age > 0.78) continue;
      obj.position.y = 0.27 + age * 1.6;
      obj.position.z += age * p.s;
      obj.quaternion.copy(cam.quaternion);
      obj.scale.setScalar((0.8 + age * 4) * (1 - age / 0.78));
      obj.updateMatrix();
      smoke.setMatrixAt(k++, obj.matrix);
    }
    marks.count = n;
    smoke.count = k;
    smoke.instanceMatrix.needsUpdate = marks.instanceMatrix.needsUpdate = true;
  };
}

// Pool every plume and ember, including secondary blast rings.
export function combatFX(scene, map) {
  const pool = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      map,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    224,
  );
  pool.frustumCulled = false;
  pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(pool);
  const dummy = new T.Object3D(),
    color = new T.Color();
  let count = 0;
  function puff(camera, x, y, z, r, col, brightness) {
    if (count >= pool.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.quaternion.copy(camera.quaternion);
    dummy.scale.setScalar(r);
    dummy.updateMatrix();
    pool.setMatrixAt(count, dummy.matrix);
    pool.setColorAt(count++, color.setHex(col).multiplyScalar(brightness));
  }
  return (g, cam, reduce, player) => {
    count = 0;
    if (g && !reduce) {
      for (let i = 0; i < 26; i++) {
        const x = 4 + ((i * 12.47 - g.t + 350) % 35),
          side = (i % 2 ? 1 : -1) * (5 + (i % 9));
        const y = (i * 2.83 + 7 + g.t * (g.race ? 1.2 : 0.35)) % 7;
        puff(
          cam,
          player.x + Math.cos(player.h) * x - Math.sin(player.h) * side,
          y,
          player.z + Math.sin(player.h) * x + Math.cos(player.h) * side,
          g.race ? 0.17 : 2.4,
          g.race ? 0xff7921 : 0xb57a45,
          Math.min(1, y, 7 - y) * (g.race ? 0.93 : 0.19),
        );
      }
      for (const c of g.cars) {
        if (c.dead) continue;
        const x = Math.cos(c.h),
          z = Math.sin(c.h);
        if (c.smoke)
          for (let i = 0; i < 12; i++) {
            const a = (g.t + i / 12) % 1;
            puff(
              cam,
              c.x - x * (3 + 10 * a),
              1 + 2 * a,
              c.z - z * (3 + 10 * a),
              3 + 5 * a,
              0xb4b4c7,
              0.25 * (1 - a),
            );
          }
        if (c.chain > 0.12 && c.drift && c.lift < 0.15) {
          const tint =
            c.chain > 1.8
              ? 0xba54ff
              : c.chain > 1.12
                ? 0x149cff
                : c.chain > 0.42
                  ? 0xff5705
                  : 0xffdc0e;
          for (const side of [-1, 1])
            for (let i = 0; i < 5; i++) {
              const u = (g.t * 6 + i * 0.2) % 1;
              puff(
                cam,
                c.x - x * (1.5 + u * 2) - side * z,
                0.14 + u * 0.4,
                c.z - z * (1.5 + u * 2) + side * x,
                0.42 - u * 0.29,
                tint,
                1.55,
              );
            }
        }
      }
      for (const p of g.ordnance)
        if (!p.mine && !p.bullet)
          for (let i = 1; i <= 6; i++)
            puff(
              cam,
              p.x - i * Math.cos(p.h),
              1.3,
              p.z - i * Math.sin(p.h),
              0.5 + i * 0.25,
              i === 1 ? 0xff8818 : 0xbcada5,
              0.65 / i,
            );
      for (const e of g.events) {
        const t = g.t - e.t;
        if (e.type === "blast" || e.type === "detonate") {
          if (t < 0.34)
            for (let i = 0; i < 16; i++) {
              const a = (i * Math.PI) / 8,
                radius = 1 + Math.sqrt(t) * 10;
              puff(
                cam,
                e.x + Math.cos(a) * radius,
                0.18 + t,
                e.z + Math.sin(a) * radius,
                1.25 + 3 * t,
                0xffad67,
                0.74 * (1 - t / 0.34),
              );
            }
          for (let j = 0; j < 27; j++) {
            const a = j * 2.4,
              k = Math.sqrt(t) * (0.9 + (j % 6));
            puff(
              cam,
              e.x + Math.sin(a) * k,
              1 + t * (j % 9),
              e.z + Math.cos(a) * k,
              2.5 + t * 4,
              j % 2 ? 0xff4906 : 0xffb428,
              1.4 * (1 - t / 0.48),
            );
          }
        }
        if (e.type === "landing" && t < 0.34) {
          for (let i = 0; i < 10; i++) {
            const a = (i * Math.PI) / 5;
            puff(
              cam,
              e.x + Math.cos(a) * (1 + t * 8),
              0.14 + t * 0.9,
              e.z + Math.sin(a) * (1 + t * 8),
              1.6 + t * 3,
              0xe9aa73,
              0.48 * (1 - t / 0.34),
            );
          }
        }
        if (e.type === "shot" && t < 0.09)
          puff(
            cam,
            e.tx,
            2.15 + g.cars[e.id].lift,
            e.tz,
            1.55,
            0xffac32,
            1 - t / 0.09,
          );
        if (e.type === "spark" && t < 0.21)
          for (let i = 0; i < 8; i++)
            puff(
              cam,
              e.tx + Math.sin(i * 4) * 8 * t,
              1 + t * (i + 1),
              e.tz + Math.cos(i * 4) * 8 * t,
              0.32,
              0xffb92a,
              1 - t / 0.21,
            );
      }
      for (const c of g.cars)
        if (!c.dead && c.hp < c.maxHp * 0.35) {
          for (let j = 0; j < 6; j++) {
            const t = (g.t * 2 + j / 6) % 1;
            const d = 1.5 - t * c.v * 0.14;
            puff(
              cam,
              c.x + Math.cos(c.h) * d,
              1.45 + t,
              c.z + Math.sin(c.h) * d,
              0.8 + t,
              0xff5000,
              1 - t,
            );
          }
        }
    }
    pool.count = count;
    pool.visible = count > 0;
    if (count) {
      pool.instanceMatrix.needsUpdate = pool.instanceColor.needsUpdate = true;
    }
  };
}

// Ballistic fragments retain their world-space origin when a network
// snapshot replaces the event list. No new geometry during combat.
export function wreckage(scene) {
  const pool = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ metalness: 0.59, roughness: 0.31 }),
    48,
  );
  pool.frustumCulled = false;
  pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(pool);
  const debris = Array.from({ length: 48 }, () => ({ life: 0 }));
  const temp = new T.Object3D(),
    color = new T.Color();
  let last = -1,
    next = 0;
  return (g, reduce) => {
    pool.visible = false;
    if (!g || reduce || g.t < last) {
      last = -1;
      for (const p of debris) p.life = 0;
      return;
    }
    const dt = g.t - last;
    for (const e of g.events) {
      if (e.t <= last || !["impact", "blast", "detonate"].includes(e.type))
        continue;
      const source = g.cars[e.id];
      for (let i = 0; i < (e.type === "impact" ? 6 : 16); i++) {
        const p = debris[next++ % debris.length];
        const a = i * 2.4 + e.t,
          v = source && e.type === "impact" ? source.v * 0.45 : 0;
        Object.assign(p, {
          life: 1.35,
          x: e.x,
          y: 0.84,
          z: e.z,
          vx: Math.cos(a) * (4 + (i % 7)) + v * Math.cos(source?.h || 0),
          vz: Math.sin(a) * (4 + (i % 7)) + v * Math.sin(source?.h || 0),
          vy: 3 + (i % 7),
        });
      }
    }
    last = g.t;
    let n = 0;
    for (const [i, p] of debris.entries()) {
      if (p.life <= 0) continue;
      const step = Math.min(0.1, dt);
      p.life -= step;
      p.vy -= step * 21;
      p.x += step * p.vx;
      p.y += step * p.vy;
      p.z += step * p.vz;
      if (p.y < 0.1) {
        p.y = 0.1;
        p.vy *= -0.39;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      temp.position.set(p.x, p.y, p.z);
      temp.rotation.set(p.life * ((i % 3) + 3), i + p.life * 8, p.life * 7);
      temp.scale
        .set(0.11 + 0.07 * (i % 5), 0.043, 0.12 + 0.06 * (i % 4))
        .multiplyScalar(Math.min(1, Math.max(0, p.life * 5)));
      temp.updateMatrix();
      pool.setMatrixAt(n, temp.matrix);
      pool.setColorAt(n++, color.setHex([0xff6b18, 0x434054, 0xb9bbc5][i % 3]));
    }
    pool.visible = n > 0;
    pool.count = n;
    if (n) {
      pool.instanceMatrix.needsUpdate = true;
      pool.instanceColor.needsUpdate = true;
    }
  };
}

// Wait for sustained pressure or headroom before changing GPU resolution.
export function qualityWindow(max) {
  let ratio = max,
    seconds = 0,
    count = 0,
    healthy = 0;
  return (dt) => {
    if (!dt || dt > 0.15) return ratio;
    seconds += dt;
    count++;
    if (seconds >= 2.5) {
      const cost = seconds / count;
      healthy = cost < 0.0185 ? healthy + 1 : 0;
      ratio = clamp(
        ratio + (cost > 0.023 ? -0.12 : healthy >= 2 ? 0.06 : 0),
        max * 0.72,
        max,
      );
      seconds = count = 0;
    }
    return ratio;
  };
}
