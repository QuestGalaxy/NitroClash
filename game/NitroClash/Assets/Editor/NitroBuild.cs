using System;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;

public static class NitroBuild
{
    const string Scene = "Assets/Driving/SkullPass.unity";
    static void Build(BuildTarget target, string path)
    {
        if (!AssetDatabase.LoadAssetAtPath<SceneAsset>(Scene))
            NitroSetup.Generate();
        var report =
            BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { Scene }, locationPathName = path,
                                                               target = target, options = BuildOptions.None });
        if (report.summary.result != BuildResult.Succeeded)
            throw new InvalidOperationException(report.summary.result.ToString());
        Debug.Log($"NITRO BUILT {path} {report.summary.totalSize}");
    }
    public static void Mac() => Build(BuildTarget.StandaloneOSX, "Builds/NitroClash.app");
    public static void Android()
    {
        PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
        PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
        EditorUserBuildSettings.buildAppBundle = false;
        Build(BuildTarget.Android, "Builds/NitroClash.apk");
    }
    public static void IOS() => Build(BuildTarget.iOS, "Builds/iOS");
}
