Shader "CoopHell/Facets"
{
    Properties { _Tint("Tint",Color)=(1,1,1,1) }
    SubShader
    {
        Tags { "RenderType"="Opaque" "Queue"="Geometry" }
        Pass
        {
            Cull Off
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            struct Vertex { float4 vertex:POSITION; float3 normal:NORMAL; float4 color:COLOR; };
            struct Vary { float4 pos:SV_POSITION; float4 tint:COLOR; float3 normal:TEXCOORD0; float3 view:TEXCOORD1; };
            float4 _Tint;
            Vary vert(Vertex i)
            {
                Vary o;
                o.pos=UnityObjectToClipPos(i.vertex);
                o.normal=UnityObjectToWorldNormal(i.normal);
                o.view=WorldSpaceViewDir(i.vertex);
                o.tint=i.color;
                return o;
            }
            float4 frag(Vary i):SV_Target
            {
                float3 n=normalize(i.normal);
                float3 v=normalize(i.view);
                float rim=pow(1-saturate(abs(dot(n,v))),2.8);
                float sun=saturate(dot(n,normalize(float3(-.43,.78,-.46))));
                float3 illumination=lerp(float3(.68,.60,.79),float3(1.19,1.12,1.03),sun);
                float3 c=i.tint.rgb*lerp(illumination,float3(1.24,1.24,1.24),i.tint.a)+float3(.15,.12,.24)*rim;
                #ifndef UNITY_COLORSPACE_GAMMA
                c=GammaToLinearSpace(c);
                #endif
                return float4(c*_Tint.rgb,1);
            }
            ENDCG
        }
    }
}
