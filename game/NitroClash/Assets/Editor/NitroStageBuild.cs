using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;
using UnityEngine.SceneManagement;

// Bake references into the build copy, even after a stage export adds new signage.
public sealed class NitroStageBuild : IProcessSceneWithReport
{
    public int callbackOrder => 0;
    public void OnProcessScene(Scene scene, BuildReport report)
    {
        var stages = scene.GetRootGameObjects().SelectMany(root => root.GetComponentsInChildren<NitroStage>(true)).ToArray();
        if (stages.Length == 0) return;
        var textures = AssetDatabase.FindAssets("t:Texture2D", new[] {"Assets/Art/Stages"})
            .Select(guid => AssetDatabase.LoadAssetAtPath<Texture2D>(AssetDatabase.GUIDToAssetPath(guid)))
            .Where(t => t).ToDictionary(t => t.name);
        foreach (var stage in stages)
        {
            var names = JsonUtility.FromJson<NitroStage.Level>(stage.source.text).surfaces
                .Select(s => s.texture).Where(name => !string.IsNullOrEmpty(name)).Distinct();
            foreach (var name in names)
                if (!textures.ContainsKey(name))
                    throw new BuildFailedException($"Missing {name} required by {stage.name}");
            stage.maps = textures.Values.OrderBy(t => t.name).ToArray();
        }
    }
}
