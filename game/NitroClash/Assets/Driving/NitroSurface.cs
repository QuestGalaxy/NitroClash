using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;

public sealed partial class NitroDrive
{
    readonly float[] travel = new float[4], damper = new float[4];
    float tyreGrip = 1, longLoad;
    void ContactPatch(float dt)
    {
        float a = race ? roadYaw : heading * Mathf.Deg2Rad, cs = Mathf.Cos(a), sn = Mathf.Sin(a), sum = 0, weight = 0;
        int loose = 0;
        for (int i = 0; i < 4; i++)
        {
            float axle = i < 2 ? -1 : 1, side = i % 2 == 0 ? -1 : 1;
            float f = (race ? distance : position.z) + 1.43f * axle * cs - 1.06f * side * sn;
            float r = (race ? lane : position.x) + 1.43f * axle * sn + 1.06f * side * cs;
            bool sand = !race && Mathf.Abs(f - 50 * Mathf.Round(f / 50)) > 10.5f &&
                        Mathf.Abs(r - 50 * Mathf.Round(r / 50)) > 10.5f;
            bool curb = race && Mathf.Abs(r) > 9.38f && Mathf.Abs(Mathf.Sin(Turn(f - 5, 20))) > .143f;
            if (sand)
                loose++;
            float load = Mathf.Clamp(1 - axle * longLoad - side * steer * Mathf.Clamp(Mathf.Abs(speed) / 90, 0, .46f),
                                     .23f, 1.8f);
            float road = curb   ? .072f + .019f * Mathf.Sin(f * 3.2f)
                         : sand ? .043f * Mathf.Sin(f * 1.8f + r * .52f) * Mathf.Cos(r * 1.37f)
                                : 0;
            float target = height > .18f ? -.085f : road + (load - 1) * .038f;
            damper[i] += dt * (295 * (target - travel[i]) - 24 * damper[i]);
            travel[i] = Mathf.Clamp(travel[i] + dt * damper[i], -.11f, .13f);
            sum += load * (sand ? .61f : curb ? .77f : 1);
            weight += load;
        }
        tyreGrip = sum / weight;
        dirt = loose >= 2;
    }

    // Reuse a bounded number of fragments regardless of the number of wrecks.
    const int Pieces = 32;
    readonly Transform[] scrap = new Transform[Pieces];
    readonly Vector3[] motion = new Vector3[Pieces];
    readonly float[] ttl = new float[Pieces];
    int cursor;
    float ramUntil;
    void PrepareScrap()
    {
        for (int i = 0; i < Pieces; i++)
        {
            var obj = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(obj.GetComponent<Collider>());
            obj.GetComponent<Renderer>().sharedMaterial = palette[i % 3 == 0   ? "Tangerine"
                                                                  : i % 3 == 1 ? "Steel"
                                                                               : "Carbon"];
            obj.transform.localScale = new Vector3(.13f + i % 4 * .082f, .038f, .07f + .06f * (i % 5));
            obj.SetActive(false);
            scrap[i] = obj.transform;
        }
    }
    void Scatter(Vector3 center, int count, Vector3 carry)
    {
        for (int j = 0; j < count; j++)
        {
            int i = cursor++ % Pieces;
            float a = i * 2.4f;
            var axis = new Vector3(Mathf.Sin(a), 0, Mathf.Cos(a));
            scrap[i].position = center + Vector3.up * .77f + axis * .87f;
            scrap[i].gameObject.SetActive(true);
            motion[i] = carry + axis * (3 + i % 7) + Vector3.up * (2 + i % 8);
            ttl[i] = 1.45f;
        }
    }
    void Debris(float dt)
    {
        for (int i = 0; i < Pieces; i++)
        {
            if (ttl[i] <= 0)
                continue;
            ttl[i] -= dt;
            var part = scrap[i];
            if (ttl[i] <= 0)
            {
                part.gameObject.SetActive(false);
                continue;
            }
            motion[i].y -= 21 * dt;
            var at = part.position + motion[i] * dt;
            if (at.y < .12f)
            {
                at.y = .12f;
                motion[i] *= .64f;
                motion[i].y *= -.57f;
            }
            part.position = at;
            part.Rotate(280 * dt, (360 + 11 * i) * dt, 170 * dt);
        }
    }

