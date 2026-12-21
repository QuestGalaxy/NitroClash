// Share the existing rock texture across steel, masonry and the canyon.
// World-space grain keeps the scale independent of instance dimensions.
export function weather(material, grain) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grainAtlas = { value: grain };
    shader.vertexShader =
      "varying vec3 yard; varying vec3 face;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      yard=(instanceMatrix*vec4(position,1.)).xyz;
      face=abs(normalize(mat3(instanceMatrix)*normal));`,
      );
    shader.fragmentShader =
      "uniform sampler2D grainAtlas; varying vec3 yard; varying vec3 face;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec2 plane=vec2(yard.x*face.z+yard.z*face.x+yard.x*face.y,yard.y+yard.z*face.y);
      vec3 dust=texture2D(grainAtlas,plane*.092).rgb;
      float wear=texture2D(grainAtlas,plane*vec2(.68,.18)).r;
      float seam=abs(fract(plane.y*.72)-.5);
      float ledge=1.-smoothstep(.0,.012+fwidth(plane.y),seam);
      float occlusion=.52+.48*smoothstep(-.35,3.8,yard.y);
      diffuseColor.rgb*=occlusion*(.73+.79*dust.r+.4*wear-.18*ledge);
      diffuseColor.rgb+=vec3(.085,.054,.033)*wear*face.y;
      `,
      );
  };
}

// The road UV follows distance, including on hairpins. Paint rubber streaks,
// uneven aggregate and reflected tunnel lighting in the existing road pass.
export function pavement(material, length) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.trackMetres = { value: length };
    shader.fragmentShader =
      "uniform float trackMetres;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
      float metres=vMapUv.x*trackMetres/56.;
      float lane=abs(vMapUv.y-.5)*2.;
      float tunnel=smoothstep(144.,154.,metres)*(1.-smoothstep(199.,207.,metres));
      vec3 grit=texture2D(map,vMapUv*vec2(2.3,4.2)).rgb;
      float polish=smoothstep(.045,.36,grit.r);
      float tyre=abs(fract(vMapUv.y*3.+.02*sin(metres*.17))-.5);
      float marks=1.-smoothstep(.015,.1,abs(tyre-.147));
      diffuseColor.rgb*= (.84+.65*grit.r-.28*marks)*(1.-.55*pow(lane,6.));
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
        roughnessFactor=clamp(.64-.25*polish-.15*marks,.26,.75);
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float reflection=pow(lane,4.)*(.1+.9*polish);
        float seam=abs(fract(metres*.125)-.5);
        float rib=1.-smoothstep(.01,.09+fwidth(metres)*.08,seam);
        float gantry=smoothstep(692.,705.,metres)*(1.-smoothstep(759.,771.,metres));
        float launch=1.-smoothstep(.03,.15+fwidth(metres)*.08,abs(fract((metres-704.)/15.+.5)-.5));
        outgoingLight*=1.-.15*tunnel*rib-.33*gantry*launch;
        vec2 wobble=grit.rg-.22;
        float stripe=1.-smoothstep(.01,.13,abs(lane-.72+wobble.x*.18));
        outgoingLight+=stripe*(.25+polish)*tunnel*vec3(.045,.21,.34);
        outgoingLight+=vec3(.22,.065,.008)*gantry*(.6+grit.r)*stripe;

        float pool=pow(.5+.5*cos((metres-151.)*1.570796),3.);
        outgoingLight+=reflection*mix(vec3(.39,.105,.015)*(.3+.7*pool),vec3(.03,.46,.65),tunnel);
        outgoingLight+=tunnel*pool*vec3(.26,.095,.026)*(.15+polish);
        #include <opaque_fragment>`,
        );
  };
}
