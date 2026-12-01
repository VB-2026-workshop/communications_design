import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Brush variation, edge wear and hatch shadows operate in world units, not box UVs.
export function illustratedMaterial(material,{scale=1,wear=.16,hatch=.14,bands=.35,textureStrength=1}={}){
  material.onBeforeCompile=shader=>{
    shader.uniforms.paintScale={value:scale};shader.uniforms.paintWear={value:wear};shader.uniforms.paintHatch={value:hatch};shader.uniforms.paintBands={value:bands};shader.uniforms.paintTextureStrength={value:textureStrength};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPaintPosition;').replace('#include <project_vertex>','#include <project_vertex>\nvPaintPosition=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vPaintPosition;uniform float paintScale,paintWear,paintHatch,paintBands,paintTextureStrength;
      float paintHash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,39.425)))*43758.5453);}
      float paintNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(paintHash(i),paintHash(i+vec3(1,0,0)),f.x),mix(paintHash(i+vec3(0,1,0)),paintHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(paintHash(i+vec3(0,0,1)),paintHash(i+vec3(1,0,1)),f.x),mix(paintHash(i+vec3(0,1,1)),paintHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
    `).replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuse,diffuseColor.rgb,paintTextureStrength);').replace('#include <color_fragment>',`#include <color_fragment>
      vec3 pp=vPaintPosition*paintScale;
      float broad=paintNoise(pp*1.7),fine=paintNoise(pp*29.);
      float drips=paintNoise(vec3(pp.x*12.,pp.y*.28,pp.z*12.));
      float chips=smoothstep(.65,.80,paintNoise(pp*8.)*.72+fine*.28);
      diffuseColor.rgb*=.84+broad*.24+fine*.09;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.25,.15),chips*paintWear);
      diffuseColor.rgb*=1.-smoothstep(.64,.84,drips)*paintWear*.9;
    `).replace('#include <opaque_fragment>',`
      float paintLum=max(dot(outgoingLight,vec3(.2126,.7152,.0722)),.001);
      float tier=floor(sqrt(paintLum)*5.+.5)/5.;
      float tierLum=tier*tier;
      outgoingLight*=mix(1.,clamp(tierLum/paintLum,.76,1.16),paintBands);
      float darkArea=1.-smoothstep(.12,.65,paintLum);
      float hatchLine=smoothstep(.71,.86,sin((gl_FragCoord.x+gl_FragCoord.y*.58)*1.35));
      outgoingLight*=1.-hatchLine*darkArea*paintHatch;
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey=()=>`paint-v3-${scale}-${wear}-${hatch}-${bands}-${textureStrength}`;material.needsUpdate=true;return material;
}

export class IllustrationPass extends ShaderPass{
  constructor(camera){super({uniforms:{tDiffuse:{value:null},tDepth:{value:null},resolution:{value:new THREE.Vector2(1280,720)},cameraNear:{value:camera.near},cameraFar:{value:camera.far},inkStrength:{value:.58}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
    uniform sampler2D tDiffuse,tDepth;uniform vec2 resolution;uniform float cameraNear,cameraFar,inkStrength;varying vec2 vUv;
    float viewDepth(vec2 uv){float d=texture2D(tDepth,uv).x;return (cameraNear*cameraFar)/(cameraFar-(cameraFar-cameraNear)*d);}
    float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
    void main(){vec2 px=1./resolution;vec3 color=texture2D(tDiffuse,vUv).rgb;float z=viewDepth(vUv);
      float l=viewDepth(vUv-vec2(px.x,0)),r=viewDepth(vUv+vec2(px.x,0));float t=viewDepth(vUv+vec2(0,px.y)),b=viewDepth(vUv-vec2(0,px.y));
      float crease=max(abs(l+r-2.*z),abs(t+b-2.*z))/max(.025,z*.007);
      float edge=smoothstep(.3,1.9,crease);float fade=1.-smoothstep(40.,115.,z);
      float value=lum(color);float colorEdge=abs(lum(texture2D(tDiffuse,vUv+px).rgb)-lum(texture2D(tDiffuse,vUv-px).rgb));
      edge=max(edge,colorEdge*.13)*fade;
      color=mix(color,color*vec3(.22,.29,.28),edge*inkStrength);
      // Warm paper highlights, cool ink shadows; preserve emissive lamps.
      vec3 shadowTint=vec3(.88,.98,1.02),lightTint=vec3(1.065,1.035,.94);
      color*=mix(shadowTint,lightTint,smoothstep(.05,.95,value));
      float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
      color+=grain*.012*min(1.,value+.2);
      gl_FragColor=vec4(max(color,vec3(0.)),1.);
    }`});}
  render(renderer,writeBuffer,readBuffer,delta,mask){this.uniforms.tDepth.value=readBuffer.depthTexture;super.render(renderer,writeBuffer,readBuffer,delta,mask);}
}
