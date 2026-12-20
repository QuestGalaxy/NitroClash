using UnityEngine;
using System.Collections.Generic;

public sealed partial class NitroDrive
{
    // One dynamic mesh for all smoke, fire and incandescent fragments.
    const int Bursts = 6;
    readonly Vector3[] origins = new Vector3[Bursts];
    readonly float[] ignition = new float[Bursts];
    readonly List<Vector3> corners = new(1200);
    readonly List<Color> colours = new(1200);
    readonly List<Vector2> coords = new(1200);
    readonly List<int> faces = new(1800);
    int nextBurst;
    Mesh particles;
    MeshRenderer plumes;
    void PrepareCinema()
    {
        var obj = new GameObject("Combustion");
        particles = new Mesh();
        particles.MarkDynamic();
        obj.AddComponent<MeshFilter>().sharedMesh = particles;
        plumes = obj.AddComponent<MeshRenderer>();
        var m = new Material(stages[0].shader) { renderQueue = 3005 };
        // Pre-bake the billowing edge once. The mobile fragment shader needs one sample.
        const int size = 128;
        var cloud = new Texture2D(size, size, TextureFormat.RGBA32, true, true) { wrapMode = TextureWrapMode.Clamp };
        var pixels = new Color32[size * size];
        for (int i = 0; i < pixels.Length; i++)
        {
            float x = (i % size + .5f) / size, y = (i / size + .5f) / size;
            float r = new Vector2(x - .5f, y - .5f).magnitude * 2;
            float noise = .57f * Mathf.PerlinNoise(4 * x, 4 * y) + .28f * Mathf.PerlinNoise(x * 11, y * 11) +
                          .15f * Mathf.PerlinNoise(x * 25, y * 25);
            float density = Mathf.SmoothStep(0, 1, Mathf.Clamp01((.37f + noise - r) * 3)) * Mathf.Clamp01((1 - r) * 9);
            float glow = Mathf.Clamp01((noise - .17f) * 2);
            pixels[i] = new Color(glow, glow * glow, glow * glow, density);
        }
        cloud.SetPixels32(pixels);
        cloud.Apply(true, true);
        m.SetTexture("_BaseMap", cloud);
        m.SetFloat("_Light", 0);
        m.SetFloat("_Write", 0);
        plumes.sharedMaterial = m;
        plumes.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
    }
    void ResetCinema()
    {
        plumes.enabled = false;
        System.Array.Fill(ignition, -100f);
        Shader.SetGlobalTexture("_Landscape", workshop);
        Shader.SetGlobalVector("_BlastSource", Vector4.zero);
        Shader.SetGlobalVector("_JetSource", Vector4.zero);
        Shader.SetGlobalFloat("_Tunnel", 0);
    }
    void Ignite(Vector3 at)
    {
        origins[nextBurst] = at + Vector3.up;
        ignition[nextBurst] = timer;
        nextBurst = (nextBurst + 1) % Bursts;
    }
    void SpriteQuad(Vector3 p, Vector3 x, Vector3 y, Color color)
    {
        int i = corners.Count;
        corners.Add(p - x - y);
        corners.Add(p + x - y);
        corners.Add(p + x + y);
        corners.Add(p - x + y);
        coords.Add(Vector2.zero);
        coords.Add(Vector2.right);
        coords.Add(Vector2.one);
        coords.Add(Vector2.up);
        for (int k = 0; k < 4; k++)
            colours.Add(color);
        faces.Add(i);
        faces.Add(i + 1);
        faces.Add(i + 2);
        faces.Add(i);
        faces.Add(i + 2);
        faces.Add(i + 3);
    }
    void Cinema()
    {
        if (timer < 0)
        {
            float u = Mathf.SmoothStep(0, 1, Mathf.Clamp01((timer + 3) / 2.82f));
            float angle = (1 - u) * 1.41f;
            var offset = (car.right * Mathf.Sin(angle) - car.forward * Mathf.Cos(angle)) * Mathf.Lerp(5.8f, 8.5f, u);
            chase.transform.position = car.position + offset + Vector3.up * Mathf.Lerp(1.12f, 3.98f, u);
            chase.transform.LookAt(car.position + Vector3.up * Mathf.Lerp(1.11f, .12f, u) +
                                   car.forward * (9 * u * u * u));
            chase.fieldOfView = Mathf.Lerp(49, 57, u);
        }
        float lap = Mathf.Repeat(distance, path.length);
        Shader.SetGlobalFloat("_Tunnel", race ? Mathf.Clamp01(Mathf.Min(lap - 146, 210 - lap) / 6) : 0);
        var jet = car.position - car.forward * 3;
        Shader.SetGlobalVector("_JetSource", new Vector4(jet.x, jet.y, jet.z, jets[0].gameObject.activeSelf ? .9f : 0));
        var right = chase.transform.right;
        var up = chase.transform.up;
        corners.Clear();
        coords.Clear();
        faces.Clear();
        colours.Clear();
        AirborneDust(right, up);
        Vector4 light = Vector4.zero;
        for (int b = 0; b < Bursts; b++)
        {
            float t = timer - ignition[b];
            if (t < 0 || t >= 1.45f)
                continue;
            var center = origins[b];
            float energy = 1.55f * Mathf.Clamp01(1 - t / .54f);
            if (energy > light.w)
                light = new Vector4(center.x, center.y, center.z, energy);
            for (int j = 0; j < 48; j++)
            {
                float phase = j * 2.4f + b;
                var radial = new Vector3(Mathf.Cos(phase), 0, Mathf.Sin(phase));
                if (j < 12)
                {
                    float size = .95f + t * 1.72f;
                    var p = center + radial * (t * 2.7f) + Vector3.up * (t * (2 + j % 4));
                    SpriteQuad(p, right * size, up * size, new Color(.057f, .041f, .049f, .62f * (1 - t / 1.45f)));
                }
                else if (j < 28)
                {
                    float fade = 1 - t / .62f;
                    if (fade <= 0)
                        continue;
                    var p = center + radial * (Mathf.Sqrt(t) * (1 + j % 5)) + Vector3.up * (t * (j % 9));
                    float size = .55f + Mathf.Sin(t * 5) * (1 + j % 4 * .19f);
                    SpriteQuad(p, right * size, up * size, new Color(3.1f, fade * (.27f + j % 3 * .79f), .02f, fade));
                }
                else
                {
                    var velocity = radial * (6 + j % 9) + Vector3.up * (3 + j % 11);
                    var p = center + t * velocity - Vector3.up * (11 * t * t);
                    if (p.y < center.y - 1)
                        continue;
                    var axis = (velocity - Vector3.up * 22 * t).normalized;
                    SpriteQuad(p, Vector3.Cross(axis, chase.transform.forward).normalized * .057f, axis * .52f,
                               new Color(5, 1.7f, .18f, 1 - t / 1.45f));
                }
            }
        }
        Shader.SetGlobalVector("_BlastSource", light);
        plumes.enabled = corners.Count > 0;
        if (plumes.enabled)
        {
            particles.Clear();
            particles.SetVertices(corners);
            particles.SetUVs(0, coords);
            particles.SetColors(colours);
            particles.SetTriangles(faces, 0);
        }
    }
}
