using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
using UObject=UnityEngine.Object;

namespace CoopHell.Editor
{
    // Run after dropping Assets/CoopHell into a project. All generated assets stay under Generated.
    static class BuildPreview
    {
        const string Root="Assets/CoopHell/";
        const string Out=Root+"Generated/";
        static Material paint, face;
        static readonly Dictionary<string,Mesh> meshes=new Dictionary<string,Mesh>();
        static readonly Dictionary<string,int> faces=new Dictionary<string,int>();
        static readonly List<GameObject> library=new List<GameObject>();

        [MenuItem("Tools/Co-op Hell/Verify duet recordings")]
        public static void VerifyDuets()
        {
            var data=JsonUtility.FromJson<Rules>(Read<TextAsset>("Source/rules.json").text);
            data.Validate();
            var examples=MatchExample.Parse(data,Read<TextAsset>("Source/duets.bytes").bytes);
            foreach(var take in examples)take.Verify(data);
            var practices=MatchExample.ParseWitch(data,Read<TextAsset>("Source/witch.bytes").bytes);
            for(int i=0;i<practices.Length;i++)practices[i].VerifyWitch(data,i);
            Debug.Log("Co-op Hell: "+examples.Length+" recordings and "+practices.Length+" boss rehearsals verified.");
        }

        [MenuItem("Tools/Co-op Hell/Build assets and playtest scene")]
        public static void Build()
        {
            // A brand new batch project has one empty, unnamed scene. Unity 6
            // cannot add another scene until that one has a path. Reuse only
            // that pristine shell. Never discard an artist's unsaved content.
            var previous=SceneManager.GetActiveScene();
            bool pristine=SceneManager.sceneCount==1 && previous.IsValid() &&
                string.IsNullOrEmpty(previous.path) && !previous.isDirty && previous.rootCount==0;
            if(!pristine)
            {
                for(int i=0;i<SceneManager.sceneCount;i++)
                {
                    var open=SceneManager.GetSceneAt(i);
                    if(!string.IsNullOrEmpty(open.path))continue;
                    if(Application.isBatchMode)throw new InvalidOperationException("Save the untitled scene before generating the playtest.");
                    string path=EditorUtility.SaveFilePanelInProject("Save the untitled scene before creating the playtest", "My Scene", "unity",
                        "Save the current scene or cancel to leave everything unchanged.");
                    if(string.IsNullOrEmpty(path)||!EditorSceneManager.SaveScene(open,path))return;
                }
            }
            var rules=Read<TextAsset>("Source/rules.json");
            var data=JsonUtility.FromJson<Rules>(rules.text);data.Validate();
            var binary=Read<TextAsset>("Source/lowpoly.bytes");
            var texture=Read<Texture2D>("Illustrations/expressions.png");
            var font=Read<Font>("Fonts/NotoSansKR-UI.ttf");
            var reaction=Read<Font>("Fonts/CoopHell-Reactions.ttf");
            meshes.Clear();faces.Clear();library.Clear();
            foreach(var folder in new[]{"Meshes","Materials","Prefabs"})Directory.CreateDirectory(Out+folder);
            AssetDatabase.Refresh();
            paint=Store(new Material(Read<Shader>("Runtime/MoonPalette.shader")),"Materials/Facets.mat");
            var ink=new Material(Read<Shader>("Runtime/MoonExpression.shader"));
            ink.SetTexture("_MainTex",texture);
            face=Store(ink,"Materials/Ink.mat");
            using(var bytes=new BinaryReader(new MemoryStream(binary.bytes)))Load(bytes);
            var recovered=new HashSet<string>();
            foreach(var role in new[]{"swordsman_","mage_"})
            {
                foreach(var part in data.parts)recovered.Add(role+part.id);
                recovered.Add(role+"salute");
            }
            foreach(string id in meshes.Keys)
            {
                if(id.EndsWith("_face",StringComparison.Ordinal))continue;
                if(!id.StartsWith("hero_",StringComparison.Ordinal)&&!id.StartsWith("room_",StringComparison.Ordinal)&&
                   !recovered.Contains(id)&&!id.StartsWith("backdrop_",StringComparison.Ordinal)&&id!="plate"&&id!="chick"&&id!="duck"&&id!="anvil"&&
                   !id.StartsWith("prop_",StringComparison.Ordinal)&&!id.StartsWith("runaway_",StringComparison.Ordinal))continue;
                var root=new GameObject(id);
                try
                {
                    Attach(root,meshes[id],paint);
                    if(id=="swordsman_torso")Part(root.transform,"swordsman_scarf");
                    if(faces.TryGetValue(id,out var tile))
                    {
                        var patch=new GameObject("Expression");
                        patch.transform.SetParent(root.transform,false);
                        var actor=root.AddComponent<MoonActor>();
                        actor.expression=Attach(patch,meshes[id+"_face"],face);
                        actor.baseCell=tile;
                    }
                    Save(root);
                }
                finally { UObject.DestroyImmediate(root); }
            }
            Rig("swordsman",0);Rig("mage",1);Rig("witch",2);
            AssetDatabase.SaveAssets();
            // A saved scene, including one with pending edits, stays loaded.
            var preview=pristine?previous:EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Additive);
            string dest=Out+"ArcadePlaytest.unity";
            try
            {
                SceneManager.SetActiveScene(preview);
                var host=new GameObject("Co-op Hell • Native test");
                var test=host.AddComponent<ArcadePlaytest>();
                test.duets=Read<TextAsset>("Source/duets.bytes");
                test.witchDuets=Read<TextAsset>("Source/witch.bytes");
                test.rulesFile=rules;test.prefabs=library.ToArray();test.material=paint;test.typeface=font;test.reaction=reaction;
                test.effects=Folder<AudioClip>("Audio/Effects","*.wav");
                test.illustrations=Folder<Texture2D>("Illustrations","*.png");
                test.castleMusic=Read<AudioClip>("Audio/castle.ogg");
                test.battleMusic=Read<AudioClip>("Audio/battle.ogg");
                var cam=new GameObject("Game camera").AddComponent<Camera>();
                cam.tag="MainCamera";cam.clearFlags=CameraClearFlags.SolidColor;
                cam.backgroundColor=new Color(.09f,.06f,.16f);
                cam.transform.position=new Vector3(0,14.15f,-16.4f);cam.transform.LookAt(new Vector3(0,.48f,.05f));
                cam.fieldOfView=28.6f;
                cam.gameObject.AddComponent<AudioListener>();test.gameCamera=cam;
                if(File.Exists(dest))dest=AssetDatabase.GenerateUniqueAssetPath(dest);
                if(!EditorSceneManager.SaveScene(preview,dest))throw new IOException("Could not save "+dest);
            }
            finally
            {
                if(!pristine)
                {
                    if(previous.IsValid()&&previous.isLoaded)SceneManager.SetActiveScene(previous);
                    EditorSceneManager.CloseScene(preview,true);
                }
            }
            Selection.activeObject=AssetDatabase.LoadAssetAtPath<SceneAsset>(dest);
            EditorGUIUtility.PingObject(Selection.activeObject);
            Debug.Log("Co-op Hell: "+meshes.Count+" meshes including facial layers, "+library.Count+" prefabs. Open "+dest+" and press Play.");
        }

