using System;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

public static class NitroSetup
{
    const string Root = "Assets/Driving/";
    const string Stage = Root + "SkullPass.unity";

    [MenuItem("NitroClash/Create driving test")]
    public static void Generate()
    {
        if (AssetDatabase.LoadAssetAtPath<SceneAsset>(Stage))
            throw new InvalidOperationException("SkullPass.unity already exists. Move it before regenerating.");
        if (!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
            return;
        var pipeline = AssetDatabase.LoadAssetAtPath<UniversalRenderPipelineAsset>(Root + "Mobile.asset");
        if (!pipeline)
        {
            var data = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(data, Root + "Forward.asset");
            pipeline = UniversalRenderPipelineAsset.Create(data);
            pipeline.msaaSampleCount = 4;
            pipeline.supportsHDR = true;
            pipeline.shadowDistance = 65;
            pipeline.mainLightShadowmapResolution = 2048;
            AssetDatabase.CreateAsset(pipeline, Root + "Mobile.asset");
        }
        GraphicsSettings.defaultRenderPipeline = pipeline;
        QualitySettings.renderPipeline = pipeline;
        PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
        var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects);
        RenderSettings.ambientLight = new Color(.85f, .72f, .65f);
        RenderSettings.fog = true;
        RenderSettings.fogColor = new Color(.77f, .4f, .3f);
        RenderSettings.fogDensity = .006f;
        var sun = UnityEngine.Object.FindAnyObjectByType<Light>();
        sun.shadows = LightShadows.Soft;
        sun.intensity = 1.38f;
        sun.transform.rotation = Quaternion.Euler(49, 222, 0);
        var test = new GameObject("Skull Pass").AddComponent<NitroDrive>();
        test.trackData = AssetDatabase.LoadAssetAtPath<TextAsset>(Root + "SkullPass.json");
        test.lit = Shader.Find("Universal Render Pipeline/Lit");
        if (!test.lit || !test.trackData)
            throw new InvalidOperationException("Check URP and track data");
        test.levels =
            new[] { "Havoc", "Havoc1", "Havoc2" }
                .Select(name => AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Art/Havoc/" + name + ".fbx"))
                .ToArray();
        foreach (var level in test.levels)
            if (!level || !level.GetComponentsInChildren<Transform>().Any(x => x.name == "FrontLeft"))
                throw new InvalidOperationException("Missing vehicle hierarchy");
        const string art = "Assets/Art/Stages/";
        var maps = AssetDatabase.FindAssets("t:Texture2D", new[] { "Assets/Art/Stages" })
                       .Select(id => AssetDatabase.LoadAssetAtPath<Texture2D>(AssetDatabase.GUIDToAssetPath(id)))
                       .ToArray();
        test.workshop = maps.Single(t => t.name == "workshop");
        test.emblem = maps.Single(t => t.name == "gate");
        test.stages = new[] { "SkullPass", "DustCity" }
                          .Select(name =>
                                  {
                                      var stage = new GameObject(name + " Landscape").AddComponent<NitroStage>();
                                      stage.source = AssetDatabase.LoadAssetAtPath<TextAsset>(art + name + ".json");
                                      stage.maps = maps;
                                      stage.race = name == "SkullPass";
                                      stage.panorama = maps.Single(t => t.name == (stage.race ? "dusk" : "noon"));
                                      stage.shader = Shader.Find("NitroClash/Stage");
                                      if (!stage.source || !stage.shader)
                                          throw new InvalidOperationException("Stage import failed");
                                      stage.gameObject.SetActive(false);
                                      return stage;
                                  })
                          .ToArray();
        PlayerSettings.productName = "NitroClash";
        PlayerSettings.companyName = "QuestGalaxy";
        PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.Android,
                                                "com.questgalaxy.nitroclash");
        PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, "com.questgalaxy.nitroclash");
        PlayerSettings.colorSpace = ColorSpace.Linear;
        EditorSceneManager.SaveScene(scene, Stage);
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(Stage, true) }
                                         .Concat(EditorBuildSettings.scenes.Where(s => s.path != Stage))
                                         .ToArray();
        AssetDatabase.SaveAssets();
    }
}
