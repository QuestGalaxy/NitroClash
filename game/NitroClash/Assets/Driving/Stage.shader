Shader "NitroClash/Stage"
{
    Properties
    {
        _BaseMap("Albedo", 2D) = "white" {}
        _Light("Direct light", Float) = 1
        _Cut("Cutout", Float) = 0
        _Write("Write", Float) = 1
        _Src("Blend source",Float) = 5
        _Dst("Blend destination",Float) = 10
        _Flow("Flow", Float) = 0
        _Sky("Sky", Float) = 0
        _Tint("Colour", Color) = (1,1,1,1)
        _Cracks("Fractures", Float) = 0
        _Paint("Clearcoat", Float) = 0
        _Glass("Glass", Float) = 0
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
        Pass
        {
            Cull Off
            Blend [_Src] [_Dst]
            ZWrite [_Write]
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            #pragma multi_compile_fog
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            float4x4 _BodyFrame;float _CarWear, _RoadDust;
            CBUFFER_START(UnityPerMaterial)
                float _Light, _Cut, _Write, _Flow, _Sky, _Glass, _Cracks, _Paint;
                half4 _Tint;
            CBUFFER_END
            TEXTURE2D(_Landscape); SAMPLER(sampler_Landscape);
            float4 _BlastSource, _JetSource;
            float _Tunnel;
            half falloff(float3 delta,float radiusSquared){
                half power=saturate(1-dot(delta,delta)/radiusSquared);
                return power*power;
            }
            struct Varyings {
                float4 vertex : SV_POSITION;
                float3 world : TEXCOORD0;
                float2 uv : TEXCOORD1;
                half3 normal : TEXCOORD2;
                half4 color : COLOR;
                half fog : TEXCOORD3;
            };
            Varyings Vert(float4 pos:POSITION, float3 n:NORMAL, float2 uv:TEXCOORD0, half4 col:COLOR) {
                Varyings o;
                o.world=TransformObjectToWorld(pos.xyz);
                o.vertex=TransformWorldToHClip(o.world);
                o.normal=TransformObjectToWorldNormal(n);
                o.uv=uv+float2(0,_Time.y*_Flow);
                o.color=col;
                o.fog=ComputeFogFactor(o.vertex.z);
                return o;
            }
            half4 Frag(Varyings i):SV_Target {
                half4 albedo=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv)*i.color;
                albedo*=_Tint;
                albedo.a=saturate(albedo.a);if(_Cut>0)clip(albedo.a-_Cut);
                half3 n=normalize(i.normal);
                if(_Glass>.5){
                    if(_Cracks>0){
                        float3 p=TransformWorldToObject(i.world)*float3(3.7,4.3,5.1);
                        float2 q=frac(float2(p.x+p.z,p.y-p.z*.36))-.5;
                        float a=atan2(q.y,q.x);
                        float r=length(q);
                        float edge=abs(sin(a*5+sin(r*16)*.26))*r;
                        if(edge<.012 && r<.44*_Cracks) return half4(.73,.9,1,.81);
                        clip(r-.063*_Cracks);
                    }
                    half3 view=normalize(GetWorldSpaceViewDir(i.world));
                    half3 ray=reflect(-view,n);
                    half rim=pow(1-abs(dot(n,view)),3);
                    half band=1-smoothstep(.01,.08,abs(ray.y-.41));
                    return half4(lerp(_Tint.rgb,half3(.29,.51,.68),saturate(ray.y)*.5)+band*.16+rim*.23,.33+rim*.52);
                }
                if(_Light<.5 && _Paint<.5){
                    if(_Sky<.5) albedo.rgb=MixFog(albedo.rgb,i.fog);
                    return albedo;
                }
                Light sun=GetMainLight(TransformWorldToShadowCoord(i.world));
                half3 fill=lerp(half3(.19,.11,.095),half3(.39,.42,.54),n.y*.5+.5);
                half3 direct=saturate(dot(n,sun.direction))*sun.color*sun.shadowAttenuation;
                albedo.rgb*=lerp(half3(1,1,1),fill+direct,_Light);
                if (_Paint>.5) {
                    float3 view=normalize(GetWorldSpaceViewDir(i.world));
                    float3 ray=reflect(-view,n);
                    float2 env=float2(frac(atan2(ray.x,ray.z)*.159155+.5),clamp(.46+ray.y*.43,.06,.96));
                    half3 reflection=SAMPLE_TEXTURE2D_LOD(_Landscape,sampler_Landscape,env,2).rgb;
                    half rim=pow(1-saturate(dot(view,n)),4);
                    half glint=pow(saturate(dot(ray,sun.direction)),96)*sun.shadowAttenuation;
                    half strip=1-smoothstep(.016,.064,abs(ray.y-.38));
                    half3 coat=_Tint.rgb*(fill*.85+direct*.88);
                    albedo.rgb=coat+reflection*(.19+rim*.7)+glint*1.85+strip*half3(.36,.29,.21)+rim*.17;
                    if(_Paint>1.5){
                        float3 p=mul(_BodyFrame,float4(i.world,1)).xyz;
                        float2 uv=float2(p.z+p.x*.54,p.y+.15*p.x-.07*p.z);
                        float2 cell=uv*float2(9,126);
                        float2 h=frac(floor(cell)*float2(.754877,.56984));
                        float seed=frac((h.x+4.23)*(h.y+8.63)*27.7);
                        float chip=step(.94,seed)*(1-smoothstep(.22,.5,abs(frac(cell.x)-.5)));
                        float grit=frac(dot(frac(floor(uv*242)*.0137),float2(93.7,37.9)));
                        float aa=1-smoothstep(.002,.017,fwidth(uv.x));
                        float mud=(1-smoothstep(.22,1.05,p.y+.15*grit))*(.09+.2*grit+_RoadDust*.43);
                        float exposed=saturate(chip*(.29+_CarWear)+_CarWear*smoothstep(1.7,2.3,abs(p.z))*grit);
                        albedo.rgb=lerp(albedo.rgb,half3(.19,.12,.082),mud);
                        albedo.rgb=lerp(albedo.rgb,half3(.15,.15,.17),exposed);
                        albedo.rgb+=aa*step(.96,grit)*.24*direct*(1-mud);
                    }
                    albedo.a=1;
                }
                if (_Light>.5){
                    albedo.rgb*=1-.52*_Tunnel;
                    albedo.rgb+=half3(1,.23,.035)*_BlastSource.w*falloff(i.world-_BlastSource.xyz,155);
                    albedo.rgb+=half3(.025,.42,1)*_JetSource.w*falloff(i.world-_JetSource.xyz,19);
                }
                if(_Sky<.5) albedo.rgb=MixFog(albedo.rgb,i.fog);
                return albedo;
            }
            ENDHLSL
        }
        UsePass "Universal Render Pipeline/Lit/ShadowCaster"
    }
}
