using UnityEngine;
using System.Collections.Generic;
public sealed partial class NitroDrive
{
    float pitch, bank, bounce, pitchRate, bankRate, bounceRate, previousSpeed, chain, grace, wear, trailTime;
#if (UNITY_ANDROID || UNITY_IOS) && !UNITY_EDITOR
    float lastBuzz = -1;
#endif
    bool dirt, slipping, vibration;
    Vector3 follow;
    int puffIndex, damageStep;
    readonly Transform[] smoke = new Transform[24], plates = new Transform[2];
    readonly Material[] vapor = new Material[24];
    readonly float[] ages = new float[24], fall = new float[2];
    readonly Vector3[] velocity = new Vector3[2];
    readonly List<(Mesh mesh, Vector3[] original, Vector3[] offset, Vector3[] work)> panels = new();
    Material playerGlass;
    void PrepareRide()
    {
        vibration = PlayerPrefs.GetInt("Vibration", 1) == 1;
        playerGlass = new Material(palette["Smoked"]);
        foreach (var f in car.GetComponentsInChildren<MeshFilter>())
        {
            if (f.name != "Chassis")
                continue;
            var r = f.GetComponent<Renderer>();
            var mats = r.sharedMaterials;
            for (int i = 0; i < mats.Length; i++)
                if (mats[i] == palette["Smoked"])
                    mats[i] = playerGlass;
            r.sharedMaterials = mats;
            var mesh = f.mesh;
            var v = mesh.vertices;
            var offset = new Vector3[v.Length];
            var matrix = car.worldToLocalMatrix * f.transform.localToWorldMatrix;
            var inverse = matrix.inverse;
            for (int i = 0; i < v.Length; i++)
            {
                var p = matrix.MultiplyPoint3x4(v[i]);
                offset[i] = inverse.MultiplyVector(new Vector3(-Mathf.Sign(p.x) * .08f, .055f * Mathf.Sin(p.x * 17),
                                                               -Mathf.Sign(p.z) * (.22f + .09f * Mathf.Cos(11 * p.y))) *
                                                   Mathf.InverseLerp(1.72f, 2.76f, Mathf.Abs(p.z)));
            }
            panels.Add((mesh, v, offset, new Vector3[v.Length]));
        }
        for (int i = 0; i < plates.Length; i++)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(go.GetComponent<Collider>());
            go.GetComponent<Renderer>().sharedMaterial = Surface("Guards", new Color(.15f, .17f, .21f), .75f);
            plates[i] = go.transform;
            plates[i].localScale = new Vector3(.43f, .1f, .19f);
        }
        for (int i = 0; i < smoke.Length; i++)
        {
            smoke[i] = Contact(null, 1, 1);
            var r = smoke[i].GetComponent<Renderer>();
            vapor[i] = r.sharedMaterial;
            smoke[i].GetComponent<MeshFilter>().mesh.colors =
                new[] { Color.white, Color.white, Color.white, Color.white };
        }
    }
    void Buzz()
    {
#if (UNITY_ANDROID || UNITY_IOS) && !UNITY_EDITOR
        if (vibration && Time.unscaledTime - lastBuzz > .5f)
        {
            lastBuzz = Time.unscaledTime;
            Handheld.Vibrate();
        }
#endif
    }
    void ResetRide()
    {
        pitch = bank = bounce = pitchRate = bankRate = bounceRate = previousSpeed = chain = grace = wear = trailTime =
            0;
        follow = Vector3.zero;
        slipping = dirt = false;
        for (int i = 0; i < smoke.Length; i++)
        {
            ages[i] = 0;
            smoke[i].gameObject.SetActive(false);
        }
        damageStep = -1;
        Deform(0, 0);
    }
    void Deform(float dt, float amount)
    {
        int level = Mathf.Clamp((int)(amount * 5), 0, 5);
        if (damageStep != level)
        {
            playerGlass.SetFloat("_Cracks", level >= 2 ? level * .2f : 0);
            foreach (var p in panels)
            {
                for (int j = 0; j < p.work.Length; j++)
                    p.work[j] = p.original[j] + p.offset[j] * (level * .2f);
                p.mesh.vertices = p.work;
            }
            for (int i = 0; i < plates.Length; i++)
            {
                var part = plates[i];
                int side = i * 2 - 1;
                if (level < 2 + i * 2)
                {
                    part.SetParent(car, false);
                    part.localPosition = new Vector3(side * .86f, .81f, -2.43f);
                    part.localRotation = Quaternion.Euler(0, side * -12, 0);
                    part.gameObject.SetActive(true);
                    fall[i] = 0;
                }
                else if (part.parent)
                {
                    part.SetParent(null, true);
                    velocity[i] = car.forward * speed * .48f + car.right * side * 5 + Vector3.up * 5;
                    fall[i] = 1;
                }
            }
            damageStep = level;
        }
        for (int i = 0; i < plates.Length; i++)
            if (fall[i] > 0)
            {
                fall[i] -= dt;
                var p = plates[i];
                velocity[i] += Vector3.down * (dt * 18);
                p.position += velocity[i] * dt;
                p.Rotate(370 * dt, 210 * dt, 0);
                if (p.position.y < .1f)
                {
                    var at = p.position;
                    at.y = .1f;
                    p.position = at;
                    velocity[i] *= .68f;
                    velocity[i].y *= -.6f;
                }
                if (fall[i] <= 0)
                {
                    p.gameObject.SetActive(false);
                    fall[i] = 0;
                }
            }
    }
    static void Spring(ref float value, ref float rate, float target, float dt)
    {
        rate += ((target - value) * 185 - 18 * rate) * dt;
        value += rate * dt;
    }
    void Ride(float dt, float oldImpact)
    {
        if (impact > oldImpact)
        {
            wear = Mathf.Min(1, wear + impact * .19f);
            bounceRate = -1.6f;
            if (impact > .49f)
            {
                Scatter(car.position, 6, car.forward * speed * .32f);
                fx.PlayOneShot(crunch, .42f);
            }
            chain = grace = 0;
            Buzz();
        }
        float accel = Mathf.Clamp((speed - previousSpeed) / dt, -50, 40);
        previousSpeed = speed;
        Spring(ref pitch, ref pitchRate, -accel * .055f + (travel[0] + travel[1] - travel[2] - travel[3]) * 8, dt);
        Spring(ref bank, ref bankRate, -steer * Mathf.Clamp(speed * .16f, -2, 4), dt);
        Spring(ref bounce, ref bounceRate, (dirt ? .029f : .009f) * Mathf.Sin(timer * 21) * Mathf.Clamp01(speed / 16),
               dt);
        slipping =
            drift && speed > 10 && height < .15f && Mathf.Abs(steer) > .21f && Mathf.Abs(slide) > 2 && impact <= 0;
        if (slipping)
        {
            grace = .65f;
            chain = Mathf.Min(5, chain + dt);
            fuel = Mathf.Min(100, fuel + dt * (10 + chain * 3));
        }
        else if ((grace -= dt) <= 0)
            chain = 0;
        if (slipping && (trailTime -= dt) <= 0)
        {
            trailTime = .06f;
            for (int k = -1; k <= 1; k += 2)
            {
                int i = puffIndex++ % smoke.Length;
                smoke[i].position = car.TransformPoint(k, .29f, -1.65f);
                smoke[i].gameObject.SetActive(true);
                ages[i] = .68f;
            }
        }
        for (int i = 0; i < smoke.Length; i++)
            if (ages[i] > 0)
            {
                ages[i] -= dt;
                var t = smoke[i];
                t.position += Vector3.up * (dt * 1.25f);
                t.rotation = chase.transform.rotation;
                t.localScale = Vector3.one * (.89f + (.68f - ages[i]) * 4);
                var color = dirt ? new Color(.96f, .56f, .29f) : new Color(.84f, .85f, .9f);
                color.a = ages[i] * .79f;
                vapor[i].SetColor("_Tint", color);
                if (ages[i] <= 0)
                    t.gameObject.SetActive(false);
            }
        Deform(dt, Mathf.Max(wear, 1 - hp * .01f));
    }
}