    void AirborneDust(Vector3 right, Vector3 up)
    {
        if (timer < 0)
            return;
        int count = race ? 34 : 22;
        for (int i = 0; i < count; i++)
        {
            float x = 3.7f + Mathf.Repeat(i * 12.493f - timer * (race ? 1 : 3), 35);
            float side = i % 2 == 0 ? -1 : 1;
            float y = Mathf.Repeat(i * 2.83f + timer * (race ? 1.2f : .35f), 7);
            Vector3 p = car.position + car.forward * x + right * side * (4 + i % 10) + Vector3.up * y;
            float alpha = Mathf.Clamp01(Mathf.Min(y, 7 - y)) * .58f;
            if (race)
                SpriteQuad(p, right * .033f, up * .087f, new Color(3, .83f, .13f, alpha));
            else
                SpriteQuad(p, right * 2.1f, up * .6f, new Color(.88f, .49f, .21f, alpha * .23f));
        }
        if (jets[0].gameObject.activeSelf)
        {
            foreach (var jet in jets)
            {
                Vector3 start = car.TransformPoint(jet.localPosition.x, .47f, -2.58f);
                SpriteQuad(start, right * .37f, up * .37f, new Color(.41f, 1.95f, 4, .79f));
                SpriteQuad(jet.position, right * .34f, car.forward * jet.localScale.z * .64f,
                           new Color(.14f, .65f, 2, .47f));
            }
        }
        if (impact > .22f)
        {
            for (int j = 0; j < 12; j++)
            {
                float t = Mathf.Repeat(timer * 2 + j * .137f, 1);
                Vector3 p = car.position + car.right * ((j % 2 == 0 ? -1 : 1) * (1.2f + t * .85f)) -
                            car.forward * t * 4 + Vector3.up * (.19f + t * (1 - t) * 2);
                SpriteQuad(p, right * .038f, car.forward * .36f + up * .065f, new Color(4, 1.5f, .14f, 1 - t));
            }
        }
    }

    // Avoid reallocating render targets on individual slow frames.
    UniversalRenderPipelineAsset pipeline;
    float baseScale, window;
    int samples, healthy;
    int budgetTier;
    UniversalAdditionalCameraData settings;
    LODGroup bodyLod;
    bool shadows, post, msaa;
    void QualityTier(int tier)
    {
        if (budgetTier == tier)
            return;
        budgetTier = tier;
        if (bodyLod)
            bodyLod.ForceLOD(tier > 0 ? 1 : -1);
        if (settings)
        {
            settings.renderShadows = shadows && tier < 2;
            settings.renderPostProcessing = post && tier < 2;
        }
        if (chase)
            chase.allowMSAA = msaa && tier < 2;
    }
    readonly float[] costs = new float[256];
    void Budget()
    {
        if (!Application.isMobilePlatform || !playing || paused || done || timer < 1 || !Application.isFocused)
            return;
        if (!pipeline)
        {
            pipeline = GraphicsSettings.currentRenderPipeline as UniversalRenderPipelineAsset;
            if (!pipeline)
                return;
            baseScale = pipeline.renderScale;
            bodyLod = car.GetComponent<LODGroup>();
            settings = chase.GetUniversalAdditionalCameraData();
            shadows = settings.renderShadows;
            post = settings.renderPostProcessing;
            msaa = chase.allowMSAA;
        }
        if (samples < costs.Length)
            costs[samples] = Time.unscaledDeltaTime;
        window += Time.unscaledDeltaTime;
        samples++;
        if (window < 2.5f)
            return;
        float average = window / samples;
        healthy = average < .0185f ? healthy + 1 : 0;
        float delta = average > .023f ? -.08f : healthy >= 2 ? .04f : 0;
        // Adaptive fallback only after sustained pressure. Preserve full garage detail.
        if (average > .032f && budgetTier < 2)
            QualityTier(budgetTier + 1);
        else if (healthy >= 3 && pipeline.renderScale >= baseScale - .001f && budgetTier > 0)
        {
            QualityTier(budgetTier - 1);
            healthy = 0;
        }
        float next = Mathf.Clamp(pipeline.renderScale + delta, baseScale * .72f, baseScale);
        if (!Mathf.Approximately(next, pipeline.renderScale))
            pipeline.renderScale = next;
        int used = Mathf.Min(samples, costs.Length);
        System.Array.Sort(costs, 0, used);
        Debug.Log(
            $"NITRO PROFILE {(race?"SkullPass":"DustCity")} frames={samples} avg={average*1000:F1}ms p95={costs[Mathf.CeilToInt(.95f*used)-1]*1000:F1}ms nextScale={pipeline.renderScale:F2} tier={budgetTier}");
        window = samples = 0;
    }
    void RestoreScale()
    {
        QualityTier(0);
        if (pipeline && !Mathf.Approximately(pipeline.renderScale, baseScale))
            pipeline.renderScale = baseScale;
        window = samples = healthy = 0;
    }
    void OnDestroy()
    {
        RestoreScale();
    }
}