        static T[] Folder<T>(string relative,string pattern) where T:UObject
        {
            var files=Directory.GetFiles(Root+relative,pattern);
            if(files.Length==0)throw new FileNotFoundException("Missing media in "+relative);
            Array.Sort(files,StringComparer.Ordinal);
            return Array.ConvertAll(files,file=>Read<T>(relative+"/"+Path.GetFileName(file)));
        }
        static T Read<T>(string relative) where T:UObject
        {
            var value=AssetDatabase.LoadAssetAtPath<T>(Root+relative);
            if(!value)throw new FileNotFoundException("Missing "+Root+relative+". Run the full web exporter first.");
            return value;
        }
        static T Store<T>(T value,string path) where T:UObject
        {
            value.name=Path.GetFileNameWithoutExtension(path);
            T prior=AssetDatabase.LoadAssetAtPath<T>(Out+path);
            if(!prior){AssetDatabase.CreateAsset(value,Out+path);return value;}
            EditorUtility.CopySerialized(value,prior);EditorUtility.SetDirty(prior);UObject.DestroyImmediate(value);
            return prior;
        }
        static Renderer Attach(GameObject target,Mesh mesh,Material material)
        {
            target.AddComponent<MeshFilter>().sharedMesh=mesh;
            var view=target.AddComponent<MeshRenderer>();
            view.sharedMaterial=material;
            return view;
        }
        static void Save(GameObject root)
        {
            var asset=PrefabUtility.SaveAsPrefabAsset(root,Out+"Prefabs/"+root.name+".prefab");
            if(!asset)throw new IOException("Cannot create prefab "+root.name);
            library.Add(asset);
        }
        static Vector3 Point(BinaryReader input)
        {
            return new Vector3(input.ReadSingle(),input.ReadSingle(),input.ReadSingle());
        }
        static void Load(BinaryReader input)
        {
            if(Encoding.ASCII.GetString(input.ReadBytes(4))!="CHM2")throw new InvalidDataException("Expected CHM2.");
            int count=input.ReadInt32();
            if(count<1||count>10000)throw new InvalidDataException("Bad mesh count.");
            for(int m=0;m<count;m++)
            {
                int size=input.ReadInt32();if(size<1||size>200)throw new InvalidDataException("Bad name length.");
                string id=Encoding.UTF8.GetString(input.ReadBytes(size));
                foreach(char c in id)if(!char.IsLetterOrDigit(c)&&c!='_'&&c!='-')throw new InvalidDataException("Bad name.");
                ReadMesh(input,id,false);
                int entry=input.ReadInt32();
                if(ReadMesh(input,id+"_face",true))faces.Add(id,entry-1);
            }
            if(input.BaseStream.Position!=input.BaseStream.Length)throw new InvalidDataException("Unexpected trailing mesh data.");
        }
        static bool ReadMesh(BinaryReader input,string id,bool isFace)
        {
            int n=input.ReadInt32();if(n==0&&isFace)return false;
            if(n<3||n%3!=0||n>3000000)throw new InvalidDataException("Bad vertex count for "+id);
            var pos=new Vector3[n];var normal=new Vector3[n];var colors=new Color32[n];var tri=new int[n];var uv=new Vector2[n];
            for(int i=0;i<n;i++)
            {
                pos[i]=Point(input);tri[i]=i;
                if(isFace)uv[i]=new Vector2(input.ReadSingle(),input.ReadSingle());
                else
                {
                    normal[i]=Point(input);
                    colors[i]=new Color32(input.ReadByte(),input.ReadByte(),input.ReadByte(),input.ReadByte());
                }
            }
            var mesh=new Mesh {indexFormat=n>=65535?IndexFormat.UInt32:IndexFormat.UInt16,vertices=pos,triangles=tri};
            if(isFace)mesh.uv=uv;
            else{mesh.normals=normal;mesh.colors32=colors;}
            mesh.RecalculateBounds();
            meshes.Add(id,Store(mesh,"Meshes/"+id+".asset"));return true;
        }
        static Transform Part(Transform parent,string id,float x=0,float y=0,float z=0,float scale=1)
        {
            var part=new GameObject(id);part.transform.SetParent(parent,false);
            part.transform.localPosition=new Vector3(x,y,z);part.transform.localScale=Vector3.one*scale;
            Attach(part,meshes[id],paint);return part.transform;
        }
        static void Rig(string id,int index)
        {
            var go=new GameObject("cast_"+id);
            try
            {
                bool witch=index==2;
                var rig=go.AddComponent<MoonActor>();rig.phase=index*.64f;
                var root=go.transform;
                var head=rig.head=Part(root,id+"_head",0,witch?.665f:index==1?.804f:.808f,witch?-.048f:0);
                float eye=witch?.012f:index==1?-.055f:-.053f;
                rig.eyes=Part(head,id+"_eyes",0,eye);
                rig.smile=Part(head,id+"_smile",0,eye-.05f).gameObject;
                rig.laugh=Part(head,id+"_laugh",0,eye-.05f).gameObject;
                rig.laugh.SetActive(false);
                if(index>0)
                {
                    rig.hat=Part(head,id+"_hat");rig.hairLeft=Part(head,id+"_hairL");rig.hairRight=Part(head,id+"_hairR");
                }
                if(witch)
                {
                    Part(root,"witch_dress");
                    rig.armLeft=Part(root,id+"_leftArm",.135f,.541f);
                    rig.armRight=Part(root,id+"_rightArm",-.135f,.541f);
                }
                else
                {
                    var chest=Part(root,id+"_torso",0,.456f,0,.9f);
                    if(index==0)rig.scarf=Part(chest,"swordsman_scarf");
                    rig.armLeft=Part(root,id+"_leftArm",.145f,.552f,0,.94f);
                    rig.armRight=Part(root,id+"_rightArm",-.145f,.552f,0,.94f);
                    rig.held=Part(rig.armRight,index==0?"held_sword":"held_wand");
                    rig.palm=Part(root,id+"_salute",index==0?.145f:-.145f,.552f,0,.94f);
                    rig.palm.gameObject.SetActive(false);
                    rig.restingArm=index==0?rig.armLeft:rig.armRight;
                    rig.legLeft=Part(root,id+"_leftLeg",.079f,.304f,0,.8f);
                    rig.legRight=Part(root,id+"_rightLeg",-.079f,.304f,0,.8f);
                }
                Save(go);
            }
            finally { UObject.DestroyImmediate(go); }
        }
    }
}
