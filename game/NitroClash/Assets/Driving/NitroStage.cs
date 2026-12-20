using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

// Shared data is exported by preview/export-stages.mjs. Swap Three.js X/Z and reverse
// triangle order once. Group repeated props by material and cell for frustum culling.
public sealed class NitroStage : MonoBehaviour
{
    [Serializable]
    public struct Spot
    {
        public float x, z, r;
    }
    [Serializable]
    public class Surface
    {
        public float[] positions, normals, uv, instances;
        public int[] indices;
        public string texture;
        public float u, v, alpha;
        public bool lit, blend, cut;
    }
    [Serializable]
    public class Level
    {
        public Surface[] surfaces;
        public Spot[] buildings, ramps;
    }
    public TextAsset source;
    public Texture2D[] maps;
    public Texture2D panorama;
    public Shader shader;
    public bool race;
    public Level data { get; private set; }
    readonly List<UnityEngine.Object> runtime = new();
    Transform sky;
    sealed class Batch
    {
        public readonly List<Vector3> points = new(), normals = new();
        public readonly List<Vector2> uv = new();
        public readonly List<Color32> colors = new();
        public readonly List<int> triangles = new();
        public Material material;
        public bool shadow;
        public void Append(Surface s, Matrix4x4 transform, Color color)
        {
            var normal = transform.inverse.transpose;
            int offset = points.Count;
            for (int i = 0; i < s.positions.Length; i += 3)
            {
                Vector3 Read(float[] a) => new Vector3(a[i], a[i + 1], a[i + 2]);
                Vector3 p = transform.MultiplyPoint3x4(Read(s.positions));
                Vector3 n = normal.MultiplyVector(Read(s.normals)).normalized;
                points.Add(new Vector3(p.z, p.y, p.x));
                normals.Add(new Vector3(n.z, n.y, n.x));
                colors.Add(color);
                int j = i / 3 * 2;
                uv.Add(new Vector2(s.uv[j] * s.u, s.uv[j + 1] * s.v));
            }
            for (int i = 0; i < s.indices.Length; i += 3)
            {
                triangles.Add(offset + s.indices[i]);
                triangles.Add(offset + s.indices[i + 2]);
                triangles.Add(offset + s.indices[i + 1]);
            }
        }
        public Mesh Finish()
        {
            var mesh = new Mesh { name = material.name };
            if (points.Count > 65535)
                mesh.indexFormat = IndexFormat.UInt32;
            mesh.SetVertices(points);
            mesh.SetNormals(normals);
            mesh.SetColors(colors);
            mesh.SetUVs(0, uv);
            mesh.SetTriangles(triangles, 0);
            mesh.UploadMeshData(true);
            return mesh;
        }
    }
    public void Construct()
    {
        if (data != null)
            return;
        data = JsonUtility.FromJson<Level>(source.text);
        var materials = new Dictionary<string, Material>();
        var groups = new Dictionary<(int, int, Material), Batch>();
        foreach (var s in data.surfaces)
        {
            string key = $"{s.texture}-{s.lit}-{s.cut}-{s.blend}";
            if (!materials.TryGetValue(key, out var m))
            {
                m = new Material(shader) { name = key };
                runtime.Add(m);
                materials.Add(key, m);
                if (!string.IsNullOrEmpty(s.texture))
                {
                    var t = Array.Find(maps, t => t.name == s.texture);
                    if (!t)
                        throw new InvalidOperationException("Missing " + s.texture);
                    m.SetTexture("_BaseMap", t);
                }
                m.SetFloat("_Light", s.lit ? 1 : 0);
                m.SetFloat("_Cut", s.cut ? .42f : 0);
                m.SetFloat("_Flow", s.texture == "magma" && s.u < 2 ? .42f : 0);
                if (!s.blend)
                {
                    m.SetFloat("_Src", 1);
                    m.SetFloat("_Dst", 0);
                }
                if (s.blend)
                {
                    m.renderQueue = 3000;
                    m.SetFloat("_Write", 0);
                }
            }
            for (int i = 0; i < s.instances.Length; i += 19)
            {
                float[] a = s.instances;
                Matrix4x4 matrix = new Matrix4x4();
                for (int j = 0; j < 16; j++)
                    matrix[j] = a[i + j];
                int cell = s.texture == "" || s.texture == "cliff" || s.texture == "facade" ? 80 : 512;
                var k = (Mathf.RoundToInt(matrix.m03 / cell), Mathf.RoundToInt(matrix.m23 / cell), m);
                if (!groups.TryGetValue(k, out var b))
                    groups[k] = b = new Batch { material = m, shadow = s.lit && s.texture != "road" };
                b.Append(s, matrix, new Color(a[i + 16], a[i + 17], a[i + 18], s.alpha));
            }
        }
        foreach (var b in groups.Values)
        {
            var geo = b.Finish();
            runtime.Add(geo);
            var tile = new GameObject(geo.name);
            tile.transform.SetParent(transform, false);
            tile.AddComponent<MeshFilter>().sharedMesh = geo;
            var r = tile.AddComponent<MeshRenderer>();
            r.sharedMaterial = b.material;
            r.shadowCastingMode = b.shadow ? ShadowCastingMode.TwoSided : ShadowCastingMode.Off;
        }
        // Panorama is anchored to the camera. Generate vertical cylinder UVs to match WebGL.
        var dome = new Batch { material = new Material(shader) { name = "Horizon", renderQueue = 1000 } };
        runtime.Add(dome.material);
        dome.material.SetFloat("_Light", 0);
        dome.material.SetFloat("_Sky", 1);
        dome.material.SetTexture("_BaseMap", panorama);
        for (int i = 0; i <= 96; i++)
        {
            float a = i * Mathf.PI / 48 + .94f;
            for (int j = 0; j < 2; j++)
            {
                var p = new Vector3(Mathf.Cos(a) * 560, j * 720 - 360, Mathf.Sin(a) * 560);
                dome.points.Add(p);
                dome.normals.Add(-p.normalized);
                dome.colors.Add(Color.white);
                dome.uv.Add(new Vector2(i / 48f, j));
            }
            int k = 2 * i;
            if (i < 96)
                dome.triangles.AddRange(new[] { k, k + 1, k + 2, k + 1, k + 3, k + 2 });
        }
        sky = new GameObject("Horizon").transform;
        sky.SetParent(transform, false);
        var shell = dome.Finish();
        runtime.Add(shell);
        sky.gameObject.AddComponent<MeshFilter>().sharedMesh = shell;
        var renderer = sky.gameObject.AddComponent<MeshRenderer>();
        renderer.sharedMaterial = dome.material;
        renderer.shadowCastingMode = ShadowCastingMode.Off;
    }
    public void Follow(Vector3 cameraPosition) => sky.position = cameraPosition + Vector3.up * (race ? -68 : 162);
    void OnDestroy()
    {
        foreach (var obj in runtime)
            if (obj)
                Destroy(obj);
    }
}
