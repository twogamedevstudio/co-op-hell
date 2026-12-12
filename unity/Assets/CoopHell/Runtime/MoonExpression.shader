Shader "CoopHell/Expression"
{
    Properties { _MainTex("Expression sheet",2D)="white" {} _Cell("Cell",Float)=0 }
    SubShader
    {
        Tags { "RenderType"="Transparent" "Queue"="Transparent" }
        Pass
        {
            Cull Off ZWrite Off Offset -2,-2
            Blend SrcAlpha OneMinusSrcAlpha
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            sampler2D _MainTex;
            float _Cell;
            struct Vary { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; };
            Vary vert(appdata_base i)
            {
                Vary o;
                o.pos=UnityObjectToClipPos(i.vertex);
                float column=fmod(_Cell,4.0);
                float row=1-floor(_Cell*.25);
                o.uv=(saturate(i.texcoord.xy)*.994+.003+float2(column,row))*float2(.25,.5);
                return o;
            }
            fixed4 frag(Vary i):SV_Target { return tex2D(_MainTex,i.uv); }
            ENDCG
        }
    }
}
